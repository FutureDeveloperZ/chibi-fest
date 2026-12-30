"""Read local NIKKE NKDB/CBLB patch cache without modifying any game files."""
from compression import zstd
import hashlib
from pathlib import Path
import sqlite3
import struct
import zlib
from Crypto.Cipher import AES

DEFAULT_CACHE = Path(
    "/mnt/Games/Games/GamePrefixes/Nikke/drive_c/NIKKE/Unity/com_proximabeta_NIKKE/com.shiftup.patch"
)
MAX_CATALOG = 512 * 1024 * 1024


def file_sha256(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def decode_catalog(source: Path, destination: Path) -> sqlite3.Connection:
    destination = destination.resolve()
    if destination.exists() and destination.stat().st_mtime >= source.stat().st_mtime:
        db = sqlite3.connect(destination.as_uri() + "?mode=ro", uri=True)
        if db.execute("PRAGMA user_version").fetchone()[0] == 1:
            return db
        db.close()
    with source.open("rb") as stream:
        header = stream.read(32)
        if header[:16] == b"SQLite format 3\0":
            stream.seek(0)
            data = stream.read(MAX_CATALOG + 1)
        else:
            if header[:4] != b"NKDB" or len(header) != 32:
                raise ValueError(f"Expected NKDB catalog or SQLite database: {source}")
            version = int.from_bytes(header[4:8], "big")
            size, count = struct.unpack_from(">II", header, 24)
            if version != 1 or not 0 < count < 100000:
                raise ValueError("Unsupported catalog version or segment count")
            width = 5 if size * count > 0xFFFFFFFF else 4
            offsets = [int.from_bytes(stream.read(width), "big") for _ in range(count + 1)]
            result = bytearray()
            for index, (start, end) in enumerate(zip(offsets, offsets[1:])):
                stream.seek(start)
                encrypted = stream.read(end - start)
                iv = struct.pack("<II", index, start & 0xFFFFFFFF) + bytes(8)
                compressed = AES.new(header[8:24], AES.MODE_OFB, iv=iv).decrypt(encrypted)
                decoder = zlib.decompressobj()
                result.extend(decoder.decompress(compressed, MAX_CATALOG - len(result) + 1))
                if len(result) > MAX_CATALOG or not decoder.eof:
                    raise ValueError("Catalog decompression failed")
            data = bytes(result)
    if not data.startswith(b"SQLite format 3\0") or len(data) > MAX_CATALOG:
        raise ValueError("Catalog did not decode to SQLite")
    destination.parent.mkdir(parents=True, exist_ok=True)
    tmp = destination.with_suffix(".tmp")
    tmp.write_bytes(data)
    tmp.replace(destination)
    db = sqlite3.connect(destination.as_uri() + "?mode=ro", uri=True)
    if db.execute("PRAGMA user_version").fetchone()[0] != 1:
        raise ValueError("Unsupported catalog schema")
    return db


def read_chunk_index(source: Path, store_size: int) -> dict[bytes, tuple[int, int]]:
    data = source.read_bytes()
    if len(data) < 28 or data[:8] != b"CIDX\x01\0\0\0":
        raise ValueError("Unsupported chunk index")
    count = struct.unpack_from("<I", data, 8)[0]
    if len(data) != 28 + count * 28:
        raise ValueError("Chunk index length mismatch")
    entries: dict[bytes, tuple[int, int]] = {}
    for i in range(count):
        key, offset, size = struct.unpack_from("<16sQI", data, 12 + i * 28)
        if offset < 256 or size <= 0 or offset + size > store_size:
            raise ValueError("Chunk record outside store bounds")
        entries[key] = (offset, size)
    return entries


class NikkeProjectCache:
    """Read-only accessor for one NIKKE patch project (`core`, `dp`, `fd`)."""

    def __init__(self, cache_dir: Path, project: str, work_dir: Path):
        self.cache_dir = cache_dir.resolve()
        self.project = project
        self.group = self.cache_dir / project
        self.catalog_path = work_dir / "catalogs" / f"{project}.sqlite"
        self.db = decode_catalog(self.group / "catalog.ndb", self.catalog_path)
        self.store_path = self.group / "chunk/store.cdb"
        self.entries = read_chunk_index(
            self.group / "chunk/store.cdb.idx", self.store_path.stat().st_size
        )

    def keys(self, like_pattern: str = "%") -> list[str]:
        rows = self.db.execute(
            "SELECT key FROM files_chunktype WHERE key LIKE ? ORDER BY key",
            (like_pattern,),
        ).fetchall()
        return [r[0] for r in rows]

    def is_downloaded(self, key: str) -> bool:
        rows = self.db.execute(
            """SELECT c.hash FROM files_chunktype f
               JOIN chunk_file_map m ON f.file_id=m.file_id
               JOIN chunks c ON m.chunk_id=c.chunk_id WHERE f.key=?""",
            (key,),
        ).fetchall()
        return bool(rows) and all(r[0] in self.entries for r in rows)

    def extract_bundle(self, key: str, output: Path) -> Path:
        if output.exists() and output.stat().st_size > 16:
            return output
        chunks = self.db.execute(
            """SELECT c.hash, m.file_offset, c.original_size, c.compressed_size
               FROM files_chunktype f
               JOIN chunk_file_map m ON f.file_id=m.file_id
               JOIN chunks c ON m.chunk_id=c.chunk_id
               WHERE f.key=? ORDER BY m.file_offset""",
            (key,),
        ).fetchall()
        if not chunks or any(row[0] not in self.entries for row in chunks):
            raise FileNotFoundError(f"Chunks missing for {key}")
        output.parent.mkdir(parents=True, exist_ok=True)
        tmp = output.with_suffix(output.suffix + ".tmp")
        try:
            with self.store_path.open("rb") as store, tmp.open("wb") as target:
                if store.read(8) != b"CBLB\x01\0\0\0":
                    raise ValueError("Unsupported chunk store")
                expected = 0
                for chunk_hash, offset, orig_size, comp_size in chunks:
                    loc, stored_size = self.entries[chunk_hash]
                    if offset != expected or comp_size != stored_size:
                        raise ValueError("Chunk map mismatch")
                    store.seek(loc)
                    raw = zstd.ZstdDecompressor().decompress(
                        store.read(stored_size), max_length=orig_size + 1
                    )
                    if len(raw) != orig_size:
                        raise ValueError("Chunk size mismatch")
                    target.write(raw)
                    expected += len(raw)
            with tmp.open("rb") as check:
                if check.read(8) != b"UnityFS\0":
                    raise ValueError(f"Not a UnityFS bundle: {key}")
            tmp.replace(output)
        finally:
            tmp.unlink(missing_ok=True)
        return output
