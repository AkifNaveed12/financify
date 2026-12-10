"""Versioned deterministic rules (AI-ML.md §3). Decimal only; missing inputs -> not_evaluated.

Tolerance policy (v1): values are quantized to 0.01 with ROUND_HALF_UP; any non-zero
difference after quantization fails. Line amounts are rounded per line before summing.
Severity is a review-priority label, never a legal or fraud verdict.
"""
from dataclasses import dataclass, field
from decimal import Decimal

from app.services.canonical import Record, q2

RULE_SET_VERSION = "ruleset-1.1.0"
# An input-tax claim this many times the median of the same business's other periods is a spike.
TAX_SPIKE_FACTOR = Decimal(2)
ZERO = Decimal(0)


@dataclass(frozen=True)
class RuleDef:
    rule_id: str
    version: str
    category: str
    severity: str
    name: str
    description: str


CATALOG: dict[str, RuleDef] = {r.rule_id: r for r in [
    RuleDef("DQ_REQUIRED_001", "1.0.0", "data_quality", "medium", "Required field missing",
            "Document number, issue date, currency and total are required to evaluate a "
            "document."),
    RuleDef("ARITH_LINE_001", "1.0.0", "arithmetic_mismatch", "medium",
            "Line amount does not match quantity x unit price",
            "Line amount = (qty x unit price - discount), plus tax at the stated line rate "
            "when the source states that line amounts include tax."),
    RuleDef("ARITH_SUBTOTAL_001", "1.0.0", "arithmetic_mismatch", "medium",
            "Line items do not sum to subtotal",
            "Sum of line net amounts (qty x unit price - discount) equals the subtotal."),
    RuleDef("ARITH_TAX_001", "1.0.0", "arithmetic_mismatch", "medium",
            "Line tax does not sum to tax total",
            "Sum of per-line tax (net x stated line rate) equals the document tax total. "
            "Evaluated only when every line states its rate."),
    RuleDef("ARITH_TOTAL_001", "1.0.0", "arithmetic_mismatch", "high",
            "Total does not equal subtotal + tax - discount",
            "Document total equals subtotal - discount total + tax total."),
    RuleDef("PAY_PAID_001", "1.0.0", "payment_reconciliation", "medium",
            "Listed payments do not sum to amount paid",
            "Sum of payments listed on the document equals the reported amount paid."),
    RuleDef("PAY_BALANCE_001", "1.0.0", "payment_reconciliation", "medium",
            "Outstanding balance mismatch",
            "Reported balance equals total - amount paid - credits. Credits are those printed "
            "on the invoice when present, otherwise linked credit-note totals."),
    RuleDef("PAY_OVER_001", "1.0.0", "payment_reconciliation", "medium",
            "Payments exceed invoice total",
            "Amount paid plus linked credits must not exceed the invoice total."),
    RuleDef("CN_LINK_001", "1.0.0", "credit_note_reconciliation", "low",
            "Credit note not linked to an invoice",
            "A credit note should reference an invoice present in the uploaded records."),
    RuleDef("CN_APPLIED_001", "1.0.0", "credit_note_reconciliation", "medium",
            "Credit applied differs from credit note total",
            "The credit amount printed on an invoice for a credit note equals that credit "
            "note's own total."),
    RuleDef("CN_EXCEED_001", "1.0.0", "credit_note_reconciliation", "high",
            "Credits exceed invoice total",
            "Total of credit notes linked to an invoice must not exceed the invoice total."),
    RuleDef("DUP_NUMBER_001", "1.0.0", "duplicate_candidate", "medium",
            "Document number appears more than once",
            "Same document number and supplier found in more than one source record for this "
            "business. A review candidate, not a confirmed duplicate."),
    RuleDef("DATE_ORDER_001", "1.0.0", "date_or_reference_issue", "low",
            "Due date before issue date", "Due date must not precede the issue date."),
    RuleDef("DATE_PAYMENT_001", "1.0.0", "date_or_reference_issue", "low",
            "Payment dated before invoice", "A listed payment precedes the invoice issue date."),
    RuleDef("CUR_MISMATCH_001", "1.0.0", "data_quality", "medium", "Currency mismatch",
            "Payments and linked credit notes must use the document currency."),
    RuleDef("TAX_INPUT_SPIKE_001", "1.0.0", "tax_pattern", "medium", "Input tax spike",
            "Input tax claimed for a period is more than twice the median of the same "
            "business's other periods in the upload (needs at least two other periods)."),
    RuleDef("TAX_INPUT_OUTPUT_001", "1.0.0", "tax_pattern", "medium",
            "Input tax exceeds output tax",
            "Input tax claimed for a period is higher than the output tax on that business's "
            "sales invoices in the same period, net of credit notes."),
]}


