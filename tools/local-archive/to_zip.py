#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Read an ordinary local 7z or RAR archive and create a new ZIP without extracting paths."""
import argparse
import ctypes as ct
from ctypes.util import find_library
from io import BytesIO
from pathlib import Path
import stat
import struct
import zlib
import sys
import unicodedata
import zipfile


MIB = 1024 * 1024
MAX_ARCHIVE, MAX_MEMBER, MAX_TOTAL, MAX_FILES = 128*MIB, 64*MIB, 128*MIB, 1000
SEVEN = bytes.fromhex("377abcaf271c")
RAR = bytes.fromhex("526172211a07")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def safe_name(path, directory=False):
    path = unicodedata.normalize("NFC", path)
    if directory and path.endswith("/"):
        path = path[:-1]
    parts = path.split("/")
    require(len(path) <= 1024 and len(parts) <= 32 and ":" not in path and chr(92) not in path, "不安全的路径")
    for p in parts:
        require(p not in ("", ".", "..") and len(p) <= 255 and not p.endswith((".", " ")) and
                all(32 <= ord(c) != 127 for c in p), "不安全的路径")
    return path


def library():
    name = find_library("archive")
    if not name:
        raise RuntimeError("需要安装开源 libarchive 3.x 动态库，请参阅本机资料库说明。")
    lib = ct.CDLL(name)
    ptr, integer, length = ct.c_void_p, ct.c_int, ct.c_size_t
    def api(symbol, result, *args):
        func = getattr(lib, symbol, None)
        if func is None:
            raise RuntimeError("系统 libarchive 缺少 " + symbol + "，请升级 libarchive。")
        func.argtypes, func.restype = args, result
    api("archive_read_new", ptr)
    api("archive_read_free", integer, ptr)
    api("archive_read_open_memory", integer, ptr, ptr, length)
    api("archive_read_next_header", integer, ptr, ct.POINTER(ptr))
    api("archive_read_data", ct.c_ssize_t, ptr, ptr, length)
    api("archive_error_string", ct.c_char_p, ptr)
    api("archive_entry_pathname_utf8", ct.c_char_p, ptr)
    api("archive_entry_filetype", ct.c_uint, ptr)
    api("archive_entry_hardlink", ct.c_char_p, ptr)
    api("archive_entry_symlink", ct.c_char_p, ptr)
    api("archive_entry_is_encrypted", integer, ptr)
    api("archive_entry_size", ct.c_int64, ptr)
    return lib, api


def rar4_checks(raw):
    checks = []
    pos = 7
    while pos < len(raw):
        require(len(raw)-pos >= 7, "RAR 头部截断")
        checksum, tag, flags, n = struct.unpack_from("<HBHH", raw, pos)
        end = pos + n
        require(7 <= n and end <= len(raw), "RAR 头部大小异常")
        require(zlib.crc32(raw[pos+2:end]) & 65535 == checksum, "RAR 头部校验失败")
        size = 0
        if tag == 0x73:
            require(not flags & 0x81, "不支持 RAR 加密或分卷")
        elif tag == 0x74:
            require(n >= 32 and not flags & 0x107, "不支持加密、分卷或超大 RAR")
            if flags & 0xe0 != 0xe0:
                checks.append(struct.unpack_from("<I", raw, pos+16)[0])
        if flags & 0x8000:
            require(n >= 11, "RAR 成员头不完整")
            size = struct.unpack_from("<I", raw, pos+7)[0]
        pos = end + size
        require(pos <= len(raw), "RAR 数据被截断")
    return checks


def rar5_checks(raw):
    def vint(i, end):
        value = 0
        for shift in range(0, 70, 7):
            require(i < end, "RAR 5 头部截断")
            b = raw[i]; i += 1
            value |= (b & 127) << shift
            if b < 128:
                return value, i
        raise ValueError("RAR 5 长度字段无效")
    checks, pos = [], 8
    while pos < len(raw):
        start, pos = pos, pos + 4
        n, pos = vint(pos, len(raw))
        end = pos+n
        require(n > 0 and end <= len(raw), "RAR 5 文件头截断")
        require(zlib.crc32(raw[start+4:end]) == struct.unpack_from("<I", raw, start)[0], "RAR 5 文件头校验失败")
        tag, pos = vint(pos, end)
        flags, pos = vint(pos, end)
        require(tag != 4 and not flags & 24, "拒绝加密或分卷 RAR 5")
        if flags & 1:
            _, pos = vint(pos, end)
        size = 0
        if flags & 2:
            size, pos = vint(pos, end)
        if tag == 2:
            mode, pos = vint(pos, end)
            _, pos = vint(pos, end)
            _, pos = vint(pos, end)
            if mode & 2:
                pos += 4
            if not mode & 1:
                require(mode & 4 and pos+4 <= end, "RAR 5 成员没有可核对的 CRC，请改用带校验的归档")
                checks.append(struct.unpack_from("<I", raw, pos)[0])
        pos = end+size
        require(pos <= len(raw), "RAR 5 数据被截断")
    return checks


def check_7z(raw):
    require(len(raw) >= 32, "7z 文件头截断")
    start_crc, offset, size, next_crc = struct.unpack_from("<IQQI", raw, 8)
    require(zlib.crc32(raw[12:32]) == start_crc and 32+offset+size <= len(raw), "7z 索引损坏或截断")
    require(zlib.crc32(raw[32+offset:32+offset+size]) == next_crc, "7z 目录校验失败")


