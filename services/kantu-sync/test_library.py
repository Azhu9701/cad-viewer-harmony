"""Trash, folder ZIP and private collections against a real loopback service."""

import io
import unittest
import zipfile
from unittest.mock import patch
from urllib.parse import quote

from test_sync import send_http
from test_voice import local_service


class LibraryTests(unittest.TestCase):
    def setUp(self):
        self.site = self.enterContext(local_service())
        self.room = self.site.room
        self.folder = self.new_folder("图纸汇总")
        self.child = self.new_folder("二级", self.folder)
        self.empty = self.new_folder("空目录", self.child)
        self.doc = self.upload("装配图.dxf", self.child, b"current")
        self.f = "/v1/files/" + self.doc
        self.other = self.req("POST", "/v1/workspaces", {"name": "隔离"})["id"]
        self.external = self.req("POST", "/v1/workspaces/" + self.other + "/folders", {"name": "外部"})["id"]

    def req(self, method, path, data=None, status=200, actor="caller", **kwargs):
        return send_http(self.site, method, path, actor, data, status, **kwargs)

    def new_folder(self, name, parent=""):
        return self.req("POST", self.room + "/folders", {"name":name, "parentId":parent})["id"]

    def upload(self, name, folder, data):
        path = self.room + "/files?folderId=" + folder + "&name=" + quote(name)
        return self.req("POST", path, data)["id"]

    def test_folder_export_utf8_empty_folder_conflicts_and_permissions(self):
        self.req("POST", self.f + "/versions?baseVersion=1", b"newest")
        self.req("PATCH", self.f + "/archive", {"archived": True})
        export = self.room + "/export"
        selected = {"fileIds":[self.doc, self.doc], "folderIds":[self.folder, self.child]}
        data, headers = self.req("POST", export, selected, actor="observer", headers=True)
        self.assertEqual(headers["Content-Type"], "application/zip")
        self.assertIn("attachment", headers["Content-Disposition"])
        with zipfile.ZipFile(io.BytesIO(data)) as bundle:
            self.assertIsNone(bundle.testzip())
            self.assertEqual(set(bundle.namelist()), {"图纸汇总/", "图纸汇总/二级/", "图纸汇总/二级/空目录/",
                                                    "图纸汇总/二级/装配图.dxf"})
            self.assertEqual(bundle.read("图纸汇总/二级/装配图.dxf"), b"newest")
        self.req("POST", export, selected, 404, "outsider")
        self.req("POST", export, {"folderIds":[self.external]}, 404)
        self.req("POST", export, {"fileIds":[self.doc, "0"*32]}, 404)
        self.req("POST", export, {}, 400)
        with patch("library.MAX_ZIP", 90):
            self.req("POST", export, selected, 413)
        unsafe = self.upload("C:bad.dxf", self.child, b"not a path")
        self.req("POST", export, {"fileIds":[unsafe]}, 409)

    def test_trash_preserves_revisions_archival_and_requires_new_access(self):
        self.req("POST", self.room + "/members", {"username":"reviewer", "role":"editor"})
        self.req("POST", self.f + "/versions?baseVersion=1", b"revision2")
        self.req("PATCH", self.f + "/archive", {"archived":True})
        self.req("POST", self.f + "/comments", {"text":"keep me"})
        self.req("POST", self.f + "/approvals", {"assignee":"reviewer"})
        share = self.req("POST", self.f + "/shares", {"ttlSeconds":60})
        delivery = self.req("POST", self.f + "/distributions", {"ttlSeconds":60,"username":"outsider"})
        delivery = "/v1/distributions/" + delivery["id"]
        self.req("POST", delivery + "/claim", {}, actor="outsider")
        trash = self.room + "/trash"
        selection = {"folderIds":[self.folder]}
        self.req("GET", trash, status=403, actor="observer")
        self.req("POST", trash, selection, 403, "observer")
        self.req("POST", trash, {"folderIds":[self.external]}, 404)
        self.req("POST", trash, {"folderIds":[""]}, 404)
        batch = self.req("POST", trash, selection, actor="reviewer")
        self.assertEqual(len(batch["folders"]), 3)
        self.assertEqual(self.req("GET", trash)["items"], [batch])
        self.assertEqual(self.req("GET", self.room + "/folders")["items"], [])
        self.assertFalse(self.req("GET", self.room + "/comments")["items"])
        self.assertFalse(self.req("GET", self.room + "/approvals")["items"])
        for suffix in ("", "/download", "/comments", "/versions"):
            self.req("GET", self.f + suffix, status=404)
        self.req("POST", self.room + "/export", selection, 404)
        self.req("POST", self.room + "/folders", {"name":"blocked", "parentId":self.child}, 404)
        self.req("GET", share["path"], status=410, actor=None)
        self.req("GET", delivery + "/download", status=410, actor="outsider")
        restore = trash + "/" + batch["id"] + "/restore"
        self.req("POST", restore, {}, 403, "observer")
        self.req("POST", restore.replace(self.room, "/v1/workspaces/" + self.other), {}, 404)
        self.req("POST", restore, {})
        self.assertTrue(self.req("GET", self.f)["archived"])
        self.assertEqual(self.req("GET", self.f + "/download?version=1"), b"current")
        self.assertEqual(self.req("GET", self.f + "/download?version=2"), b"revision2")
        self.assertEqual(self.req("GET", self.f + "/comments")["items"][0]["text"], "keep me")
        self.assertEqual(self.req("GET", self.room + "/approvals")["items"][0]["status"], "cancelled")
        self.req("GET", share["path"], status=410, actor=None)
        self.req("GET", delivery + "/download", status=410, actor="outsider")
        fresh = self.req("POST", self.f + "/shares", {"ttlSeconds":30})
        self.assertEqual(self.req("GET", fresh["path"], actor=None), b"revision2")

    def test_batch_parent_order_and_rollback_on_conflicting_name(self):
        trash = self.room + "/trash"
        first = self.req("POST", trash, {"fileIds":[self.doc]})
        second = self.req("POST", trash, {"folderIds":[self.folder]})
        restore = trash + "/" + first["id"] + "/restore"
        self.assertEqual(self.req("POST", restore, {}, 409)["error"]["code"], "parent_trashed")
        self.req("POST", trash + "/" + second["id"] + "/restore", {})
        new = self.upload("装配图.DXF", self.child, b"different")
        self.assertEqual(self.req("POST", restore, {}, 409)["error"]["code"], "restore_conflict")
        self.assertEqual(self.req("GET", trash)["items"], [first])
        self.req("PATCH", "/v1/files/" + new, {"name":"different.dxf"})
        self.req("POST", restore, {})
        self.assertEqual(self.req("GET", self.f + "/download"), b"current")

    def test_recent_favorites_and_contacts_are_private_and_current(self):
        self.req("GET", self.f + "/download", actor="reviewer")
        self.req("POST", self.f + "/favorite", {"favorite":True}, actor="reviewer")
        for collection in ("recent", "favorites"):
            self.assertEqual(self.req("GET", "/v1/" + collection, actor="reviewer")["items"][0]["id"], self.doc)
            self.assertFalse(self.req("GET", "/v1/" + collection)["items"])
        contacts = "/v1/contacts"
        self.req("POST", contacts, {"username":"outsider"}, 404, "reviewer")
        remark = {"username":"caller", "remark":"only me"}
        person = self.req("POST", contacts, remark, actor="reviewer")
        self.assertEqual(self.req("GET", contacts, actor="reviewer")["items"], [person])
        self.assertEqual(self.req("GET", contacts)["items"], [])
        self.req("DELETE", self.room + "/members/" + self.site.reviewer)
        for collection in ("contacts", "recent", "favorites"):
            self.assertFalse(self.req("GET", "/v1/" + collection, actor="reviewer")["items"])
        self.req("POST", self.room + "/members", {"username":"reviewer", "role":"viewer"})
        self.assertEqual(self.req("GET", contacts, actor="reviewer")["items"], [person])
        self.req("DELETE", contacts + "/" + person["id"], actor="reviewer")
        self.req("POST", self.f + "/favorite", {"favorite":False}, actor="reviewer")
        self.assertFalse(self.req("GET", "/v1/favorites", actor="reviewer")["items"])


if __name__ == "__main__":
    unittest.main()
