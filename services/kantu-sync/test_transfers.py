"""Real loopback tests for chunked transfers, access changes and safe raster shares."""

import base64
import hashlib
import json
import secrets
import struct
import threading
import unittest
import zlib
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing

from storage import connect, set_limits
from test_sync import send_http
from test_voice import local_service


def sha(data):
    return hashlib.sha256(data).hexdigest()


class TransferTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.site = cls.enterClassContext(local_service())
        cls.server = cls.site.server
        cls.tokens = cls.site.tokens

    def request(self, method, path, data=None, status=200, actor="caller", **kwargs):
        return send_http(self, method, path, actor, data, status, **kwargs)

    def setUp(self):
        project = self.request("POST", "/v1/workspaces", {"name": "测试"})
        self.w = "/v1/workspaces/" + project["id"]
        for name, role in (("reviewer", "editor"), ("observer", "commenter")):
            self.member(name, role)

    def member(self, name, role):
        return self.request("POST", self.w + "/members", {"username": name, "role": role})

    def start(self, payload, chunk=4, actor="caller", status=200, **extra):
        body = {"size": len(payload), "sha256": sha(payload), "chunkSize": chunk, **extra}
        if "fileId" not in body:
            body.setdefault("name", "plate.dxf")
        result = self.request("POST", self.w + "/uploads", body, status, actor)
        return "/v1/uploads/" + result["id"] if status == 200 else result

    def part(self, session, index, data, status=200, actor="caller", digest=None):
        path = session + "/chunks?index=" + str(index) + "&sha256=" + (digest or sha(data))
        return self.request("POST", path, data, status, actor)

    def test_size_limits_chunk_counts_and_cross_workspace_targets(self):
        url = self.w + "/uploads"
        fields = {"name":"large.dxf", "size":100*1048576+1, "sha256":sha(b"invalid")}
        self.request("POST", url, fields, 413)
        self.request("POST", url, {**fields, "size":1, "chunkSize":4194305}, 400)
        self.request("POST", url, {**fields, "size":4097, "chunkSize":1}, 400)
        self.request("POST", url, {**fields, "size":8, "sha256":"bad"}, 400)
        other_id = self.site.path.split("/")[3]
        self.start(b"xx", fileId=other_id, baseVersion=1, status=404)
        local = self.request("POST",self.w+"/files?name=local.dxf",b"dxf")
        preview = "/v1/files/"+local["id"]+"/previews?version=1&width=1600&height=1600"
        self.request("POST", preview, b"abcd", 413, extra={"Content-Length":"6400001"})
        self.request("POST", preview, b"abcd", 400)
        key = "resumable-start"
        params = {"name":"retry.bin", "size":8, "sha256":sha(b"abcdefgh"), "chunkSize":4}
        first = self.request("POST", url, params, key=key)
        self.part("/v1/uploads/" + first["id"], 0, b"abcd")
        again = self.request("POST", url, params, key=key)
        self.assertEqual((again["id"],again["received"]), (first["id"],[0]))
        self.request("POST", url, {**params,"name":"changed.bin"}, 409, key=key)
        self.request("DELETE", "/v1/uploads/" + first["id"])

    def test_tiny_out_of_order_integrity_relogin_and_repeated_commit(self):
        data = b"abcdefghij"
        u = self.start(data)
        self.part(u, 2, data[8:])
        self.part(u, 0, data[:4], status=422, digest=sha(b"bad"))
        self.part(u, 1, b"x", status=400)
        self.part(u, 3, b"x", status=400)
        self.part(u, 0, data[:4])
        self.part(u, 0, data[:4])
        self.part(u, 0, b"xxxx", status=409)
        self.assertEqual(self.request("GET", u)["received"], [0, 2])
        self.request("POST", u + "/complete", {}, 409)
        self.site.login("caller", "otherdevice")
        self.assertEqual(self.request("GET", u, actor="otherdevice")["receivedBytes"], 6)
        self.part(u, 1, data[4:8], actor="otherdevice")
        barrier = threading.Barrier(2)

        def commit(name):
            barrier.wait(4)
            return self.request("POST", u + "/complete", {}, actor=name)

        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(commit, ("caller", "otherdevice")))
        self.assertEqual(results[0], results[1])
        self.assertEqual(len(self.request("GET", self.w + "/files")["items"]), 1)
        self.assertEqual(self.request("GET", u)["result"], results[0])
        self.assertEqual(self.request("GET", self.w + "/uploads")["items"], [])
        self.assertEqual(self.request("GET", "/v1/files/" + results[0]["id"] + "/download"), data)
        self.request("DELETE", u, status=409)
        corrupt = self.start(b"aa", 2, name="bad.dxf")
        self.part(corrupt, 0, b"bb")
        self.request("POST", corrupt + "/complete", {}, 422)
        self.assertEqual(len(self.request("GET", self.w + "/files")["items"]), 1)
        self.request("DELETE", corrupt)

    def test_large_stream_ranges_and_commit_conflicts(self):
        length = 8 * 1048576 + 73
        data = secrets.token_bytes(length)
        unit = 1048576
        u = self.start(data, unit)
        with ThreadPoolExecutor(3) as pool:
            tasks = [pool.submit(self.part, u, i, data[i*unit:(i+1)*unit]) for i in reversed(range(9))]
            for task in tasks:
                task.result()
        doc = self.request("POST", u + "/complete", {})
        self.assertEqual(doc["sha256"], sha(data))
        fid = doc["id"]
        path = "/v1/files/" + fid + "/download?version=1"
        rebuilt = bytearray()
        for start in range(0, length, 700003):
            end = min(start + 700002, length - 1)
            block, headers = self.request("GET", path, status=206, headers=True, actor="reviewer",
                                          extra={"Range": f"bytes={start}-{end}"})
            self.assertEqual(headers["Content-Range"], f"bytes {start}-{end}/{length}")
            self.assertEqual(headers["X-Chunk-Sha256"], sha(block))
            self.assertEqual(headers["X-Content-Sha256"], doc["sha256"])
            rebuilt.extend(block)
        self.assertEqual(rebuilt, data)
        self.assertEqual(self.request("GET", path, status=206, extra={"Range": "bytes=-6"}), data[-6:])
        for value in ("bytes=4-2", "bytes=0-2,5-6", f"bytes={length}-", "bytes=-0"):
            self.request("GET", path, status=416, extra={"Range": value})
        self.request("GET", path, actor="outsider", status=404, extra={"Range": "bytes=0-1"})
        versions = [self.start(b"next", fileId=fid, baseVersion=1, actor=actor)
                    for actor in ("caller", "reviewer")]
        for path, actor in zip(versions, ("caller", "reviewer")):
            self.part(path, 0, b"next", actor=actor)
        self.request("POST", versions[0] + "/complete", {})
        conflict = self.request("POST", versions[1] + "/complete", {}, 409, "reviewer")
        self.assertEqual(conflict["currentVersion"], 2)
        self.request("DELETE", versions[1], actor="reviewer")
        self.assertEqual(len(self.request("GET", "/v1/files/" + fid + "/versions")["items"]), 2)

    def test_tenant_revocation_expiry_and_quota(self):
        self.start(b"a", actor="observer", status=403)
        self.start(b"b", actor="outsider", status=404)
        u = self.start(b"data", actor="reviewer")
        self.request("GET", u, status=404)
        self.part(u, 0, b"data", actor="reviewer")
        self.member("reviewer", "viewer")
        self.request("POST", u + "/complete", {}, 404, "reviewer")
        self.member("reviewer", "editor")
        self.request("GET", u, status=404, actor="reviewer")
        with closing(connect(self.site.config)) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM upload_chunks WHERE upload=?",
                                        (u.split("/")[-1],)).fetchone()[0], 0)
        data = b"x" * 1048576
        self.site.login("outsider")
        self.w = "/v1/workspaces/" + self.request("POST", "/v1/workspaces", {"name": "限额"},
                                                   actor="outsider")["id"]
        set_limits(self.site.config, "outsider", 1, 0)
        self.addCleanup(set_limits, self.site.config, "outsider", 0, 0)
        u = self.start(data, len(data), actor="outsider")
        self.part(u, 0, data, actor="outsider")
        self.start(b"a", actor="outsider", status=409)
        self.request("POST", self.w + "/files?name=over", b"b", 409, "outsider")
        original = self.server.clock
        self.addCleanup(setattr, self.server, "clock", original)
        expiry = self.request("GET", u, actor="outsider")["expiresAt"]
        self.server.clock = lambda: expiry
        self.request("GET", u, status=410, actor="outsider")
        self.request("POST", u + "/complete", {}, 410, "outsider")
        u2 = self.start(data, len(data), actor="outsider")
        self.request("DELETE", u2, actor="outsider")
        self.request("POST", self.w + "/files?name=ok", data, actor="outsider")
        with closing(connect(self.site.config)) as db:
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_raster_share_has_no_original_or_metadata(self):
        data = b"WATERMARK_PRIVATE_SOURCE_UPLOAD"
        doc = self.request("POST", self.w + "/files?name=private.pdf", data)
        f = "/v1/files/" + doc["id"]
        note = self.request("POST", f + "/comments", {"text": "internal", "anchor": {"private": 123}})
        settings = {"showPreview": True, "ttlSeconds": 25, "maxUses": 1}
        self.request("POST", f + "/shares", settings, 409)
        path = f + "/previews?version=1&width=2&height=1"
        pixels = bytes([255, 0, 0, 255, 19, 127, 23, 0])
        self.request("POST", path, pixels, 403, "observer")
        self.request("POST", path, data, 400)
        self.assertFalse(self.request("GET", f + "/previews")["ready"])
        snap = self.request("POST", path, pixels)
        self.assertEqual(self.request("GET", f + "/previews?version=1")["id"], snap["id"])
        self.request("POST", f + "/shares", {**settings, "previewId": snap["id"]}, 409, "reviewer")
        link = self.request("POST", f + "/shares", {**settings, "previewId": snap["id"]})
        self.request("POST", path, bytes([0, 0, 255, 255] * 2))
        self.request("POST", f + "/versions?baseVersion=1", b"PRIVATE_VERSION_TWO")
        self.request("POST", f + "/shares", {**settings, "previewId": snap["id"]}, 409)
        public = link["path"]
        html, headers = self.request("GET", public, actor=None, headers=True, extra={"Range": "bytes=0-"})
        self.assertIn("text/html", headers["Content-Type"])
        self.assertNotIn(data, html)
        self.request("POST", public + "/open", {"download": True}, 403, None)
        self.request("GET", f + "/download?version=1", status=401, actor=None)
        info = self.request("POST", public + "/open", {"download": False}, actor=None)
        self.assertEqual(set(info), {"version", "allowDownload", "uses", "maxUses", "preview"})
        self.assertEqual(info["version"], 1)
        self.assertFalse(info["allowDownload"])
        for secret in (doc["id"], doc["sha256"], "private.pdf", note["id"], "caller", "internal"):
            self.assertNotIn(secret, json.dumps(info))
        image = info["preview"]
        self.assertEqual((image["type"], image["width"], image["height"]), ("image/png", 2, 1))
        png = base64.b64decode(image["data"], validate=True)
        self.assertNotIn(data, png)
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        tags, offset = [], 8
        while offset < len(png):
            size, tag = struct.unpack_from(">I4s", png, offset)
            tags.append(tag)
            if tag == b"IDAT":
                decoded = zlib.decompress(png[offset+8:offset+8+size])
                self.assertEqual(decoded, bytes([0, 255, 0, 0, 255, 255, 255]))
            offset += size + 12
        self.assertEqual(tags, [b"IHDR", b"IDAT", b"IEND"])
        self.request("POST", public + "/open", {}, 410, None)
        new_link = self.request("POST", f + "/shares", {**settings, "version": 1})
        self.request("DELETE", "/v1/shares/" + new_link["id"])
        self.request("POST", new_link["path"] + "/open", {}, 410, None)

    def test_project_member_sync_file_and_comment_management(self):
        current = self.request("GET", self.w + "/project", actor="observer")
        update = {"status": "paused", "description": "评审中", "name": "新名称",
                  "expectedRevision": current["revision"]}
        self.request("PATCH", self.w + "/project", update, 403, "reviewer")
        changed = self.request("PATCH", self.w + "/project", update)
        self.assertEqual(changed["revision"], 1)
        self.request("PATCH", self.w + "/project", update, 409)
        folder = self.request("POST", self.w + "/folders", {"name": "test"})["id"]
        doc = self.request("POST", self.w + "/files?name=a", b"sample")
        f = "/v1/files/" + doc["id"]
        move = {"name": "b", "folderId": folder, "baseVersion": 1}
        self.request("PATCH", f, move, 403, "observer")
        moved = self.request("PATCH", f, move, actor="reviewer")
        self.assertEqual((moved["name"], moved["folderId"], moved["sha256"]), ("b", folder, doc["sha256"]))
        note = self.request("POST", f + "/comments", {"text": "first"}, actor="observer", key="memo")
        cid = "/v1/comments/" + note["id"]
        self.request("PATCH", cid, {"text": "forged"}, 403, "reviewer")
        self.request("PATCH", cid, {"text": "corrected", "anchor": {"x": 5}}, actor="observer")
        reply = self.request("POST", cid + "/replies", {"text": "reply"}, actor="reviewer")
        rid = "/v1/replies/" + reply["id"]
        self.request("PATCH", rid, {"text": "forged"}, 403, "observer")
        self.request("PATCH", rid, {"text": "edit"}, actor="reviewer")
        listing = self.request("GET", self.w + "/comments?archived=0&author=observer")["items"]
        self.assertEqual(listing[0]["text"], "corrected")
        self.assertEqual(listing[0]["replies"][0]["text"], "edit")
        self.request("DELETE", rid, actor="reviewer")
        self.request("POST", f + "/approvals", {"assignee": "observer"})
        self.assertEqual(len(self.request("GET", self.w + "/approvals?status=pending")["items"]), 1)
        self.assertEqual(self.request("GET", self.w + "/approvals?status=approved")["items"], [])
        sync = self.request("GET", self.w + "/sync?after=0", actor="observer")
        self.assertEqual((sync["role"], sync["project"]), ("commenter", changed))
        self.assertEqual(sync["dashboard"]["pendingApprovals"], 1)
        self.request("DELETE", cid, actor="reviewer")
        self.request("POST", f + "/comments", {"text": "first"}, 410, "observer", key="memo")
        self.assertFalse(self.request("GET", self.w + "/comments")["items"])
        delta = self.request("GET", self.w + "/sync?after=" + str(sync["cursor"]), actor="observer")
        self.assertEqual([row["kind"] for row in delta["items"]], ["comment"])
        self.request("GET", self.w + "/sync", actor="outsider", status=404)


if __name__ == "__main__":
    unittest.main()