@dataclass
class Result:
    rule_id: str
    status: str  # passed | failed | not_evaluated | needs_review
    record: Record | None = None
    title: str | None = None
    summary: str | None = None
    expected: Decimal | None = None
    observed: Decimal | None = None
    inputs: dict = field(default_factory=dict)
    reason: str | None = None
    related: list[Record] = field(default_factory=list)

    @property
    def rule(self) -> RuleDef:
        return CATALOG[self.rule_id]

    @property
    def difference(self) -> Decimal | None:
        if self.expected is None or self.observed is None:
            return None
        return q2(self.observed - self.expected)

    def fingerprint(self) -> str:
        key = self.record.id if self.record else "-"
        extra = self.inputs.get("line_number", "")
        return f"{self.rule_id}:{self.rule.version}:{key}:{extra}"


def _amt(v) -> str:
    """Amount for prose: 2 decimals with thousands separators (stored values stay exact)."""
    return f"{q2(v):,.2f}"


def _s(v) -> str | None:
    return None if v is None else str(v)


def _label(r: Record) -> str:
    return f"{'Credit note' if r.kind == 'credit_note' else 'Invoice'} {r.number or '(no number)'}"


def _compare(rule_id: str, r: Record, expected: Decimal, observed: Decimal, inputs: dict,
             summary: str) -> Result:
    e, o = q2(expected), q2(observed)
    inputs = {k: _s(v) for k, v in inputs.items()}
    if e == o:
        return Result(rule_id, "passed", r, expected=e, observed=o, inputs=inputs)
    return Result(rule_id, "failed", r, title=f"{CATALOG[rule_id].name}: {_label(r)}",
                  summary=summary, expected=e, observed=o, inputs=inputs)


def _ne(rule_id: str, r: Record | None, reason: str) -> Result:
    return Result(rule_id, "not_evaluated", r, reason=reason)


def line_net(ln) -> Decimal | None:
    if ln.quantity is None or ln.unit_price is None:
        return None
    return q2(ln.quantity * ln.unit_price - (ln.discount_amount or ZERO))


def line_tax(ln) -> Decimal | None:
    net = line_net(ln) if ln.net_amount is None else ln.net_amount
    if net is None or ln.tax_rate is None:
        return None
    return q2(net * ln.tax_rate / Decimal(100))


def check_required(r: Record) -> Result:
    missing = [f for f in ("number", "issue_date", "currency", "total")
               if getattr(r, f) is None]
    if not missing:
        return Result("DQ_REQUIRED_001", "passed", r)
    return Result("DQ_REQUIRED_001", "failed", r,
                  title=f"Required field missing: {_label(r)}",
                  summary=f"Missing: {', '.join(missing)}. Checks that need these values were "
                          "not evaluated.", inputs={"missing_fields": ", ".join(missing)})


def check_lines(r: Record) -> list[Result]:
    out = []
    for ln in r.lines:
        net = line_net(ln)
        if net is None or ln.line_total is None:
            out.append(_ne("ARITH_LINE_001", r, f"Line {ln.line_number}: quantity, unit price "
                                                 "or amount missing."))
            continue
        if ln.amount_includes_tax is None:
            out.append(_ne("ARITH_LINE_001", r, f"Line {ln.line_number}: unknown whether the "
                                                 "amount includes tax."))
            continue
        expected = net
        if ln.amount_includes_tax:
            tax = line_tax(ln) if ln.tax_amount is None else ln.tax_amount
            if tax is None:
                out.append(_ne("ARITH_LINE_001", r, f"Line {ln.line_number}: tax rate not "
                                                     "stated."))
                continue
            expected = net + tax
        res = _compare("ARITH_LINE_001", r, expected, ln.line_total,
                       {"line_number": ln.line_number, "quantity": ln.quantity,
                        "unit_price": ln.unit_price, "discount": ln.discount_amount,
                        "tax_rate_pct": ln.tax_rate},
                       f"Line {ln.line_number} amount is {_amt(ln.line_total)} but quantity x "
                       f"unit price{' + stated tax' if ln.amount_includes_tax else ''} gives "
                       f"{_amt(expected)}.")
        res.inputs["line_number"] = str(ln.line_number)
        out.append(res)
    return out


