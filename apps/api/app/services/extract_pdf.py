"""Text-PDF extraction (pdfplumber) + the adapter for the supplied invoice/credit-note layout.

Unrecognised layouts are NOT guessed: they become `unknown` documents marked needs_review.
"""
import io
import re

from app.services.canonical import Extraction, Line, PaymentLine, Record, parse_date, parse_decimal

AMT = r"PKR\s*([\d,]+\.\d{2})"
ROW = re.compile(
    r"^(?P<desc>.*?)\s*(?P<qty>[\d,]+\.\d+)\s+PKR\s*(?P<price>[\d,]+\.\d{2})\s+"
    r"(?P<disc>[^\d\sP]|PKR\s*[\d,]+\.\d{2}|[\d.]+%)\s+(?P<tax>[\d.]+)%\s+PKR\s*(?P<amt>[\d,]+\.\d{2})$")
PAY = re.compile(r"(\d{1,2} \w{3} \d{4})\s*\S\s*(.+?)\s*\(PKR\s*([\d,]+\.\d{2})\)")


def read_pdf_text(data: bytes, max_pages: int) -> tuple[list[str], int, list[str]]:
    import pdfplumber

    warnings: list[str] = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        n = len(pdf.pages)
        if n > max_pages:
            warnings.append(f"Only the first {max_pages} of {n} pages were read.")
        pages = [(p.extract_text() or "") for p in pdf.pages[:max_pages]]
    for i, t in enumerate(pages, 1):
        if not t.strip():
            warnings.append(f"Page {i} has no text layer (scanned image?); OCR is not supported.")
    return pages, n, warnings


DATE = r"\d{1,2} [A-Z][a-z]{2} \d{4}"
NUM = re.compile(r"\b((?:INV|CN|CRN|SI)-[\w-]+|[A-Z]{2,5}-\d[\w-]*)\s*$")
STATUS = re.compile(r"(PARTIALLY PAID|PARTIALLY SETTLED|PAID|POSTED|SENT|OVERDUE|DRAFT|VOID)\s*$")
CREDIT = re.compile(rf"((?:CN|CRN)-[\w-]+)\s*\S\s*({DATE})\s*\S\s*\(PKR\s*([\d,]+\.\d{{2}})\)")


def _first(pattern: str, text: str, flags=0) -> str | None:
    m = re.search(pattern, text, flags)
    return m.group(1).strip() if m else None


def _section(lines: list[str], title: str, stops: tuple[str, ...]) -> list[str]:
    try:
        i = next(k for k, ln in enumerate(lines) if ln.strip() == title)
    except StopIteration:
        return []
    out = []
    for ln in lines[i + 1:]:
        if ln.strip() in stops or ln.strip().startswith(stops):
            break
        out.append(ln.strip())
    return out


