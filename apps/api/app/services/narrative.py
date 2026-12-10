"""Plain-language report built only from persisted results (no LLM, no new arithmetic).

Every sentence is assembled from stored counts, findings and evidence, so the report is always
available, identical on every read, and safe to hand to the LLM as its only source of facts.
"""
from datetime import date
from decimal import Decimal

from app.db import models as m
from app.services.rules import CATALOG

NARRATIVE_VERSION = "narrative-1.0.0"

FAMILY = {"data_quality": "Data completeness", "arithmetic_mismatch": "Invoice arithmetic",
          "payment_reconciliation": "Payments and balances",
          "credit_note_reconciliation": "Credit notes", "duplicate_candidate": "Duplicates",
          "date_or_reference_issue": "Dates and references", "tax_pattern": "Tax patterns"}
SEVERITY_ORDER = {"high": 0, "medium": 1, "low": 2}
# Rule names describe the failure; the coverage table needs what was verified.
CHECK_LABEL = {
    "DQ_REQUIRED_001": "Required fields present",
    "ARITH_LINE_001": "Line amounts add up",
    "ARITH_SUBTOTAL_001": "Line items sum to subtotal",
    "ARITH_TAX_001": "Line tax sums to tax total",
    "ARITH_TOTAL_001": "Total equals subtotal + tax - discount",
    "PAY_PAID_001": "Payments sum to amount paid",
    "PAY_BALANCE_001": "Outstanding balance is correct",
    "PAY_OVER_001": "Payments do not exceed the total",
    "CN_LINK_001": "Credit notes linked to an invoice",
    "CN_APPLIED_001": "Credits shown on invoice are on file",
    "CN_EXCEED_001": "Credits do not exceed the invoice",
    "DUP_NUMBER_001": "No duplicate numbers",
    "DATE_ORDER_001": "Due date is after issue date",
    "DATE_PAYMENT_001": "Payment dates are plausible",
    "CUR_MISMATCH_001": "Currency is consistent",
    "TAX_INPUT_SPIKE_001": "Input tax in line with other periods",
    "TAX_INPUT_OUTPUT_001": "Input tax within output tax",
}
# Reasons meaning "this check does not apply here", not "data was missing".
NOT_APPLICABLE = {"No linked credit notes"}


def _date(v: str | None) -> str | None:
    if not v:
        return None
    d = date.fromisoformat(v[:10])
    return f"{d.day} {d:%b %Y}"


def _n(count: int, word: str, plural: str | None = None) -> str:
    return f"{count:,} {word if count == 1 else (plural or word + 's')}"


def _money(v: Decimal | None, ccy: str | None) -> str | None:
    return None if v is None else f"{ccy or ''} {v:,.2f}".strip()


def _where(ev: m.FindingEvidence | None, doc: m.Document | None) -> str | None:
    parts = [doc.original_filename] if doc else []
    if ev is not None:
        if ev.source_sheet and ev.source_sheet != "csv":
            parts.append(f"sheet '{ev.source_sheet}'")
        if ev.source_row:
            parts.append(f"row {ev.source_row}")
        if ev.source_page:
            parts.append(f"page {ev.source_page}")
    return ", ".join(parts) or None


ROLE = {"invoices": "invoices and credit notes", "invoice_lines": "invoice line items",
        "input_tax": "input tax by period"}


def _inputs(docs: list[m.Document]) -> tuple[list[dict], list[str]]:
    out, skipped = [], []
    for d in docs:
        meta = d.metadata_ or {}
        used = [s for s in meta.get("sheets", []) if s.get("role") not in ("ignored", "notes")]
        notes = [s["sheet"] for s in meta.get("sheets", []) if s.get("role") == "notes"]
        ignored = [s["sheet"] for s in meta.get("sheets", []) if s.get("role") == "ignored"]
        if used:
            detail = "; ".join(f"sheet '{s['sheet']}' read as "
                               f"{ROLE.get(s['role'], s['role'])} "
                               f"({_n(s.get('rows', 0), 'row')})" for s in used)
        elif d.processing_status == "completed":
            detail = f"read as {d.document_type.replace('_', ' ')}"
        else:
            detail = "could not be read automatically and needs manual review"
        if notes:
            detail += f"; treated as notes: {', '.join(repr(x) for x in notes)}"
        if ignored:
            detail += f"; not analysed: {', '.join(repr(x) for x in ignored)}"
            skipped += [f"{d.original_filename}: sheet '{x}'" for x in ignored]
        out.append({"filename": d.original_filename, "document_type": d.document_type,
                    "status": d.processing_status, "detail": detail})
    return out, skipped


def _checks(summary: dict) -> list[dict]:
    evals, reasons = summary.get("rule_evaluations", {}), summary.get("not_evaluated_reasons", {})
    rows = []
    for rid, rd in CATALOG.items():
        c = evals.get(rid, {})
        passed, failed = c.get("passed", 0), c.get("failed", 0)
        review, ne = c.get("needs_review", 0), c.get("not_evaluated", 0)
        why = [{"reason": r.rstrip("."), "count": n}
               for r, n in sorted(reasons.get(rid, {}).items(), key=lambda x: -x[1])
               if r.rstrip(".") not in NOT_APPLICABLE]
        ne -= sum(n for r, n in reasons.get(rid, {}).items() if r.rstrip(".") in NOT_APPLICABLE)
        if not (passed or failed or review or ne):
            continue
        outcome = ("issues" if failed or review else "not_run" if not passed
                   else "partial" if ne else "passed")
        rows.append({"rule_id": rid, "name": CHECK_LABEL.get(rid, rd.name),
                     "description": rd.description,
                     "family": FAMILY.get(rd.category, rd.category.replace("_", " ")),
                     "passed": passed, "failed": failed, "needs_review": review,
                     "not_evaluated": ne, "outcome": outcome, "not_run_reasons": why})
    return rows