def check_subtotal(r: Record) -> Result:
    if r.subtotal is None or not r.lines:
        return _ne("ARITH_SUBTOTAL_001", r, "Subtotal or line items missing.")
    nets = [ln.net_amount if ln.net_amount is not None else line_net(ln) for ln in r.lines]
    if any(n is None for n in nets):
        return _ne("ARITH_SUBTOTAL_001", r, "A line has no computable net amount.")
    s = sum(nets, ZERO)
    return _compare("ARITH_SUBTOTAL_001", r, s, r.subtotal, {"line_count": len(nets)},
                    f"Lines sum to {_amt(s)} but the subtotal is {_amt(r.subtotal)}.")


def check_tax(r: Record) -> Result:
    if not r.lines:
        return _ne("ARITH_TAX_001", r, "No line items.")
    taxes = [ln.tax_amount if ln.tax_amount is not None else line_tax(ln) for ln in r.lines]
    if any(t is None for t in taxes):
        return _ne("ARITH_TAX_001", r, "Not every line states its tax rate.")
    s = sum(taxes, ZERO)
    if r.tax_total is None:
        if s == ZERO:
            return Result("ARITH_TAX_001", "passed", r, expected=ZERO, observed=None)
        return _ne("ARITH_TAX_001", r, "Tax total not stated on the document.")
    return _compare("ARITH_TAX_001", r, s, r.tax_total, {"line_count": len(taxes)},
                    f"Line tax sums to {_amt(s)} but the tax total is {_amt(r.tax_total)}.")


def check_total(r: Record) -> Result:
    if r.total is None or r.subtotal is None:
        return _ne("ARITH_TOTAL_001", r, "Total or subtotal missing.")
    tax = r.tax_total
    if tax is None:
        # Zero-rated documents omit the tax row; only treat as 0 if all lines say 0%.
        if r.lines and all(ln.tax_rate is not None and ln.tax_rate == 0 for ln in r.lines):
            tax = ZERO
        else:
            return _ne("ARITH_TOTAL_001", r, "Tax total not stated.")
    disc = r.discount_total or ZERO
    exp = r.subtotal - disc + tax
    return _compare("ARITH_TOTAL_001", r, exp, r.total,
                    {"subtotal": r.subtotal, "discount_total": r.discount_total,
                     "tax_total": tax},
                    f"Subtotal {_amt(r.subtotal)} - discount {_amt(disc)} + tax {_amt(tax)} = "
                    f"{_amt(exp)}, but the total is {_amt(r.total)}.")


def check_paid(r: Record) -> Result:
    if r.amount_paid is None:
        return _ne("PAY_PAID_001", r, "Amount paid not stated.")
    if not r.payments and r.amount_paid != ZERO:
        return _ne("PAY_PAID_001", r, "Individual payments not listed.")
    s = sum((p.amount for p in r.payments), ZERO)
    return _compare("PAY_PAID_001", r, s, r.amount_paid, {"payment_count": len(r.payments)},
                    f"Listed payments sum to {_amt(s)} but amount paid is {_amt(r.amount_paid)}.")


