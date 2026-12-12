"""Resumable uploads. All changes share the existing SQLite transaction and file writer."""

import hashlib
import json
import re
import tempfile

from storage import new_id
from wire import Error, encode, filename, integer, invalid, missing


MAX_CHUNK = 4 * 1024 * 1024
MAX_PARTS = 4096


def checksum(value):
    if not isinstance(value, str) or not re.fullmatch("[0-9a-f]{64}", value):
        invalid("Expected lowercase SHA-256 hex digest")
    return value


def purge_expired(db, now):
    """Keep short-lived tombstones so disconnected clients can distinguish expiry."""
    db.execute("DELETE FROM upload_chunks WHERE upload IN "
               "(SELECT id FROM upload_sessions WHERE expires<=?)", (now,))
    db.execute("DELETE FROM upload_sessions WHERE expires<=?", (now - 7 * 86400,))


class Transfers:
    def reserved(self, owner):
        return self.one(
            "SELECT coalesce(sum(s.size),0) AS bytes FROM upload_sessions s "
            "JOIN members m ON m.workspace=s.workspace AND m.role='owner' "
            "WHERE m.user_id=? AND s.expires>? AND s.result IS NULL AND s.id!=?",
            owner, self.now, self.ids.get("upload", ""))["bytes"]

    def check_space(self, digest, size, reserving=False):
        owner = self.one("SELECT user_id FROM members WHERE workspace=? AND role='owner'",
                         self.workspace)["user_id"]
        usage = self.usage(owner)
        limit = usage["spaceLimit"]
        if not limit:
            return
        held = self.reserved(owner)
        if usage["spaceUsed"] + held + size <= limit:
            return
        # File content may already exist in this owner’s projects. Never grant access by hash.
        same = self.db.execute(
            "SELECT 1 FROM versions v JOIN files f ON f.id=v.file JOIN objects o ON v.sha256=o.sha256 "
            "JOIN members m ON m.workspace=f.workspace WHERE m.user_id=? AND m.role='owner' "
            "AND v.sha256=? AND o.size=? LIMIT 1", (owner, digest, size)).fetchone()
        if not same or (reserving and held + size > limit):
            raise Error(409, "space_limit", "Storage quota including pending uploads exceeded")

    def session_row(self, uid):
        row = self.one("SELECT * FROM upload_sessions WHERE id=? AND user_id=?", uid, self.user["id"])
        if row["expires"] <= self.clock():
            raise Error(410, "upload_expired", "Restart this expired upload")
        return row

    def progress(self, row):
        count = (row["size"] + row["chunk_size"] - 1) // row["chunk_size"]
        parts = self.rows("SELECT part,length(content) AS bytes FROM upload_chunks "
                          "WHERE upload=? ORDER BY part", row["id"])
        result = {"id": row["id"], "workspaceId": row["workspace"], "fileId": row["file"] or "",
                  "name": row["name"], "folderId": row["folder"] or "", "baseVersion": row["base"],
                  "size": row["size"], "sha256": row["sha256"], "chunkSize": row["chunk_size"],
                  "chunkCount": count, "received": [p["part"] for p in parts],
                  "receivedBytes": sum(p["bytes"] for p in parts), "expiresAt": row["expires"],
                  "status": "open"}
        if row["result"]:
            result.update(status="completed", received=list(range(count)), receivedBytes=row["size"],
                          result=json.loads(row["result"]))
        return result

    def upload_status(self):
        return self.progress(self.upload_row)

    def uploads(self):
        pending = self.rows("SELECT * FROM upload_sessions WHERE workspace=? AND user_id=? "
                            "AND result IS NULL AND expires>? ORDER BY rowid DESC",
                            self.workspace, self.user["id"], self.now)
        return {"items": [self.progress(row) for row in pending]}

    def start_upload(self):
        purge_expired(self.db, self.now)
        size = integer(self.body.get("size"), "size")
        if size > self.config.max_file_mib * 1048576:
            raise Error(413, "too_large", "File exceeds configured maximum")
        digest = checksum(self.body.get("sha256"))
        unit = integer(self.body.get("chunkSize", 1048576), "chunkSize", maximum=MAX_CHUNK)
        if size > unit * MAX_PARTS:
            invalid("Use larger chunks, at most 4096 per upload")
        if "fileId" in self.body:
            if "name" in self.body or "folderId" in self.body:
                invalid("A new version cannot rename or move the file")
            self.file = self.body["fileId"]
            if not isinstance(self.file, str):
                invalid("Invalid fileId")
            target = self.one("SELECT name,folder FROM files WHERE id=? AND workspace=? AND id NOT IN "
                              "(SELECT file FROM trash_files)",
                              self.file, self.workspace)
            base = self.next_version(self.body) - 1
            name, folder = target["name"], target["folder"]
        else:
            if "baseVersion" in self.body:
                invalid("Missing fileId")
            base = None
            name = filename(self.body.get("name"))
            folder = self.folder_id(self.body.get("folderId"))
            if self.db.execute("SELECT 1 FROM files WHERE workspace=? AND folder IS ? AND name_key=?",
                               (self.workspace, folder, name.casefold())).fetchone():
                raise Error(409, "name_taken", "File name already in use")
        active = self.one("SELECT count(*) AS n FROM upload_sessions WHERE user_id=? "
                          "AND expires>? AND result IS NULL", self.user["id"], self.now)
        if active["n"] >= 8:
            raise Error(409, "upload_limit", "Finish or cancel one of the eight pending uploads")
        self.check_space(digest, size, reserving=True)
        uid = new_id()
        self.db.execute("INSERT INTO upload_sessions VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL)",
                        (uid, self.user["id"], self.workspace, self.file, folder, name, base, size,
                         digest, unit, self.now + self.config.upload_hours * 3600))
        return self.progress(self.session_row(uid))

    def upload_chunk(self):
        row = self.upload_row
        if row["result"]:
            raise Error(409, "upload_completed", "Upload already committed")
        maximum = (row["size"] - 1) // row["chunk_size"]
        index = integer(self.query.get("index"), "index", minimum=0, maximum=maximum)
        digest, size, stream = self.upload
        if size != min(row["chunk_size"], row["size"] - index * row["chunk_size"]):
            invalid("Wrong chunk length")
        if digest != checksum(self.query.get("sha256")):
            raise Error(422, "chunk_checksum", "Chunk digest mismatch")
        existing = self.db.execute("SELECT sha256 FROM upload_chunks WHERE upload=? AND part=?",
                                   (row["id"], index)).fetchone()
        if existing and existing["sha256"] != digest:
            raise Error(409, "chunk_conflict", "Chunk already received with different data")
        if not existing:
            stream.seek(0)
            self.db.execute("INSERT INTO upload_chunks VALUES (?,?,?,?)",
                            (row["id"], index, digest, stream.read()))
        total = self.one("SELECT sum(length(content)) AS n FROM upload_chunks WHERE upload=?", row["id"])
        return {"index": index, "sha256": digest, "receivedBytes": total["n"]}

    def complete_upload(self):
        row = self.upload_row
        if row["result"]:
            return json.loads(row["result"])
        status = self.progress(row)
        if status["receivedBytes"] != row["size"] or len(status["received"]) != status["chunkCount"]:
            raise Error(409, "incomplete", "Some chunks are missing", received=status["received"])
        self.file = row["file"]
        if self.file:
            self.query = {"baseVersion": row["base"]}
            self.next_version(self.query)
        else:
            self.query = {"name": row["name"], "folderId": row["folder"]}
        digest = hashlib.sha256()
        with tempfile.TemporaryFile(dir=self.config.database.parent) as stream:
            for part in self.db.execute("SELECT content,sha256 FROM upload_chunks WHERE upload=? "
                                        "ORDER BY part", (row["id"],)):
                if hashlib.sha256(part["content"]).hexdigest() != part["sha256"]:
                    raise Error(422, "chunk_checksum", "Stored chunk failed verification")
                stream.write(part["content"])
                digest.update(part["content"])
            if digest.hexdigest() != row["sha256"]:
                raise Error(422, "file_checksum", "File digest mismatch")
            if self.clock() >= row["expires"]:
                raise Error(410, "upload_expired", "Upload expired during assembly")
            self.upload = (row["sha256"], row["size"], stream)
            result = self.new_version() if self.file else self.new_file()
        self.db.execute("UPDATE upload_sessions SET result=? WHERE id=?",
                        (encode(result).decode(), row["id"]))
        self.db.execute("DELETE FROM upload_chunks WHERE upload=?", (row["id"],))
        return result

    def cancel_upload(self):
        if self.upload_row["result"]:
            raise Error(409, "upload_completed", "Committed files cannot be cancelled")
        self.db.execute("DELETE FROM upload_sessions WHERE id=?", (self.upload_row["id"],))
        return {"ok": True}
