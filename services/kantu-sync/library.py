"""Personal collections, reversible trash batches and bounded local ZIP exports."""

import re
import sqlite3
import zipfile
from collections import defaultdict

from storage import new_id, username
from wire import Error, invalid, missing


MAX_ZIP = 256 * 1048576


def zip_component(name):
    # Reject drive prefixes, path components and aliases of reserved Windows names.
    stem = name.split(".", 1)[0].upper()
    if (not name or name in (".", "..") or name[-1] in (".", " ") or
            any(c in '/\\:<>"|?*' or ord(c) < 32 for c in name) or
            re.fullmatch("CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]", stem)):
        raise Error(409, "zip_name", "Rename entries unsafe for cross-platform extraction")
    return name


def build_zip(db, stream, entries):
    with zipfile.ZipFile(stream, "w", compression=zipfile.ZIP_STORED, allowZip64=False) as archive:
        for name, blob_id in entries:
            entry = zipfile.ZipInfo(name)
            if blob_id is None:
                archive.writestr(entry, b"")
                continue
            with db.blobopen("objects", "content", blob_id, readonly=True) as source:
                with archive.open(entry, "w") as member:
                    while block := source.read(256 * 1024):
                        member.write(block)
    if stream.tell() > MAX_ZIP:
        raise Error(413, "zip_limit", "Archive would exceed 256 MiB")


