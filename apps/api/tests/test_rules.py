from dataclasses import replace
from datetime import date
from decimal import Decimal as D

from app.services.canonical import Line, PaymentLine, Record, parse_date, parse_decimal, q2
from app.services.rules import (
    CATALOG,
    check_balance,
    check_credit_applied,
    check_credit_exceeds,
    check_currency,
    check_duplicates,
    check_lines,
    check_overpayment,
    check_paid,
    check_required,
    check_subtotal,
    check_tax,
    check_total,
    evaluate,
    link_credit_notes,
)


def inv(**kw) -> Record:
    base = dict(kind="invoice", document_key="d1", number="INV-1", issue_date=date(2026, 9, 1),
                due_date=date(2026, 10, 1), currency="PKR", subtotal=D("10000.00"),
                tax_total=D("1600.00"), total=D("11600.00"), amount_paid=D("0.00"),
                outstanding=D("11600.00"),
                lines=[Line(1, "x", D("2"), D("5000.00"), D("0"), D("16"),
                            line_total=D("11600.00"), amount_includes_tax=True)])
    base.update(kw)
    return Record(**base)


def cn(**kw) -> Record:
    base = dict(kind="credit_note", document_key="d2", number="CN-1", currency="PKR",
                issue_date=date(2026, 9, 5), subtotal=D("1000.00"), total=D("1000.00"))
    base.update(kw)
    return Record(**base)


# --- parsing ---------------------------------------------------------------
def test_parse_decimal_never_uses_binary_float_expansion():
    assert parse_decimal("PKR 1,234.50") == D("1234.50")
    assert parse_decimal(0.1) == D("0.1")
    assert parse_decimal("(4,950.00)") == D("-4950.00")
    assert parse_decimal("") is None and parse_decimal("–") is None
    assert parse_decimal(float("nan")) is None and parse_decimal("abc") is None


def test_parse_date_formats_and_missing():
    assert parse_date("09 Jul 2026") == date(2026, 7, 9)
    assert parse_date("2026-07-09") == date(2026, 7, 9)
    assert parse_date("not a date") is None and parse_date(None) is None


def test_rounding_half_up():
    assert q2(D("0.005")) == D("0.01") and q2(D("2.675")) == D("2.68")


# --- arithmetic ---------------------------------------------------------------
def test_clean_invoice_passes_every_arithmetic_rule():
    r = inv()
    assert {x.status for x in check_lines(r)} == {"passed"}
    assert check_subtotal(r).status == "passed"
    assert check_tax(r).status == "passed"
    assert check_total(r).status == "passed"


def test_total_mismatch_reports_expected_observed_difference():
    res = check_total(inv(total=D("12000.00")))
    assert res.status == "failed"
    assert (res.expected, res.observed, res.difference) == (D("11600.00"), D("12000.00"),
                                                            D("400.00"))
    assert res.rule.rule_id == "ARITH_TOTAL_001" and res.rule.version == "1.0.0"


def test_line_extension_mismatch_detected():
    bad = inv(lines=[Line(1, "x", D("3"), D("5000"), D("0"), D("16"), line_total=D("11600.00"),
                          amount_includes_tax=True)])
    [res] = check_lines(bad)
    assert res.status == "failed" and res.expected == D("17400.00")


def test_multiple_tax_rates_per_line():
    r = inv(subtotal=D("403750.00"), tax_total=D("61600.00"), total=D("465350.00"),
            lines=[Line(1, "a", D("1"), D("385000"), D("0"), D("16"), line_total=D("446600.00"),
                        amount_includes_tax=True),
                   Line(2, "b", D("1"), D("18750"), D("0"), D("0"), line_total=D("18750.00"),
                        amount_includes_tax=True)])
    assert check_tax(r).status == "passed" and check_total(r).status == "passed"


def test_missing_inputs_are_not_evaluated_never_pass_or_fail():
    r = inv(subtotal=None, tax_total=None, lines=[])
    assert check_subtotal(r).status == "not_evaluated"
    assert check_total(r).status == "not_evaluated"
    assert check_tax(r).status == "not_evaluated"
    unknown_tax = inv(lines=[Line(1, "x", D("1"), D("100"), line_total=D("116"),
                                  amount_includes_tax=None)])
    assert check_lines(unknown_tax)[0].status == "not_evaluated"