def parse_layout(pages: list[str], document_key: str) -> Extraction:
    """Adapter for the supplied 'Finanspiro' layout (two-column header, PKR amounts)."""
    text = "\n".join(pages)
    lines = [ln.rstrip() for ln in text.splitlines() if ln.strip()]
    head = [ln.strip().upper() for ln in lines[:4]]
    if "CREDIT NOTE" in head:
        kind, reason = "credit_note", "Title 'CREDIT NOTE' in the document header."
    elif "INVOICE" in head:
        kind, reason = "invoice", "Title 'INVOICE' in the document header."
    else:
        return Extraction("unknown", "needs_review", warnings=[
            "Layout not recognised; no fields were extracted. Manual review required."],
            classification_reason="No invoice or credit-note title in the header.")

    r = Record(kind=kind, document_key=document_key, source_page=1)
    try:
        i = next(k for k, ln in enumerate(lines) if ln.strip() == "INVOICE NUMBER")
        m = NUM.search(lines[i + 1])
        if m:
            r.number = m.group(1)
            r.supplier_name = lines[i + 1][:m.start()].strip() or None
    except StopIteration:
        pass
    for ln in lines[:10]:
        m = STATUS.search(ln.strip())
        if m and "TERRITORY" not in m.group(1):
            r.source_status = m.group(1).lower()
            break
    billed = text.find("BILLED TO")
    supplier_part, customer_part = (text[:billed], text[billed:]) if billed > 0 else (text, "")
    r.supplier_identifier = _first(r"NTN:\s*(\d+)", supplier_part)
    r.customer_identifier = _first(r"NTN:\s*(\d+)", customer_part)
    raw_dates = _first(rf"DATE OF ISSUE\s+DUE DATE\s*\n\s*({DATE}\s+{DATE})", text)
    if raw_dates:
        d = re.findall(DATE, raw_dates)
        r.issue_date, r.due_date = parse_date(d[0]), parse_date(d[1])
    cust = _first(r"BILLED TO\s*\n(.+)", text)
    r.customer_name = re.sub(r"\s+Invoice Total\s+PKR.*$", "", cust).strip() if cust else None
    r.currency = "PKR" if "PKR" in text else None
    r.reference = _first(r"Reference:\s*(.+)", text)

    def amount(pattern: str) -> tuple:
        raw = _first(pattern, text, re.MULTILINE)
        return parse_decimal(raw), raw

    r.subtotal, raw_sub = amount(r"^Subtotal\s+PKR\s*([\d,]+\.\d{2})")
    r.tax_total, raw_tax = amount(r"^Tax\s+PKR\s*([\d,]+\.\d{2})")
    r.discount_total, raw_disc = amount(r"^Discount\s+PKR\s*([\d,]+\.\d{2})")
    r.total, raw_total = amount(r"Invoice Total\s+PKR\s*([\d,]+\.\d{2})")
    r.amount_paid, raw_paid = amount(r"Amount Paid\s+PKR\s*([\d,]+\.\d{2})")
    bal = re.findall(r"PKR\s*\n?\s*([\d,]+\.\d{2})\s*\n\s*BALANCE DUE|"
                     r"BALANCE DUE\s+PKR\s*([\d,]+\.\d{2})", text)
    raw_bal = next((a or b for a, b in reversed(bal)), None)
    r.outstanding = parse_decimal(raw_bal)
    r.provenance = {
        "adapter": "finanspiro_pdf_v1",
        "raw": {"dates": raw_dates, "subtotal": raw_sub, "tax": raw_tax, "discount": raw_disc,
                "total": raw_total, "amount_paid": raw_paid, "balance_due": raw_bal},
        "mapping": {"line_amount_includes_tax": True,
                    "discount_placeholder_means": "no discount on the line (recorded as 0)"},
    }
    if kind == "credit_note":
        r.provenance["source_sign"] = "positive"
        r.related_invoice_number = _first(r"(?:Against|Original) Invoice[:\s#]+(\S+)", text,
                                          re.IGNORECASE)

    # line items: rows start with the description; wrapped text follows the row
    try:
        start = next(k for k, ln in enumerate(lines) if ln.startswith("DESCRIPTION"))
        end = next(k for k, ln in enumerate(lines) if ln.startswith("Subtotal"))
    except StopIteration:
        start = end = 0
        r.warnings.append("Line-item table not found.")
    orphan: list[str] = []
    for ln in lines[start + 1:end]:
        m = ROW.match(ln.strip())
        if not m:
            if r.lines:
                r.lines[-1].description = f"{r.lines[-1].description or ''} {ln.strip()}".strip()
            else:
                orphan.append(ln.strip())
            continue
        disc_raw = m["disc"]
        r.lines.append(Line(
            line_number=len(r.lines) + 1, description=(m["desc"] or "").strip() or None,
            quantity=parse_decimal(m["qty"]), unit_price=parse_decimal(m["price"]),
            discount_amount=parse_decimal(disc_raw) if "PKR" in disc_raw else (
                None if "%" in disc_raw else parse_decimal("0")),
            tax_rate=parse_decimal(m["tax"]), line_total=parse_decimal(m["amt"]),
            amount_includes_tax=True, source_page=1, raw={"row_text": ln.strip()}))
        if "%" in disc_raw:
            r.warnings.append(f"Line {len(r.lines)}: percentage discount '{disc_raw}' not "
                              "converted to an amount.")
    if orphan:
        r.warnings.append("Line-item text found that could not be parsed as a row.")

    for ln in _section(lines, "PAYMENTS RECEIVED", ("CREDITS APPLIED", "PKR", "BALANCE DUE",
                                                   "NOTES")):
        m = PAY.search(ln)
        if m and (amt := parse_decimal(m[3])) and amt > 0:
            r.payments.append(PaymentLine(parse_date(m[1]), amt, m[2].strip(), "PKR", m[0]))
    for m in CREDIT.finditer(text):
        r.credits_applied.append((m[1], parse_date(m[2]), parse_decimal(m[3])))

    for name in ("number", "issue_date", "total", "currency"):
        if getattr(r, name) is None:
            r.warnings.append(f"Required field '{name}' could not be extracted.")
    status = "completed_with_warnings" if r.warnings else "completed"
    return Extraction(kind, status, records=[r], warnings=list(r.warnings),
                      classification_reason=reason)


def extract_pdf(data: bytes, document_key: str, max_pages: int) -> Extraction:
    try:
        pages, n, warns = read_pdf_text(data, max_pages)
    except Exception:
        return Extraction("unknown", "failed",
                          warnings=["PDF could not be opened (malformed or encrypted)."])
    if not any(p.strip() for p in pages):
        return Extraction("unknown", "needs_review", page_count=n, warnings=warns,
                          classification_reason="No text layer; OCR not supported in MVP.")
    ex = parse_layout(pages, document_key)
    ex.page_count = n
    ex.warnings = warns + ex.warnings
    return ex
