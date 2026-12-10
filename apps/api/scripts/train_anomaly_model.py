"""Generate the synthetic business-month dataset and train the Isolation Forest baseline.

Run from apps/api:  python scripts/train_anomaly_model.py
Deterministic (fixed seed). Writes artifacts/iforest-v1.joblib + .json (not committed;
the Docker build runs this script).

Scenario families (labels are SYNTHETIC, never real audit outcomes):
  normal             - typical month for the business profile
  credit_spike       - credit notes 4-8x the normal ratio
  tax_ratio_drop     - tax/subtotal collapses (many zero-rated lines)
  concentration      - one customer dominates sales
  sales_spike        - sales jump 4-10x with few, large invoices
  unpaid_buildup     - most of the month remains unpaid
Split: by business (no business appears in both train and test) to avoid leakage.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.services.ml import ARTIFACT_DIR, FEATURES, META_PATH, MODEL_PATH

SEED = 42
DATASET_VERSION = "synthetic-bm-1.0.0"
MODEL_VERSION = "iforest-1.0.0"
FAMILIES = ["credit_spike", "tax_ratio_drop", "concentration", "sales_spike",
            "unpaid_buildup"]


def generate(rng: np.random.Generator, n_businesses=300, months=12, anomaly_rate=0.06):
    rows, labels, fams, groups = [], [], [], []
    for b in range(n_businesses):
        base_n = rng.integers(6, 40)
        base_avg = rng.lognormal(11, 0.8)  # PKR average invoice
        tax_rate = rng.choice([0.16, 0.18, 0.0, 0.16], p=[0.5, 0.2, 0.1, 0.2])
        zero_share = rng.uniform(0, 0.3) if tax_rate else rng.uniform(0.8, 1)
        credit_ratio = rng.uniform(0, 0.05)
        n_cust = max(2, int(base_n * rng.uniform(0.2, 0.8)))
        unpaid = rng.uniform(0.05, 0.4)
        for _ in range(months):
            fam = rng.choice(FAMILIES) if rng.random() < anomaly_rate else "normal"
            n = max(5, int(rng.poisson(base_n)))
            amts = rng.lognormal(np.log(base_avg), 0.6, n)
            cust_w = rng.dirichlet(np.ones(n_cust))
            zs, cr, up = zero_share, credit_ratio * rng.uniform(0.5, 1.5), unpaid
            if fam == "credit_spike":
                cr = max(0.15, credit_ratio * rng.uniform(4, 8))
            elif fam == "tax_ratio_drop":
                zs = rng.uniform(0.85, 1.0) if tax_rate else zs
            elif fam == "concentration":
                cust_w = np.r_[0.9, np.full(n_cust - 1, 0.1 / (n_cust - 1))]
            elif fam == "sales_spike":
                n = max(5, n // 3)
                amts = rng.lognormal(np.log(base_avg * rng.uniform(4, 10)), 0.4, n)
            elif fam == "unpaid_buildup":
                up = rng.uniform(0.85, 1.0)
            sales = amts.sum()
            cust_tot = np.bincount(rng.choice(n_cust, n, p=cust_w), weights=amts,
                                   minlength=n_cust)
            n_cn = rng.binomial(n, min(0.9, cr * 3))
            row = {"n_invoices": n, "n_credit_notes": n_cn, "log_sales_total": np.log1p(sales),
                   "credit_ratio": cr, "tax_ratio": tax_rate * (1 - zs),
                   "zero_rated_share": zs if tax_rate else 1.0,
                   "unpaid_ratio": min(1.0, up * rng.uniform(0.8, 1.2)),
                   "top_customer_share": cust_tot.max() / sales,
                   "max_invoice_share": amts.max() / sales}
            rows.append([row[f] for f in FEATURES])
            labels.append(int(fam != "normal"))
            fams.append(fam)
            groups.append(b)
    return np.array(rows), np.array(labels), np.array(fams), np.array(groups)


def main():
    import joblib
    from sklearn.ensemble import IsolationForest
    from sklearn.metrics import precision_recall_fscore_support

    rng = np.random.default_rng(SEED)
    X, y, fams, groups = generate(rng)
    biz = np.unique(groups)
    test_biz = set(np.random.default_rng(SEED + 1).choice(biz, size=len(biz) * 3 // 10,
                                                          replace=False))
    te = np.isin(groups, list(test_biz))
    params = {"n_estimators": 300, "contamination": 0.06, "random_state": SEED}
    model = IsolationForest(**params).fit(X[~te])
    thr = 0.0  # IsolationForest decision boundary: -decision_function > 0 => anomalous
    pred = (-model.decision_function(X[te]) > thr).astype(int)
    p, r, f1, _ = precision_recall_fscore_support(y[te], pred, average="binary",
                                                  zero_division=0)
    per_family = {fm: float(pred[fams[te] == fm].mean()) for fm in ["normal"] + FAMILIES}
    ARTIFACT_DIR.mkdir(exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    train = X[~te]
    q1, q3 = np.percentile(train, [25, 75], axis=0)
    meta = {"model_version": MODEL_VERSION, "training_dataset_version": DATASET_VERSION,
            "seed": SEED, "features": FEATURES, "parameters": params, "threshold": thr,
            "feature_median": np.median(train, axis=0).tolist(),
            "feature_iqr": (q3 - q1).tolist(),
            "synthetic_evaluation": {
                "note": "Measured on held-out SYNTHETIC businesses only (30%, split by "
                        "business). Not evidence of real-world accuracy.",
                "test_rows": int(te.sum()), "precision": round(float(p), 3),
                "recall": round(float(r), 3), "f1": round(float(f1), 3),
                "flag_rate_by_family": {k: round(v, 3) for k, v in per_family.items()}}}
    META_PATH.write_text(json.dumps(meta, indent=2))
    print(json.dumps(meta["synthetic_evaluation"], indent=2))


if __name__ == "__main__":
    main()
