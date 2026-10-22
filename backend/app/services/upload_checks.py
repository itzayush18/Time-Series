"""Bounded, non-executing upload preflight. Never import submitted Python."""
import ast
import csv
import io
import json
import math
import re
import stat
import tarfile
import zipfile
from pathlib import Path, PurePosixPath

from fastapi import HTTPException

MODEL_LIMIT = 2 * 1024 * 1024
SAMPLE_LIMIT = 2 * 1024 * 1024
ARCHIVE_LIMIT = 1024 * 1024 * 1024
MAX_MEMBERS = 1000


async def check_submission_metadata(payload, kind):
    from app.models.models import Task
    tasks = payload.supported_tasks or []
    if not tasks:
        reject("Select at least one supported task before submitting.")
    known = set(await Task.filter(name__in=tasks).values_list("name", flat=True))
    if set(tasks) != known:
        reject("One or more selected tasks no longer exist. Reload the task list.")
    if kind == "model":
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _.\-]{0,127}", payload.name.strip()):
            reject("Model names must be 1–128 letters, digits, spaces, dots, underscores or hyphens, starting with a letter or digit.")
    elif payload.time_series_count < 1 or payload.variables_count < 1 or not payload.frequency.strip():
        reject("Dataset series and variable counts must be positive whole numbers, with a sampling frequency.")


def reject(message):
    raise HTTPException(422, "Upload check failed: " + message)


def accepts(method, supplied):
    if any(isinstance(decorator, ast.Name) and decorator.id in {"staticmethod", "classmethod"} for decorator in method.decorator_list):
        return False
    args = method.args
    positional = len(args.posonlyargs) + len(args.args) - 1  # self
    required = positional - len(args.defaults)
    required_keywords = any(default is None for default in args.kw_defaults)
    return not required_keywords and required <= supplied and (args.vararg is not None or positional >= supplied)


def check_model(path, tasks):
    if path.suffix.lower() != ".py":
        reject("Attach a .py source file for model submissions.")
    if path.stat().st_size > MODEL_LIMIT:
        reject("Python source must be at most 2 MiB. Upload source only, without weights or embedded data.")
    try:
        source = path.read_text(encoding="utf-8-sig")
        tree = ast.parse(source)
    except (UnicodeError, SyntaxError, ValueError, RecursionError):
        reject("Use UTF-8 Python source with valid Python 3.12 syntax.")
    models = [node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "Model"]
    if len(models) != 1:
        reject("Define exactly one top-level class named Model, derived from torch.nn.Module.")
    if not models[0].bases or all(isinstance(base, ast.Name) and base.id == "object" for base in models[0].bases):
        reject("Model must inherit from torch.nn.Module (directly or through a compatible base class).")
    methods = {node.name: node for node in models[0].body if isinstance(node, ast.FunctionDef)}
    if "__init__" not in methods or not accepts(methods["__init__"], 1):
        reject("Model must define __init__(self, configs) without extra required arguments.")
    if "forward" not in methods or not accepts(methods["forward"], 4):
        reject("Define forward(self, x_enc, x_mark_enc, x_dec, x_mark_dec, ...) accepting four positional inputs.")
    if "imputation" in tasks and not accepts(methods["forward"], 5):
        reject("Imputation requires forward to accept a fifth positional input: mask. Use mask=None.")
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.level:
            reject("Relative imports require accompanying files. Submit a self-contained model using installed worker packages.")
    imports = sorted({name.name.split(".")[0] for node in ast.walk(tree) if isinstance(node, ast.Import) for name in node.names}
                     | {node.module.split(".")[0] for node in ast.walk(tree) if isinstance(node, ast.ImportFrom) and node.module})
    warnings = ["Static checks do not verify base-class behavior, tensor shapes, task behavior, GPU memory, dependencies or training accuracy. The GPU worker checks runtime compatibility."]
    if imports:
        warnings.append("Imports found (availability is not verified): " + ", ".join(imports[:30]) + ". Use only pinned worker dependencies and upstream layers/utils.")
    if not tasks:
        warnings.append("The imputation mask argument is checked again when you submit your selected tasks.")
    return {"checked": ["UTF-8 Python source and syntax", "Top-level Model class", "Constructor and forward argument counts", "No relative imports", *(["Fifth positional mask input for imputation"] if "imputation" in tasks else [])],
            "warnings": warnings, "scope": "Static source inspection; code was not executed."}


