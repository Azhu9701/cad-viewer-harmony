"""Project administration and raster-only, version-bound share previews."""

import base64
import hashlib
import json
import sqlite3
import struct
import zlib

from storage import new_id, username
from wire import Error, encode, filename, forbidden, integer, invalid, text


def canonical_png(width, height, rgba):
    """Produce RGB only. No source containers, metadata, links, ICC profiles or hidden pixels."""
    def block(tag, payload):
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", zlib.crc32(tag + payload))

    scanlines = bytearray()
    stride = width * 4
    for pos in range(0, len(rgba), stride):
        row = rgba[pos:pos + stride]
        rgb = bytearray(width * 3)
        rgb[0::3], rgb[1::3], rgb[2::3] = row[0::4], row[1::4], row[2::4]
        alphas = row[3::4]
        if alphas.count(255) != width:
            for x, alpha in enumerate(alphas):
                if alpha != 255:
                    for channel in range(x * 3, x * 3 + 3):
                        rgb[channel] = 255 - ((255 - rgb[channel]) * alpha + 127) // 255
        scanlines.append(0)
        scanlines.extend(rgb)
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + block(b"IHDR", header) +
            block(b"IDAT", zlib.compress(scanlines, 3)) + block(b"IEND", b""))


class Collaboration:
    def project(self):
        return self.one("SELECT w.id,w.name,coalesce(p.description,'') AS description, "
                        "coalesce(p.status,'active') AS status,coalesce(p.revision,0) AS revision "
                        "FROM workspaces w LEFT JOIN projects p ON p.workspace=w.id WHERE w.id=?",
                        self.workspace)

    def update_project(self):
        old = self.project()
        if not (self.body.keys() & {"name", "description", "status"}):
            invalid("Supply a project setting")
        if "expectedRevision" in self.body:
            revision = integer(self.body["expectedRevision"], "expectedRevision", minimum=0)
            if revision != old["revision"]:
                raise Error(409, "project_conflict", "Project changed", currentRevision=old["revision"])
        status = self.body.get("status", old["status"])
        if status not in ("active", "paused", "completed", "archived"):
            invalid("Invalid project status")
        description = self.body.get("description", old["description"])
        if not isinstance(description, str) or len(description) > 4096:
            invalid("Invalid project description")
        name = text(self.body.get("name", old["name"]), "name", 120)
        self.db.execute("UPDATE workspaces SET name=? WHERE id=?", (name, self.workspace))
        self.db.execute("INSERT OR REPLACE INTO projects VALUES (?,?,?,?)",
                        (self.workspace, description, status, old["revision"] + 1))
        self.event("project", self.workspace)
        return self.project()

    def sync(self):
        latest = self.one("SELECT coalesce(max(seq),0) AS seq FROM changes WHERE workspace=?",
                          self.workspace)["seq"]
        return {**self.changes(), "project": self.project(), "role": self.role, "latest": latest,
                "dashboard": self.dashboard()}

    def move_file(self):
        if "name" not in self.body and "folderId" not in self.body:
            invalid("Supply a file name or folder")
        old = self.file_info()
        if "baseVersion" in self.body:
            self.check_base(self.body, old)
        name = filename(self.body.get("name", old["name"]))
        folder = self.folder_id(self.body.get("folderId", old["folderId"]))
        try:
            self.db.execute("UPDATE files SET name=?,name_key=?,folder=? WHERE id=?",
                            (name, name.casefold(), folder, self.file))
        except sqlite3.IntegrityError as exc:
            raise Error(409, "name_taken", "File name already in use") from exc
        self.event("file", self.file)
        return self.file_info()

    def project_comments(self):
        archived = self.query.get("archived", "all")
        if archived not in ("0", "1", "all"):
            invalid("Invalid archive filter")
        try:
            author = username(self.query["author"]) if "author" in self.query else None
        except ValueError:
            invalid("Invalid username")
        rows = self.rows(
            "SELECT c.id,c.file AS fileId,f.name,c.version,c.anchor,c.body AS text,c.archived, "
            "u.username AS author,c.created AS createdAt FROM comments c JOIN files f ON c.file=f.id "
            "JOIN users u ON u.id=c.author WHERE f.workspace=? AND f.id NOT IN (SELECT file FROM trash_files) "
            "AND (?='all' OR c.archived=?) "
            "AND (? IS NULL OR u.username=?) ORDER BY c.rowid DESC",
            self.workspace, archived, archived, author, author)
        grouped = {}
        for row in rows:
            row["archived"] = bool(row["archived"])
            row["anchor"] = json.loads(row["anchor"])
            grouped[row["id"]] = row["replies"] = []
        if grouped:
            replies = self.rows(
                "SELECT r.id,r.comment AS commentId,r.body AS text,u.username AS author, "
                "r.created AS createdAt FROM replies r JOIN users u ON u.id=r.author "
                "JOIN comments c ON c.id=r.comment JOIN files f ON f.id=c.file "
                "WHERE f.workspace=? ORDER BY r.rowid", self.workspace)
            for reply in replies:
                if reply["commentId"] in grouped:
                    grouped[reply["commentId"]].append(reply)
        return {"items": rows}

    def edit_comment(self):
        cid = self.ids["comment"]
        if not self.body:
            invalid("Missing comment fields")
        item = self.one("SELECT author,archived FROM comments WHERE id=?", cid)
        mine = item["author"] == self.user["id"]
        if not mine and (self.role == "commenter" or self.body.keys() - {"archived"}):
            forbidden()
        if "archived" in self.body:
            archived = self.body["archived"]
            if type(archived) is not bool:
                invalid("archived must be boolean")
            self.db.execute("UPDATE comments SET archived=? WHERE id=?", (archived, cid))
        if "text" in self.body:
            self.db.execute("UPDATE comments SET body=? WHERE id=?", (text(self.body["text"], "text"), cid))
        if "anchor" in self.body:
            anchor = self.body["anchor"]
            if not isinstance(anchor, dict) or len(encode(anchor)) > 8192:
                invalid("Invalid anchor")
            self.db.execute("UPDATE comments SET anchor=? WHERE id=?", (encode(anchor).decode(), cid))
        self.event("comment", cid)
        return self.threads(cid)[0]

    def edit_reply(self):
        rid = self.ids["reply"]
        row = self.one("SELECT author,created FROM replies WHERE id=?", rid)
        if row["author"] != self.user["id"]:
            forbidden()
        body = text(self.body.get("text"), "text")
        self.db.execute("UPDATE replies SET body=? WHERE id=?", (body, rid))
        self.event("comment", self.ids["comment"])
        return {"id": rid, "commentId": self.ids["comment"], "text": body,
                "author": self.user["username"], "createdAt": row["created"]}

    def delete_comment(self):
        cid = self.ids["comment"]
        rid = self.ids.get("reply")
        author = (self.one("SELECT author FROM replies WHERE id=?", rid) if rid else
                  self.one("SELECT author FROM comments WHERE id=?", cid))["author"]
        if author != self.user["id"] and self.role == "commenter":
            forbidden()
        if rid:
            self.db.execute("DELETE FROM replies WHERE id=?", (rid,))
        else:
            self.db.execute("DELETE FROM replies WHERE comment=?", (cid,))
            self.db.execute("DELETE FROM comments WHERE id=?", (cid,))
        # Retire old receipts too. Replaying a deleted comment must not resurrect its contents.
        candidates = self.rows("SELECT rowid,result FROM requests WHERE instr(result,?)>0",
                               json.dumps(rid or cid))
        for receipt in candidates:
            result = json.loads(receipt["result"])
            matches = result.get("id") == (rid or cid)
            if rid:
                matches |= any(r["id"] == rid for r in result.get("replies", []))
            else:
                matches |= result.get("commentId") == cid
            if matches:
                self.db.execute("UPDATE requests SET result=? WHERE rowid=?",
                                ('{"gone":true}', receipt["rowid"]))
        self.event("comment", cid)
        return {"ok": True}

    def delete_reply(self):
        return self.delete_comment()

    def preview_info(self):
        version = self.selected_version(self.query)
        row = self.db.execute("SELECT id,width,height,created AS createdAt FROM raster_previews "
                              "WHERE file=? AND version=? AND author=? ORDER BY rowid DESC LIMIT 1",
                              (self.file, version, self.user["id"])).fetchone()
        return {"ready": bool(row), "version": version, **(dict(row) if row else {})}

    def make_preview(self):
        if "version" not in self.query:
            invalid("Pin the source version")
        version = self.selected_version(self.query)
        width = integer(self.query.get("width"), "width", maximum=1600)
        height = integer(self.query.get("height"), "height", maximum=1600)
        digest, size, stream = self.upload
        if width * height > 1600000 or size != width * height * 4:
            invalid("Expected a bounded RGBA pixel buffer")
        source = self.one("SELECT sha256 FROM versions WHERE file=? AND version=?",
                          self.file, version)["sha256"]
        stream.seek(0)
        png = canonical_png(width, height, stream.read())
        if source in (digest, hashlib.sha256(png).hexdigest()):
            invalid("The source file cannot serve as a preview")
        self.db.execute("DELETE FROM share_rasters WHERE share IN (SELECT id FROM shares "
                        "WHERE revoked IS NOT NULL OR expires<=? OR (max_uses>0 AND uses>=max_uses))",
                        (self.now,))
        self.db.execute("DELETE FROM raster_previews WHERE author=? AND id NOT IN "
                        "(SELECT preview FROM share_rasters) AND created<=?",
                        (self.user["id"], self.now - 3600))
        if self.one("SELECT count(*) AS n FROM raster_previews WHERE author=?",
                    self.user["id"])["n"] >= 64:
            raise Error(409, "preview_limit", "Too many retained preview snapshots")
        pid = new_id()
        self.db.execute("INSERT INTO raster_previews VALUES (?,?,?,?,?,?,?,?)",
                        (pid, self.file, version, self.user["id"], width, height, png, self.now))
        return {"id": pid, "ready": True, "version": version, "width": width, "height": height}

    def attach_preview(self, share, version):
        pid = self.body.get("previewId")
        if "previewId" in self.body and (not isinstance(pid, str) or not pid):
            invalid("Invalid preview ID")
        found = self.db.execute(
            "SELECT id FROM raster_previews WHERE file=? AND version=? AND author=? "
            "AND (? IS NULL OR id=?) ORDER BY rowid DESC LIMIT 1",
            (self.file, version, self.user["id"], pid, pid)).fetchone()
        if not found:
            raise Error(409, "preview_missing", "Create a preview for this file version first")
        self.db.execute("INSERT INTO share_rasters VALUES (?,?)", (share, found["id"]))

    def shared_preview(self, share):
        row = self.db.execute("SELECT p.width,p.height,p.png FROM share_rasters r "
                              "JOIN raster_previews p ON r.preview=p.id WHERE r.share=? "
                              "AND p.file=? AND p.version=? AND p.author=?",
                              (share["id"], share["file"], share["version"], share["author"])).fetchone()
        if row:
            return {"width": row["width"], "height": row["height"], "type": "image/png",
                    "data": base64.b64encode(row["png"]).decode("ascii")}
