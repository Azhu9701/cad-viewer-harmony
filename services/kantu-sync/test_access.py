"""Local-only authorization regression for two distinct grants to one drawing revision."""

import base64
import hashlib
import json
import secrets
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import patch

import server
from storage import initialize
from test_sync import send_http
from test_voice import local_service


class ShareAccessTests(unittest.TestCase):
    def setUp(self):
        self.site = self.enterContext(local_service())
        self.original = b"v1 closed drawing, private project 31"
        created = self.req("POST", self.site.room + "/files?name=issued-v1.dxf", self.original, actor="caller")
        self.file = "/v1/files/" + created["id"]

    def req(self, method, path, data=None, status=200, actor=None, **opts):
        return send_http(self.site, method, path, actor, data, status, **opts)

    def test_two_links_one_revision_separate_name_comments_download_uses_and_revoke(self):
        def owner(path, data):
            return self.req("POST", self.file + path, data, actor="caller")

        note = owner("/comments", {"text":"released note", "anchor":{"private":"coordinates"}})
        self.req("POST", "/v1/comments/" + note["id"] + "/replies", {"text":"released reply"}, actor="caller")
        image = owner("/previews?version=1&width=2&height=1", bytes([24,82,190,255,255,255,0,255]))
        limited = owner("/shares", {"version":1,"showPreview":True,"previewId":image["id"],
                                    "allowDownload":False,"showName":False,"showComments":False,
                                    "ttlSeconds":3600,"maxUses":3})
        password = secrets.token_urlsafe(16)
        full = owner("/shares", {"version":1,"allowDownload":True,"showName":True,"showComments":True,
                                 "ttlSeconds":3600,"password":password,"maxUses":2})
        self.assertNotEqual(limited["path"], full["path"])
        owner("/versions?baseVersion=1", b"internal-v2")
        owner("/comments", {"text":"never-published-v2", "version":2})
        self.req("PATCH", self.file, {"name":"later-internal-name.dxf"}, actor="caller")
        initialize(self.site.config)  # A restart must not overwrite the grant’s original filename.
        for link in (limited, full):
            entry, headers = self.req("GET", link["path"], headers=True)
            self.assertEqual(headers["Cache-Control"], "no-store")
            self.assertEqual(headers["Referrer-Policy"], "no-referrer")
            self.assertIn("text/html", headers["Content-Type"])
            self.assertNotIn(self.original, entry)
            self.assertNotIn(b"issued-v1.dxf", entry)
            self.assertNotIn(b"released note", entry)
        a, b = limited["path"] + "/open", full["path"] + "/open"
        self.req("POST", a, {"password":password,"download":True}, 403, actor="caller")
        self.req("POST", a, {"download":False,"version":2}, 400)
        self.req("POST", b, {"download":True}, 403)
        self.req("POST", b, {"download":False,"password":"wrong"}, 403)
        preview = self.req("POST", a, {"download":False}, extra={"Range":"bytes=0-3"})
        self.assertEqual(set(preview), {"version","allowDownload","uses","maxUses","preview"})
        self.assertEqual((preview["version"], preview["allowDownload"], preview["uses"]), (1, False, 1))
        self.assertEqual(set(preview["preview"]), {"type","width","height","data"})
        png = base64.b64decode(preview["preview"]["data"], validate=True)
        self.assertTrue(png.startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertNotIn(self.original, png)
        self.assertNotIn("caller", json.dumps(preview))
        metadata = self.req("POST", b, {"password":password,"download":False})
        self.assertEqual(metadata, {"version":1,"allowDownload":True,"uses":1,"maxUses":2,
                                    "name":"issued-v1.dxf","comments":[{"text":"released note",
                                                                      "replies":["released reply"]}]})
        grants = self.req("GET", self.file + "/shares", actor="caller")["items"]
        self.assertEqual([(g["allowDownload"], g["showName"], g["showComments"], g["showPreview"],
                           g["uses"]) for g in grants], [(True,True,True,False,1),(False,False,False,True,1)])
        self.assertTrue(all("path" not in grant and "password" not in grant for grant in grants))
        self.req("DELETE", "/v1/shares/" + limited["id"], actor="caller")
        self.req("POST", a, {"download":False}, 410)
        payload, headers = self.req("POST", b, {"password":password,"download":True}, headers=True)
        self.assertEqual(payload, self.original)
        self.assertEqual(headers["X-File-Version"], "1")
        self.assertEqual(headers["X-Content-Sha256"], hashlib.sha256(self.original).hexdigest())
        self.assertIn("issued-v1.dxf", headers["Content-Disposition"])
        self.assertNotIn("later-internal-name", headers["Content-Disposition"])
        self.req("POST", b, {"password":password,"download":True}, 410)
        self.req("GET", self.file + "/download?version=1", status=401)
        self.req("GET", self.file + "/download?version=2", status=404, actor="outsider")

    def test_same_key_different_accounts_and_role_loss(self):
        def role(value):
            return self.req("POST", self.site.room + "/members", {"username":"reviewer", "role":value},
                            actor="caller")

        role("editor")
        def issue(actor, status=200):
            return self.req("POST", self.file + "/shares", {"version":1,"ttlSeconds":120,"showName":False},
                            status, actor, key="same-private-key")
        owner, editor = issue("caller"), issue("reviewer")
        self.assertNotEqual(owner["id"], editor["id"])
        self.assertEqual(owner, issue("caller"))
        self.assertEqual(editor, issue("reviewer"))
        role("viewer")
        issue("reviewer", 403)
        self.req("GET", editor["path"], status=410)
        self.req("GET", self.file + "/shares", status=403, actor="reviewer")
        self.req("GET", self.file + "/shares", status=404, actor="outsider")
        self.req("GET", self.file + "/previews?version=1", status=403, actor="reviewer")
        self.req("GET", self.file + "/previews?version=1", status=401)
        data, headers = self.req("GET", owner["path"], headers=True)
        self.assertEqual(data, self.original)
        self.assertNotIn("issued-v1", headers["Content-Disposition"])
        role("editor")
        self.req("GET", editor["path"], status=410)

    def test_exact_origins_and_preflight_do_not_replace_authentication(self):
        local = self.site.base
        host = "drawings.example.invalid"
        remote = "https://" + host
        approved = "https://trusted.example.invalid"
        for origin in ("null", approved, local.replace("http://", "https://"), local + "/"):
            _, headers = self.req("GET", "/v1/me", status=403, actor="caller",
                                  extra={"Origin":origin}, headers=True)
            self.assertNotIn("Access-Control-Allow-Origin", headers)
        self.req("GET", "/v1/me", actor="caller", extra={"Origin":local})
        self.req("GET", "/v1/me", actor="caller", extra={"Origin":remote,"Host":host})
        self.req("GET", "/v1/me", status=403, actor="caller", extra={"Origin":"http://"+host,"Host":host})
        config = replace(self.site.config, allow_origins=(approved,"null"))
        with patch.object(self.site.server, "config", config):
            for origin in config.allow_origins:
                headers = {"Origin":origin, "Access-Control-Request-Method":"GET",
                           "Access-Control-Request-Headers":"authorization, Range"}
                _, response = self.req("OPTIONS", self.file + "/download", status=204, headers=True, extra=headers)
                self.assertEqual(response["Access-Control-Allow-Origin"], origin)
                self.assertNotIn("Access-Control-Allow-Credentials", response)
                self.req("GET", self.file + "/download", status=401, extra={"Origin":origin})
                self.req("GET", self.file + "/download", status=404, extra={"Origin":origin}, actor="outsider")
                self.req("GET", self.file + "/download", actor="caller", extra={"Origin":origin})
                self.req("OPTIONS", self.file, status=403,
                         extra={**headers, "Access-Control-Request-Headers":"X-Not-Approved"})
            self.req("GET", "/v1/me", status=403, actor="caller", extra={"Origin":approved + ".invalid"})

    def test_static_assets_are_explicit_and_cannot_follow_aliases(self):
        for path in ("/", "/preview.js", "/qr.js", "/app.css", "/receive.js"):
            _, headers = self.req("GET", path, headers=True)
            self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
            self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        for path in ("/server.py", "/schema.sql", "/config.toml", "/web/app.js", "/data/test.db",
                     "/studio/", "/studio/plot-vendor/", "/studio/files.js", "/receive.html"):
            self.req("GET", path, status=404)
        root = Path(self.site.config.database.parent)
        public = root / "fake-web"
        public.mkdir()
        private = root / "test-only.txt"
        private.write_text("synthetic private value", encoding="utf-8")
        (public / "app.js").symlink_to(private)
        (public / "dxf.js").symlink_to(private)
        with patch.object(server, "PUBLIC", public), patch.object(server, "PREVIEW_ROOT", public):
            for path in ("/app.js", "/studio/dxf.js"):
                body = self.req("GET", path, status=404)
                self.assertNotIn("synthetic private value", json.dumps(body))


if __name__ == "__main__":
    unittest.main()
