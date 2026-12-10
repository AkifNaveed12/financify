"""Benchmark: the synthetic demo workbook ships its own expected cases ("Test cases" sheet).

Every case listed there must come out as the workbook says, and nothing else may be flagged
(no false positives). The planted input-tax spike on the "Monthly input tax" sheet must be
found by both tax checks.
"""
import io
from pathlib import Path

import pandas as pd

from app.services.extract_tabular import extract_tabular
from app.services.rules import evaluate, link_credit_notes

WB = Path(__file__).parent / "fixtures" / "synthetic-invoice-demo.xlsx"
FLAG = ("failed", "needs_review")


def _run():
    data = WB.read_bytes()
    ex = extract_tabular(data, WB.name, "doc", 20000, "PKR")
    link_credit_notes(ex.records)
    return ex, evaluate(ex.records)


def _expected_cases() -> list[dict]:
    sheet = pd.read_excel(io.BytesIO(WB.read_bytes()), sheet_name="Test cases", header=None)
    rows = sheet.fillna("").values.tolist()
    hdr = next(i for i, r in enumerate(rows) if "business_id" in [str(c) for c in r])
    cols = [str(c) for c in rows[hdr]]
    return [dict(zip(cols, r)) for r in rows[hdr + 1:] if any(str(c) for c in r)]


def test_workbook_is_fully_read():
    ex, _ = _run()
    roles = {m["sheet"]: m["role"] for m in ex.metadata["sheets"]}
    assert roles == {"Readme": "notes", "Sales invoices": "invoices",
                     "Monthly input tax": "input_tax", "Test cases": "notes"}
    assert {r.entity for r in ex.records} == {"DEMO-01", "DEMO-02", "DEMO-03"}
    assert sum(r.kind == "tax_period" for r in ex.records) == 9
    assert not ex.warnings


def test_listed_cases_match_the_workbook():
    _, results = _run()
    flagged = {r.record.number for r in results if r.status in FLAG and r.record}
    cases = _expected_cases()
    assert len(cases) == 5
    for c in cases:
        doc = c["document_or_period"]
        # "does not match" is an error; "unusual" is a review prompt; the rest must stay quiet
        should_flag = any(w in c["case"].lower() for w in ("does not match", "unusual"))
        assert (doc in flagged) == should_flag, f"{doc}: {c['case']}"
    total = next(r for r in results if r.rule_id == "ARITH_TOTAL_001" and r.status == "failed")
    assert (total.record.number, str(total.difference)) == ("INV-0019", "500.00")
    assert all(r.status == "passed" for r in results if r.rule_id == "CN_LINK_001")


def test_planted_input_tax_spike_and_no_false_positives():
    _, results = _run()
    flagged = sorted((r.rule_id, r.record.entity, r.record.number)
                     for r in results if r.status in FLAG)
    assert flagged == [("ARITH_TOTAL_001", "DEMO-02", "INV-0019"),
                       ("TAX_INPUT_OUTPUT_001", "DEMO-03", "2026-09"),
                       ("TAX_INPUT_SPIKE_001", "DEMO-03", "2026-09")]
    spike = next(r for r in results if r.rule_id == "TAX_INPUT_SPIKE_001" and r.status in FLAG)
    assert spike.status == "needs_review"  # the workbook: "Review, not a finding"
    assert (str(spike.observed), str(spike.expected)) == ("12540.00", "3710.00")