def safe_member(name):
    path = PurePosixPath(name)
    if not name or "\\" in name or ":" in name or path.is_absolute() or ".." in path.parts:
        reject("Archive entries must use relative paths without '..', drive letters or backslashes.")


def check_archive(path, suffix):
    count = total = 0
    seen = set()
    def inspect(name, size, link=False):
        nonlocal count, total
        safe_member(name)
        if size < 0:
            reject("Archive entry has an invalid size.")
        normalized = str(PurePosixPath(name)).casefold()
        if normalized in seen:
            reject("Archive contains duplicate paths. Give every entry a unique name.")
        seen.add(normalized)
        count += 1
        total += size
        if link:
            reject("Archive links and special device files are not supported.")
        if count > MAX_MEMBERS or total > ARCHIVE_LIMIT or total > path.stat().st_size * 200:
            reject("Archive must contain at most 1,000 entries, at most 1 GiB expanded data, and at most 200:1 compression.")
    try:
        if suffix in {".zip", ".npz"}:
            # Bound central-directory allocation before zipfile parses entries.
            import struct
            with path.open("rb") as handle:
                handle.seek(max(0, path.stat().st_size - 65557))
                trailer = handle.read()
            pos = trailer.rfind(b"PK\x05\x06")
            if pos < 0 or len(trailer) - pos < 22:
                reject("ZIP/NPZ archive directory is missing or truncated.")
            entries = struct.unpack_from("<H", trailer, pos + 10)[0]
            directory_size = struct.unpack_from("<I", trailer, pos + 12)[0]
            if entries > MAX_MEMBERS or directory_size > SAMPLE_LIMIT:
                reject("ZIP/NPZ directory is too large; limit the archive to 1,000 entries.")
            with zipfile.ZipFile(path) as archive:
                for item in archive.infolist():
                    if item.flag_bits & 1:
                        reject("Encrypted archives cannot be reviewed. Remove password protection.")
                    mode = item.external_attr >> 16
                    inspect(item.filename, item.file_size, stat.S_ISLNK(mode) or (stat.S_IFMT(mode) not in {0, stat.S_IFREG, stat.S_IFDIR}))
                    if suffix == ".npz" and not item.is_dir():
                        if not item.filename.endswith(".npy"):
                            reject("NPZ archives must contain only NumPy .npy arrays.")
                        with archive.open(item) as array:
                            if array.read(6) != b"\x93NUMPY":
                                reject("NPZ entry is not a NumPy array.")
        else:
            with tarfile.open(path, mode="r|gz") as archive:
                for item in archive:
                    inspect(item.name, item.size, not (item.isfile() or item.isdir()))
        if count == 0 or total == 0:
            reject("Archive must contain nonempty data files.")
    except (zipfile.BadZipFile, tarfile.TarError, EOFError, OSError, RuntimeError, NotImplementedError):
        reject("Archive could not be read. Recreate it as an unencrypted ZIP or TAR.GZ.")
    return {"checked": ["Archive directory and entry paths", "Entry count and expanded-size limits", "No encrypted entries, links or special files"],
            "warnings": ["Archive contents, array dtypes, checksums and dataset semantics still need review; entries were not extracted or executed."],
            "scope": f"Inspected {count} archive entries; {total:,} declared expanded bytes."}


