"""Access controls, service-only fallback and archival semantics of the drawing preview."""

import hashlib
import secrets
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import server
from storage import Config, initialize, set_password
from test_sync import send_http


class FilePreview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory(prefix=".test-", dir=Path(__file__).resolve().parent)
        cls.addClassCleanup(folder.cleanup)
        cls.temp = Path(folder.name)
        config = Config(cls.temp / "files.db", port=0)
        initialize(config)
        cls.server = server.Server(config)
        cls.addClassCleanup(cls.server.server_close)
        thread = threading.Thread(target=cls.server.serve_forever, args=(0.05,), daemon=True)
        thread.start()
        cls.addClassCleanup(thread.join, 3)
        cls.addClassCleanup(cls.server.shutdown)
        cls.tokens = {}
        for username in ("owner", "viewer", "editor", "other"):
            password = secrets.token_urlsafe(16)
            set_password(config, username, password)
            account = {"username": username, "password": password}
            cls.tokens[username] = send_http(cls, "POST", "/v1/login", data=account)["token"]

    def test_archive_access_versions_comments_and_shares(self):
        def request(method, path, actor="owner", data=None, status=200, **kwargs):
            return send_http(self, method, path, actor, data, status, **kwargs)

        workspace = request("POST", "/v1/workspaces", data={"name": "验收"})
        w = "/v1/workspaces/" + workspace["id"]
        for role in ("viewer", "editor"):
            request("POST", w + "/members", data={"username": role, "role": role})
        doc = request("POST", w + "/files?name=demo.dxf", data=b"drawing")
        self.assertFalse(doc["archived"])
        f = "/v1/files/" + doc["id"]
        share = request("POST", f + "/shares", data={"ttlSeconds": 60})
        thread = request("POST", f + "/comments", data={"text": "Independent thread"})
        path = f + "/archive"
        change = {"archived": True, "baseVersion": 1}
        for actor, expected in ((None, 401), ("other", 404), ("viewer", 403)):
            request("PATCH", path, actor, change, expected)
        request("PATCH", path, data={"archived": 1}, status=400)
        request("PATCH", path, data={**change, "baseVersion": 2}, status=409)
        archived = request("PATCH", path, "editor", change, key="archive")
        self.assertTrue(archived["archived"])
        self.assertEqual(archived["archivedBy"], "editor")
        self.assertEqual(archived, request("PATCH", path, "editor", change, key="archive"))
        self.assertEqual(archived, request("GET", f, "viewer"))
        self.assertEqual(request("GET", w + "/files")["items"], [])
        for status in ("1", "true", "all"):
            self.assertEqual(request("GET", w + "/files?archived=" + status, "viewer")["items"], [archived])
        request("GET", w + "/files?archived=all", "other", status=404)
        request("GET", w + "/files?archived=wrong", status=400)
        self.assertEqual(request("GET", w + "/dashboard", "viewer")["archivedFileCount"], 1)
        self.assertEqual(request("GET", f + "/download?version=1", "viewer"), b"drawing")
        self.assertEqual(request("GET", share["path"], None), b"drawing")
        self.assertEqual(request("GET", f + "/comments")["items"], [thread])
        request("PATCH", "/v1/comments/" + thread["id"], data={"archived": True})
        self.assertEqual(request("GET", f), archived)
        self.assertEqual(request("POST", f + "/versions?baseVersion=1", "editor", b"v2", 409)
                         ["error"]["code"], "file_archived")
        request("POST", f + "/restore", "owner", {"version": 1, "baseVersion": 1}, 409)
        request("PATCH", path, "viewer", {"archived": False}, 403)
        restored = request("PATCH", path, data={"archived": False})
        self.assertEqual(restored, doc)
        self.assertTrue(request("GET", f + "/comments")["items"][0]["archived"])
        self.assertEqual(request("GET", w + "/dashboard")["archivedFileCount"], 0)
        self.assertEqual(request("GET", w + "/files")["items"], [doc])
        changed = request("GET", w + "/changes")["items"]
        self.assertEqual([e["id"] for e in changed if e["kind"] == "file"], [doc["id"]]*3)
        history = request("GET", w + "/activity", "viewer")["items"]
        self.assertEqual([e["action"] for e in history if "archive_file" in e["action"]],
                         ["archive_file", "unarchive_file"])
        self.assertEqual(request("POST", f + "/versions?baseVersion=1", "editor", b"v2")["version"], 2)

    def test_fixed_assets_and_no_library_fallback(self):
        for path, relative in server.PREVIEW_ASSETS.items():
            source = server.PREVIEW_ROOT / relative
            if source.is_file():
                body = send_http(self, "GET", path)
                self.assertEqual(hashlib.sha256(body).digest(), hashlib.sha256(source.read_bytes()).digest())
        for path in ("/studio/files.js", "/studio/markup.js", "/studio/../server.py",
                     "/studio/%2e%2e/server.py", "/studio/plot-vendor/../files.js", "/web/index.html"):
            send_http(self, "GET", path, status=404)
        with patch.object(server, "PREVIEW_ROOT", self.temp / "no-libraries"):
            send_http(self, "GET", "/studio/dxf.js", status=404)
            send_http(self, "GET", "/studio/plot-vendor/pdf.js", status=404)
            send_http(self, "GET", "/v1/workspaces", "viewer")
            _, headers = send_http(self, "GET", "/", headers=True)
            csp = headers["Content-Security-Policy"]
            self.assertIn("script-src 'self'", csp)
            self.assertIn("frame-src 'none'", csp)
            self.assertNotIn("unsafe-", csp)


if __name__ == "__main__":
    unittest.main()
