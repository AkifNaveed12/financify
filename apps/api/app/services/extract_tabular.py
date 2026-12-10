"""Excel/CSV extraction with header detection and a configurable column mapping.

Every data row becomes a Record or an explicit warning; nothing is dropped silently.
"""
import io
import re

from app.services.canonical import Extraction, Line, Record, parse_date, parse_decimal

# canonical field -> accepted header aliases (lower-case, normalised). Extend here, not in code.
HEADER_ALIASES: dict[str, tuple[str, ...]] = {
    "number": ("invoice #", "invoice number", "invoice no", "invoice_no", "document_id",
               "document id", "number"),
    "doc_type": ("type", "document_type", "document type"),
    "issue_date": ("date", "issued_at", "issue date", "invoice date", "date of issue"),
    "due_date": ("due date", "due_date"),
    "customer_name": ("customer", "customer_name", "customer name", "billed to"),
    "customer_identifier": ("customer_ntn", "customer ntn"),
    "supplier_name": ("supplier", "supplier_name", "seller"),
    "status": ("status",),
    "subtotal": ("net_pkr", "subtotal", "net", "net amount"),
    "tax_total": ("tax_pkr", "tax", "tax amount", "sales tax"),
    "total": ("total", "total_pkr", "invoice total", "amount"),
    "outstanding": ("balance due", "balance_due_pkr", "balance", "outstanding"),
    "amount_paid": ("amount paid", "paid", "amount_paid_pkr"),
    "related_invoice_number": ("original_document_id", "original invoice", "against invoice"),
    "reason": ("reason",),
    "currency": ("currency", "currency_code"),
}
LINE_ALIASES: dict[str, tuple[str, ...]] = {
    "number": ("document_id", "invoice #", "invoice number"),
    "line_number": ("line_no", "line", "line number"),
    "description": ("description", "item"),
    "quantity": ("quantity", "qty"),
    "unit_price": ("unit_price_pkr", "unit price", "rate"),
    "tax_rate": ("tax_rate_pct", "tax rate", "tax %"),
    "net_amount": ("net_pkr", "net"),
    "tax_amount": ("tax_pkr", "tax"),
    "line_total": ("total_pkr", "total", "amount"),
}
INVOICE_TYPES = {"sale", "sale invoice", "invoice", "sales invoice", "tax invoice"}
CREDIT_TYPES = {"credit_note", "credit note", "cn", "sale return"}


def _norm(h) -> str:
    return re.sub(r"\s+", " ", str(h or "")).strip().lower()


def _map_header(row: list, aliases: dict) -> dict[str, int]:
    found: dict[str, int] = {}
    for i, h in enumerate(row):
        n = _norm(h)
        for field, names in aliases.items():
            if n in names and field not in found:
                found[field] = i
    return found


def _detect_header(rows: list[list], aliases: dict, scan: int = 10) -> tuple[int, dict] | None:
    best = None
    for i, row in enumerate(rows[:scan]):
        m = _map_header(row, aliases)
        if len(m) >= 3 and (best is None or len(m) > len(best[1])):
            best = (i, m)
    return best


def _cell(row: list, idx: int | None):
    if idx is None or idx >= len(row):
        return None
    v = row[idx]
    if isinstance(v, str):
        v = v.strip()
        return v or None
    if v is None or (isinstance(v, float) and v != v):
        return None
    return v


def _currency_from_headers(header: list) -> str | None:
    return "PKR" if any(_norm(h).endswith("_pkr") for h in header) else None


def _read_sheets(data: bytes, filename: str, max_rows: int) -> list[tuple[str, list[list]]]:
    import pandas as pd

    if filename.lower().endswith(".csv"):
        df = pd.read_csv(io.BytesIO(data), header=None, dtype=object, nrows=max_rows,
                         keep_default_na=False, encoding_errors="replace")
        return [("csv", df.values.tolist())]
    sheets = pd.read_excel(io.BytesIO(data), sheet_name=None, header=None, dtype=object,
                           nrows=max_rows, engine="openpyxl")
    return [(name, df.values.tolist()) for name, df in sheets.items()]


