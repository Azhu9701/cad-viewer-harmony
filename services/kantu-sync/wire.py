"""Shared HTTP validation for the collaboration endpoints."""

import json
import re
import unicodedata


class Error(Exception):
    def __init__(self, status, code, message, **details):
        super().__init__(message)
        self.status = status
        self.body = {"error": {"code": code, "message": message}, **details}


def invalid(message):
    raise Error(400, "invalid_request", message)


def missing():
    raise Error(404, "not_found", "Resource unavailable")


def forbidden():
    raise Error(403, "forbidden", "Insufficient permissions")


def text(value, name, limit=8192):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        invalid(f"Invalid {name}")
    return value.strip()


def filename(value):
    name = unicodedata.normalize("NFC", text(value, "name", 255))
    if (name in (".", "..") or len(name.encode()) > 255 or
            any(c in "/\\" or unicodedata.category(c) in ("Cc", "Cf") for c in name)):
        invalid("Unsafe name")
    return name


def integer(value, name, minimum=1, maximum=2**53-1):
    if isinstance(value, str) and re.fullmatch("[0-9]{1,16}", value):
        value = int(value)
    if type(value) is not int or not minimum <= value <= maximum:
        invalid(f"Invalid {name}")
    return value


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False,
                      separators=(",", ":")).encode()