class Library:
    def favorite(self):
        flag = self.body.get("favorite")
        if type(flag) is not bool:
            invalid("Expected boolean favorite")
        if flag:
            self.db.execute("INSERT OR IGNORE INTO favorites VALUES (?,?,?)",
                            (self.user["id"], self.file, self.now))
        else:
            self.db.execute("DELETE FROM favorites WHERE user_id=? AND file=?",
                            (self.user["id"], self.file))
        return {"id": self.file, "favorite": flag}

    def collection(self, recent):
        user = self.user["id"]
        sql = ("SELECT fi.*, fav.file IS NOT NULL AS favorite, rec.lastOpenedAt FROM (" + self.FILE_INFO +
               ") fi JOIN members m ON m.workspace=fi.workspaceId AND m.user_id=? "
               "LEFT JOIN favorites fav ON fav.file=fi.id AND fav.user_id=m.user_id "
               "LEFT JOIN (SELECT file,max(seq) AS seq,max(created) AS lastOpenedAt FROM activity "
               "WHERE actor=? AND action='download' GROUP BY file) rec ON fi.id=rec.file "
               "WHERE fi.id NOT IN (SELECT file FROM trash_files) ")
        if recent:
            sql += "AND rec.seq IS NOT NULL ORDER BY rec.seq DESC LIMIT 100"
        else:
            sql += "AND fav.file IS NOT NULL ORDER BY fav.created DESC,fav.rowid DESC"
        items = [self.file_status(row) for row in self.rows(sql, user, user)]
        for item in items:
            item["favorite"] = bool(item["favorite"])
        return {"items": items}

    def favorites(self):
        return self.collection(False)

    def recent(self):
        return self.collection(True)

    CONTACTS = ("SELECT u.id,u.username FROM users u WHERE u.id<>?1 AND EXISTS "
                "(SELECT 1 FROM members m JOIN members p ON m.workspace=p.workspace "
                "WHERE m.user_id=?1 AND p.user_id=u.id)")

    def contacts(self):
        sql = ("SELECT c.*,a.remark FROM (" + self.CONTACTS + ") c "
               "JOIN contacts a ON a.peer=c.id AND a.user_id=?1 ORDER BY c.username")
        return {"items": self.rows(sql, self.user["id"])}

    def add_contact(self):
        try:
            name = username(self.body.get("username"))
        except ValueError:
            invalid("Invalid username")
        remark = self.body.get("remark", "")
        if not isinstance(remark, str) or len(remark) > 200:
            invalid("Invalid contact remark")
        user = self.user["id"]
        contact = self.one(self.CONTACTS + " AND u.username=?2", user, name)
        self.db.execute("INSERT OR REPLACE INTO contacts VALUES (?,?,?)", (user, contact["id"], remark))
        return {**contact, "remark": remark}

    def remove_contact(self):
        self.db.execute("DELETE FROM contacts WHERE user_id=? AND peer=?",
                        (self.user["id"], self.ids["contact"]))
        return {"ok": True}

    def selection(self, exporting=False):
        def requested(field):
            items = self.body.get(field, [])
            if not isinstance(items, list) or len(items) > 1000 or any(not isinstance(i, str) for i in items):
                invalid("Expected a list of up to 1000 IDs")
            return set(items)

        file_ids, folder_ids = requested("fileIds"), requested("folderIds")
        if not (file_ids or folder_ids):
            invalid("Select at least one file or folder")
        folders = self.folders()["items"]
        paths = {row["id"]: row for row in folders}
        children = defaultdict(list)
        for row in folders:
            children[row["parentId"]].append(row["id"])
        root = exporting and "" in folder_ids
        if root:
            folder_ids.remove("")
        if not folder_ids.issubset(paths):
            missing()
        stack = list(folder_ids) + ([""] if root else [])
        while stack:
            for child in children[stack.pop()]:
                if child not in folder_ids:
                    folder_ids.add(child)
                    stack.append(child)
        rows = self.rows("SELECT f.id,f.name,coalesce(f.folder,'') AS folderId,o.size,o.rowid AS blobId "
                         "FROM files f JOIN versions v ON f.id=v.file AND v.version=f.version "
                         "JOIN objects o ON o.sha256=v.sha256 WHERE f.workspace=? "
                         "AND f.id NOT IN (SELECT file FROM trash_files) ORDER BY f.rowid", self.workspace)
        if not file_ids.issubset(row["id"] for row in rows):
            missing()
        selected = [row for row in rows if root or row["id"] in file_ids or row["folderId"] in folder_ids]
        return paths, [row for row in folders if row["id"] in folder_ids], selected

    def export_zip(self):
        paths, directories, files = self.selection(exporting=True)
        if len(directories) + len(files) > 1000:
            raise Error(413, "zip_limit", "Select up to 1000 entries")
        plan, names = [], set()
        total = 22
        for entry in directories + files:
            parts = [zip_component(entry["name"])]
            parent = entry.get("folderId", entry.get("parentId"))
            while parent:
                if len(parts) >= 128 or parent not in paths:
                    raise Error(409, "zip_name", "Unsafe folder depth or broken hierarchy")
                parts.append(zip_component(paths[parent]["name"]))
                parent = paths[parent]["parentId"]
            name = "/".join(reversed(parts))
            if name.casefold() in names or len(name.encode()) > 4095:
                raise Error(409, "zip_name", "Names collide or path is too long")
            names.add(name.casefold())
            if "blobId" not in entry:
                name += "/"
            total += entry.get("size", 0) + 76 + 2 * len(name.encode())
            if total > MAX_ZIP:
                raise Error(413, "zip_limit", "Archive would exceed 256 MiB")
            plan.append((name, entry.get("blobId")))
        return {"zipPlan": plan}

    def trash_item(self, batch):
        record = self.one("SELECT b.id,b.workspace AS workspaceId,u.username AS actor,b.created AS createdAt "
                          "FROM trash_batches b JOIN users u ON b.actor=u.id WHERE b.id=? AND b.workspace=?",
                          batch, self.workspace)
        record["files"] = self.rows("SELECT f.id,f.name,coalesce(f.folder,'') AS folderId FROM files f "
                                    "JOIN trash_files t ON t.file=f.id WHERE t.batch=?", batch)
        record["folders"] = self.rows("SELECT f.id,f.name,coalesce(f.parent,'') AS parentId FROM folders f "
                                      "JOIN trash_folders t ON t.folder=f.id WHERE t.batch=?", batch)
        return record

    def trash(self):
        batches = self.rows("SELECT id FROM trash_batches WHERE workspace=? ORDER BY rowid DESC", self.workspace)
        return {"items": [self.trash_item(b["id"]) for b in batches]}

    def recycle(self):
        _, directories, files = self.selection()
        self.recycled_files = files
        batch = new_id()
        self.db.execute("INSERT INTO trash_batches VALUES (?,?,?,?)",
                        (batch, self.workspace, self.user["id"], self.now))
        for item in files:
            self.file = fid = item["id"]
            for approval in self.rows("SELECT id FROM approvals WHERE file=? AND state='pending'", fid):
                self.transition(approval["id"], "cancelled", "图纸已移入回收站")
            for table in ("shares", "distributions"):
                self.db.execute(f"UPDATE {table} SET revoked=? WHERE file=? AND revoked IS NULL",
                                (self.now, fid))
            self.db.execute("DELETE FROM upload_sessions WHERE file=?", (fid,))
            self.db.execute("INSERT INTO trash_files VALUES (?,?)", (fid, batch))
            # An impossible normalized filename releases the live name without erasing the original.
            self.db.execute("UPDATE files SET name_key=char(0)||id WHERE id=?", (fid,))
            self.event("file", fid)
        self.file = None
        for item in directories:
            fid = item["id"]
            self.db.execute("DELETE FROM upload_sessions WHERE folder=?", (fid,))
            self.db.execute("INSERT INTO trash_folders VALUES (?,?)", (fid, batch))
            self.db.execute("UPDATE folders SET name_key=char(0)||id WHERE id=?", (fid,))
            self.event("folder", fid)
        return self.trash_item(batch)

    def restore_batch(self):
        batch = self.ids["batch"]
        saved = self.trash_item(batch)
        for table, parent_key, kind in (("folders", "parentId", "folder"), ("files", "folderId", "file")):
            for item in saved[table]:
                if self.db.execute("SELECT 1 FROM trash_folders WHERE folder=? AND batch<>?",
                                   (item[parent_key], batch)).fetchone():
                    raise Error(409, "parent_trashed", "Restore the parent folder first")
                try:
                    self.db.execute(f"UPDATE {table} SET name_key=? WHERE id=?",
                                    (item["name"].casefold(), item["id"]))
                except sqlite3.IntegrityError as exc:
                    raise Error(409, "restore_conflict", "Original name is in use") from exc
                self.file = item["id"] if kind == "file" else None
                self.event(kind, item["id"])
        self.file = None
        self.db.execute("DELETE FROM trash_batches WHERE id=?", (batch,))
        return {"ok": True}
