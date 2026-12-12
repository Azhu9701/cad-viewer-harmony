"""Ephemeral two-party audio signaling. Voice requests must bypass replay and activity logs."""

import re
import secrets
import threading
import time
from dataclasses import dataclass, field

from storage import digest_token, username


RING_SECONDS = 45
SETUP_SECONDS = 50
HEARTBEAT_SECONDS = 20
CALL_SECONDS = 4 * 3600
MAX_CALLS = 64
MAX_SDP = 24 * 1024
MAX_ICE = 24
MAX_CANDIDATE = 1024


def fail(status, code, message):
    # Imported at call time because the host API also imports this module.
    from api import Error
    raise Error(status, code, message)


def invalid():
    fail(400, "voice_invalid", "语音请求无效，请重新发起")


def unavailable():
    fail(404, "voice_unavailable", "未找到当前图纸的成员或通话")


def signal(body):
    """Restrict the envelope to a single audio stream and direct ICE candidates."""
    sdp, candidates = body.get("sdp"), body.get("candidates")
    if not isinstance(sdp, str) or not isinstance(candidates, list) or not candidates:
        invalid()
    if len(sdp.encode()) > MAX_SDP or len(candidates) > MAX_ICE:
        fail(413, "voice_limit", "语音连接信息过大")
    lines = sdp.splitlines()
    media = [line for line in lines if line.startswith("m=")]
    if (not lines or lines[0] != "v=0" or len(media) != 1
            or not re.fullmatch(r"m=audio [0-9]{1,5} UDP/TLS/RTP/SAVPF [0-9 ]+", media[0])
            or any(line.lower().startswith(("a=candidate:", "a=end-of-candidates")) for line in lines)
            or not any(line.startswith("a=fingerprint:") for line in lines)
            or not any(line.startswith("a=ice-ufrag:") for line in lines)
            or not any(line.startswith("a=ice-pwd:") for line in lines)):
        invalid()
    for item in candidates:
        if not isinstance(item, str):
            invalid()
        if len(item.encode()) > MAX_CANDIDATE:
            fail(413, "voice_limit", "语音候选地址过长")
        if not re.fullmatch(r"candidate:\S+ 1 (?:udp|tcp) [0-9]+ [\w.:-]+ [0-9]{1,5} typ host(?: [ -~]+)?",
                            item, re.IGNORECASE):
            invalid()
    return {"sdp": sdp, "candidates": list(candidates)}


@dataclass
class Call:
    database: str
    workspace: str
    file: str
    people: tuple
    names: tuple
    sessions: list
    started: float
    seen: list
    id: str = field(default_factory=lambda: secrets.token_hex(16))
    phase: str = "ringing"
    accepted: float | None = None
    pending: dict | None = None

    def expired(self, now):
        if now - self.started >= CALL_SECONDS:
            return True
        if any(t is not None and now - t >= HEARTBEAT_SECONDS for t in self.seen):
            return True
        if self.phase == "ringing":
            return now - self.started >= RING_SECONDS
        return self.phase != "live" and now - self.accepted >= SETUP_SECONDS

    def authorized(self, api):
        # Revocation of either membership or either signed-in session ends the pair.
        for user, digest in zip(self.people, self.sessions):
            if not api.db.execute("SELECT 1 FROM members WHERE workspace=? AND user_id=?",
                                  (self.workspace, user)).fetchone():
                return False
            if digest is not None and not api.db.execute(
                    "SELECT 1 FROM sessions WHERE digest=? AND user_id=? AND expires>?",
                    (digest, user, api.now)).fetchone():
                return False
        return True

    def describe(self, side):
        result = {"call": self.id, "phase": self.phase, "peer": self.names[1-side],
                  "role": "caller" if side == 0 else "callee"}
        # Never echo a sender’s SDP or expose it to an unanswered invite.
        if (self.phase, side) in (("offered", 1), ("answered", 0)):
            result.update(self.pending)
        return result


