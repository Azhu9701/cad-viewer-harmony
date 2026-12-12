"""Real HTTP tests of independent review sessions and expired participant cleanup."""

import unittest
from unittest.mock import patch

from live import HUB
from test_voice import local_service


class LiveTests(unittest.TestCase):
    def setUp(self):
        self.site = self.enterContext(local_service())
        self.path = self.site.path.removesuffix("/voice") + "/live"
        self.now = [1000.0]
        self.enterContext(patch.object(HUB, "clock", lambda: self.now[0]))
        self.addCleanup(self.cleanup)

    def cleanup(self):
        self.now[0] += 26
        HUB.expire()
        self.assertFalse(any(key[0] == str(self.site.config.database) for key in HUB.rooms))

    def signal(self, actor, op, expected=200, **extra):
        return self.site.post(self.path, actor, {"op": op, **extra}, expected, "no-record")

    def editor(self):
        self.site.post(self.site.room + "/members", "caller", {"username": "reviewer", "role": "editor"})

    def test_authorization_laser_follow_handoff_and_no_records(self):
        self.editor()
        self.site.login("observer", "second")
        before = self.site.snapshot()
        self.signal(None, "join", 401)
        self.signal("outsider", "poll", 404)
        self.signal("observer", "join", 409)
        self.signal("caller", "join", version=1)
        self.assertEqual(self.signal("observer", "poll"), {"phase": "idle"})
        self.signal("observer", "join")
        self.signal("reviewer", "join")
        self.signal("second", "join", 409)
        self.assertEqual(self.signal("second", "poll"), {"phase": "idle"})
        self.signal("observer", "publish", 403, laser=[.5, .5])
        self.signal("reviewer", "handoff", 403, peer="caller")
        self.signal("caller", "handoff", 400, peer="observer")
        self.signal("caller", "publish", 400, laser=[1.2, 0])
        self.signal("caller", "publish", 400, view={"x": 1, "y": 0, "zoom": 500})
        self.signal("caller", "publish", 400, laser=[0, 0], arbitrary="private")
        self.signal("observer", "follow", following=False)
        view = {"x": .25, "y": .5, "zoom": 3, "page": 2, "layout": "Section"}
        self.signal("caller", "publish", view=view, laser=[.5, .25])
        independent = self.signal("observer", "poll")
        self.assertFalse(independent["following"])
        self.assertIsNone(independent["laser"])
        shared = self.signal("reviewer", "poll")
        self.assertEqual((shared["view"], shared["laser"]), (view, [.5, .25]))
        self.assertEqual(len(shared["members"]), 3)
        self.now[0] += 2
        self.assertIsNone(self.signal("observer", "follow", following=True)["laser"])
        self.signal("caller", "handoff", peer="reviewer")
        self.signal("caller", "end", 403)
        self.assertEqual(self.signal("observer", "poll")["host"], "reviewer")
        self.signal("reviewer", "leave")
        self.assertEqual(self.signal("observer", "poll")["host"], "caller")
        self.signal("caller", "end")
        self.assertEqual(self.signal("observer", "poll"), {"phase": "idle"})
        self.assertEqual(self.site.snapshot(), before)

    def test_new_version_permission_revocation_and_file_isolation(self):
        self.editor()
        self.signal("caller", "join", version=1)
        self.signal("reviewer", "join")
        self.signal("observer", "join")
        self.site.post(self.path.removesuffix("/live") + "/versions?baseVersion=1", "caller", b"v2")
        mismatch = self.signal("reviewer", "join", 409, version=2)
        self.assertEqual(mismatch["currentVersion"], 1)
        other = self.site.post(self.site.room + "/files?name=other.dxf", "caller", b"other")
        different = "/v1/files/" + other["id"] + "/live"
        self.assertEqual(self.site.post(different, "observer", {"op": "poll"}), {"phase": "idle"})
        self.site.post(self.site.room + "/members/" + self.site.reviewer, "caller", {}, method="DELETE")
        self.signal("reviewer", "poll", 404)
        self.assertEqual(len(self.signal("caller", "poll")["members"]), 2)
        self.site.post("/v1/logout", "caller", {})
        self.signal("caller", "poll", 401)
        self.assertEqual(self.signal("observer", "poll"), {"phase": "idle"})

    def test_heartbeat_expiry_and_host_rotation(self):
        self.editor()
        self.signal("caller", "join")
        self.signal("reviewer", "join")
        self.now[0] += 20
        self.signal("reviewer", "poll")
        self.now[0] += 5
        HUB.expire()
        self.assertEqual(self.signal("reviewer", "poll")["host"], "reviewer")
        self.now[0] += 25
        HUB.expire()
        self.assertEqual(self.signal("reviewer", "poll"), {"phase": "idle"})


if __name__ == "__main__":
    unittest.main()
