#!/usr/bin/env python3
"""Run a private local Kantu server behind a TLS proxy. Python 3.11 or newer."""

import argparse
import getpass
import hashlib
import json
import os
import re
import sqlite3
import sys
import tempfile
import threading
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, quote, urlsplit

from api import API, Error, encode, invalid, match
from storage import Config, connect, initialize, set_limits, set_password
from transfers import MAX_CHUNK, purge_expired
from live import HUB
from library import build_zip


STATIC = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
          "/qr.js": ("qr.js", "text/javascript"),
          "/app.css": ("app.css", "text/css"), "/receive.js": ("receive.js", "text/javascript"),
          "/voice.js": ("voice.js", "text/javascript"), "/voice.css": ("voice.css", "text/css"),
          "/preview.js": ("preview.js", "text/javascript"), "/preview.css": ("preview.css", "text/css")}
PUBLIC = Path(__file__).with_name("web")
# Only these exact, trusted project assets can be loaded. Never search the database/upload directory.
SERVICE = Path(__file__).resolve().parent
PROJECT_STUDIO = SERVICE.parent.parent / "entry/src/main/resources/rawfile/viewer/linked/studio"
PREVIEW_ROOT = SERVICE / "preview-libs" if (SERVICE / "preview-libs").is_dir() else PROJECT_STUDIO
PREVIEW_ASSETS = {
    "/studio/dxf.js": "dxf.js",
    "/studio/plot-vendor/pdf.js": "plot-vendor/pdf.js",
    "/studio/plot-vendor/pdf.worker.js": "plot-vendor/pdf.worker.js",
    "/studio/plot-vendor/cmaps.js": "plot-vendor/cmaps.js",
    "/studio/plot-vendor/LICENSE": "plot-vendor/LICENSE",
    "/studio/plot-vendor/cmaps-LICENSE": "plot-vendor/cmaps-LICENSE",
}
ALLOW_HEADERS = "Authorization, Content-Type, Idempotency-Key, Range"
EXPOSE_HEADERS = ("Content-Disposition, X-Content-Sha256, X-File-Version, X-Chunk-Sha256, "
                  "Accept-Ranges, Content-Range")


def public_asset(directory, relative):
    """Only entries in the static asset maps are passed here. Refuse symlink aliases."""
    try:
        base = directory.resolve(strict=True)
        candidate = base / relative
        if candidate.resolve(strict=True) == candidate and candidate.is_relative_to(base) and candidate.is_file():
            return candidate.read_bytes()
    except (OSError, RuntimeError):
        pass
    raise Error(404, "module_missing", "Public asset unavailable")


