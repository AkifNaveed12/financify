"""Canonical financial records produced by extraction adapters and consumed by rules.

Sign convention (documented contract): credit-note amounts are stored as positive magnitudes of
the reduction; the source sign is preserved in `provenance["source_sign"]`.
"""
import re
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

CENT = Decimal("0.01")
EXTRACTION_VERSION = "extract-1.0.0"
NORMALIZATION_VERSION = "normalize-1.0.0"


def q2(d: Decimal) -> Decimal:
    return d.quantize(CENT, rounding=ROUND_HALF_UP)


_NUM_CLEAN = re.compile(r"[,\s]|PKR|Rs\.?", re.IGNORECASE)


def parse_decimal(raw) -> Decimal | None:
    """Parse a source value into Decimal without passing through float. None/blank -> None."""
    if raw is None:
        return None
    if isinstance(raw, Decimal):
        return raw
    if isinstance(raw, bool):
        return None
    if isinstance(raw, int):
        return Decimal(raw)
    if isinstance(raw, float):
        if raw != raw:  # NaN from pandas = missing
            return None
        return Decimal(repr(raw))  # repr is the shortest round-trip text, not binary expansion
    s = _NUM_CLEAN.sub("", str(raw)).strip()
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    if s in ("", "-", "–", "—"):
        return None
    try:
        v = Decimal(s)
    except InvalidOperation:
        return None
    return -v if neg else v


_DATE_FORMATS = ("%d %b %Y", "%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d %B %Y", "%Y/%m/%d")


def parse_date(raw) -> date | None:
    if raw is None or raw == "":
        return None
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw
    if isinstance(raw, float) and raw != raw:
        return None
    s = str(raw).strip()
    for f in _DATE_FORMATS:
        try:
            return datetime.strptime(s, f).date()
        except ValueError:
            pass
    return None


@dataclass
class Line:
    line_number: int
    description: str | None = None
    quantity: Decimal | None = None
    unit_price: Decimal | None = None
    discount_amount: Decimal | None = None
    tax_rate: Decimal | None = None  # percent, e.g. 16.00; only when explicit in source
    net_amount: Decimal | None = None
    tax_amount: Decimal | None = None
    line_total: Decimal | None = None
    amount_includes_tax: bool | None = None  # adapter mapping decision; None = unknown
    source_page: int | None = None
    source_row: int | None = None
    raw: dict = field(default_factory=dict)


@dataclass
class PaymentLine:
    payment_date: date | None
    amount: Decimal
    method: str | None
    currency: str
    raw_text: str | None = None


@dataclass
class Record:
    """One invoice, credit note or tax-period row, from any source."""
    kind: str  # invoice | credit_note | tax_period
    document_key: str  # key of the source document within the upload
    number: str | None = None
    # source business/branch code when one file holds several (e.g. a business_id column)
    entity: str | None = None
    issue_date: date | None = None
    due_date: date | None = None
    supplier_name: str | None = None
    supplier_identifier: str | None = None
    customer_name: str | None = None
    customer_identifier: str | None = None
    currency: str | None = None
    subtotal: Decimal | None = None
    discount_total: Decimal | None = None
    tax_total: Decimal | None = None
    total: Decimal | None = None
    amount_paid: Decimal | None = None
    outstanding: Decimal | None = None
    reference: str | None = None
    related_invoice_number: str | None = None
    reason: str | None = None
    source_status: str | None = None
    lines: list[Line] = field(default_factory=list)
    payments: list[PaymentLine] = field(default_factory=list)
    # (credit-note number, date, amount) as printed on an invoice
    credits_applied: list[tuple] = field(default_factory=list)
    source_page: int | None = None
    source_sheet: str | None = None
    source_row: int | None = None
    warnings: list[str] = field(default_factory=list)
    provenance: dict = field(default_factory=dict)  # raw values + mapping decisions
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    # set during linking
    related_invoice_id: uuid.UUID | None = None


@dataclass
class Extraction:
    """Result of extracting one physical document."""
    document_type: str  # invoice | credit_note | spreadsheet | unknown
    status: str  # completed | completed_with_warnings | needs_review | failed
    records: list[Record] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    page_count: int | None = None
    classification_reason: str | None = None
    metadata: dict = field(default_factory=dict)
