"""Run python3 -B -m unittest test_voice on a disposable loopback service."""

import hashlib
import http.client
import json
import os
import secrets
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from pathlib import Path
from unittest.mock import patch

import voice
from server import Server
from storage import Config, connect, initialize, set_password


class LocalService:
    def __init__(self, config, server, password):
        self.config = config
        self.server = server
        self.base = f"http://127.0.0.1:{server.server_port}"
        self.password = password
        self.tokens = {}

    def post(self, path, actor, body, status=200, key=None, method="POST"):
        headers = {}
        if actor:
            headers["Authorization"] = "Bearer " + self.tokens[actor]
        if key:
            headers["Idempotency-Key"] = key
        if isinstance(body, bytes):
            headers["Content-Type"] = "application/octet-stream"
        else:
            headers["Content-Type"] = "application/json"
            body = json.dumps(body).encode()
        with closing(http.client.HTTPConnection(*self.server.server_address, timeout=5)) as conn:
            conn.request(method, path, body, headers)
            response = conn.getresponse()
            data = json.loads(response.read())
            assert response.status == status, (response.status, status, data.get("error", {}).get("code"))
            assert response.getheader("Cache-Control") == "no-store"
            return data

    def login(self, name, alias=None):
        result = self.post("/v1/login", None, {"username": name, "password": self.password})
        self.tokens[alias or name] = result["token"]
        return result["user"]["id"]

    def snapshot(self):
        # Compare all tables including sessions, audit events and idempotency responses.
        with closing(connect(self.config)) as db:
            return hashlib.sha256("\n".join(db.iterdump()).encode()).digest()

    def op(self, actor, op, status=200, **kwargs):
        return self.post(self.path, actor, {"op": op, **kwargs}, status, "voice-check")


@contextmanager
def local_service():
    root = Path(__file__).resolve().parent
    with (tempfile.TemporaryDirectory(prefix=".test-", dir=root) as temp,
          patch.dict(os.environ, {"TMPDIR": temp})):
        config = Config(Path(temp) / "test.db", port=0)
        initialize(config)
        password = secrets.token_hex(18)
        for name in ("caller", "reviewer", "observer", "outsider"):
            set_password(config, name, password)
        with Server(config) as server:
            worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
            worker.start()
            try:
                site = LocalService(config, server, password)
                site.login("caller")
                site.reviewer = site.login("reviewer")
                site.login("observer")
                site.login("outsider")
                room = site.post("/v1/workspaces", "caller", {"name": "语音测试"})
                site.room = "/v1/workspaces/" + room["id"]
                for name in ("reviewer", "observer"):
                    site.post(site.room + "/members", "caller", {"username": name, "role": "viewer"})
                f = site.post(site.room + "/files?name=plate.dxf", "caller", b"0\nEOF\n")
                site.path = "/v1/files/" + f["id"] + "/voice"
                yield site
            finally:
                server.shutdown()
                worker.join(timeout=3)


class VoiceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.env = local_service()
        cls.site = cls.env.__enter__()
        cls.addClassCleanup(cls.env.__exit__, None, None, None)

    def setUp(self):
        self.now = 1000
        self.addCleanup(setattr, voice, "_hub", voice._hub)
        voice._hub = voice.VoiceHub(lambda: self.now, schedule=False)
        self.op = self.site.op

    def invite(self):
        return self.op("caller", "invite", peer="reviewer")["call"]

    def packet(self):
        return {"sdp": "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=fingerprint:sha-256 TEST\r\n"
                       "a=ice-ufrag:unit-test\r\na=ice-pwd:unit-test-only\r\n",
                "candidates": ["candidate:1 1 udp 123456 127.0.0.1 50000 typ host"]}

    def test_authorization_file_scope_and_session_binding(self):
        self.op(None, "poll", 401)
        self.op("outsider", "poll", 404)
        self.op("caller", "invite", 404, peer="outsider")
        self.op("caller", "invite", 400, peer="caller")
        other = self.site.post(self.site.room + "/files?name=second.dxf", "caller", b"test")
        call = self.invite()
        self.op("observer", "poll", 404, call=call)
        self.op("observer", "hangup", 404, call=call)
        self.op("outsider", "accept", 404, call=call)
        self.site.post("/v1/files/" + other["id"] + "/voice", "reviewer", {"op":"poll", "call":call}, 404)
        self.assertEqual(self.op("observer", "poll"), {"phase": "idle"})
        self.assertEqual(self.op("reviewer", "poll")["call"], call)
        self.site.login("caller", "second_tab")
        self.op("second_tab", "poll", 404, call=call)
        self.op("caller", "accept", 409, call=call)
        self.op("caller", "offer", 409, call=call, **self.packet())
        self.op("caller", "invite", 409, peer="observer")
        self.op("reviewer", "hangup", call=call)
        self.assertEqual(self.op("caller", "poll", call=call), {"phase": "ended"})

    def test_one_answer_only_and_no_database_changes(self):
        before = self.site.snapshot()
        call = self.invite()
        reached = []
        def accept():
            try:
                self.op("reviewer", "accept", call=call)
                reached.append(200)
            except AssertionError as error:
                if error.args[0][0] != 409:
                    raise
                reached.append(409)
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(lambda _: accept(), range(2)))
        self.assertEqual(sorted(reached), [200, 409])
        packet = self.packet()
        self.op("reviewer", "offer", 409, call=call, **packet)
        self.op("caller", "offer", call=call, **packet)
        self.assertNotIn("sdp", self.op("caller", "poll", call=call))
        self.assertEqual(self.op("reviewer", "poll", call=call)["candidates"], packet["candidates"])
        self.op("reviewer", "answer", call=call, **packet)
        self.assertEqual(self.op("caller", "poll", call=call)["sdp"], packet["sdp"])
        self.op("caller", "ack", call=call)
        self.assertIsNone(voice._hub.calls[call].pending)
        self.assertNotIn("sdp", self.op("caller", "poll", call=call))
        self.op("reviewer", "hangup", call=call)
        self.assertFalse(voice._hub.calls)
        self.assertEqual(before, self.site.snapshot())

    def test_envelope_size_and_audio_only(self):
        self.op("caller", "poll", 400, peer="reviewer")
        self.op("caller", "poll", 400, call=[])
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        pkt = self.packet()
        for change, status in [({"sdp": "x"*25000}, 413), ({"sdp": "x"*66000}, 413),
                               ({"candidates": ["x"*1025]}, 413), ({"candidates": ["x"]*25}, 413),
                               ({"sdp": pkt["sdp"] + "m=video 9 UDP/TLS/RTP/SAVPF 100\r\n"}, 400),
                               ({"sdp": pkt["sdp"] + "a=candidate:bad\r\n"}, 400),
                               ({"candidates": ["candidate:1 1 udp 123456 127.0.0.1 50000 typ relay"]}, 400),
                               ({"candidates": []}, 400)]:
            self.op("caller", "offer", status, call=call, **{**pkt, **change})
        self.assertIsNone(voice._hub.calls[call].pending)

    def test_timeouts_and_cleanup(self):
        call = self.invite()
        for _ in range(3):
            self.now += 15
            self.op("caller", "poll", call=call)
        self.assertNotIn(call, voice._hub.calls)
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        self.op("caller", "offer", call=call, **self.packet())
        self.now += voice.HEARTBEAT_SECONDS
        voice._hub.sweep()
        self.assertFalse(voice._hub.calls)
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        for _ in range(5):
            self.now += 10
            for who in ("reviewer", "caller"):
                self.op(who, "poll", call=call)
        self.assertFalse(voice._hub.calls)
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        self.op("caller", "offer", call=call, **self.packet())
        self.op("reviewer", "answer", call=call, **self.packet())
        self.op("caller", "ack", call=call)
        self.now += voice.CALL_SECONDS
        voice._hub.calls[call].seen = [self.now, self.now]
        voice._hub.sweep()
        self.assertFalse(voice._hub.calls)

    def test_capacity_limit(self):
        with patch.object(voice, "MAX_CALLS", 0):
            self.op("caller", "invite", 429, peer="reviewer")
        self.assertFalse(voice._hub.calls)

    def test_revocation_and_session_expiry(self):
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        self.site.post(self.site.room + "/members/" + self.site.reviewer, "caller", {}, method="DELETE")
        self.op("reviewer", "poll", 404, call=call)
        self.assertEqual(self.op("caller", "poll", call=call), {"phase": "ended"})
        self.site.post(self.site.room + "/members", "caller", {"username":"reviewer", "role":"viewer"})
        call = self.invite()
        self.op("reviewer", "accept", call=call)
        self.site.post("/v1/logout", "reviewer", {})
        self.assertEqual(self.op("caller", "poll", call=call), {"phase": "ended"})
        self.site.login("reviewer")


if __name__ == "__main__":
    unittest.main()