def test_zero_values_are_values_not_missing():
    r = inv(subtotal=D("0"), tax_total=D("0"), total=D("0"), lines=[])
    assert check_total(r).status == "passed"


def test_required_fields():
    res = check_required(inv(number=None, total=None))
    assert res.status == "failed" and "number" in res.summary and "total" in res.summary


# --- payments ---------------------------------------------------------------
def test_payment_sum_and_partial_payment_balance():
    r = inv(amount_paid=D("5000.00"), outstanding=D("6600.00"),
            payments=[PaymentLine(date(2026, 9, 10), D("5000.00"), "Bank", "PKR")])
    assert check_paid(r).status == "passed"
    assert check_balance(r, []).status == "passed"


def test_outstanding_balance_mismatch():
    res = check_balance(inv(amount_paid=D("5000.00"), outstanding=D("7000.00")), [])
    assert res.status == "failed" and res.expected == D("6600.00") and res.difference == D("400")


def test_listed_payments_differ_from_amount_paid():
    r = inv(amount_paid=D("4000.00"),
            payments=[PaymentLine(None, D("5000.00"), None, "PKR")])
    assert check_paid(r).status == "failed"


def test_overpayment():
    assert check_overpayment(inv(amount_paid=D("12000.00")), []).status == "failed"
    assert check_overpayment(inv(amount_paid=D("11600.00")), []).status == "passed"


# --- credit notes ---------------------------------------------------------------
def test_credit_note_linkage_by_reference_from_either_side():
    i, c = inv(), cn(related_invoice_number="inv-1")
    link_credit_notes([i, c])
    assert c.related_invoice_id == i.id
    i2, c2 = inv(credits_applied=[("CN-1", None, D("1000.00"))]), cn()
    link_credit_notes([i2, c2])
    assert c2.related_invoice_id == i2.id


def test_credit_note_never_linked_by_amount_guessing():
    i, c = inv(total=D("1000.00")), cn()
    link_credit_notes([i, c])
    assert c.related_invoice_id is None


def test_credit_reduces_expected_balance_and_cannot_exceed_total():
    c = cn()
    i = inv(outstanding=D("10600.00"))
    c.related_invoice_id = i.id
    assert check_balance(i, [c]).status == "passed"
    assert check_credit_exceeds(i, [cn(total=D("20000.00"))]).status == "failed"


def test_credit_applied_on_invoice_vs_credit_note_total():
    c = cn(number="CN-9", total=D("900.00"))
    i = inv(credits_applied=[("CN-9", None, D("1000.00"))], outstanding=D("10600.00"))
    [res] = check_credit_applied(i, [c])
    assert res.status == "failed" and res.difference == D("100.00")


def test_evaluate_flags_unlinked_credit_note_for_review():
    res = [x for x in evaluate([cn()]) if x.rule_id == "CN_LINK_001"]
    assert res[0].status == "needs_review"


# --- duplicates / currency / versions -------------------------------------------------
def test_duplicate_scope_is_number_plus_supplier_and_kind():
    a = inv(supplier_name="S1")
    b = replace(inv(supplier_name="S1"), document_key="d9")
    other_supplier = inv(supplier_name="S2")
    res = check_duplicates([a, b, other_supplier], [])
    assert len(res) == 1 and res[0].record is b and res[0].status == "needs_review"
    assert check_duplicates([inv(supplier_name="S1")], [("inv-1", "s1", "old.pdf")])


def test_currency_mismatch_is_flagged_not_converted():
    r = inv(payments=[PaymentLine(None, D("10"), None, "USD")])
    res = check_currency(r, [])
    assert res.status == "failed" and "not converted" in res.summary


def test_every_rule_has_stable_id_version_and_category():
    for rid, rd in CATALOG.items():
        assert rd.rule_id == rid and rd.version and rd.category and rd.severity in (
            "low", "medium", "high")
    fp = check_total(inv(total=D("1"))).fingerprint()
    assert fp.startswith("ARITH_TOTAL_001:1.0.0:")