def check_balance(r: Record, credits: list[Record]) -> Result:
    if r.total is None or r.outstanding is None:
        return _ne("PAY_BALANCE_001", r, "Total or reported balance missing.")
    paid = r.amount_paid
    if paid is None:
        if r.payments:
            paid = sum((p.amount for p in r.payments), ZERO)
        else:
            return _ne("PAY_BALANCE_001", r, "Amount paid not stated.")
    if r.credits_applied:
        if any(a is None for _, _, a in r.credits_applied):
            return _ne("PAY_BALANCE_001", r, "A printed credit amount could not be read.")
        cred, basis = sum((a for _, _, a in r.credits_applied), ZERO), "credits_printed_on_invoice"
    elif any(c.total is None for c in credits):
        return _ne("PAY_BALANCE_001", r, "A linked credit note has no total.")
    else:
        cred, basis = sum((c.total for c in credits), ZERO), "linked_credit_note_totals"
    exp = r.total - paid - cred
    res = _compare("PAY_BALANCE_001", r, exp, r.outstanding,
                   {"total": r.total, "amount_paid": paid, "credits": cred,
                    "credit_basis": basis, "linked_credit_notes": len(credits)},
                   f"Total {_amt(r.total)} - paid {_amt(paid)} - credits {_amt(cred)} = "
                   f"{_amt(exp)}, but the reported balance is {_amt(r.outstanding)}.")
    res.related = credits
    return res


def check_overpayment(r: Record, credits: list[Record]) -> Result:
    if r.total is None or r.amount_paid is None or any(c.total is None for c in credits):
        return _ne("PAY_OVER_001", r, "Total, amount paid or credit totals missing.")
    stated = [a for _, _, a in r.credits_applied if a is not None]
    applied = r.amount_paid + (sum(stated, ZERO) if r.credits_applied
                               else sum((c.total for c in credits), ZERO))
    if applied <= r.total:
        return Result("PAY_OVER_001", "passed", r)
    return Result("PAY_OVER_001", "failed", r, title=f"Payments exceed total: {_label(r)}",
                  summary=f"Paid {_amt(r.amount_paid)} plus linked credits exceed the total "
                          f"{_amt(r.total)}.", expected=q2(r.total), observed=q2(applied),
                  inputs={"amount_paid": str(r.amount_paid)}, related=credits)


def check_credit_link(c: Record) -> Result:
    if c.related_invoice_id:
        return Result("CN_LINK_001", "passed", c)
    ref = c.related_invoice_number
    return Result("CN_LINK_001", "needs_review", c, title=f"Unlinked credit note: {_label(c)}",
                  summary=(f"References invoice {ref}, which is not in the uploaded records."
                           if ref else "The credit note does not reference an invoice."),
                  inputs={"related_invoice_reference": ref})


def check_credit_exceeds(inv: Record, credits: list[Record]) -> Result:
    if not credits:
        return _ne("CN_EXCEED_001", inv, "No linked credit notes.")
    if inv.total is None or any(c.total is None for c in credits):
        return _ne("CN_EXCEED_001", inv, "Invoice or credit total missing.")
    s = sum((c.total for c in credits), ZERO)
    if s <= inv.total:
        return Result("CN_EXCEED_001", "passed", inv)
    return Result("CN_EXCEED_001", "failed", inv, title=f"Credits exceed total: {_label(inv)}",
                  summary=f"Linked credit notes total {_amt(s)}, more than the invoice total "
                          f"{_amt(inv.total)}.", expected=q2(inv.total), observed=q2(s),
                  related=credits)


def check_dates(r: Record) -> list[Result]:
    out = []
    if r.issue_date and r.due_date:
        out.append(Result("DATE_ORDER_001", "passed", r) if r.due_date >= r.issue_date else
                   Result("DATE_ORDER_001", "failed", r, title=f"Due before issue: {_label(r)}",
                          summary=f"Due date {r.due_date} precedes issue date {r.issue_date}.",
                          inputs={"issue_date": str(r.issue_date),
                                  "due_date": str(r.due_date)}))
    else:
        out.append(_ne("DATE_ORDER_001", r, "Issue or due date missing."))
    for p in r.payments:
        if r.issue_date and p.payment_date and p.payment_date < r.issue_date:
            out.append(Result("DATE_PAYMENT_001", "failed", r,
                              title=f"Payment before invoice date: {_label(r)}",
                              summary=f"Payment dated {p.payment_date} precedes issue date "
                                      f"{r.issue_date}.",
                              inputs={"payment_date": str(p.payment_date),
                                      "line_number": str(p.payment_date)}))
    return out


