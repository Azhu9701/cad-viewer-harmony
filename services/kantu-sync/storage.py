"""Local credentials and SQLite storage. No executable or user-named uploads on disk."""

import hashlib
import hmac
import re
import secrets
import sqlite3
import tomllib
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO


@dataclass(frozen=True)
class Config:
    database: Path
    port: int = 8765
    max_file_mib: int = 100
    session_hours: int = 168
    max_share_hours: int = 720
    allow_origins: tuple[str, ...] = ()
    upload_hours: int = 24

    @classmethod
    def load(cls, path: Path | None):
        if path is None:
            return cls(Path("data/kantu.sqlite3").resolve())
        with path.open("rb") as stream:
            options = tomllib.load(stream)
        database = options.pop("database", "data/kantu.sqlite3")
        if not isinstance(database, str) or not database.strip():
            raise ValueError("database must be a file path")
        origins = options.pop("allow_origins", [])
        pattern = r"(?:https?|resource)://[a-zA-Z0-9_.-]+(?::[0-9]{1,5})?|null"
        if not isinstance(origins, list) or any(
                not isinstance(x, str) or not re.fullmatch(pattern, x) for x in origins):
            raise ValueError("Expected exact origins, such as https://example.org or null")
        limits = {"port": 65535, "max_file_mib": 512, "session_hours": 8760,
                  "max_share_hours": 8760, "upload_hours": 168}
        for key, value in options.items():
            if key not in limits or type(value) is not int or not 1 <= value <= limits[key]:
                raise ValueError(f"Invalid configuration field or value: {key}")
        return cls((path.parent / database).resolve(), allow_origins=tuple(origins), **options)


def connect(config: Config):
    db = sqlite3.connect(config.database, isolation_level=None, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA synchronous=FULL")
    return db


def initialize(config: Config):
    config.database.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with closing(connect(config)) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version not in (0, 1):
            raise ValueError(f"Unsupported database version {version}")
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))


def new_id():
    return secrets.token_hex(16)


def username(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-zA-Z0-9_.@-]{1,80}", value):
        raise ValueError("Username must use 1-80 ASCII letters, digits or _.@-")
    return value.lower()


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 600_000)


def set_password(config: Config, name: str, password: str, *, change=False):
    name = username(name)
    if not 12 <= len(password) <= 512:
        raise ValueError("Password length must be between 12 and 512 characters")
    salt = secrets.token_bytes(16)
    digest = password_hash(password, salt)
    with closing(connect(config)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        user = db.execute("SELECT id FROM users WHERE username=?", (name,)).fetchone()
        if change:
            if not user:
                raise ValueError("No such user")
            db.execute("UPDATE users SET salt=?,password_hash=? WHERE id=?",
                       (salt, digest, user["id"]))
            db.execute("DELETE FROM sessions WHERE user_id=?", (user["id"],))
        else:
            if user:
                raise ValueError("Username already exists")
            db.execute("INSERT INTO users VALUES (?,?,?,?)", (new_id(), name, salt, digest))


def set_limits(config: Config, name: str, space_mib: int, projects: int):
    if not (0 <= space_mib <= 2**32 and 0 <= projects <= 2**32):
        raise ValueError("Expected nonnegative MiB and project counts up to 2**32")
    with closing(connect(config)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        user = db.execute("SELECT id FROM users WHERE username=?", (username(name),)).fetchone()
        if not user:
            raise ValueError("No such user")
        db.execute("INSERT OR REPLACE INTO limits VALUES (?,?,?)",
                   (user["id"], space_mib * 1024 * 1024, projects))


def digest_token(token):
    return hashlib.sha256(token.encode("utf-8")).digest()


def authenticate(db, name, password):
    user = db.execute("SELECT * FROM users WHERE username=?", (name,)).fetchone()
    # Also run the KDF on unknown names to avoid a cheap account enumeration oracle.
    computed = password_hash(password, user["salt"] if user else bytes(16))
    return user if user and hmac.compare_digest(user["password_hash"], computed) else None


def save_blob(db, sha256: str, size: int, stream: BinaryIO):
    inserted = db.execute("INSERT OR IGNORE INTO objects VALUES (?,?,zeroblob(?))",
                          (sha256, size, size))
    if inserted.rowcount:
        stream.seek(0)
        with db.blobopen("objects", "content", inserted.lastrowid) as blob:
            while block := stream.read(256 * 1024):
                blob.write(block)
            if blob.tell() != size:
                raise OSError("Incomplete temporary file")
