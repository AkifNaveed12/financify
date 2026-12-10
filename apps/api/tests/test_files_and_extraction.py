import io
import zipfile
from pathlib import Path

from app.services.extract_pdf import extract_pdf
from app.services.extract_tabular import extract_tabular
from app.services.files import Rejected, classify, expand_zip, safe_name

FX = Path(__file__).parent / "fixtures"
MB = 1024 * 1024


def _zip(entries: dict) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for n, d in entries.items():
            z.writestr(n, d)
    return buf.getvalue()


def test_rejects_empty_oversize_unsupported_and_spoofed():
    assert classify("a.pdf", b"", MB).code == "EMPTY_FILE"
    assert classify("a.pdf", b"%PDF-" + b"0" * MB, MB).code == "FILE_TOO_LARGE"
    assert classify("a.exe", b"MZ", MB).code == "UNSUPPORTED_FILE_TYPE"
    assert classify("a.pdf", b"not a pdf", MB).code == "UNSUPPORTED_FILE_TYPE"
    assert classify("a.xlsx", b"%PDF-1.4", MB).code == "UNSUPPORTED_FILE_TYPE"


def test_accepts_real_files_and_hashes():
    pdf = (FX / "INV-2026-27-00006.pdf").read_bytes()
    r = classify("../../etc/INV.pdf", pdf, 25 * MB)
    assert not isinstance(r, Rejected) and r.filename == "INV.pdf" and len(r.sha256) == 64
    assert classify("x.xlsx", (FX / "EasyPrep-synthetic-invoice-data.xlsx").read_bytes(),
                    25 * MB).ext == ".xlsx"
    assert classify("x.csv", b"a,b\n1,2\n", MB).ext == ".csv"


def test_safe_name():
    assert safe_name("..\\..\\evil<>.pdf") == "evil_.pdf"
    assert safe_name("") == "unnamed"


def test_zip_traversal_nested_unsupported_and_valid_entries():
    pdf = (FX / "CN-2026-27-00001.pdf").read_bytes()
    data = _zip({"../evil.pdf": pdf, "/abs.pdf": pdf, "inner.zip": _zip({"a.csv": "x"}),
                 "notes.txt": "hello", "ok/CN.pdf": pdf, "__MACOSX/._CN.pdf": "junk"})
    z = classify("batch.zip", data, 25 * MB)
    ok, bad = expand_zip(z, 50, 100 * MB, 25 * MB)
    assert [i.filename for i in ok] == ["CN.pdf"]
    codes = sorted(b.code for b in bad)
    assert codes.count("INVALID_ARCHIVE") == 3 and "UNSUPPORTED_FILE_TYPE" in codes


def test_zip_bomb_limits():
    z = classify("b.zip", _zip({f"{i}.csv": "a" * 10 for i in range(5)}), MB)
    assert expand_zip(z, 3, MB, MB)[1][0].code == "INVALID_ARCHIVE"
    assert expand_zip(z, 50, 20, MB)[1][0].code == "INVALID_ARCHIVE"


def test_pdf_invoice_extraction_with_payments_credits_and_wrapped_lines():
    ex = extract_pdf((FX / "INV-2026-27-00031.pdf").read_bytes(), "doc", 50)
    assert ex.document_type == "invoice" and ex.status == "completed"
    r = ex.records[0]
    assert r.number == "INV-2026-27-00031" and str(r.issue_date) == "2026-09-23"
    assert r.customer_name == "XYZ Pharmaceuticals (Pvt) Ltd"
    assert (str(r.subtotal), str(r.tax_total), str(r.total)) == ("117200.00", "14000.00",
                                                                 "131200.00")
    assert str(r.outstanding) == "126250.00" and str(r.amount_paid) == "0.00"
    assert r.credits_applied[0][0] == "CN-2026-27-00003"
    assert r.lines[0].description.endswith("raw materials") and len(r.lines) == 2
    assert r.provenance["raw"]["total"] == "131,200.00"


def test_pdf_credit_note_is_not_an_invoice():
    ex = extract_pdf((FX / "CN-2026-27-00003.pdf").read_bytes(), "doc", 50)
    assert ex.document_type == "credit_note" and ex.records[0].kind == "credit_note"


def test_malformed_and_textless_pdfs_are_not_treated_as_valid():
    assert extract_pdf(b"%PDF-1.4 garbage", "d", 50).status == "failed"



def test_workbook_extraction_keeps_provenance_sign_and_links():
    data = (FX / "EasyPrep-synthetic-invoice-data.xlsx").read_bytes()
    ex = extract_tabular(data, "w.xlsx", "doc", 20000, "PKR")
    roles = {s["sheet"]: s.get("role") for s in ex.metadata["sheets"]}
    assert roles["Sales invoices"] == "invoices" and roles["Invoice lines"] == "invoice_lines"
    assert any("Readme" in w for w in ex.warnings)  # ignored sheets are reported, not dropped
    recs = {r.number: r for r in ex.records}
    assert len(recs) == 30
    c = recs["CN-2026-27-00003"]
    assert c.kind == "credit_note" and str(c.total) == "4950"
    assert c.provenance["source_sign"] == "negative"
    assert c.related_invoice_number == "INV-2026-27-00031"
    i = recs["INV-2026-27-00006"]
    assert i.source_sheet == "Sales invoices" and i.source_row == 6 and len(i.lines) == 2
    assert i.currency == "PKR" and i.provenance["mapping"]["currency_source"] == \
        "header_suffix_pkr"


def test_csv_summary_rows_and_bad_numbers_are_reported():
    csv = (b"Invoice #,Type,Date,Customer,Total,Balance Due\n"
           b"INV-1,Sale Invoice,01 Oct 2026,A,100,100\n"
           b"INV-2,Sale Invoice,01 Oct 2026,B,abc,0\n"
           b",,,TOTAL,100,100\n")
    ex = extract_tabular(csv, "x.csv", "doc", 100, "PKR")
    assert len(ex.records) == 2
    assert ex.records[1].total is None and ex.records[1].warnings
    assert any("TOTAL" in w or "no document number" in w for w in ex.warnings)
    assert "business default PKR" in ex.records[0].warnings[0]


BLANK_PDF = (b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
             b"2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
             b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n"
             b"trailer<</Root 1 0 R>>\n%%EOF")


def test_scanned_or_blank_pdf_needs_review_not_empty_invoice():
    ex = extract_pdf(BLANK_PDF, "d", 50)
    assert ex.status == "needs_review" and ex.records == []
    assert "OCR" in " ".join(ex.warnings)