def _issues(findings: list[m.Finding], evidence: dict, docs: dict) -> list[dict]:
    out = []
    for f in sorted(findings, key=lambda f: (f.source_type != "deterministic_rule",
                                              SEVERITY_ORDER.get(f.severity, 3))):
        ev = evidence.get(f.id)
        out.append({
            "finding_id": str(f.id), "severity": f.severity, "source_type": f.source_type,
            "category": f.category, "status": f.status, "title": f.title, "what": f.summary,
            "where": _where(ev, docs.get(f.document_id)),
            "expected": _money(f.expected_value, f.currency_code),
            "observed": _money(f.observed_value, f.currency_code),
            "difference": _money(f.difference, f.currency_code)})
    return out


def build(report: m.Report, run: m.AnalysisRun, docs: list[m.Document],
          findings: list[m.Finding], evidence: dict) -> dict:
    s = report.summary or {}
    inv, cn = s.get("invoices_found", 0), s.get("credit_notes_found", 0)
    period = s.get("period") or {}
    inputs, skipped = _inputs(docs)
    checks = _checks(s)
    issues = _issues(findings, evidence, {d.id: d for d in docs})
    rule_issues = [i for i in issues if i["source_type"] == "deterministic_rule"]
    signals = [i for i in issues if i["source_type"] != "deterministic_rule"]
    not_run = [c for c in checks if c["outcome"] in ("not_run", "partial")]

    if not docs:
        headline = "No document could be processed in this upload."
    elif rule_issues:
        headline = (f"{_n(len(rule_issues), 'issue')} "
                    f"{'needs' if len(rule_issues) == 1 else 'need'} review in "
                    f"{_n(inv, 'invoice')} and {_n(cn, 'credit note')}.")
    elif not_run and len(not_run) >= len(checks) / 2:
        headline = (f"No errors in the checks that could run, but {len(not_run)} of "
                    f"{len(checks)} checks could not run fully on this data.")
    else:
        headline = (f"All checks that could run passed for {_n(inv, 'invoice')} and "
                    f"{_n(cn, 'credit note')}.")

    overview = [f"We read {_n(len(docs), 'file')} and found {_n(inv, 'invoice')} and "
                f"{_n(cn, 'credit note')}"
                + (f", dated {_date(period['start_date'])} to {_date(period['end_date'])}."
                   if period.get("start_date") else ".")]
    ents, periods = s.get("entities") or [], s.get("tax_periods_found", 0)
    if len(ents) > 1:
        overview.append(f"The data covers {len(ents)} businesses ({', '.join(ents)}); each was "
                        "checked separately.")
    if periods:
        overview.append(f"{_n(periods, 'input tax period')} {'was' if periods == 1 else 'were'} "
                        "compared with the same business's other periods and its sales tax.")
    ran = [c for c in checks if c["outcome"] != "not_run"]
    if ran:
        overview.append(f"{len(ran)} of {len(checks)} checks ran; "
                        f"{sum(1 for c in ran if c['outcome'] == 'passed')} passed on every "
                        f"document they applied to.")
    if rule_issues:
        hi = sum(1 for i in rule_issues if i["severity"] == "high")
        overview.append(f"{_n(len(rule_issues), 'item')} to review "
                        f"{'was' if len(rule_issues) == 1 else 'were'} found by the checks"
                        + (f", {hi} of them high severity." if hi else "."))
    if signals:
        overview.append(f"{_n(len(signals), 'statistical signal')} also flagged unusual "
                        "patterns; these are prompts to look, not errors.")

    not_checked = []
    for c in not_run:
        why = "; ".join(f"{r['reason'].lower()} ({_n(r['count'], 'case')})"
                        for r in c["not_run_reasons"][:3]) or "required inputs were missing"
        not_checked.append(f"{c['name']}: not checked for {_n(c['not_evaluated'], 'document')} "
                           f"because {why}.")
    not_checked += [f"{x} was not analysed (not recognised as an invoice or credit-note "
                    "table)." for x in skipped]
    if s.get("rejected_files"):
        not_checked += [f"{r['filename']} was rejected: {r['message']}"
                        for r in s["rejected_files"]]

    steps = []
    if rule_issues:
        steps.append("Open each issue in this report, compare it with the source row or page "
                     "shown, and record a decision: accept, resolve, or dismiss with a reason.")
    if not_run:
        steps.append("To run the checks that were skipped, add the missing columns named "
                     "above (for example amount paid, balance due, due date or line items) "
                     "and upload again.")
    if skipped:
        steps.append("Review the sheets that were not analysed; they may hold purchase or "
                     "tax data that this version does not check yet.")
    if signals:
        steps.append("Treat statistical signals as low priority: check them only after the "
                     "calculation issues are cleared.")
    if not steps:
        steps.append("No action is needed from these checks. Keep the source documents with "
                     "this report for your records.")

    return {"version": NARRATIVE_VERSION, "headline": headline, "overview": overview,
            "inputs": inputs, "checks": checks, "issues": issues,
            "not_checked": not_checked, "next_steps": steps,
            "limitations": s.get("limitations", [])}
