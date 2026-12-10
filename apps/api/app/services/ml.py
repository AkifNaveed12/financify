"""Business-month anomaly scoring (AI-ML.md §4). Unsupervised; output is an investigation signal.

- Unit of analysis: one business-month built from uploaded invoices/credit notes.
- Scoring only for months with enough documents (MIN_INVOICES); others are recorded as
  ineligible, never extrapolated.
- The model is trained offline on synthetic data (scripts/train_anomaly_model.py), never during
  an upload request.
"""
import json
import logging
from collections import defaultdict
from decimal import Decimal
from functools import lru_cache
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import models as m

log = logging.getLogger("app.ml")
FEATURE_SCHEMA_VERSION = "bm-features-1.0.0"
FEATURES = ["n_invoices", "n_credit_notes", "log_sales_total", "credit_ratio", "tax_ratio",
            "zero_rated_share", "unpaid_ratio", "top_customer_share", "max_invoice_share"]
MIN_INVOICES = 5
ARTIFACT_DIR = Path(__file__).resolve().parents[2] / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "iforest-v1.joblib"
META_PATH = ARTIFACT_DIR / "iforest-v1.json"


def month_features(invoices: list[dict], credits: list[dict]) -> dict[str, float]:
    """invoices: {total, subtotal, tax, outstanding, customer}; credits: {total}. Decimals in."""
    import math

    totals = [i["total"] for i in invoices if i["total"] is not None]
    sales = sum(totals, Decimal(0))
    sub = sum((i["subtotal"] for i in invoices if i["subtotal"] is not None), Decimal(0))
    tax = sum((i["tax"] or Decimal(0) for i in invoices if i["subtotal"] is not None),
              Decimal(0))
    out = sum((i["outstanding"] for i in invoices if i["outstanding"] is not None), Decimal(0))
    cred = sum((c["total"] for c in credits if c["total"] is not None), Decimal(0))
    by_cust: dict[str, Decimal] = defaultdict(Decimal)
    for i in invoices:
        if i["total"] is not None:
            by_cust[(i["customer"] or "?").strip().upper()] += i["total"]

    def ratio(a: Decimal, b: Decimal) -> float:
        return float(a / b) if b else 0.0

    return {
        "n_invoices": float(len(invoices)),
        "n_credit_notes": float(len(credits)),
        "log_sales_total": math.log1p(float(sales)),
        "credit_ratio": ratio(cred, sales),
        "tax_ratio": ratio(tax, sub),
        "zero_rated_share": (sum(1 for i in invoices if (i["tax"] or 0) == 0) / len(invoices)
                             if invoices else 0.0),
        "unpaid_ratio": ratio(out, sales),
        "top_customer_share": ratio(max(by_cust.values(), default=Decimal(0)), sales),
        "max_invoice_share": ratio(max(totals, default=Decimal(0)), sales),
    }


@lru_cache(maxsize=1)  # artifact is immutable for the life of the process
def _load():
    if not MODEL_PATH.exists():
        return None, None
    import joblib

    return joblib.load(MODEL_PATH), json.loads(META_PATH.read_text())


FEATURE_LABEL = {
    "n_invoices": "number of invoices", "n_credit_notes": "number of credit notes",
    "log_sales_total": "total sales", "credit_ratio": "credits as a share of sales",
    "tax_ratio": "tax as a share of sales", "zero_rated_share": "share of zero-tax invoices",
    "unpaid_ratio": "share left unpaid", "top_customer_share": "reliance on one customer",
    "max_invoice_share": "size of the largest invoice"}


def _unit(entity: str | None, d) -> str:
    return f"{entity} {d:%Y-%m}" if entity else f"{d:%Y-%m}"


