"""Ephemeral, authenticated view synchronization. No model or file content is recorded here."""

import math
import threading
import time
from dataclasses import dataclass, field

from storage import digest_token, username
from wire import Error, forbidden, integer, invalid, missing


EDITORS = ("editor", "owner")
FIELDS = {"join": {"version", "following"}, "poll": set(), "publish": {"view", "laser"},
          "handoff": {"peer"}, "follow": {"following"}, "leave": set(), "end": set()}


def number(n, low, high):
    if type(n) not in (float, int) or not low <= n <= high or not math.isfinite(n):
        invalid("Invalid viewport coordinate")
    return n


def viewport(value):
    if not isinstance(value, dict) or value.keys() - {"x", "y", "zoom", "layout", "page", "frame"}:
        invalid("Invalid viewport")
    layout = value.get("layout", "")
    if not isinstance(layout, str) or len(layout) > 1024:
        invalid("Invalid layout")
    result = {"x": number(value.get("x"), -100, 100), "y": number(value.get("y"), -100, 100),
              "zoom": number(value.get("zoom"), 0.2, 40), "layout": layout,
              "page": integer(value.get("page", 1), "page", maximum=5000)}
    if "frame" in value:
        frame = value["frame"]
        if not isinstance(frame, list) or len(frame) != 2:
            invalid("Expected normalized drawing dimensions")
        result["frame"] = [number(component, 1e-8, 1) for component in frame]
    return result


@dataclass
class Participant:
    name: str
    uid: str
    session: bytes
    role: str
    seen: float
    following: bool


@dataclass
class Room:
    version: int
    host: str
    peers: dict = field(default_factory=dict)
    seq: int = 0
    view: dict = field(default_factory=lambda: viewport({"x": 0, "y": 0, "zoom": 1}))
    laser: list | None = None
    laser_at: float = 0

    def maintain(self, now, api=None):
        for name, peer in list(self.peers.items()):
            keep = now - peer.seen < 25
            if keep and api:
                row = api.db.execute(
                    "SELECT m.role FROM sessions s JOIN members m ON s.user_id=m.user_id "
                    "WHERE s.digest=? AND s.user_id=? AND s.expires>? AND m.workspace=?",
                    (peer.session, peer.uid, api.now, api.workspace)).fetchone()
                keep = row is not None
                if keep and row["role"] != peer.role:
                    peer.role = row["role"]
                    self.seq += 1
            if not keep:
                del self.peers[name]
                self.seq += 1
        if self.host not in self.peers or self.peers[self.host].role not in EDITORS:
            eligible = [p for p in self.peers.values() if p.role in EDITORS]
            if not eligible:
                return False
            self.give_to(eligible[0])
        if self.laser is not None and now - self.laser_at >= 2:
            self.laser = None
            self.seq += 1
        return True

    def give_to(self, peer):
        self.host = peer.name
        peer.following = True
        self.laser = None
        self.seq += 1

    def describe(self, participant):
        # Snapshot mutable state while the hub lock is held. Never expose session identifiers.
        return {"phase": "live", "version": self.version, "host": self.host, "seq": self.seq,
                "view": self.view, "laser": self.laser if participant.following else None,
                "following": participant.following,
                "members": [{"username": p.name, "role": p.role, "following": p.following}
                            for p in self.peers.values()]}


class LiveHub:
    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.guard = threading.Lock()
        self.rooms = {}

    def expire(self):
        with self.guard:
            for key, room in list(self.rooms.items()):
                if not room.maintain(self.clock()):
                    del self.rooms[key]

    def discard(self, database, workspace, files):
        with self.guard:
            for item in files:
                self.rooms.pop((str(database), workspace, item["id"]), None)

    def handle(self, api):
        body, op = api.body, api.body.get("op")
        if not isinstance(op, str) or op not in FIELDS or body.keys() - {"op"} - FIELDS[op]:
            invalid("Invalid live operation")
        if op in ("join", "follow") and type(body.get("following", True)) is not bool:
            invalid("Expected boolean following")
        key = (str(api.config.database), api.workspace, api.file)
        name, session = api.user["username"], digest_token(api.token)
        with self.guard:
            now = self.clock()
            room = self.rooms.get(key)
            if room and not room.maintain(now, api):
                del self.rooms[key]
                room = None
            if op == "join":
                if not room:
                    if api.role not in EDITORS:
                        raise Error(409, "live_missing", "An editor must open a session first")
                    if len(self.rooms) >= 128:
                        raise Error(429, "live_capacity", "Too many active rooms")
                    room = self.rooms[key] = Room(api.selected_version(body), name)
                elif "version" in body and integer(body["version"], "version") != room.version:
                    raise Error(409, "live_version", "Select the pinned review version",
                                currentVersion=room.version)
                if name not in room.peers:
                    if len(room.peers) >= 32:
                        raise Error(429, "live_capacity", "Too many participants")
                    room.peers[name] = Participant(name, api.user["id"], session, api.role, now,
                                                   name == room.host or body.get("following", True))
                    room.seq += 1
                elif room.peers[name].session != session:
                    raise Error(409, "live_duplicate", "Account already joined from another session")
            peer = room.peers.get(name) if room else None
            if not peer or peer.session != session:
                if op in ("poll", "leave"):
                    return {"phase": "idle"}
                missing()
            peer.seen = now
            if op in ("publish", "handoff", "end") and (name != room.host or api.role not in EDITORS):
                forbidden()
            if op in ("leave", "end"):
                del room.peers[name]
                room.seq += 1
                if op == "end" or not room.maintain(now):
                    del self.rooms[key]
                return {"phase": "idle"}
            if op == "follow":
                if name == room.host or "following" not in body:
                    invalid("Only participants may change follow mode")
                peer.following = body["following"]
                room.seq += 1
            if op == "handoff":
                try:
                    target = room.peers.get(username(body.get("peer")))
                except ValueError:
                    invalid("Invalid participant")
                if not target or target.role not in EDITORS or target.name == name:
                    invalid("Choose another participating editor")
                room.give_to(target)
            if op == "publish":
                if not (body.keys() & {"view", "laser"}):
                    invalid("Missing view or laser")
                view = viewport(body["view"]) if "view" in body else room.view
                if "laser" in body:
                    laser = body["laser"]
                    if laser is not None:
                        if not isinstance(laser, list) or len(laser) != 2:
                            invalid("Expected normalized coordinates")
                        laser = [number(p, 0, 1) for p in laser]
                    room.laser, room.laser_at = laser, now
                room.view = view
                room.seq += 1
            return room.describe(peer)


HUB = LiveHub()
