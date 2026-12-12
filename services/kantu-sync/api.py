"""Kantu v1 API. Authorize every call before reading the idempotency ledger."""

import hashlib
import hmac
import json
import re
import secrets
from dataclasses import dataclass

from storage import authenticate, digest_token, new_id, password_hash, save_blob, username


from wire import Error, encode, filename, forbidden, integer, invalid, missing, text
from transfers import Transfers
from live import HUB
from collaboration import Collaboration
from library import Library


@dataclass(frozen=True)
class Route:
    method: str
    path: str
    action: str
    role: str = ""
    query: str = ""
    body: str = ""

    def pattern(self):
        pattern = re.sub(r"{([a-z]+)}", r"(?P<\1>[a-f0-9]{32})", self.path)
        return re.compile(pattern)


W = "/v1/workspaces/{workspace}"
F = "/v1/files/{file}"
C = "/v1/comments/{comment}"
ROLES = ("viewer", "commenter", "editor", "owner")
U = "/v1/uploads/{upload}"
R = "/v1/replies/{reply}"
ROUTES = [
    Route("GET", W + "/trash", "trash", "editor"),
    Route("POST", W + "/trash", "recycle", "editor", body="fileIds folderIds"),
    Route("POST", W + "/trash/{batch}/restore", "restore_batch", "editor"),
    Route("POST", W + "/export", "export_zip", "viewer", body="fileIds folderIds"),
    Route("GET", "/v1/recent", "recent"),
    Route("GET", "/v1/favorites", "favorites"),
    Route("POST", F + "/favorite", "favorite", "viewer", body="favorite"),
    Route("GET", "/v1/contacts", "contacts"),
    Route("POST", "/v1/contacts", "add_contact", body="username remark"),
    Route("DELETE", "/v1/contacts/{contact}", "remove_contact"),
    Route("GET", W + "/uploads", "uploads", "editor"),
    Route("POST", W + "/uploads", "start_upload", "editor",
          body="name folderId fileId baseVersion size sha256 chunkSize"),
    Route("GET", U, "upload_status", "editor"),
    Route("POST", U + "/chunks", "upload_chunk", "editor", "index sha256", "binary"),
    Route("POST", U + "/complete", "complete_upload", "editor"),
    Route("DELETE", U, "cancel_upload", "editor"),
    Route("GET", F + "/previews", "preview_info", "editor", "version"),
    Route("POST", F + "/previews", "make_preview", "editor", "version width height", "binary"),
    Route("GET", W + "/project", "project", "viewer"),
    Route("PATCH", W + "/project", "update_project", "owner",
          body="name status description expectedRevision"),
    Route("GET", W + "/sync", "sync", "viewer", "after"),
    Route("GET", W + "/comments", "project_comments", "viewer", "archived author"),
    Route("PATCH", F, "move_file", "editor", body="name folderId baseVersion"),
    Route("DELETE", C, "delete_comment", "commenter"),
    Route("PATCH", R, "edit_reply", "commenter", body="text"),
    Route("DELETE", R, "delete_reply", "commenter"),
    Route("POST", "/v1/login", "login", body="username password"),
    Route("POST", "/v1/logout", "logout"),
    Route("GET", "/v1/me", "me"),
    Route("GET", "/v1/usage", "usage"),
    Route("GET", "/v1/workspaces", "workspaces"),
    Route("POST", "/v1/workspaces", "new_workspace", body="name"),
    Route("GET", W + "/members", "members", "owner"),
    Route("GET", W + "/activity", "activity", "viewer", "after"),
    Route("GET", W + "/dashboard", "dashboard", "viewer"),
    Route("GET", W + "/messages/export", "export_messages", "viewer"),
    Route("POST", W + "/transfer", "transfer", "owner", body="username removeSelf"),
    Route("POST", W + "/members", "set_member", "owner", body="username role"),
    Route("DELETE", W + "/members/{member}", "remove_member", "owner"),
    Route("GET", W + "/folders", "folders", "viewer"),
    Route("POST", W + "/folders", "new_folder", "editor", body="name parentId"),
    Route("GET", W + "/files", "files", "viewer", "folderId archived"),
    Route("POST", W + "/files", "new_file", "editor", "name folderId", "binary"),
    Route("GET", W + "/messages", "messages", "viewer", "after"),
    Route("POST", W + "/messages", "post_message", "commenter", body="text"),
    Route("GET", W + "/approvals", "approvals", "viewer", "status"),
    Route("POST", F + "/approvals", "request_approval", "editor", body="assignee version note"),
    Route("POST", "/v1/approvals/{approval}/decision", "decide", "commenter", body="decision note"),
    Route("GET", F + "/distributions", "distributions", "editor"),
    Route("POST", F + "/distributions", "distribute", "editor", body="username version ttlSeconds"),
    Route("DELETE", "/v1/distributions/{distribution}", "recall", "editor"),
    Route("GET", "/v1/inbox", "inbox"),
    Route("POST", "/v1/distributions/{distribution}/claim", "claim"),
    Route("GET", "/v1/distributions/{distribution}/download", "receive"),
    Route("GET", W + "/changes", "changes", "viewer", "after"),
    Route("GET", F, "file_info", "viewer"),
    Route("PATCH", F + "/archive", "archive_file", "editor", body="archived baseVersion"),
    Route("POST", F + "/voice", "voice", "viewer", body="op peer call sdp candidates"),
    Route("POST", F + "/live", "live", "viewer", body="op version following peer view laser"),
    Route("GET", F + "/download", "download", "viewer", "version"),
    Route("GET", F + "/versions", "versions", "viewer"),
    Route("POST", F + "/versions", "new_version", "editor", "baseVersion", "binary"),
    Route("POST", F + "/restore", "restore", "editor", body="version baseVersion"),
    Route("GET", F + "/comments", "comments", "viewer", "version"),
    Route("POST", F + "/comments", "new_comment", "commenter", body="version text anchor"),
    Route("POST", C + "/replies", "reply", "commenter", body="text"),
    Route("PATCH", C, "edit_comment", "commenter", body="archived text anchor"),
    Route("GET", F + "/shares", "shares", "editor"),
    Route("POST", F + "/shares", "new_share", "editor",
          body="ttlSeconds version password maxUses allowDownload showName showComments showPreview previewId"),
    Route("POST", r"/s/{share}\.(?P<signature>[a-f0-9]{64})/open", "open_share", body="password download"),
    Route("DELETE", "/v1/shares/{share}", "revoke", "editor"),
    Route("GET", r"/s/{share}\.(?P<signature>[a-f0-9]{64})", "public_download"),
]
PATTERNS = [(route, route.pattern()) for route in ROUTES]