class VoiceHub:
    """One bounded in-process hub for the threaded server. No background database writes."""

    def __init__(self, clock=time.monotonic, *, schedule=True):
        self.clock = clock
        self.schedule = schedule
        self.lock = threading.Lock()
        self.calls = {}
        self.timer = None

    def purge(self, now):
        for key in [k for k, c in self.calls.items() if c.expired(now)]:
            del self.calls[key]

    def sweep(self):
        with self.lock:
            self.timer = None
            self.purge(self.clock())
            self.arm()

    def arm(self):
        if self.schedule and self.calls and self.timer is None:
            self.timer = threading.Timer(5, self.sweep)
            self.timer.daemon = True
            self.timer.start()

    def handle(self, api):
        body = api.body
        op = body.get("op")
        if not isinstance(op, str) or op not in {"invite", "poll", "accept", "offer", "answer", "ack", "hangup"}:
            invalid()
        fields = {"op", "peer"} if op == "invite" else {"op", "call"}
        if op in ("offer", "answer"):
            fields.update(("sdp", "candidates"))
        if op == "poll" and "call" not in body:
            fields.remove("call")
        if body.keys() != fields:
            invalid()
        if "call" in fields and (not isinstance(body["call"], str) or not re.fullmatch(r"[a-f0-9]{32}", body["call"])):
            invalid()
        database = str(api.config.database)
        uid, session = api.user["id"], digest_token(api.token)
        with self.lock:
            now = self.clock()
            self.purge(now)
            if op == "invite":
                try:
                    peer = username(body["peer"])
                except ValueError:
                    invalid()
                row = api.db.execute("SELECT u.id,u.username FROM users u JOIN members m ON m.user_id=u.id "
                                     "WHERE u.username=? AND m.workspace=?", (peer, api.workspace)).fetchone()
                if not row:
                    unavailable()
                if row["id"] == uid:
                    fail(400, "voice_self", "请选择另一位工作区成员")
                people = (uid, row["id"])
                if any(c.database == database and set(c.people).intersection(people) for c in self.calls.values()):
                    fail(409, "voice_busy", "你或对方正在另一通语音中")
                if len(self.calls) >= MAX_CALLS:
                    fail(429, "voice_capacity", "语音线路繁忙，请稍后重试")
                call = Call(database, api.workspace, api.file, people, (api.user["username"], row["username"]),
                            [session, None], now, [now, None])
                self.calls[call.id] = call
                self.arm()
                return call.describe(0)
            if "call" not in body:
                # Other open tabs never inherit an active microphone session.
                call = next((c for c in self.calls.values() if c.database == database and c.file == api.file
                             and c.workspace == api.workspace and c.people[1] == uid and c.phase == "ringing"), None)
                if not call:
                    return {"phase": "idle"}
            else:
                call = self.calls.get(body["call"])
                if not call:
                    return {"phase": "ended"}
            if (call.database, call.workspace, call.file) != (database, api.workspace, api.file) or uid not in call.people:
                unavailable()
            side = call.people.index(uid)
            if call.sessions[side] is not None and call.sessions[side] != session:
                unavailable()
            if not call.authorized(api):
                del self.calls[call.id]
                return {"phase": "ended"}
            if op == "hangup":
                del self.calls[call.id]
                return {"phase": "ended"}
            if op != "poll":
                expected = {"accept": (1, "ringing"), "offer": (0, "accepted"),
                            "answer": (1, "offered"), "ack": (0, "answered")}
                if expected[op] != (side, call.phase):
                    fail(409, "voice_sequence", "通话状态已改变，请重新发起")
                if op == "accept":
                    call.sessions[1] = session
                    call.accepted = now
                    call.phase = "accepted"
                elif op in ("offer", "answer"):
                    call.pending = signal(body)
                    call.phase = "offered" if op == "offer" else "answered"
                else:
                    call.phase, call.pending = "live", None
            if call.sessions[side] is not None:
                call.seen[side] = now
            return call.describe(side)


_hub = VoiceHub()


def handle_voice(api):
    return _hub.handle(api)