def check_currency(r: Record, credits: list[Record]) -> Result:
    if r.currency is None:
        return _ne("CUR_MISMATCH_001", r, "Document currency missing.")
    others = {p.currency for p in r.payments} | {c.currency for c in credits if c.currency}
    bad = sorted(o for o in others if o != r.currency)
    if not bad:
        return Result("CUR_MISMATCH_001", "passed", r)
    return Result("CUR_MISMATCH_001", "failed", r, title=f"Currency mismatch: {_label(r)}",
                  summary=f"Document is in {r.currency} but related items use "
                          f"{', '.join(bad)}. Amounts were not converted.",
                  inputs={"document_currency": r.currency, "other": ", ".join(bad)})


def _key(number: str | None, entity: str | None = None) -> tuple | None:
    """Document numbers are unique per business: (entity, number)."""
    return ((entity or "").strip().upper(), number.strip().upper()) if number else None


def link_credit_notes(records: list[Record], known_invoices: dict[str, Record] | None = None):
    """Link credit notes to invoices by explicit reference only (no amount/date guessing)."""
    invoices = {**(known_invoices or {})}
    for r in records:
        if r.kind == "invoice" and _key(r.number):
            invoices.setdefault(_key(r.number, r.entity), r)
    for c in records:
        if c.kind == "credit_note" and c.related_invoice_number:
            inv = invoices.get(_key(c.related_invoice_number, c.entity))
            if inv is not None and (inv.currency == c.currency or not inv.currency):
                c.related_invoice_id = inv.id
    credit_by_no = {_key(c.number, c.entity): c for c in records
                    if c.kind == "credit_note" and c.number}
    for inv in records:
        for cn_no, _, _ in (inv.credits_applied if inv.kind == "invoice" else []):
            c = credit_by_no.get(_key(cn_no, inv.entity))
            if c is not None and c.related_invoice_id is None:
                c.related_invoice_id = inv.id
                c.related_invoice_number = c.related_invoice_number or inv.number


def check_credit_applied(inv: Record, credits: list[Record]) -> list[Result]:
    out = []
    by_no = {_key(c.number, c.entity): c for c in credits}
    for cn_no, _, amt in inv.credits_applied:
        c = by_no.get(_key(cn_no, inv.entity))
        if c is None or c.total is None or amt is None:
            out.append(_ne("CN_APPLIED_001", inv, f"Credit note {cn_no} not in the uploaded "
                                                   "records or amount missing."))
            continue
        res = _compare("CN_APPLIED_001", inv, c.total, amt,
                       {"credit_note": cn_no, "line_number": cn_no},
                       f"Invoice shows credit {_amt(amt)} from {cn_no}, but that credit note "
                       f"totals {_amt(c.total)}.")
        res.related = [c]
        out.append(res)
    return out


def check_duplicates(records: list[Record], prior: list[tuple]) -> list[Result]:
    """prior: (number, supplier, source_label, entity) already stored for this business."""
    seen: dict[tuple, list] = {}
    for num, sup, label, *ent in prior:
        seen.setdefault((_key(num, ent[0] if ent else None), (sup or "").strip().upper(),
                         "invoice"), []).append(label)
    out = []
    for r in records:
        if not _key(r.number):
            continue
        k = (_key(r.number, r.entity), (r.supplier_name or "").strip().upper(), r.kind)
        if k in seen:
            out.append(Result("DUP_NUMBER_001", "needs_review", r,
                              title=f"Possible duplicate: {_label(r)}",
                              summary=f"{_label(r)} also appears in {len(seen[k])} other "
                                      "source record(s) for this business. Confirm whether "
                                      "these are the same document from different sources.",
                              inputs={"other_sources": "; ".join(map(str, seen[k][:5]))}))
        seen.setdefault(k, []).append(r.source_sheet and
                                      f"{r.source_sheet} row {r.source_row}" or r.document_key)
    return out