def match(method, path):
    for route, pattern in PATTERNS:
        if route.method == method and (found := pattern.fullmatch(path)):
            return route, found.groupdict()
    missing()


class API(Transfers, Collaboration, Library):
    def __init__(self, db, config, clock, route, ids, query, token, key):
        self.db = db
        self.config = config
        self.clock = clock
        self.route = route
        self.ids = ids
        self.query = query
        self.token = token
        self.key = key
        self.file = ids.get("file")
        self.workspace = ids.get("workspace")
        self.user = None
        self.role = None

    def one(self, sql, *args):
        row = self.db.execute(sql, args).fetchone()
        if not row:
            missing()
        return dict(row)

    def rows(self, sql, *args):
        return [dict(row) for row in self.db.execute(sql, args)]

    def authorize(self):
        if self.route.action in ("login", "public_download", "open_share"):
            return
        self.user = self.db.execute(
            "SELECT u.id,u.username FROM sessions s JOIN users u ON u.id=s.user_id "
            "WHERE s.digest=? AND s.expires>?", (digest_token(self.token), self.clock())
        ).fetchone()
        if not self.user:
            raise Error(401, "unauthorized", "Please sign in")
        if self.route.action in ("claim", "receive"):
            self.delivery = self.one("SELECT * FROM distributions WHERE id=? AND recipient=?",
                                     self.ids["distribution"], self.user["id"])
            if self.delivery["revoked"] is not None or self.delivery["expires"] <= self.clock():
                raise Error(410, "unavailable", "Distribution expired or recalled")
        if not self.route.role:
            return
        if "upload" in self.ids:
            self.upload_row = self.session_row(self.ids["upload"])
            self.workspace = self.upload_row["workspace"]
        if "reply" in self.ids:
            self.ids["comment"] = self.one("SELECT comment FROM replies WHERE id=?",
                                           self.ids["reply"])["comment"]
        if "approval" in self.ids:
            self.file = self.one("SELECT file FROM approvals WHERE id=?", self.ids["approval"])["file"]
        if "distribution" in self.ids:
            self.file = self.one("SELECT file FROM distributions WHERE id=?",
                                 self.ids["distribution"])["file"]
        if "comment" in self.ids:
            self.file = self.one("SELECT file FROM comments WHERE id=?", self.ids["comment"])["file"]
        if "share" in self.ids:
            self.file = self.one("SELECT file FROM shares WHERE id=?", self.ids["share"])["file"]
        if self.file:
            self.workspace = self.one("SELECT workspace FROM files WHERE id=? AND id NOT IN "
                                      "(SELECT file FROM trash_files)", self.file)["workspace"]
        self.role = self.one("SELECT role FROM members WHERE workspace=? AND user_id=?",
                             self.workspace, self.user["id"])["role"]
        if ROLES.index(self.role) < ROLES.index(self.route.role):
            forbidden()

    def execute(self, body, upload=None):
        self.body = body
        self.upload = upload
        if self.route.action == "login":
            return self.login()
        writing = self.route.method != "GET" or self.route.action in (
            "public_download", "download", "receive", "export_messages")
        self.db.execute("BEGIN IMMEDIATE" if writing and self.route.action not in ("voice", "live") else "BEGIN")
        self.authorize()
        self.now = int(self.clock())
        if self.route.action == "live":
            result = HUB.handle(self)
        elif self.route.action == "voice":
            # Voice signaling is ephemeral. Never write SDP or ICE to replay or audit tables.
            from voice import handle_voice
            result = handle_voice(self)
        elif self.route.action == "export_zip":
            result = self.invoke()
        elif self.route.action in ("upload_chunk", "complete_upload", "cancel_upload"):
            # Chunk identity and the completion receipt are scoped to the expiring session.
            if self.route.action == "complete_upload" and not self.upload_row["result"]:
                result = self.invoke()
            else:
                result = getattr(self, self.route.action)()
        elif self.route.method != "GET" and self.user and self.key and self.route.action != "logout":
            result = self.idempotent()
        else:
            result = self.invoke()
        # Signed download paths never enter the replay ledger.
        if self.route.action == "new_share":
            sid = result["id"]
            result["path"] = f"/s/{sid}.{self.signature(sid)}"
        self.db.commit()
        if self.route.action == "recycle" and getattr(self, "recycled_files", None):
            HUB.discard(self.config.database, self.workspace, self.recycled_files)
        return result

    def invoke(self):
        action = self.route.action
        result = getattr(self, action)()
        if action == "archive_file" and not result["archived"]:
            action = "unarchive_file"
        if self.route.method == "GET" and action not in (
                "download", "receive", "public_download", "export_messages"):
            return result
        if result.get("landingPage") or action == "favorite":
            return result
        if action == "new_workspace":
            self.workspace = result["id"]
        if action in ("claim", "receive"):
            self.file = self.delivery["file"]
        if self.file and not self.workspace:
            self.workspace = self.one("SELECT workspace FROM files WHERE id=? AND id NOT IN "
                                      "(SELECT file FROM trash_files)", self.file)["workspace"]
        if self.workspace:
            target = (result.get("id") or self.ids.get("share") or self.ids.get("distribution")
                      or self.ids.get("member") or self.file)
            actor = self.user["id"] if self.user else None
            self.db.execute("INSERT INTO activity(workspace,actor,action,target,file,created) "
                            "VALUES (?,?,?,?,?,?)", (self.workspace, actor, action, target, self.file, self.now))
        return result

    def idempotent(self):
        if not re.fullmatch(r"[a-zA-Z0-9._:-]{1,128}", self.key):
            invalid("Invalid Idempotency-Key")
        identity = (self.user["id"], self.key)
        parts = [self.route.action, self.ids, self.query, self.body,
                 self.upload[0] if self.upload else None]
        if "password" in self.body:
            # Do not leave a fast password verifier in the replay ledger.
            salt = digest_token(":".join(identity))
            fingerprint = hashlib.pbkdf2_hmac("sha256", encode(parts), salt, 600_000)
        else:
            fingerprint = hashlib.sha256(encode(parts)).digest()
        previous = self.db.execute("SELECT * FROM requests WHERE user_id=? AND request_key=?",
                                   identity).fetchone()
        if previous:
            if previous["fingerprint"] != fingerprint:
                raise Error(409, "key_reused", "Use a fresh key for a different request")
            previous_result = json.loads(previous["result"])
            if previous_result.get("gone"):
                raise Error(410, "gone", "The original item was removed")
            if self.route.action == "start_upload":
                return self.progress(self.session_row(previous_result["id"]))
            return previous_result
        result = self.invoke()
        self.db.execute("INSERT INTO requests VALUES (?,?,?,?)",
                        (*identity, fingerprint, encode(result).decode()))
        return result

    def login(self):
        try:
            name = username(self.body.get("username"))
        except ValueError:
            name = ""
        password = self.body.get("password")
        if not isinstance(password, str) or len(password) > 512:
            invalid("Invalid password")
        user = authenticate(self.db, name, password)
        self.db.execute("BEGIN IMMEDIATE")
        # A concurrent password change must not issue a new session under the old password.
        if not user or not self.db.execute("SELECT 1 FROM users WHERE id=? AND password_hash=?",
                                          (user["id"], user["password_hash"])).fetchone():
            raise Error(401, "invalid_credentials", "Invalid username or password")
        token = secrets.token_urlsafe(32)
        now = int(self.clock())
        expires = now + self.config.session_hours * 3600
        self.db.execute("DELETE FROM sessions WHERE expires<=?", (now,))
        self.db.execute("INSERT INTO sessions VALUES (?,?,?)",
                        (digest_token(token), user["id"], expires))
        self.db.commit()
        return {"user": {"id": user["id"], "username": name}, "token": token, "expiresAt": expires}

    def me(self):
        return dict(self.user)

    def logout(self):
        self.db.execute("DELETE FROM sessions WHERE digest=?", (digest_token(self.token),))
        return {"ok": True}

    def workspaces(self):
        return {"items": self.rows("SELECT w.id,w.name,m.role FROM workspaces w "
                                   "JOIN members m ON m.workspace=w.id WHERE m.user_id=? "
                                   "ORDER BY w.rowid", self.user["id"])}

    def new_workspace(self):
        name = text(self.body.get("name"), "name", 120)
        usage = self.usage()
        if usage["projectLimit"] and usage["projectCount"] >= usage["projectLimit"]:
            raise Error(409, "project_limit", "Workspace limit reached")
        wid = new_id()
        self.db.execute("INSERT INTO workspaces VALUES (?,?)", (wid, name))
        self.db.execute("INSERT INTO members VALUES (?,?,?)", (wid, self.user["id"], "owner"))
        return {"id": wid, "name": name, "role": "owner"}

    def members(self):
        return {"items": self.rows("SELECT u.id,u.username,m.role FROM members m JOIN users u "
                                   "ON u.id=m.user_id WHERE workspace=? ORDER BY u.username",
                                   self.workspace)}

    def set_member(self):
        try:
            name = username(self.body.get("username"))
        except ValueError:
            invalid("Invalid username")
        role = self.body.get("role")
        if role not in ROLES[:-1]:
            invalid("Invalid member role")
        member = self.one("SELECT id,username FROM users WHERE username=?", name)
        self.change_member(member["id"], role)
        return {**member, "role": role}

    def remove_member(self):
        self.change_member(self.ids["member"], None)
        return {"ok": True}

    def change_member(self, uid, role, *, transfer=False):
        if uid == self.user["id"] and not transfer:
            forbidden()
        if role is None:
            if not self.db.execute("DELETE FROM members WHERE workspace=? AND user_id=?",
                                   (self.workspace, uid)).rowcount:
                missing()
        else:
            self.db.execute("INSERT INTO members VALUES (?,?,?) ON CONFLICT(workspace,user_id) "
                            "DO UPDATE SET role=excluded.role", (self.workspace, uid, role))
        if role not in ("commenter", "editor"):
            pending = self.rows("SELECT id,file FROM approvals WHERE assignee=? AND state='pending' "
                                "AND file IN (SELECT id FROM files WHERE workspace=?)", uid, self.workspace)
            for item in pending:
                self.file = item["file"]
                self.transition(item["id"], "cancelled", "审批人权限已变更")
        if role != "editor":
            self.db.execute("DELETE FROM upload_sessions WHERE user_id=? AND workspace=?",
                            (uid, self.workspace))
            self.db.execute("UPDATE distributions SET revoked=? WHERE sender=? AND revoked IS NULL "
                            "AND file IN (SELECT id FROM files WHERE workspace=?)",
                            (self.now, uid, self.workspace))
            self.db.execute("UPDATE shares SET revoked=? WHERE author=? AND revoked IS NULL "
                            "AND file IN (SELECT id FROM files WHERE workspace=?)",
                            (self.now, uid, self.workspace))

    def event(self, kind, resource):
        self.db.execute("INSERT INTO changes(workspace,kind,id,file,created) VALUES (?,?,?,?,?)",
                        (self.workspace, kind, resource, self.file, self.now))

    def changes(self):
        cursor = integer(self.query.get("after", 0), "after", minimum=0)
        rows = self.rows("SELECT seq,kind,id,file AS fileId,created AS createdAt FROM changes "
                         "WHERE workspace=? AND seq>? ORDER BY seq LIMIT 201", self.workspace, cursor)
        items = rows[:200]
        return {"items": items, "cursor": items[-1]["seq"] if items else cursor,
                "hasMore": len(rows) > 200}

    def folder_id(self, value):
        if value in (None, ""):
            return None
        if not isinstance(value, str):
            invalid("Invalid folder ID")
        self.one("SELECT id FROM folders WHERE id=? AND workspace=? AND id NOT IN "
                 "(SELECT folder FROM trash_folders)", value, self.workspace)
        return value

    def folders(self):
        return {"items": self.rows("SELECT id,name,workspace AS workspaceId, "
                                   "coalesce(parent,'') AS parentId FROM folders WHERE workspace=? "
                                   "AND id NOT IN (SELECT folder FROM trash_folders) ORDER BY rowid", self.workspace)}

    def new_folder(self):
        name = filename(self.body.get("name"))
        parent = self.folder_id(self.body.get("parentId"))
        fid = new_id()
        if not self.db.execute("INSERT OR IGNORE INTO folders VALUES (?,?,?,?,?)",
                               (fid, self.workspace, parent, name, name.casefold())).rowcount:
            raise Error(409, "name_taken", "Folder name already in use")
        self.event("folder", fid)
        return {"id": fid, "name": name, "workspaceId": self.workspace, "parentId": parent or ""}

    def usage(self, owner=None):
        owner = owner or self.user["id"]
        return self.one(
            "SELECT coalesce(l.space_bytes,0) AS spaceLimit,coalesce(l.projects,0) AS projectLimit, "
            "(SELECT count(*) FROM members WHERE user_id=u.id AND role='owner') AS projectCount, "
            "(SELECT coalesce(sum(size),0) FROM objects WHERE sha256 IN ("
            " SELECT v.sha256 FROM versions v JOIN files f ON f.id=v.file "
            " JOIN members m ON m.workspace=f.workspace WHERE m.user_id=u.id AND m.role='owner'"
            ")) AS spaceUsed FROM users u LEFT JOIN limits l ON l.user_id=u.id WHERE u.id=?", owner)

    def store_upload(self):
        sha256, size, stream = self.upload
        self.check_space(sha256, size)
        save_blob(self.db, sha256, size, stream)
        return sha256

    FILE_INFO = ("SELECT f.id,f.workspace AS workspaceId,coalesce(f.folder,'') AS folderId, "
                 "f.name,f.version,v.sha256,o.size,v.created AS updatedAt,u.username AS author, "
                 "a.created AS archivedAt, au.username AS archivedBy "
                 "FROM files f JOIN versions v ON v.file=f.id AND v.version=f.version "
                 "JOIN objects o ON o.sha256=v.sha256 JOIN users u ON u.id=v.author "
                 "LEFT JOIN file_archives a ON f.id=a.file LEFT JOIN users au ON au.id=a.actor ")

    @staticmethod
    def file_status(row):
        return {**row, "archived": row["archivedAt"] is not None}

    def files(self):
        sql = self.FILE_INFO + "WHERE f.workspace=? AND f.id NOT IN (SELECT file FROM trash_files) "
        args = [self.workspace]
        if "folderId" in self.query:
            sql += "AND f.folder IS ? "
            args.append(self.folder_id(self.query["folderId"]))
        status = self.query.get("archived", "0")
        if status in ("0", "false"):
            sql += "AND a.file IS NULL "
        elif status in ("1", "true"):
            sql += "AND a.file IS NOT NULL "
        elif status != "all":
            invalid("Expected archived=0, 1 or all")
        files = self.rows(sql + "ORDER BY f.name_key", *args)
        return {"items": [self.file_status(row) for row in files]}

    def file_info(self):
        return self.file_status(self.one(self.FILE_INFO + "WHERE f.id=?", self.file))

    def archive_file(self):
        archived = self.body.get("archived")
        if type(archived) is not bool:
            invalid("archived must be boolean")
        current = self.file_info()
        if "baseVersion" in self.body:
            self.check_base(self.body, current)
        if current["archived"] != archived:
            if archived:
                self.db.execute("INSERT INTO file_archives VALUES (?,?,?)",
                                (self.file, self.user["id"], self.now))
            else:
                self.db.execute("DELETE FROM file_archives WHERE file=?", (self.file,))
            self.event("file", self.file)
        return self.file_info()

    def new_file(self):
        name = filename(self.query.get("name"))
        folder = self.folder_id(self.query.get("folderId"))
        self.file = new_id()
        if not self.db.execute("INSERT OR IGNORE INTO files VALUES (?,?,?,?,?,1)",
                               (self.file, self.workspace, folder, name, name.casefold())).rowcount:
            raise Error(409, "name_taken", "File name already in use")
        return self.append_version(1, self.store_upload())

    def versions(self):
        return {"items": self.rows(
            "SELECT v.version,v.file AS fileId,v.sha256,o.size,u.username AS author, "
            "v.created AS createdAt,v.restored_from AS restoredFrom FROM versions v "
            "JOIN objects o ON o.sha256=v.sha256 JOIN users u ON u.id=v.author "
            "WHERE v.file=? ORDER BY v.version DESC", self.file)}

    def selected_version(self, source):
        if "version" not in source:
            return self.file_info()["version"]
        version = integer(source["version"], "version")
        self.one("SELECT 1 FROM versions WHERE file=? AND version=?", self.file, version)
        return version

    @staticmethod
    def check_base(source, current):
        base = integer(source.get("baseVersion"), "baseVersion")
        if base != current["version"]:
            raise Error(409, "version_conflict", "Download the current version before retrying",
                        currentVersion=current["version"])

    def next_version(self, source):
        current = self.file_info()
        self.check_base(source, current)
        if current["archived"]:
            raise Error(409, "file_archived", "Unarchive the file before changing versions")
        return current["version"] + 1

    def append_version(self, version, sha256, restored=None):
        self.db.execute("INSERT INTO versions VALUES (?,?,?,?,?,?)",
                        (self.file, version, sha256, self.user["id"], self.now, restored))
        self.db.execute("UPDATE files SET version=? WHERE id=?", (version, self.file))
        self.event("file", self.file)
        return self.file_info()

    def new_version(self):
        return self.append_version(self.next_version(self.query), self.store_upload())

    def restore(self):
        target = integer(self.body.get("version"), "version")
        version = self.next_version(self.body)
        previous = self.one("SELECT sha256 FROM versions WHERE file=? AND version=?",
                            self.file, target)
        return self.append_version(version, previous["sha256"], target)

    def download(self):
        return self.binary(self.file, self.selected_version(self.query))

    def binary(self, file, version):
        return self.one("SELECT f.name,v.version,o.rowid AS blobId,o.size,o.sha256 "
                        "FROM versions v JOIN objects o ON v.sha256=o.sha256 "
                        "JOIN files f ON v.file=f.id WHERE f.id=? AND v.version=?", file, version)

    COMMENT_INFO = ("SELECT c.id,c.file AS fileId,c.version,c.anchor,c.body AS text, "
                    "c.archived,u.username AS author,c.created AS createdAt "
                    "FROM comments c JOIN users u ON c.author=u.id WHERE c.file=? ")

    def threads(self, cid=None):
        sql = self.COMMENT_INFO
        args = [self.file]
        if cid:
            sql += "AND c.id=? "
            args.append(cid)
        elif "version" in self.query:
            sql += "AND c.version=? "
            args.append(self.selected_version(self.query))
        items = self.rows(sql + "ORDER BY c.rowid", *args)
        lookup = {}
        for item in items:
            item["archived"] = bool(item["archived"])
            item["anchor"] = json.loads(item["anchor"])
            lookup[item["id"]] = item["replies"] = []
        replies = self.rows(
            "SELECT r.id,r.comment AS commentId,r.body AS text,u.username AS author, "
            "r.created AS createdAt FROM replies r JOIN users u ON u.id=r.author "
            "WHERE comment IN (SELECT id FROM comments WHERE file=?) AND (? IS NULL OR comment=?) "
            "ORDER BY r.rowid", self.file, cid, cid)
        for reply in replies:
            if reply["commentId"] in lookup:
                lookup[reply["commentId"]].append(reply)
        return items

    def comments(self):
        return {"items": self.threads()}

    def new_comment(self):
        version = self.selected_version(self.body)
        body = text(self.body.get("text"), "text")
        anchor = self.body.get("anchor", {})
        if not isinstance(anchor, dict) or len(encode(anchor)) > 8192:
            invalid("anchor must be an object up to 8192 bytes")
        cid = new_id()
        self.db.execute("INSERT INTO comments VALUES (?,?,?,?,?,?,?,0)",
                        (cid, self.file, version, self.user["id"], body, encode(anchor).decode(), self.now))
        self.event("comment", cid)
        return self.threads(cid)[0]

    def reply(self):
        cid = self.ids["comment"]
        if self.one("SELECT archived FROM comments WHERE id=?", cid)["archived"]:
            raise Error(409, "archived", "Reopen this thread before replying")
        rid = new_id()
        body = text(self.body.get("text"), "text")
        self.db.execute("INSERT INTO replies VALUES (?,?,?,?,?)",
                        (rid, cid, self.user["id"], body, self.now))
        self.event("comment", cid)
        return {"id": rid, "commentId": cid, "author": self.user["username"],
                "text": body, "createdAt": self.now}

    def signature(self, sid):
        key = self.one("SELECT value FROM settings WHERE key='share_key'")["value"]
        return hmac.digest(key, sid.encode(), "sha256").hex()

    def shares(self):
        rows = self.rows(
            "SELECT s.id,s.file AS fileId,s.version,u.username AS author,s.uses,s.max_uses AS maxUses, "
            "s.allow_download AS allowDownload,s.show_name AS showName,s.show_comments AS showComments, "
            "EXISTS(SELECT 1 FROM share_rasters sr WHERE sr.share=s.id) AS showPreview, "
            "s.password_hash IS NOT NULL AS hasPassword,s.expires AS expiresAt,s.revoked AS revokedAt "
            "FROM shares s JOIN users u ON u.id=s.author WHERE s.file=? ORDER BY s.rowid DESC", self.file)
        for row in rows:
            for key in ("allowDownload", "showName", "showComments", "hasPassword", "showPreview"):
                row[key] = bool(row[key])
        return {"items": rows}

    def new_share(self):
        ttl = integer(self.body.get("ttlSeconds"), "ttlSeconds",
                      maximum=self.config.max_share_hours * 3600)
        version = self.selected_version(self.body)
        maximum = integer(self.body.get("maxUses", 0), "maxUses", 0, 1_000_000)
        preview = self.body.get("showPreview", False)
        if type(preview) is not bool or ("previewId" in self.body and not preview):
            invalid("Invalid preview option")
        flags = [self.body.get("allowDownload", not preview), self.body.get("showName", not preview),
                 self.body.get("showComments", False)]
        if any(type(flag) is not bool for flag in flags):
            invalid("Share permissions must be boolean")
        salt = digest = None
        if "password" in self.body:
            password = self.body["password"]
            if not isinstance(password, str) or not 4 <= len(password) <= 128:
                invalid("Share password must have 4-128 characters")
            salt = secrets.token_bytes(16)
            digest = password_hash(password, salt)
        sid = new_id()
        expires = self.now + ttl
        self.db.execute("INSERT INTO shares VALUES (?,?,?,?,?,NULL,?,?,?,0,?,?,?)",
                        (sid, self.file, version, self.user["id"], expires, salt, digest, maximum, *flags))
        if flags[1]:
            self.db.execute("INSERT INTO share_names SELECT ?,name FROM files WHERE id=?",
                            (sid, self.file))
        if preview:
            self.attach_preview(sid, version)
        return {"id": sid, "fileId": self.file, "version": version, "expiresAt": expires,
                "showPreview": preview}

    def revoke(self):
        self.db.execute("UPDATE shares SET revoked=coalesce(revoked,?) WHERE id=?",
                        (self.now, self.ids["share"]))
        return {"ok": True}

    def active_share(self):
        sid = self.ids["share"]
        if not hmac.compare_digest(self.ids["signature"], self.signature(sid)):
            missing()
        share = self.one("SELECT * FROM shares WHERE id=?", sid)
        if (share["revoked"] is not None or share["expires"] <= self.now or
                (share["max_uses"] and share["uses"] >= share["max_uses"])):
            raise Error(410, "share_expired", "Share is no longer available")
        return share

    def public_download(self):
        share = self.active_share()
        if (share["password_hash"] or not share["allow_download"] or share["show_comments"] or
                self.db.execute("SELECT 1 FROM share_rasters WHERE share=?", (share["id"],)).fetchone()):
            return {"landingPage": True, "hasPassword": bool(share["password_hash"]),
                    "allowDownload": bool(share["allow_download"])}
        return self.consume_share(share, True)

    def open_share(self):
        share = self.active_share()
        download = self.body.get("download", False)
        if type(download) is not bool:
            invalid("Expected boolean download")
        if share["password_hash"]:
            password = self.body.get("password")
            if (not isinstance(password, str) or not 4 <= len(password) <= 128 or
                    not hmac.compare_digest(password_hash(password, share["salt"]), share["password_hash"])):
                raise Error(403, "wrong_password", "Share password required or incorrect")
        if download and not share["allow_download"]:
            forbidden()
        return self.consume_share(share, download)

    def consume_share(self, share, download):
        self.file = share["file"]
        version = share["version"]
        self.db.execute("UPDATE shares SET uses=uses+1 WHERE id=?", (share["id"],))
        # Recheck the capability at the point of use, independently of the landing-page UI.
        if download and not share["allow_download"]:
            forbidden()
        name = self.one("SELECT name FROM share_names WHERE share=?", share["id"])["name"] if share["show_name"] else None
        if download:
            result = self.binary(self.file, version)
            result["name"] = name or "drawing.bin"
            return result
        result = {"version": version, "allowDownload": bool(share["allow_download"]),
                  "uses": share["uses"] + 1, "maxUses": share["max_uses"]}
        preview = self.shared_preview(share)
        if preview:
            result["preview"] = preview
        if name is not None:
            result["name"] = name
        if share["show_comments"]:
            self.query = {"version": version}
            result["comments"] = [{"text": c["text"], "replies": [r["text"] for r in c["replies"]]}
                                  for c in self.threads()]
        return result


    MESSAGE = ("SELECT m.id,m.rowid AS seq,u.username AS author,m.body AS text,m.created AS createdAt "
               "FROM messages m JOIN users u ON u.id=m.author WHERE m.workspace=? ")

    def messages(self):
        cursor = integer(self.query.get("after", 0), "after", minimum=0)
        rows = self.rows(self.MESSAGE + "AND m.rowid>? ORDER BY m.rowid LIMIT 201",
                         self.workspace, cursor)
        return {"items": rows[:200], "cursor": rows[min(len(rows), 200)-1]["seq"] if rows else cursor,
                "hasMore": len(rows) > 200}

    def post_message(self):
        mid = new_id()
        self.db.execute("INSERT INTO messages(id,workspace,author,body,created) VALUES (?,?,?,?,?)",
                        (mid, self.workspace, self.user["id"], text(self.body.get("text"), "text"), self.now))
        self.event("message", mid)
        return self.one(self.MESSAGE + "AND m.id=?", self.workspace, mid)

    def participant(self, field):
        try:
            name = username(self.body.get(field))
        except ValueError:
            invalid("Invalid username")
        user = self.one("SELECT id FROM users WHERE username=?", name)["id"]
        if user == self.user["id"]:
            invalid("Choose another person")
        return user

    def approval_items(self, aid=None):
        rows = self.rows(
            "SELECT a.id,a.file AS fileId,f.name,a.version,r.username AS requester, "
            "u.username AS assignee,a.state AS status FROM approvals a JOIN files f ON f.id=a.file "
            "JOIN users r ON r.id=a.requester JOIN users u ON u.id=a.assignee "
            "WHERE f.workspace=? AND a.file NOT IN (SELECT file FROM trash_files) "
            "AND (? IS NULL OR a.id=?) ORDER BY a.rowid DESC",
            self.workspace, aid, aid)
        by_id = {}
        for item in rows:
            by_id[item["id"]] = item["events"] = []
        events = self.rows(
            "SELECT e.approval,u.username AS author,e.action,e.note,e.created AS createdAt "
            "FROM approval_events e JOIN users u ON u.id=e.author JOIN approvals a ON a.id=e.approval "
            "JOIN files f ON f.id=a.file WHERE f.workspace=? AND a.file NOT IN (SELECT file FROM trash_files) "
            "AND (? IS NULL OR a.id=?) ORDER BY e.rowid",
            self.workspace, aid, aid)
        for event in events:
            by_id[event.pop("approval")].append(event)
        return rows

    def approvals(self):
        status = self.query.get("status", "all")
        if status not in ("all", "pending", "approved", "rejected", "cancelled"):
            invalid("Invalid approval status")
        return {"items": [item for item in self.approval_items()
                          if status == "all" or item["status"] == status]}

    def transition(self, aid, action, note):
        if not isinstance(note, str) or len(note) > 4096:
            invalid("Invalid approval note")
        if action != "requested":
            if not self.db.execute("UPDATE approvals SET state=? WHERE id=? AND state='pending'",
                                   (action, aid)).rowcount:
                raise Error(409, "already_decided", "Approval already closed")
        self.db.execute("INSERT INTO approval_events VALUES (?,?,?,?,?)",
                        (aid, self.user["id"], action, note, self.now))
        self.event("approval", aid)
        return self.approval_items(aid)[0]

    def request_approval(self):
        reviewer = self.participant("assignee")
        self.one("SELECT 1 FROM members WHERE user_id=? AND workspace=? AND role!='viewer'",
                 reviewer, self.workspace)
        aid = new_id()
        self.db.execute("INSERT INTO approvals VALUES (?,?,?,?,?,'pending')",
                        (aid, self.file, self.selected_version(self.body), self.user["id"], reviewer))
        return self.transition(aid, "requested", self.body.get("note", ""))

    def decide(self):
        aid = self.ids["approval"]
        item = self.one("SELECT requester,assignee FROM approvals WHERE id=?", aid)
        decision = self.body.get("decision")
        if decision == "cancelled":
            if self.user["id"] != item["requester"] and self.role != "owner":
                forbidden()
        elif decision in ("approved", "rejected"):
            if self.user["id"] != item["assignee"]:
                forbidden()
        else:
            invalid("Invalid decision")
        return self.transition(aid, decision, self.body.get("note", ""))

    DELIVERY = ("SELECT d.id,f.name,d.version,s.username AS sender,r.username, "
                "d.expires AS expiresAt,d.claimed AS claimedAt,d.revoked AS revokedAt "
                "FROM distributions d JOIN files f ON d.file=f.id "
                "JOIN users s ON s.id=d.sender JOIN users r ON r.id=d.recipient ")

    def distributions(self):
        return {"items": self.rows(self.DELIVERY + "WHERE d.file=? ORDER BY d.rowid DESC", self.file)}

    def distribute(self):
        ttl = integer(self.body.get("ttlSeconds"), "ttlSeconds",
                      maximum=self.config.max_share_hours * 3600)
        did = new_id()
        self.db.execute("INSERT INTO distributions VALUES (?,?,?,?,?,?,NULL,NULL)",
                        (did, self.file, self.selected_version(self.body), self.user["id"],
                         self.participant("username"), self.now + ttl))
        return self.one(self.DELIVERY + "WHERE d.id=?", did)

    def recall(self):
        self.db.execute("UPDATE distributions SET revoked=coalesce(revoked,?) WHERE id=?",
                        (self.now, self.ids["distribution"]))
        return {"ok": True}

    def inbox(self):
        return {"items": self.rows(self.DELIVERY + "WHERE d.recipient=? ORDER BY d.rowid DESC",
                                   self.user["id"])}

    def claim(self):
        did = self.ids["distribution"]
        self.db.execute("UPDATE distributions SET claimed=coalesce(claimed,?) WHERE id=?",
                        (self.now, did))
        return self.one(self.DELIVERY + "WHERE d.id=?", did)

    def receive(self):
        if self.delivery["claimed"] is None:
            raise Error(409, "not_claimed", "Claim this distribution first")
        return self.binary(self.delivery["file"], self.delivery["version"])

    def export_messages(self):
        return {"workspaceId": self.workspace,
                "items": self.rows(self.MESSAGE + "ORDER BY m.rowid", self.workspace)}

    def activity(self):
        cursor = integer(self.query.get("after", 0), "after", minimum=0)
        rows = self.rows("SELECT a.seq,u.username AS actor,a.action,a.target AS targetId, "
                         "a.file AS fileId,a.created AS createdAt FROM activity a "
                         "LEFT JOIN users u ON u.id=a.actor WHERE a.workspace=? AND a.seq>? "
                         "ORDER BY a.seq LIMIT 201", self.workspace, cursor)
        items = rows[:200]
        return {"items": items, "cursor": items[-1]["seq"] if items else cursor,
                "hasMore": len(rows) > 200}

    def dashboard(self):
        return self.one(
            "WITH docs AS (SELECT id FROM files WHERE workspace=?1 AND id NOT IN "
            "(SELECT file FROM trash_files)), "
            "revs AS (SELECT sha256 FROM versions WHERE file IN docs) SELECT "
            "(SELECT count(*) FROM members WHERE workspace=?1) AS memberCount, "
            "(SELECT count(*) FROM folders WHERE workspace=?1 AND id NOT IN (SELECT folder FROM trash_folders)) AS folderCount, "
            "(SELECT count(*) FROM docs) AS fileCount, (SELECT count(*) FROM revs) AS versionCount, "
            "(SELECT count(*) FROM file_archives WHERE file IN docs) AS archivedFileCount, "
            "(SELECT count(*) FROM comments WHERE file IN docs AND NOT archived) AS openComments, "
            "(SELECT count(*) FROM approvals WHERE file IN docs AND state='pending') AS pendingApprovals, "
            "(SELECT count(*) FROM messages WHERE workspace=?1) AS messageCount, "
            "(SELECT count(*) FROM shares WHERE file IN docs AND revoked IS NULL AND expires>?2 "
            " AND (max_uses=0 OR uses<max_uses)) AS activeShares, "
            "(SELECT count(*) FROM distributions WHERE file IN docs AND revoked IS NULL "
            " AND expires>?2) AS activeDistributions, "
            "(SELECT coalesce(sum(size),0) FROM objects WHERE sha256 IN revs) AS spaceUsed",
            self.workspace, self.now)

    def transfer(self):
        successor = self.participant("username")
        leave = self.body.get("removeSelf", True)
        if type(leave) is not bool:
            invalid("Expected boolean removeSelf")
        self.one("SELECT 1 FROM members WHERE workspace=? AND user_id=?", self.workspace, successor)
        # Demote and promote in one transaction. Any quota error rolls both changes back.
        self.db.execute("UPDATE members SET role='editor' WHERE workspace=? AND user_id=?",
                        (self.workspace, self.user["id"]))
        self.db.execute("UPDATE members SET role='owner' WHERE workspace=? AND user_id=?",
                        (self.workspace, successor))
        usage = self.usage(successor)
        if usage["projectLimit"] and usage["projectCount"] > usage["projectLimit"]:
            raise Error(409, "project_limit", "Recipient has insufficient project quota")
        if usage["spaceLimit"] and usage["spaceUsed"] + self.reserved(successor) > usage["spaceLimit"]:
            raise Error(409, "space_limit", "Recipient has insufficient storage quota")
        if leave:
            self.change_member(self.user["id"], None, transfer=True)
        return {"id": self.workspace, "owner": username(self.body["username"]),
                "formerRole": "" if leave else "editor"}
