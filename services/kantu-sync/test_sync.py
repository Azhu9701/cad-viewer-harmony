"""End-to-end tests on disposable loopback ports. No existing database or accounts."""

import hashlib
import http.client
import json
import os
import secrets
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from urllib.parse import quote
from unittest.mock import patch

from server import Server, main
from storage import Config, connect, initialize, set_limits, set_password


def send_http(client, method, path, actor=None, data=None, status=200, key=None, extra=None,
            headers=False):
    hdr = dict(extra or {})
    if actor:
        hdr["Authorization"] = "Bearer " + client.tokens.get(actor, actor)
    if key:
        hdr["Idempotency-Key"] = key
    if isinstance(data, bytes):
        hdr.setdefault("Content-Type", "application/octet-stream")
    elif data is not None:
        hdr["Content-Type"] = "application/json"
        data = json.dumps(data).encode()
    with closing(http.client.HTTPConnection(*client.server.server_address, timeout=6)) as conn:
        conn.request(method, path, data, hdr)
        response = conn.getresponse()
        payload = response.read()
        if response.status != status:
            raise AssertionError((method, path.split("/")[1], response.status, status, payload[:250]))
        if response.getheader("Content-Type", "").startswith("application/json"):
            payload = json.loads(payload)
        return (payload, response.headers) if headers else payload