def evaluate(records: list[Record], prior_numbers: list[tuple[str, str | None, str]] = ()
             ) -> list[Result]:
    by_id = {r.id: r for r in records}
    credits_for: dict = {}
    for c in records:
        if c.kind == "credit_note" and c.related_invoice_id in by_id:
            credits_for.setdefault(c.related_invoice_id, []).append(c)
    results: list[Result] = []
    tax_rows = [r for r in records if r.kind == "tax_period"]
    records = [r for r in records if r.kind != "tax_period"]
    for r in records:
        results.append(check_required(r))
        results += check_lines(r)
        results += [check_subtotal(r), check_tax(r), check_total(r)]
        results += check_dates(r)
        if r.kind == "invoice":
            cr = credits_for.get(r.id, [])
            results += [check_paid(r), check_balance(r, cr), check_overpayment(r, cr),
                        check_credit_exceeds(r, cr), check_currency(r, cr)]
            results += check_credit_applied(r, cr)
        else:
            results.append(check_credit_link(r))
    results += check_duplicates(records, list(prior_numbers))
    results += check_tax_periods(tax_rows, records)
    return results


def _median(vals: list[Decimal]) -> Decimal:
    v = sorted(vals)
    mid = len(v) // 2
    return v[mid] if len(v) % 2 else (v[mid - 1] + v[mid]) / 2


def _period_label(t: Record) -> str:
    return f"{t.entity + ' ' if t.entity else ''}{t.number}"


def check_tax_periods(tax_rows: list[Record], records: list[Record]) -> list[Result]:
    """Period-level input tax checks, per business (entity). Deterministic thresholds.

    Outcomes are review prompts (needs_review), not errors: a high claim can be legitimate.
    """
    out: list[Result] = []
    by_entity: dict = {}
    for t in tax_rows:
        by_entity.setdefault(t.entity, []).append(t)
    output_tax: dict = {}
    has_sales: set = set()
    for r in records:
        if r.issue_date is None or r.tax_total is None:
            continue
        k = (r.entity, f"{r.issue_date:%Y-%m}")
        sign = 1 if r.kind == "invoice" else -1
        output_tax[k] = output_tax.get(k, ZERO) + sign * r.tax_total
        if r.kind == "invoice":
            has_sales.add(k)
    for rows in by_entity.values():
        for t in rows:
            label = _period_label(t)
            others = [o.tax_total for o in rows if o is not t]
            if len(others) < 2:
                out.append(_ne("TAX_INPUT_SPIKE_001", t, "Fewer than two other periods to "
                                                         "compare with."))
            else:
                med = q2(_median(others))
                inputs = {"input_tax": _s(t.tax_total), "median_other_periods": _s(med),
                          "factor": _s(TAX_SPIKE_FACTOR)}
                if med > ZERO and t.tax_total > med * TAX_SPIKE_FACTOR:
                    out.append(Result(
                        "TAX_INPUT_SPIKE_001", "needs_review", t,
                        title=f"Input tax spike: {label}",
                        summary=(f"Input tax claimed for {label} is {_amt(t.tax_total)}, "
                                 f"more than {TAX_SPIKE_FACTOR} times the median {_amt(med)} "
                                 f"of the other {len(others)} periods. Check the purchase "
                                 "invoices behind this claim."),
                        expected=med, observed=q2(t.tax_total), inputs=inputs))
                else:
                    out.append(Result("TAX_INPUT_SPIKE_001", "passed", t, inputs=inputs))
            k = (t.entity, t.number)
            if k not in has_sales:
                out.append(_ne("TAX_INPUT_OUTPUT_001", t, "No sales invoices with tax for this "
                                                          "business and period."))
                continue
            otax = q2(output_tax[k])
            inputs = {"input_tax": _s(t.tax_total), "output_tax": _s(otax)}
            if t.tax_total > otax:
                out.append(Result(
                    "TAX_INPUT_OUTPUT_001", "needs_review", t,
                    title=f"Input tax exceeds output tax: {label}",
                    summary=(f"Input tax claimed for {label} is {_amt(t.tax_total)}, but output "
                             f"tax on that period's sales invoices (net of credit notes) is "
                             f"{_amt(otax)}. Confirm the purchases and whether a carry-forward or "
                             "refund position is expected."),
                    expected=otax, observed=q2(t.tax_total), inputs=inputs))
            else:
                out.append(Result("TAX_INPUT_OUTPUT_001", "passed", t, inputs=inputs))
    return out
