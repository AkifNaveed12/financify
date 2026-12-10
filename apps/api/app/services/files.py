"""Upload validation: real file-type sniffing, size limits, safe names, ZIP expansion."""
import hashlib
import io
import posixpath
import re
import zipfile
from dataclasses import dataclass

SUPPORTED = {".pdf": "application/pdf",
             ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
             ".csv": "text/csv",
             ".zip": "application/zip"}


@dataclass
class Incoming:
    filename: str
    data: bytes
    ext: str
    mime: str
    sha256: str


@dataclass
class Rejected:
    filename: str
    code: str
    message: str


def safe_name(name: str) -> str:
    base = posixpath.basename((name or "").replace("\\", "/"))
    base = re.sub(r"[^\w.\- ()&]+", "_", base).strip(" .")[:150]
    return base or "unnamed"


def sniff(data: bytes, ext: str) -> str | None:
    """Return the verified extension, or None if the content does not match a supported type."""
    if data.startswith(b"%PDF-"):
        return ".pdf" if ext == ".pdf" else None
    if data.startswith(b"PK\x03\x04"):
        try:
            names = zipfile.ZipFile(io.BytesIO(data)).namelist()
        except zipfile.BadZipFile:
            return None
        if "[Content_Types].xml" in names and any(n.startswith("xl/") for n in names):
            return ".xlsx" if ext == ".xlsx" else None
        return ".zip" if ext == ".zip" else None
    if ext == ".csv":
        head = data[:4096]
        if b"\x00" in head:
            return None
        try:
            head.decode("utf-8")
        except UnicodeDecodeError:
            try:
                head.decode("cp1252")
            except UnicodeDecodeError:
                return None
        return ".csv"
    return None


def classify(filename: str, data: bytes, max_bytes: int) -> Incoming | Rejected:
    name = safe_name(filename)
    ext = posixpath.splitext(name)[1].lower()
    if not data:
        return Rejected(name, "EMPTY_FILE", "The file is empty.")
    if len(data) > max_bytes:
        return Rejected(name, "FILE_TOO_LARGE", f"File exceeds {max_bytes // (1024 * 1024)} MB.")
    if ext not in SUPPORTED:
        return Rejected(name, "UNSUPPORTED_FILE_TYPE", "Supported types: PDF, XLSX, CSV, ZIP.")
    if sniff(data, ext) != ext:
        return Rejected(name, "UNSUPPORTED_FILE_TYPE",
                        "File content does not match its extension.")
    return Incoming(name, data, ext, SUPPORTED[ext], hashlib.sha256(data).hexdigest())


def expand_zip(item: Incoming, max_entries: int, max_total: int, max_file: int
               ) -> tuple[list[Incoming], list[Rejected]]:
    """Validate every entry before reading it. No nested archives, no traversal, bounded size."""
    ok: list[Incoming] = []
    bad: list[Rejected] = []
    try:
        zf = zipfile.ZipFile(io.BytesIO(item.data))
        infos = [i for i in zf.infolist() if not i.is_dir()]
    except zipfile.BadZipFile:
        return [], [Rejected(item.filename, "INVALID_ARCHIVE", "Archive is corrupt.")]
    if len(infos) > max_entries:
        return [], [Rejected(item.filename, "INVALID_ARCHIVE",
                             f"Archive has more than {max_entries} files.")]
    if sum(i.file_size for i in infos) > max_total:
        return [], [Rejected(item.filename, "INVALID_ARCHIVE",
                             "Archive expands beyond the allowed size.")]
    for info in infos:
        n = info.filename.replace("\\", "/")
        label = f"{item.filename}/{safe_name(n)}"
        if n.startswith("/") or ".." in n.split("/") or re.match(r"^[A-Za-z]:", n):
            bad.append(Rejected(label, "INVALID_ARCHIVE", "Unsafe path inside archive."))
            continue
        if info.flag_bits & 0x1:
            bad.append(Rejected(label, "UNSUPPORTED_FILE_TYPE", "Encrypted entry."))
            continue
        if n.startswith("__MACOSX/") or posixpath.basename(n).startswith("."):
            continue  # OS metadata, not user content
        if info.file_size > max_file:
            bad.append(Rejected(label, "FILE_TOO_LARGE", "Entry exceeds the per-file limit."))
            continue
        data = zf.read(info)
        res = classify(posixpath.basename(n), data, max_file)
        if isinstance(res, Rejected):
            res.filename = label
            bad.append(res)
        elif res.ext == ".zip":
            bad.append(Rejected(label, "INVALID_ARCHIVE", "Nested archives are not supported."))
        else:
            ok.append(res)
    return ok, bad