class Collaboration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parent
        directory = tempfile.TemporaryDirectory(prefix=".test-", dir=root)
        cls.addClassCleanup(directory.cleanup)
        cls.config = Config(Path(directory.name) / "test.sqlite3", port=0, max_file_mib=2,
                            allow_origins=("https://allowed.example", "null"))
        cls.clock = [1700000000]
        initialize(cls.config)
        cls.passwords = {}
        for name in ("alice", "bob", "cindy"):
            cls.passwords[name] = secrets.token_urlsafe(18)
            set_password(cls.config, name, cls.passwords[name])
        cls.server = Server(cls.config, lambda: cls.clock[0])
        cls.addClassCleanup(cls.server.server_close)
        cls.thread = threading.Thread(target=cls.server.serve_forever, args=(0.05,), daemon=True)
        cls.thread.start()
        cls.addClassCleanup(cls.thread.join, 3)
        cls.addClassCleanup(cls.server.shutdown)
        cls.tokens = {}
        for name in cls.passwords:
            result = cls.request("POST", "/v1/login", data={"username": name,
                                 "password": cls.passwords[name]})
            cls.tokens[name] = result["token"]

    @classmethod
    def request(cls, *args, **kwargs):
        return send_http(cls, *args, **kwargs)

    def setUp(self):
        workspace = self.request("POST", "/v1/workspaces", "alice", {"name": "设计协作"})
        self.w = "/v1/workspaces/" + workspace["id"]

    def member(self, name, role):
        return self.request("POST", self.w + "/members", "alice", {"username": name, "role": role})

    def upload(self, data=b"v1", name="工装图.dwg", room=None):
        file = self.request("POST", (room or self.w) + "/files?name=" + quote(name), "alice", data)
        self.assertEqual(file["sha256"], hashlib.sha256(data).hexdigest())
        return "/v1/files/" + file["id"]

    def test_isolation_and_roles(self):
        w = self.w
        f = self.upload()
        self.request("GET", f + "/download", status=401)
        self.request("GET", f + "/download", "invalid", status=401)
        for path in (w + "/files", w + "/folders", w + "/members", w + "/changes", f,
                     f + "/versions", f + "/comments", f + "/download", f + "/shares"):
            self.request("GET", path, "bob", status=404)
        visible = self.request("GET", "/v1/workspaces", "bob")["items"]
        self.assertNotIn(w.split("/")[-1], {v["id"] for v in visible})
        self.request("POST", w + "/members", "alice", {"username": "alice", "role": "viewer"}, 403)
        self.request("POST", w + "/members", "alice", {"username": "bob", "role": "owner"}, 400)
        bob = self.member("bob", "viewer")
        self.assertEqual(self.request("GET", f + "/download", "bob"), b"v1")
        self.request("POST", f + "/comments", "bob", {"text": "x"}, 403)
        self.request("POST", w + "/files?name=b", "bob", b"b", 403)
        self.member("bob", "commenter")
        self.request("POST", f + "/restore", "bob", {"baseVersion": 1, "version": 1}, 403)
        self.request("POST", f + "/shares", "bob", {"ttlSeconds": 12}, 403)
        self.member("bob", "editor")
        self.request("POST", w + "/members", "bob", {"username": "cindy", "role": "viewer"}, 403)
        self.request("GET", w + "/members", "bob", status=403)
        path = f + "/versions?baseVersion=1"
        self.request("POST", path, "bob", b"updated", key="promoted")
        share = self.request("POST", f + "/shares", "bob", {"ttlSeconds": 3600})
        self.member("bob", "viewer")
        self.request("GET", share["path"], status=410)
        self.request("POST", path, "bob", b"updated", 403, key="promoted")
        self.request("DELETE", w + "/members/" + bob["id"], "alice")
        self.request("GET", f + "/download", "bob", status=404)
        self.request("POST", path, "bob", b"updated", 404, key="promoted")

    def test_nested_folders_and_names(self):
        w = self.w
        folder = self.request("POST", w + "/folders", "alice", {"name": "设计"})["id"]
        nested = self.request("POST", w + "/folders", "alice", {"name": "A", "parentId": folder})
        other = self.request("POST", "/v1/workspaces", "alice", {"name": "另一个"})["id"]
        other = "/v1/workspaces/" + other
        self.request("POST", other + "/folders", "alice", {"name": "x", "parentId": folder}, 404)
        self.request("POST", other + "/files?name=d&folderId=" + folder, "alice", b"z", 404)
        path = w + "/files?name=Test.DXF&folderId=" + nested["id"]
        file = self.request("POST", path, "alice", b"abc")
        self.request("POST", path.replace("Test.DXF", "test.dxf"), "alice", b"def", 409)
        self.assertEqual(self.request("GET", w + "/files?folderId=", "alice")["items"], [])
        files = self.request("GET", w + "/files?folderId=" + nested["id"], "alice")["items"]
        self.assertEqual(files, [file])
        self.assertEqual(len(self.request("GET", w + "/folders", "alice")["items"]), 2)
        for name in ("..", "../escape", "bad\r\nheader", "a\\b", "a/../b"):
            self.request("POST", w + "/files?name=" + quote(name, safe=""), "alice", b"x", 400)

    def test_concurrent_writers_restore_and_replay(self):
        f = self.upload()
        self.member("bob", "editor")
        barrier = threading.Barrier(2)
        path = f + "/versions?baseVersion=1"

        def put(name):
            barrier.wait(timeout=3)
            with closing(http.client.HTTPConnection(*self.server.server_address, timeout=6)) as conn:
                conn.request("POST", path, name.encode(), {"Authorization": "Bearer " + self.tokens[name],
                             "Content-Type": "application/octet-stream", "Idempotency-Key": "race"})
                response = conn.getresponse()
                return response.status, name, json.loads(response.read())

        with ThreadPoolExecutor(max_workers=2) as pool:
            win, lose = sorted(pool.map(put, ["alice", "bob"]))
        self.assertEqual([win[0], lose[0]], [200, 409])
        self.assertEqual(lose[2]["error"]["code"], "version_conflict")
        self.assertEqual(lose[2]["currentVersion"], 2)
        self.assertEqual(win[2], self.request("POST", path, win[1], win[1].encode(), key="race"))
        self.assertEqual(self.request("POST", path, win[1], b"different", 409, key="race")
                         ["error"]["code"], "key_reused")
        self.request("POST", f + "/restore", "bob", {"version": 1, "baseVersion": 1}, 409)
        self.request("POST", f + "/restore", "bob", {"version": 4, "baseVersion": 2}, 404)
        restore = {"version": 1, "baseVersion": 2}
        result = self.request("POST", f + "/restore", "bob", restore, key="restore-test")
        self.assertEqual(result["version"], 3)
        self.assertEqual(result, self.request("POST", f + "/restore", "bob", restore, key="restore-test"))
        self.assertEqual(self.request("GET", f + "/download", "alice"), b"v1")
        self.assertEqual(self.request("GET", f + "/download?version=2", "bob"), win[1].encode())
        versions = self.request("GET", f + "/versions", "alice")["items"]
        self.assertEqual([v["version"] for v in versions], [3, 2, 1])
        self.assertEqual(versions[0]["restoredFrom"], 1)
        self.assertEqual(versions[0]["sha256"], versions[2]["sha256"])
        changes = self.request("GET", self.w + "/changes?after=0", "bob")
        self.assertEqual(len(changes["items"]), 3)
        after = self.w + "/changes?after=" + str(changes["cursor"])
        self.assertEqual(self.request("GET", after, "bob")["items"], [])

    def test_share_is_pinned_read_only_expires_and_revokes(self):
        data = b"<svg onload=alert(1)></svg>"
        f = self.upload(data, "报价.svg")
        for ttl in (0, True, 720*3600+1):
            self.request("POST", f + "/shares", "alice", {"ttlSeconds": ttl}, 400)
        share = self.request("POST", f + "/shares", "alice", {"ttlSeconds": 10}, key="pinned")
        self.assertEqual(share, self.request("POST", f + "/shares", "alice", {"ttlSeconds": 10},
                                             key="pinned"))
        path = share["path"]
        self.request("POST", f + "/versions?baseVersion=1", "alice", b"v2")
        content, headers = self.request("GET", path, headers=True)
        self.assertEqual(content, data)
        self.assertEqual(headers["Content-Type"], "application/octet-stream")
        self.assertTrue(headers["Content-Disposition"].startswith("attachment;"))
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertIn("sandbox", headers["Content-Security-Policy"])
        self.assertEqual(headers["X-File-Version"], "1")
        self.request("POST", path, data=b"write", status=404)
        self.request("GET", path + "?version=2", status=400)
        self.request("GET", path[:-1] + ("a" if path[-1] != "a" else "b"), status=404)
        self.clock[0] += 10
        self.request("GET", path, status=410)
        newest = self.request("POST", f + "/shares", "alice", {"ttlSeconds": 3600})
        self.assertEqual(self.request("GET", newest["path"]), b"v2")
        self.request("DELETE", "/v1/shares/" + newest["id"], "bob", status=404)
        self.request("DELETE", "/v1/shares/" + newest["id"], "alice")
        self.request("GET", newest["path"], status=410)
        listed = self.request("GET", f + "/shares", "alice")["items"]
        self.assertNotIn("path", listed[0])
        self.assertTrue(listed[0]["revokedAt"])

    def test_comments_replies_and_archive(self):
        f = self.upload()
        self.member("bob", "commenter")
        self.member("cindy", "commenter")
        details = {"text": "核对半径", "anchor": {"x": 1.2, "y": -2, "page": 3}}
        thread = self.request("POST", f + "/comments", "bob", details, key="thread")
        self.assertEqual(thread["anchor"], details["anchor"])
        self.assertEqual(thread["version"], 1)
        self.request("POST", f + "/versions?baseVersion=1", "alice", b"v2")
        self.assertEqual(thread, self.request("POST", f + "/comments", "bob", details, key="thread"))
        path = "/v1/comments/" + thread["id"]
        self.request("PATCH", path, "cindy", {"archived": True}, 403)
        reply = self.request("POST", path + "/replies", "cindy", {"text": "已核对"})
        done = self.request("PATCH", path, "bob", {"archived": True})
        self.assertTrue(done["archived"])
        self.assertEqual(done["replies"], [reply])
        self.request("POST", path + "/replies", "cindy", {"text": "x"}, 409)
        self.request("PATCH", path, "alice", {"archived": False})
        self.assertFalse(self.request("GET", f + "/comments?version=1", "alice")["items"][0]["archived"])
        self.assertEqual(self.request("GET", f + "/comments?version=2", "alice")["items"], [])
        self.request("POST", f + "/comments", "alice", {"text": "x", "version": 3}, 404)
        self.request("POST", f + "/comments", "alice", {"text": "x", "anchor": []}, 400)

    def test_quotas_and_duplicate_content(self):
        set_limits(self.config, "cindy", 1, 1)
        self.addCleanup(set_limits, self.config, "cindy", 0, 0)
        w = self.request("POST", "/v1/workspaces", "cindy", {"name": "限额项目"})
        self.request("POST", "/v1/workspaces", "cindy", {"name": "超额项目"}, 409)
        self.w = "/v1/workspaces/" + w["id"]
        self.request("POST", self.w + "/members", "cindy", {"username": "alice", "role": "editor"})
        data = secrets.token_bytes(1024 * 1024)
        f = self.upload(data)
        self.assertEqual(data, self.request("GET", f + "/download", "cindy"))
        self.upload(data, "重复.dwg")
        self.request("POST", f + "/versions?baseVersion=1", "alice", b"one", 409)
        self.request("POST", self.w + "/files?name=huge", "alice", b"xx", 409)
        self.assertEqual(len(self.request("GET", self.w + "/files", "cindy")["items"]), 2)
        self.assertEqual(self.request("GET", "/v1/usage", "cindy")["spaceUsed"], len(data))
        with closing(connect(self.config)) as db:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_auth_cors_input_validation(self):
        login = {"username": "alice", "password": self.passwords["alice"]}
        self.request("POST", "/v1/login", data={**login, "password": "wrong"}, status=401)
        token = self.request("POST", "/v1/login", data=login)["token"]
        self.request("GET", "/v1/me", token)
        self.request("POST", "/v1/logout", token)
        self.request("GET", "/v1/me", token, status=401)
        for origin in ("null", "https://allowed.example"):
            hdr = {"Origin": origin, "Access-Control-Request-Method": "GET"}
            _, resp = self.request("OPTIONS", "/v1/me", extra=hdr, status=204, headers=True)
            self.assertEqual(resp["Access-Control-Allow-Origin"], origin)
            self.assertNotIn("Access-Control-Allow-Credentials", resp)
            self.request("GET", "/v1/me", extra=hdr, status=401)
            self.request("GET", "/v1/me", "alice", extra=hdr)
        self.request("GET", "/v1/me", "alice", extra={"Origin": "https://other.example"}, status=403)
        self.request("GET", self.w + "/changes?after=5&after=1", "alice", status=400)
        self.request("POST", self.w + "/files?name=empty", "alice", b"", 400)
        self.request("POST", self.w + "/files?name=huge", "alice", b"x", 413,
                     extra={"Content-Length": "3000000"})
        self.request("POST", self.w + "/files?name=html", "alice", b"<html>", 415,
                     extra={"Content-Type": "text/html"})
        self.request("POST", self.w + "/folders", "alice", {"name": "\ud800"}, 400)
        self.request("GET", "/data/kantu.sqlite3", status=404)


    def test_approval_history_and_member_chat(self):
        f = self.upload()
        self.member("bob", "commenter")
        self.member("cindy", "viewer")
        messages = self.w + "/messages"
        self.request("POST", messages, "cindy", {"text": "x"}, 403)
        post = self.request("POST", messages, "bob", {"text": "版本已核对"}, key="chat")
        self.assertEqual([post], self.request("GET", messages, "alice")["items"])
        self.assertEqual([], self.request("GET", messages + "?after=" + str(post["seq"]), "cindy")["items"])
        self.request("POST", f + "/approvals", "alice", {"assignee": "alice"}, 400)
        self.request("POST", f + "/approvals", "alice", {"assignee": "cindy"}, 404)
        request = {"assignee": "bob", "note": "请复核尺寸"}
        item = self.request("POST", f + "/approvals", "alice", request)
        self.request("POST", f + "/versions?baseVersion=1", "alice", b"v2")
        decide = "/v1/approvals/" + item["id"] + "/decision"
        body = {"decision": "approved", "note": "同意"}
        self.request("POST", decide, "alice", body, 403)
        self.request("POST", decide, "cindy", body, 403)
        approved = self.request("POST", decide, "bob", body, key="decision")
        self.assertEqual(approved["version"], 1)
        self.assertEqual([e["action"] for e in approved["events"]], ["requested", "approved"])
        self.assertEqual([e["author"] for e in approved["events"]], ["alice", "bob"])
        self.request("POST", decide, "bob", {"decision": "rejected"}, 409)
        self.assertEqual([approved], self.request("GET", self.w + "/approvals", "alice")["items"])
        self.request("POST", f + "/approvals", "alice", request)
        self.member("bob", "viewer")
        self.assertEqual("cancelled", self.request("GET", self.w + "/approvals", "alice")
                         ["items"][0]["status"])

    def test_recipient_only_claim_download_and_recall(self):
        f = self.upload()
        self.member("bob", "editor")
        sent = self.request("POST", f + "/distributions", "bob", {"username": "cindy", "ttlSeconds": 60})
        path = "/v1/distributions/" + sent["id"]
        self.assertIsNone(sent["claimedAt"])
        self.assertIn(sent, self.request("GET", "/v1/inbox", "cindy")["items"])
        self.request("POST", path + "/claim", "alice", {}, 404)
        self.request("GET", path + "/download", "cindy", status=409)
        self.request("GET", f, "cindy", status=404)
        claimed = self.request("POST", path + "/claim", "cindy", {}, key="claim-one")
        self.assertTrue(claimed["claimedAt"])
        self.request("POST", f + "/versions?baseVersion=1", "bob", b"v2")
        self.assertEqual(self.request("GET", path + "/download", "cindy"), b"v1")
        self.request("GET", path + "/download", "bob", status=404)
        self.request("DELETE", path, "cindy", status=404)
        self.request("DELETE", path, "alice")
        self.request("GET", path + "/download", "cindy", status=410)
        self.request("POST", path + "/claim", "cindy", {}, 410, key="claim-one")
        for reason in ("expiry", "demotion"):
            sent = self.request("POST", f + "/distributions", "bob", {"username": "cindy", "ttlSeconds": 1})
            if reason == "expiry":
                self.clock[0] += 1
            else:
                self.member("bob", "viewer")
            self.request("POST", "/v1/distributions/" + sent["id"] + "/claim", "cindy", {}, 410)

    def test_sessions_password_reset_and_expiry(self):
        password = secrets.token_urlsafe(16)
        set_password(self.config, "dora", password)
        credentials = {"username": "dora", "password": password}
        session = self.request("POST", "/v1/login", data=credentials)
        set_password(self.config, "dora", secrets.token_urlsafe(16), change=True)
        self.request("GET", "/v1/me", session["token"], status=401)
        self.request("POST", "/v1/login", data=credentials, status=401)
        old = self.clock[0]
        self.addCleanup(self.clock.__setitem__, 0, old)
        self.clock[0] += self.config.session_hours * 3600
        self.request("GET", "/v1/me", "alice", status=401)


    def test_restricted_share_and_racing_last_use(self):
        f = self.upload(b"never-inline", "sensitive.html")
        self.request("POST", f + "/comments", "alice", {"text": "allowed note"})
        password = secrets.token_urlsafe(12)
        options = {"ttlSeconds": 60, "password": password, "allowDownload": False,
                   "showName": False, "showComments": True, "maxUses": 1}
        share = self.request("POST", f + "/shares", "alice", options, key="private-link")
        page = self.request("GET", share["path"])
        self.assertNotIn(b"sensitive", page)
        self.assertNotIn(b"allowed note", page)
        url = share["path"] + "/open"
        self.request("POST", url, data={"password": "wrong"}, status=403)
        self.request("POST", url, data={"password": password, "download": True}, status=403)
        meta = self.request("POST", url, data={"password": password})
        self.assertNotIn("name", meta)
        self.assertNotIn("fileId", meta)
        self.assertEqual(meta["comments"], [{"text": "allowed note", "replies": []}])
        self.request("POST", url, data={"password": password}, status=410)
        self.request("GET", share["path"], status=410)
        listed = self.request("GET", f + "/shares", "alice")["items"][0]
        self.assertTrue(listed["hasPassword"])
        self.assertNotIn(password, str(listed))
        basic = self.request("POST", f + "/shares", "alice", {"ttlSeconds": 60, "maxUses": 1})
        start = threading.Barrier(2)

        def consume(_):
            start.wait(timeout=4)
            with closing(http.client.HTTPConnection(*self.server.server_address, timeout=6)) as conn:
                conn.request("GET", basic["path"])
                res = conn.getresponse()
                res.read()
                return res.status

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(consume, range(2))), [200, 410])

    def test_dashboard_transfer_export_and_access_log(self):
        self.member("bob", "editor")
        f = self.upload(b"a" * (1024*1024 + 1))
        share = self.request("POST", f + "/shares", "alice", {"ttlSeconds": 60})
        self.request("GET", share["path"])
        message = self.request("POST", self.w + "/messages", "alice", {"text": "工程消息"})
        self.assertEqual(self.request("GET", self.w + "/messages/export", "bob")["items"], [message])
        self.request("GET", self.w + "/activity", "cindy", status=404)
        stats = self.request("GET", self.w + "/dashboard", "bob")
        self.assertEqual((stats["memberCount"], stats["fileCount"], stats["messageCount"],
                          stats["activeShares"]), (2, 1, 1, 1))
        transfer = self.w + "/transfer"
        self.request("POST", transfer, "bob", {"username": "alice"}, 403)
        set_limits(self.config, "bob", 1, 0)
        self.addCleanup(set_limits, self.config, "bob", 0, 0)
        self.request("POST", transfer, "alice", {"username": "bob"}, 409)
        self.request("GET", self.w + "/members", "alice")
        set_limits(self.config, "bob", 0, 0)
        self.request("POST", transfer, "alice", {"username": "bob"})
        self.request("GET", f, "alice", status=404)
        self.request("GET", share["path"], status=410)
        self.request("GET", self.w + "/members", "bob")
        events = self.request("GET", self.w + "/activity", "bob")["items"]
        self.assertEqual(events[-1]["action"], "transfer")
        self.assertIn("public_download", [event["action"] for event in events])
        self.assertNotIn(share["path"], str(events))
        self.assertNotIn("工程消息", str(events))


    def test_voice_endpoint_uses_file_access_without_persisting_polls(self):
        endpoint = self.upload() + "/voice"
        poll = {"op": "poll"}
        self.request("POST", endpoint, data=poll, status=401)
        self.request("POST", endpoint, "bob", poll, 404)
        member = self.member("bob", "viewer")
        before = self.request("GET", self.w + "/activity", "alice")
        idle = self.request("POST", endpoint, "bob", poll, key="voice-poll")
        self.assertEqual(idle["phase"], "idle")
        invitation = self.request("POST", endpoint, "alice", {"op": "invite", "peer": "bob"})
        ringing = self.request("POST", endpoint, "bob", poll, key="voice-poll")
        self.assertEqual(ringing["phase"], "ringing")
        self.assertEqual(self.request("GET", self.w + "/activity", "alice"), before)
        with closing(connect(self.config)) as db:
            self.assertFalse(db.execute("SELECT 1 FROM requests WHERE request_key='voice-poll'").fetchone())
        self.request("DELETE", self.w + "/members/" + member["id"], "alice")
        self.request("POST", endpoint, "bob", poll, 404)
        ended = self.request("POST", endpoint, "alice", {"op": "poll", "call": invitation["call"]})
        self.assertEqual(ended["phase"], "ended")


    def test_pagination_and_retry_after_relogin(self):
        path = self.w + "/messages"
        first = self.request("POST", path, "alice", {"text": "offline"}, key="offline-write")
        session = self.request("POST", "/v1/login", data={"username": "alice",
                                                        "password": self.passwords["alice"]})
        replay = self.request("POST", path, session["token"], {"text": "offline"}, key="offline-write")
        self.assertEqual(replay, first)
        for index in range(201):
            self.request("POST", path, "alice", {"text": f"message {index}"})
        for feed, count in (("messages", 202), ("changes", 202), ("activity", 203)):
            endpoint = self.w + "/" + feed + "?after="
            page1 = self.request("GET", endpoint + "0", "alice")
            self.assertTrue(page1["hasMore"])
            self.assertEqual(200, len(page1["items"]))
            page2 = self.request("GET", endpoint + str(page1["cursor"]), "alice")
            self.assertFalse(page2["hasMore"])
            seqs = [item["seq"] for item in page1["items"] + page2["items"]]
            self.assertEqual(seqs, sorted(set(seqs)))
            self.assertEqual(len(seqs), count)
            self.assertEqual(page2["cursor"], seqs[-1])