def convert(payload):
    require(0 < len(payload) <= MAX_ARCHIVE, "输入必须为 128 MiB 以内的压缩文件")
    if payload.startswith(SEVEN):
        kind = "7zip"
    elif payload.startswith(RAR + bytes([0])):
        kind = "rar"
    elif payload.startswith(RAR + bytes([1,0])):
        kind = "rar5"
    else:
        raise ValueError("仅接受普通 7z、RAR 4 和 RAR 5 文件，无法处理自解压程序")
    checks = None
    if kind == "7zip":
        check_7z(payload)
    else:
        checks = rar4_checks(payload) if kind == "rar" else rar5_checks(payload)
    lib, api = library()
    symbol = "archive_read_support_format_" + kind
    api(symbol, ct.c_int, ct.c_void_p)
    archive = lib.archive_read_new()
    require(archive, "压缩库初始化失败")
    stream = BytesIO()
    # Do not register any external filter, process launcher or filesystem extraction API.
    def verify(status):
        if status < 0:
            reason = lib.archive_error_string(archive) or b"archive read error"
            raise ValueError("解压失败，请检查包是否加密、分卷或损坏。" + reason.decode("utf8", "replace")[:180])
        return status
    try:
        verify(getattr(lib, symbol)(archive))
        raw = ct.c_char_p(payload)
        verify(lib.archive_read_open_memory(archive, raw, len(payload)))
        header = ct.c_void_p()
        buf = ct.create_string_buffer(65536)
        seen, directories = set(), set()
        count = total = accepted = 0
        with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED, compresslevel=5, allowZip64=False) as target:
            while True:
                status = verify(lib.archive_read_next_header(archive, ct.byref(header)))
                if status == 1:
                    break
                require(status == 0 and header.value, "压缩索引损坏")
                count += 1
                require(count <= MAX_FILES, "条目超过 1000 项")
                require(not lib.archive_entry_is_encrypted(header), "拒绝加密文件")
                filetype = lib.archive_entry_filetype(header)
                directory = stat.S_ISDIR(filetype)
                require((directory or stat.S_ISREG(filetype)) and lib.archive_entry_hardlink(header) is None and
                        lib.archive_entry_symlink(header) is None, "拒绝链接和特殊文件")
                value = lib.archive_entry_pathname_utf8(header)
                require(value, "无法识别文件名")
                name = safe_name(value.decode("utf8"), directory)
                key = name.casefold()
                require(key not in seen and (directory or key not in directories), "路径重复")
                parts = key.split("/")
                for j in range(1, len(parts)):
                    prefix = "/".join(parts[:j])
                    require(prefix not in seen or prefix in directories, "文件与目录路径冲突")
                    directories.add(prefix)
                seen.add(key)
                size = lib.archive_entry_size(header)
                require(0 <= size <= MAX_MEMBER and total + size <= MAX_TOTAL, "单个成员超过 64 MiB 或累计超过 128 MiB")
                if directory:
                    require(not size, "目录项大小异常")
                    directories.add(key)
                    target.writestr(name + "/", b"")
                    continue
                length = checksum = 0
                with target.open(name, "w") as member:
                    while True:
                        n = verify(lib.archive_read_data(archive, buf, len(buf)))
                        if not n:
                            break
                        length += n
                        total += n
                        require(length <= size and total <= MAX_TOTAL, "成员实际长度超出声明")
                        chunk = buf.raw[:n]
                        checksum = zlib.crc32(chunk, checksum)
                        member.write(chunk)
                if checks is not None:
                    require(accepted < len(checks) and checks[accepted] == checksum, "RAR 数据 CRC 校验失败")
                    accepted += 1
                require(length == size, "压缩文件被截断")
        require(checks is None or accepted == len(checks), "RAR 文件数量与目录不一致")
        require(seen - directories, "归档为空、被截断或没有普通文件")
        require(stream.tell() <= MAX_ARCHIVE, "生成的 ZIP 超过 128 MiB，请拆分输入")
        return stream.getvalue()
    finally:
        lib.archive_read_free(archive)


def convert_file(source, target):
    require(source.is_file() and not source.is_symlink(), "请选择本地普通压缩文件")
    require(target.suffix.lower() == ".zip", "目标扩展名必须为 .zip")
    require(not target.exists() and not target.is_symlink(), "目标已存在，请另取文件名")
    require(source.stat().st_size <= MAX_ARCHIVE, "输入文件超过 128 MiB")
    with source.open("rb") as inp:
        data = convert(inp.read(MAX_ARCHIVE + 1))
    # Exclusive creation also protects against a new file appearing during conversion.
    with target.open("xb") as out:
        out.write(data)
    return len(data)


def main():
    parser = argparse.ArgumentParser(description="离线将 7z / RAR 副本转为 ZIP，不执行附件，不覆盖已有文件。")
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    try:
        count = convert_file(args.source, args.output)
    except (OSError, ValueError, RuntimeError, zipfile.BadZipFile) as exc:
        print("未能转换。", exc, file=sys.stderr)
        return 1
    print(f"已生成新 ZIP 副本，{count} 字节。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