def unique_dict(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            invalid("Duplicate field")
        result[key] = value
    return result


class Server(ThreadingHTTPServer):
    """Loopback only. The TLS proxy should also impose time and rate limits."""

    def __init__(self, config, clock=time.time):
        self.config = config
        self.clock = clock
        self.next_cleanup = int(clock()) + 300
        self.slots = threading.BoundedSemaphore(24)
        self.login_slots = threading.BoundedSemaphore(4)
        super().__init__(("127.0.0.1", config.port), Handler)

    def service_actions(self):
        # Do not hold the accept loop behind another writer. Retry on the next maintenance pass.
        HUB.expire()
        now = int(self.clock())
        if now >= self.next_cleanup:
            self.next_cleanup = now + 300
            try:
                with closing(connect(self.config)) as db:
                    db.execute("PRAGMA busy_timeout=0")
                    purge_expired(db, now)
            except sqlite3.Error:
                print("Deferred upload cleanup", file=sys.stderr)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        request.settimeout(30)
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


class Handler(BaseHTTPRequestHandler):
    server_version = "Kantu"
    sys_version = ""
    cors = None
    started = False

    def log_message(self, *_):
        # Request targets can contain share capabilities and private filenames.
        pass

    def send_error(self, code, message=None, explain=None):
        self.json_response(code, {"error": {"code": "http_error", "message": "Invalid HTTP request"}})

    def headers_for(self, status, content_type, length, *, page=False):
        self.started = True
        self.close_connection = True
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        csp = ("default-src 'self'; script-src 'self'; frame-src 'none'; object-src 'none'; "
               "base-uri 'none'; form-action 'none'; "
               "frame-ancestors 'none'" if page else "default-src 'none'; sandbox; frame-ancestors 'none'")
        self.send_header("Content-Security-Policy", csp)
        if self.cors:
            self.send_header("Access-Control-Allow-Origin", self.cors)
            self.send_header("Access-Control-Expose-Headers", EXPOSE_HEADERS)
            if self.command == "OPTIONS":
                self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", ALLOW_HEADERS)

    def json_response(self, status, value):
        payload = encode(value)
        self.headers_for(status, "application/json; charset=utf-8", len(payload))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(payload)

    def binary_response(self, db, result, member_download):
        size = result["size"]
        start, end = 0, size - 1
        ranges = self.headers.get_all("Range", []) if member_download else []
        if ranges:
            match_range = re.fullmatch(r"bytes=([0-9]{0,16})-([0-9]{0,16})", ranges[0])
            if not match_range or len(ranges) != 1 or not any(match_range.groups()):
                start = size
            else:
                left, right = match_range.groups()
                start = int(left) if left else max(0, size - int(right))
                if left and right:
                    end = min(end, int(right))
            if start > end:
                self.headers_for(416, "application/octet-stream", 0)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
        length = end - start + 1
        with db.blobopen("objects", "content", result["blobId"], readonly=True) as blob:
            if ranges:
                blob.seek(start)
                digest = hashlib.sha256()
                while blob.tell() <= end:
                    digest.update(blob.read(min(256 * 1024, end + 1 - blob.tell())))
            self.headers_for(206 if ranges else 200, "application/octet-stream", length)
            if member_download:
                self.send_header("Accept-Ranges", "bytes")
            if ranges:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.send_header("X-Chunk-Sha256", digest.hexdigest())
            name = quote(result["name"], safe="")
            self.send_header("Content-Disposition",
                             f"attachment; filename=\"drawing.bin\"; filename*=UTF-8''{name}")
            self.send_header("X-Content-Sha256", result["sha256"])
            self.send_header("X-File-Version", str(result["version"]))
            self.end_headers()
            blob.seek(start)
            while blob.tell() <= end:
                self.wfile.write(blob.read(min(256 * 1024, end + 1 - blob.tell())))

    def zip_response(self, api, plan):
        with tempfile.TemporaryFile(dir=api.config.database.parent) as stream:
            build_zip(api.db, stream, plan)
            length = stream.tell()
            # Re-check membership and the selected revision set before sending any response bytes.
            api.db.execute("BEGIN")
            api.authorize()
            if api.export_zip()["zipPlan"] != plan:
                raise Error(409, "export_changed", "File selection changed, retry export")
            api.db.commit()
            stream.seek(0)
            self.headers_for(200, "application/zip", length)
            self.send_header("Content-Disposition", 'attachment; filename="drawings.zip"')
            self.end_headers()
            while block := stream.read(256 * 1024):
                self.wfile.write(block)

    def check_origin(self):
        origins = self.headers.get_all("Origin", [])
        hosts = self.headers.get_all("Host", [])
        if len(origins) > 1 or len(hosts) > 1 or len(self.headers.get_all("Authorization", [])) > 1:
            invalid("Ambiguous request headers")
        if not origins:
            if self.command == "OPTIONS":
                raise Error(403, "origin_denied", "Missing origin")
            return
        origin = origins[0]
        host = hosts[0].lower() if hosts else ""
        local = re.fullmatch(r"(?:127[.]0[.]0[.]1|localhost|\[::1\])(?::[0-9]{1,5})?", host)
        # The HTTP listener is loopback-only. Public Host values are served through TLS.
        expected = ("http://" if local else "https://") + host
        if host and origin == expected and self.command != "OPTIONS":
            return
        if origin not in self.server.config.allow_origins:
            raise Error(403, "origin_denied", "Origin is not allowed")
        if self.command == "OPTIONS":
            requested = {item.strip().lower() for line in self.headers.get_all("Access-Control-Request-Headers", [])
                         for item in line.split(",") if item.strip()}
            if requested - {key.strip().lower() for key in ALLOW_HEADERS.split(",")}:
                raise Error(403, "headers_denied", "Cross-origin request header not allowed")
        self.cors = origin

    def content_length(self):
        lengths = self.headers.get_all("Content-Length", [])
        if "Transfer-Encoding" in self.headers or len(lengths) > 1:
            invalid("Send a single Content-Length without chunked encoding")
        if not lengths:
            return 0
        if not re.fullmatch(r"[0-9]{1,12}", lengths[0]):
            invalid("Invalid Content-Length")
        return int(lengths[0])

    def upload(self, length, stream, action):
        if not length:
            invalid("Expected non-empty file with Content-Length")
        maximum = self.server.config.max_file_mib * 1024 * 1024
        if action == "upload_chunk":
            maximum = min(maximum, MAX_CHUNK)
        elif action == "make_preview":
            maximum = 1600000 * 4
        if length > maximum:
            raise Error(413, "too_large", "Upload exceeds configured file limit")
        if self.headers.get_content_type() != "application/octet-stream":
            raise Error(415, "media_type", "Expected application/octet-stream")
        digest = hashlib.sha256()
        left = length
        while left:
            block = self.rfile.read(min(left, 256 * 1024))
            if not block:
                invalid("Upload ended early")
            digest.update(block)
            stream.write(block)
            left -= len(block)
        return digest.hexdigest(), length, stream

    def json_body(self, route, length):
        if not length:
            return {}
        if length > 64 * 1024:
            raise Error(413, "too_large", "JSON exceeds 64 KiB")
        if self.headers.get_content_type() != "application/json":
            raise Error(415, "media_type", "Expected application/json")
        data = self.rfile.read(length)
        if len(data) != length:
            invalid("Request ended early")
        try:
            body = json.loads(data.decode(), object_pairs_hook=unique_dict)
            encode(body)  # reject unpaired surrogates and non-finite numbers
        except (ValueError, RecursionError):
            invalid("Invalid JSON or UTF-8")
        if not isinstance(body, dict) or body.keys() - set(route.body.split()):
            invalid("Unexpected JSON field or type")
        return body

    def respond(self):
        self.check_origin()
        try:
            target = urlsplit(self.path)
            query = unique_dict(parse_qsl(target.query, keep_blank_values=True,
                                          max_num_fields=16, errors="strict"))
        except ValueError:
            invalid("Invalid URL")
        if target.netloc or target.scheme or target.fragment:
            invalid("Use a relative path")
        if self.command == "GET" and target.path in PREVIEW_ASSETS:
            payload = public_asset(PREVIEW_ROOT, PREVIEW_ASSETS[target.path])
            content_type = "text/javascript" if target.path.endswith(".js") else "text/plain"
            self.headers_for(200, content_type + "; charset=utf-8", len(payload), page=True)
            self.end_headers()
            self.wfile.write(payload)
            return
        if self.command == "GET" and target.path in STATIC:
            filename, mime = STATIC[target.path]
            payload = public_asset(PUBLIC, filename)
            self.headers_for(200, mime + "; charset=utf-8", len(payload), page=True)
            self.end_headers()
            self.wfile.write(payload)
            return
        if self.command == "GET" and target.path == "/healthz":
            self.json_response(200, {"ok": True})
            return
        if self.command == "OPTIONS":
            match(self.headers.get("Access-Control-Request-Method", ""), target.path)
            self.headers_for(204, "text/plain", 0)
            self.end_headers()
            return
        route, ids = match(self.command, target.path)
        if query.keys() - set(route.query.split()):
            invalid("Unknown query parameter")
        auth = self.headers.get("Authorization", "")
        token = auth[7:] if auth.startswith("Bearer ") else ""
        key = self.headers.get("Idempotency-Key", "")
        length = self.content_length()
        config = self.server.config
        with closing(connect(config)) as db:
            api = API(db, config, self.server.clock, route, ids, query, token, key)
            if route.body == "binary":
                # Reject unauthorized uploaders before spooling, and check again after upload.
                api.authorize()
                with tempfile.TemporaryFile(dir=config.database.parent) as stream:
                    result = api.execute({}, self.upload(length, stream, route.action))
            elif route.action == "login":
                body = self.json_body(route, length)
                if not self.server.login_slots.acquire(blocking=False):
                    raise Error(429, "busy", "Please retry sign-in later")
                try:
                    result = api.execute(body)
                finally:
                    self.server.login_slots.release()
            else:
                result = api.execute(self.json_body(route, length))
            if result.get("landingPage"):
                page = public_asset(PUBLIC, "receive.html").decode("utf-8")
                page = page.replace("%PASSWORD%", "" if result["hasPassword"] else "hidden")
                page = page.replace("%DOWNLOAD%", "" if result["allowDownload"] else "hidden")
                payload = page.encode()
                self.headers_for(200, "text/html; charset=utf-8", len(payload), page=True)
                self.end_headers()
                self.wfile.write(payload)
            elif "zipPlan" in result:
                self.zip_response(api, result["zipPlan"])
            elif "blobId" in result:
                self.binary_response(db, result, route.action == "download")
            else:
                self.json_response(200, result)

    def handle_api(self):
        try:
            self.respond()
        except Error as exc:
            self.json_response(exc.status, exc.body)
        except (ConnectionError, TimeoutError):
            self.close_connection = True
        except (OSError, sqlite3.Error) as exc:
            print(f"Storage failure ({type(exc).__name__})", file=sys.stderr)
            if not self.started:
                self.json_response(503, {"error": {"code": "storage", "message": "Storage unavailable"}})

    do_GET = do_POST = do_PATCH = do_DELETE = do_OPTIONS = handle_api


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description="Kantu local drawing collaboration server")
    parser.add_argument("--config", type=Path, help="TOML configuration")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("serve")
    for command in ("add-user", "passwd"):
        sub.add_parser(command).add_argument("username")
    limits = sub.add_parser("set-limits")
    limits.add_argument("username")
    limits.add_argument("--space-mib", type=int, required=True, help="0 for unlimited")
    limits.add_argument("--projects", type=int, required=True, help="0 for unlimited")
    args = parser.parse_args()
    try:
        config = Config.load(args.config)
        initialize(config)
        if args.command == "serve":
            with Server(config) as server:
                print(f"Kantu listening on http://127.0.0.1:{config.port}", flush=True)
                server.serve_forever()
        elif args.command == "set-limits":
            set_limits(config, args.username, args.space_mib, args.projects)
        else:
            password = getpass.getpass("New password (12-512 characters): ")
            if password != getpass.getpass("Confirm password: "):
                raise ValueError("Passwords do not match")
            set_password(config, args.username, password, change=args.command == "passwd")
    except (ValueError, OSError, sqlite3.Error) as exc:
        parser.error(str(exc))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