class Deployment(unittest.TestCase):
    def test_config_cli_backup_and_default_origin_policy(self):
        root = Path(__file__).resolve().parent
        example = Config.load(root / "config.example.toml")
        self.assertEqual(example.allow_origins, ())
        with tempfile.TemporaryDirectory(prefix=".test-", dir=root) as temp:
            path = Path(temp) / "config.toml"
            path.write_text('allow_origins=["*"]\n', encoding="utf-8")
            with self.assertRaises(ValueError):
                Config.load(path)
            path.write_text('database="private/workspace.sqlite3"\n', encoding="utf-8")
            config = Config.load(path)
            password = secrets.token_urlsafe(16)
            args = ["server.py", "--config", str(path)]
            old_mask = os.umask(0o077)
            try:
                with patch.object(sys, "argv", args + ["add-user", "pilot"]), \
                        patch("getpass.getpass", return_value=password):
                    main()
                limits = ["set-limits", "pilot", "--space-mib", "3", "--projects", "1"]
                with patch.object(sys, "argv", args + limits):
                    main()
            finally:
                os.umask(old_mask)
            self.assertTrue(config.database.is_file())
            config = Config(config.database, port=0)
            restored = Config(Path(temp) / "snapshot.sqlite3", port=0)
            request = self.request
            with Server(config) as self.server:
                self.start()
                try:
                    request("GET", "/v1/me", extra={"Origin": "null"}, status=403)
                    self.assertEqual(request("GET", "/healthz"), {"ok": True})
                    session = request("POST", "/v1/login", data={"username": "pilot", "password": password})
                    self.tokens = {"pilot": session["token"]}
                    self.assertEqual(request("GET", "/v1/usage", "pilot")["projectLimit"], 1)
                    project = request("POST", "/v1/workspaces", "pilot", {"name": "试运行"})
                    path = "/v1/workspaces/" + project["id"] + "/files?name=demo.dxf"
                    obj = request("POST", path, "pilot", b"backup content")
                    share = request("POST", "/v1/files/" + obj["id"] + "/shares", "pilot", {"ttlSeconds": 60})
                    with closing(connect(config)) as src, closing(connect(restored)) as dst:
                        src.backup(dst)
                finally:
                    self.stop()
            initialize(restored)
            with Server(restored) as self.server:
                self.start()
                try:
                    self.assertEqual(request("GET", share["path"]), b"backup content")
                    self.assertEqual(request("GET", "/v1/files/" + obj["id"], "pilot"), obj)
                finally:
                    self.stop()

    def request(self, *args, **kwargs):
        return send_http(self, *args, **kwargs)

    def start(self):
        self.thread = threading.Thread(target=self.server.serve_forever, args=(0.05,), daemon=True)
        self.thread.start()

    def stop(self):
        self.server.shutdown()
        self.thread.join(timeout=3)


if __name__ == "__main__":
    unittest.main()