def extract_tabular(data: bytes, filename: str, document_key: str, max_rows: int,
                    default_currency: str) -> Extraction:
    try:
        sheets = _read_sheets(data, filename, max_rows)
    except Exception:
        return Extraction("unknown", "failed", warnings=["Workbook could not be read."])

    ex = Extraction("spreadsheet", "completed", classification_reason="Tabular source file.",
                    metadata={"sheets": []})
    records: dict[str, Record] = {}
    line_sheets: list[tuple[str, int, dict, list[list]]] = []
    for name, rows in sheets:
        meta = {"sheet": name, "rows": len(rows), "columns": max((len(r) for r in rows),
                                                                  default=0)}
        ex.metadata["sheets"].append(meta)
        lh = _detect_header(rows, LINE_ALIASES)
        hh = _detect_header(rows, HEADER_ALIASES)
        if lh and "line_number" in lh[1] and "description" in lh[1]:
            line_sheets.append((name, lh[0], lh[1], rows))
            meta["role"] = "invoice_lines"
            continue
        if not hh or "number" not in hh[1]:
            meta["role"] = "ignored"
            ex.warnings.append(f"Sheet '{name}': no invoice header row recognised; not used.")
            continue
        meta["role"] = "invoices"
        hdr_idx, cols = hh
        header = rows[hdr_idx]
        meta["header_row"] = hdr_idx + 1
        meta["mapping"] = {f: str(header[i]) for f, i in cols.items()}
        sheet_ccy = _currency_from_headers(header)
        for ri, row in enumerate(rows[hdr_idx + 1:], start=hdr_idx + 2):  # 1-based Excel row
            if all(_cell(row, i) is None for i in range(len(row))):
                continue  # blank row
            number = _cell(row, cols.get("number"))
            if number is None:
                ex.warnings.append(f"Sheet '{name}' row {ri}: no document number "
                                   f"(summary/total row?) - not imported.")
                continue
            number = str(number)
            t = _norm(_cell(row, cols.get("doc_type")))
            if t in CREDIT_TYPES or (not t and number.upper().startswith("CN-")):
                kind = "credit_note"
            elif t in INVOICE_TYPES or (not t and number.upper().startswith("INV")):
                kind = "invoice"
            else:
                ex.warnings.append(f"Sheet '{name}' row {ri}: unknown document type "
                                   f"'{t}' - not imported.")
                continue
            raw = {f: (str(_cell(row, i)) if _cell(row, i) is not None else None)
                   for f, i in cols.items()}
            r = Record(kind=kind, document_key=document_key, number=number,
                       source_sheet=name, source_row=ri)
            r.issue_date = parse_date(_cell(row, cols.get("issue_date")))
            r.due_date = parse_date(_cell(row, cols.get("due_date")))
            r.customer_name = _cell(row, cols.get("customer_name"))
            r.customer_identifier = (str(_cell(row, cols.get("customer_identifier")))
                                     if _cell(row, cols.get("customer_identifier")) else None)
            r.supplier_name = _cell(row, cols.get("supplier_name"))
            r.source_status = (_norm(_cell(row, cols.get("status"))) or None)
            for f in ("subtotal", "tax_total", "total", "outstanding", "amount_paid"):
                setattr(r, f, parse_decimal(_cell(row, cols.get(f))))
                if raw.get(f) and getattr(r, f) is None:
                    r.warnings.append(f"Field '{f}' has an invalid number '{raw[f]}'.")
            r.related_invoice_number = _cell(row, cols.get("related_invoice_number"))
            r.reason = _cell(row, cols.get("reason"))
            ccy = _cell(row, cols.get("currency")) or sheet_ccy
            mapping = {"currency_source": "column" if _cell(row, cols.get("currency")) else (
                "header_suffix_pkr" if sheet_ccy else "business_profile_default")}
            r.currency = ccy or default_currency
            if mapping["currency_source"] == "business_profile_default":
                r.warnings.append("Currency not stated in source; business default "
                                  f"{default_currency} applied.")
            if kind == "credit_note":
                sign = "negative" if (r.total is not None and r.total < 0) else "positive"
                for f in ("subtotal", "tax_total", "total"):
                    v = getattr(r, f)
                    if v is not None:
                        setattr(r, f, abs(v))
                mapping["source_sign"] = sign
                r.provenance["source_sign"] = sign
            if raw.get("issue_date") and r.issue_date is None:
                r.warnings.append(f"Unparseable issue date '{raw['issue_date']}'.")
            r.provenance.update({"adapter": "tabular_v1", "raw": raw, "mapping": mapping})
            if number in records:
                ex.warnings.append(f"Sheet '{name}' row {ri}: document number repeated "
                                   "within the workbook.")
                number = f"{number}#row{ri}"
            records[number] = r

    for name, hdr_idx, cols, rows in line_sheets:
        for ri, row in enumerate(rows[hdr_idx + 1:], start=hdr_idx + 2):
            if all(_cell(row, i) is None for i in range(len(row))):
                continue
            num = _cell(row, cols.get("number"))
            parent = records.get(str(num)) if num is not None else None
            if parent is None:
                ex.warnings.append(f"Sheet '{name}' row {ri}: line references unknown "
                                   f"document '{num}' - not imported.")
                continue
            ln = parse_decimal(_cell(row, cols.get("line_number")))
            line = Line(
                line_number=int(ln) if ln is not None else len(parent.lines) + 1,
                description=_cell(row, cols.get("description")),
                quantity=parse_decimal(_cell(row, cols.get("quantity"))),
                unit_price=parse_decimal(_cell(row, cols.get("unit_price"))),
                tax_rate=parse_decimal(_cell(row, cols.get("tax_rate"))),
                net_amount=parse_decimal(_cell(row, cols.get("net_amount"))),
                tax_amount=parse_decimal(_cell(row, cols.get("tax_amount"))),
                line_total=parse_decimal(_cell(row, cols.get("line_total"))),
                amount_includes_tax=True if "net_amount" in cols else None,
                source_row=ri)
            if parent.kind == "credit_note":
                for f in ("quantity", "net_amount", "tax_amount", "line_total"):
                    v = getattr(line, f)
                    if v is not None:
                        setattr(line, f, abs(v))
            parent.lines.append(line)

    ex.records = list(records.values())
    if not ex.records:
        ex.status = "needs_review"
        ex.warnings.append("No invoice or credit-note rows were recognised.")
    elif ex.warnings or any(r.warnings for r in ex.records):
        ex.status = "completed_with_warnings"
    return ex