def check_dataset(path):
    suffix = ".tar.gz" if path.name.lower().endswith(".tar.gz") else path.suffix.lower()
    if suffix in {".zip", ".npz", ".tar.gz", ".tgz"}:
        return check_archive(path, suffix)
    with path.open("rb") as handle:
        sample = handle.read(SAMPLE_LIMIT + 1)
    partial = len(sample) > SAMPLE_LIMIT
    if suffix in {".csv", ".tsv", ".txt", ".json"}:
        # Never truncate inside a UTF-8 sequence or a CSV record and call it valid.
        if partial and suffix in {".csv", ".tsv"}:
            sample = sample[:SAMPLE_LIMIT]
            sample = sample[:sample.rfind(b"\n")] if b"\n" in sample else b""
        try:
            import codecs
            text = codecs.getincrementaldecoder("utf-8-sig")().decode(sample[:SAMPLE_LIMIT], final=not partial)
        except UnicodeError:
            reject("Text datasets must be UTF-8 encoded.")
        if not text.strip() or "\x00" in text:
            reject("Provide nonempty text records without NUL bytes; individual records must fit within 2 MiB.")
        if suffix in {".csv", ".tsv"}:
            count = missing = 0
            try:
                rows = csv.reader(io.StringIO(text), delimiter="," if suffix == ".csv" else "\t", strict=True)
                header = next(rows)
                if len(header) < 2 or any(not col.strip() for col in header) or len({col.strip().casefold() for col in header}) != len(header):
                    reject("CSV/TSV needs a header with at least two nonempty, unique column names.")
                for row in rows:
                    if not row or all(not cell.strip() for cell in row):
                        continue
                    if len(row) != len(header):
                        reject(f"CSV/TSV record {count + 2} has {len(row)} fields; the header has {len(header)}.")
                    for cell in row:
                        if not cell.strip():
                            missing += 1
                        elif cell.strip().lower() in {"nan", "inf", "+inf", "-inf", "infinity", "+infinity", "-infinity"}:
                            reject("Replace NaN/Infinity values with a documented missing-value representation before uploading.")
                        elif re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?", cell.strip()) and not math.isfinite(float(cell)):
                            reject("Numeric values must be finite; a value exceeds floating-point range.")
                    count += 1
                    if count == 10000:
                        break
                if count == 0:
                    reject("CSV/TSV must include data rows after the header.")
            except csv.Error as exc:
                if not (partial and count > 0 and str(exc) == "unexpected end of data"):
                    reject("CSV/TSV sample could not be parsed; check delimiters, quoting and field sizes (at most 128 KiB per field).")
            except StopIteration:
                reject("CSV/TSV must contain a header and data rows.")
            warnings = ["Document timestamp/ID columns, units, target/labels, missing-value handling, and train/validation/test splits. These are not inferred automatically."]
            if missing:
                warnings.append(f"Found {missing} empty cells in the inspected rows. Explain how these should be handled.")
            return {"checked": ["UTF-8 encoding", "Unique column headers", "Consistent sampled row widths", "No explicit NaN/Infinity tokens in inspected rows"],
                    "warnings": warnings, "scope": f"Inspected {count:,} data rows and {len(header)} columns, up to 2 MiB / 10,000 rows. Remaining rows and time ordering are not verified."}
        if suffix == ".json" and not partial:
            try:
                def finite_number(value):
                    number = float(value)
                    if not math.isfinite(number):
                        reject("JSON numeric values must be finite.")
                    return number
                data = json.loads(text, parse_float=finite_number, parse_constant=lambda value: reject("JSON must not contain NaN or Infinity."))
                if not isinstance(data, (list, dict)) or not data:
                    reject("JSON data must be a nonempty array or object.")
            except (ValueError, RecursionError):
                reject("Dataset JSON is malformed or nested too deeply.")
            return {"checked": ["UTF-8 encoding", "JSON syntax and nonempty array/object"], "warnings": ["Schema, numeric values, timestamps and splits still need review."], "scope": "Complete JSON syntax inspection (up to 2 MiB)."}
        return {"checked": ["Nonempty UTF-8 text sample"], "warnings": ["File structure and dataset semantics are not verified. Provide a schema and sample records for review."], "scope": "Text sample only (up to 2 MiB); large JSON documents are not fully parsed."}
    signatures = {".parquet": (b"PAR1",), ".h5": (b"\x89HDF\r\n\x1a\n",), ".nc": (b"CDF\x01", b"CDF\x02", b"CDF\x05", b"\x89HDF\r\n\x1a\n")}
    if suffix in signatures:
        # HDF5 permits a user block before its signature (offset 0 or powers of two).
        offsets = [0, *[2 ** n for n in range(9, 21)]] if suffix in {".h5", ".nc"} else [0]
        if not any(sample[offset:].startswith(magic) for offset in offsets for magic in signatures[suffix]):
            reject("File signature does not match its extension. Export it again in the selected format.")
        if suffix == ".parquet":
            if path.stat().st_size < 12:
                reject("Parquet file is too short to contain data and metadata.")
            with path.open("rb") as handle:
                handle.seek(-4, 2)
                if handle.read() != b"PAR1":
                    reject("Parquet footer is missing; the file may be truncated.")
        return {"checked": ["Expected binary format signature"], "warnings": ["Binary contents, dimensions, dtypes and missing values require admin review; only the format signature was checked."], "scope": "Format signature only; this is not a full format validation."}
    reject("Unsupported dataset format.")


def inspect_upload(path, kind, tasks=()):
    path = Path(path)
    if path.stat().st_size == 0:
        reject("Empty files are not accepted.")
    if kind == "dataset" and path.stat().st_size > 500 * 1024 * 1024:
        reject("Dataset files must be at most 500 MiB.")
    return check_model(path, tasks) if kind == "model" else check_dataset(path)
