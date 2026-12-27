"""Repo file access for the Python pipeline and its tests. pp_engine itself never reads files."""
import csv
import functools
import hashlib
import io
import json
import zipfile
from pathlib import Path

from pp_engine.contract import format_emitted, keep_built_at, source_manifest_hash
from pp_engine.parse import SchemaError
from pp_engine.schema import validate
from pp_engine.zipsafe import check_zip

REPO_ROOT = Path(__file__).resolve().parents[3]
PINNED_DIR = REPO_ROOT / "data" / "pinned"
SCHEMAS_DIR = REPO_ROOT / "schemas"
EMITTED_DIR = REPO_ROOT / "data" / "emitted"
CURATED_DIR = REPO_ROOT / "data" / "curated"  # this site's own tables, each row with its sources (not CMS files)


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def read_manifest(root=PINNED_DIR):
    return read_json(Path(root) / "manifest.json")


def write_manifest(manifest, root=PINNED_DIR):
    """The manifest in its committed layout: two-space indent, UTF-8 as written, a final newline."""
    (Path(root) / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
                                              encoding="utf-8")


def pin_matches(entry, data):
    """Whether a pinned file's bytes are its manifest entry's: the size, then the SHA-256."""
    return len(data) == entry["bytes"] and hashlib.sha256(data).hexdigest() == entry["sha256"]


def mismatched_pins(manifest, root=PINNED_DIR):
    """The ids of manifest entries whose file is missing or isn't the entry's bytes, in manifest order."""
    return [e["id"] for e in manifest
            if not (Path(root) / e["path"]).is_file() or not pin_matches(e, (Path(root) / e["path"]).read_bytes())]


def manifest_entry(pin_id, manifest=None):
    for entry in manifest if manifest is not None else read_manifest():
        if entry["id"] == pin_id:
            return entry
    raise KeyError(f'no pinned input "{pin_id}" in the manifest')


@functools.lru_cache(maxsize=None)
def read_pinned_bytes(pin_id):
    """A pinned file's bytes, refused unless its size and SHA-256 match the manifest."""
    entry = manifest_entry(pin_id)
    data = (PINNED_DIR / entry["path"]).read_bytes()
    if not pin_matches(entry, data):
        raise ValueError(f"pinned input {pin_id} does not match its manifest entry")
    return data


def read_pinned_csv(pin_id):
    """A UTF-8 CSV pin's rows as dicts keyed by its header (read_pinned_bytes checks it against the manifest first)."""
    return list(csv.DictReader(io.StringIO(read_pinned_bytes(pin_id).decode("utf-8"))))


def write_derived_pin(entry, data, note="", root=PINNED_DIR):
    """Write a derived extract (`data`, its bytes) to the pinned path its manifest `entry` names, only when its size
    and SHA-256 are the entry's. A mismatch writes nothing, so the committed pin stays as it was, and prints both, so
    re-pinning a changed derivation is: update the entry's `bytes` and `sha256` to the printed ones, then run it again.
    `note` is added to the line that reports a write. `root` is the pinned directory (a test's own). Returns the exit
    code: 0 written, 1 refused."""
    sha = hashlib.sha256(data).hexdigest()
    if not pin_matches(entry, data):
        print(f"derived {len(data)} bytes, sha256 {sha}; the manifest entry {entry['id']} records {entry['bytes']} "
              f"bytes, sha256 {entry['sha256']}: nothing written, {entry['path']} left as it was")
        return 1
    path = Path(root) / entry["path"]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(f"wrote {entry['path']}: {len(data)} bytes, sha256 {sha}{note}")
    return 0


def file_sha256(path):
    """(SHA-256 hex, size in bytes) of a file, read in 1 MiB blocks (CMS's HCRIS zips are ~136 MB)."""
    digest, size = hashlib.sha256(), 0
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
            size += len(block)
    return digest.hexdigest(), size


def zip_member_rows(zf, member, encoding="ascii"):
    """A zip member's CSV rows, read as a stream, never unzipped to disk (HCRIS's numeric file is ~670 MB)."""
    with zf.open(member) as raw:
        yield from csv.reader(io.TextIOWrapper(raw, encoding=encoding, newline=""))


def read_zip_member(pin_id, member):
    """A member of a pinned zip, read in memory after `zipsafe.check_zip` clears the zip's names, member count and
    declared sizes."""
    with zipfile.ZipFile(io.BytesIO(read_pinned_bytes(pin_id))) as zf:
        check_zip(zf, pin_id)
        return zf.read(member)


def read_zip_text_cp1252(pin_id, member):
    """A member of a pinned zip as text. CMS writes its text files in Windows-1252; a byte that encoding leaves
    undefined is a SchemaError, not a crash."""
    try:
        return read_zip_member(pin_id, member).decode("cp1252")
    except UnicodeDecodeError as e:
        raise SchemaError(f"{member}: not Windows-1252 text ({e.reason} at byte {e.start})") from None


def load_schemas():
    """Every schemas/*.schema.json, keyed by file name (which is also its $id)."""
    return {p.name: read_json(p) for p in sorted(SCHEMAS_DIR.glob("*.schema.json"))}


def read_curated(name):
    """data/curated/<name>.json, refused unless it passes schemas/<name>.schema.json."""
    data, schemas = read_json(CURATED_DIR / f"{name}.json"), load_schemas()
    errors = validate(schemas[f"{name}.schema.json"], data, schemas)
    if errors:
        raise ValueError(f"data/curated/{name}.json fails its schema:\n" + "\n".join(errors[:20]))
    return data


def write_emitted(path, fresh, schema_name):
    """Write a fresh build to its emitted file and return what was written: `fresh` with the committed built_at kept
    when nothing else changed (so git stays clean), validated against `schema_name`, in the emitters' layout. A build
    that fails its schema raises and writes nothing."""
    out = keep_built_at(read_json(path) if path.exists() else None, fresh)
    schemas = load_schemas()
    errors = validate(schemas[schema_name], out, schemas)
    if errors:
        raise ValueError(f"{path.name} fails {schema_name}:\n" + "\n".join(errors[:20]))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(format_emitted(out), encoding="utf-8")
    return out


def require_current(emitted, manifest, label):
    """Raise ValueError unless `emitted` (an emitted file, parsed) was built from the pins as `manifest` has them now:
    every pin its `sources` names is in the manifest and its `source_manifest` is their hash. A file built before a
    re-pin is refused, so nothing reads it half-trusted."""
    by_id = {e["id"]: e for e in manifest}
    unknown = [pin for pin in emitted["sources"] if pin not in by_id]
    if unknown or emitted["source_manifest"] != source_manifest_hash([by_id[pin] for pin in emitted["sources"]]):
        raise ValueError(f"{label} was not built from the current pins: run `make emit`")