def score_run(db: Session, run: m.AnalysisRun, biz: m.Business) -> dict:
    result = {"anomalies": 0, "model_run_ids": [], "limitations": [],
              "feature_schema_version": FEATURE_SCHEMA_VERSION}
    try:
        model, meta = _load()
    except Exception:  # incompatible/corrupt artifact must not fail the deterministic run
        log.exception("model_load_failed")
        model, meta = None, None
    if model is None:
        result["limitations"].append("Statistical anomaly scoring was not run: no trained "
                                     "model artifact is available on this server.")
        return result

    inv_rows = db.execute(select(m.Invoice.invoice_number, m.Invoice.issue_date, m.Invoice.total,
                                 m.Invoice.subtotal, m.Invoice.tax_total,
                                 m.Invoice.outstanding_reported, m.Invoice.customer_name,
                                 m.Invoice.raw_extraction["entity"].astext)
                          .where(m.Invoice.firm_id == biz.firm_id,
                                 m.Invoice.business_id == biz.id)).all()
    cn_rows = db.execute(select(m.CreditNote.credit_note_number, m.CreditNote.issue_date,
                                m.CreditNote.total,
                                m.CreditNote.raw_extraction["entity"].astext)
                         .where(m.CreditNote.firm_id == biz.firm_id,
                                m.CreditNote.business_id == biz.id)).all()
    months: dict[str, dict] = defaultdict(lambda: {"inv": {}, "cn": {}})
    undated = 0
    # one unit per business (entity) and month: several businesses in one file never mix
    for num, d, tot, sub, tax, outst, cust, ent in inv_rows:
        if d is None:
            undated += 1
            continue
        # same number from two sources (e.g. PDF + workbook) counts once
        months[_unit(ent, d)]["inv"].setdefault(num or id(d), dict(
            total=tot, subtotal=sub, tax=tax, outstanding=outst, customer=cust))
    for num, d, tot, ent in cn_rows:
        if d is not None:
            months[_unit(ent, d)]["cn"].setdefault(num or id(d), dict(total=tot))

    import numpy as np

    eligible, ineligible = [], []
    for month, v in sorted(months.items()):
        (eligible if len(v["inv"]) >= MIN_INVOICES else ineligible).append(month)
    mr = m.ModelRun(firm_id=biz.firm_id, analysis_run_id=run.id, model_name="isolation_forest",
                    model_version=meta["model_version"], artifact_uri=f"local:{MODEL_PATH.name}",
                    feature_schema_version=FEATURE_SCHEMA_VERSION,
                    training_dataset_version=meta["training_dataset_version"],
                    threshold=Decimal(str(meta["threshold"])),
                    score_type="isolation_forest_anomaly_score",
                    score_direction="higher_is_more_anomalous", parameters=meta["parameters"],
                    metrics=meta["synthetic_evaluation"],
                    run_metadata={"eligible_months": eligible, "ineligible_months": ineligible,
                                  "min_invoices_per_month": MIN_INVOICES,
                                  "undated_invoices_excluded": undated,
                                  "training_data": "synthetic"})
    db.add(mr)
    db.flush()
    result["model_run_ids"].append(str(mr.id))
    if ineligible:
        result["limitations"].append(
            f"{len(ineligible)} business-month(s) had fewer than {MIN_INVOICES} invoices and "
            "were not scored for statistical anomalies.")
    result["limitations"].append("The anomaly model was trained on synthetic data; its "
                                 "evaluation metrics are synthetic-only, not real-world.")
    if not eligible:
        return result

    X = np.array([[month_features(list(months[mo]["inv"].values()),
                                  list(months[mo]["cn"].values()))[f] for f in FEATURES]
                  for mo in eligible])
    scores = -model.decision_function(X)  # higher = more anomalous
    med, scale = np.array(meta["feature_median"]), np.array(meta["feature_iqr"])
    for mo, x, sc in zip(eligible, X, scores):
        if sc <= meta["threshold"]:
            continue
        z = (x - med) / np.where(scale == 0, 1, scale)
        top = sorted(zip(FEATURES, x, z), key=lambda t: -abs(t[2]))[:3]
        db.add(m.Finding(
            firm_id=biz.firm_id, business_id=biz.id, analysis_run_id=run.id,
            source_type="unsupervised_model", category="statistical_anomaly", severity="low",
            title=f"Unusual pattern in {mo}",
            summary=("This month's invoice pattern differs from the synthetic baseline the "
                     "model was trained on, mostly in "
                     + ", ".join(FEATURE_LABEL.get(f, f) for f, _, _ in top)
                     + ". This is an investigation signal, not evidence of an error or "
                     "non-compliance."),
            model_run_id=mr.id, fingerprint=f"ML:{mr.model_version}:{mo}",
            details={"month": mo, "anomaly_score": round(float(sc), 4),
                     "score_type": "isolation_forest_anomaly_score",
                     "threshold": meta["threshold"],
                     "features": {f: round(float(v), 4) for f, v in zip(FEATURES, x)},
                     "largest_deviations": [{"feature": f, "value": round(float(v), 4),
                                             "robust_z": round(float(zz), 2)}
                                            for f, v, zz in top]}))
        result["anomalies"] += 1
    return result
