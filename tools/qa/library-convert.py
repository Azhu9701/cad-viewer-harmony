# SPDX-License-Identifier: GPL-3.0-or-later
"""Real 7z via bsdtar if present. Generate small, independent stored RAR4/5 archives in memory."""
from pathlib import Path
import io
import runpy
import shutil
import struct
import subprocess
import tarfile
import zipfile
import zlib


ROOT = Path(__file__).resolve().parents[2]
MODULE = runpy.run_path(str(ROOT/"tools/local-archive/to_zip.py"))
DATA = bytes(range(256))*32


def rar4(name=b"part.dxf", data=DATA, password=False):
    def block(body):
        return struct.pack("<H",zlib.crc32(body)&65535)+body
    main=block(struct.pack("<BHHHI",0x73,0,13,0,0))
    file=block(struct.pack("<BHHIIBIIBBHI",0x74,0x8004 if password else 0x8000,32+len(name),
        len(data),len(data),3,zlib.crc32(data),0,20,0x30,len(name),0o100644)+name)
    return MODULE["RAR"]+bytes([0])+main+file+data+block(struct.pack("<BHH",0x7b,0x4000,7))


def rar5(name=b"part.dxf", data=DATA):
    def vint(i):
        out=bytearray()
        while i>127:
            out.append(128+(i&127));i>>=7
        out.append(i);return bytes(out)
    def record(body):
        block=vint(len(body))+body
        return struct.pack("<I",zlib.crc32(block))+block
    file=bytes([2,2])+vint(len(data))+bytes([4])+vint(len(data))+vint(0o100644)
    file+=struct.pack("<I",zlib.crc32(data))+bytes([0,1])+vint(len(name))+name
    return MODULE["RAR"]+bytes([1,0])+record(bytes([1,0,0]))+record(file)+data+record(bytes([5,0,0]))


def seven_zip(bsd,name="part.dxf",symlink=False):
    buf=io.BytesIO()
    with tarfile.open(fileobj=buf,mode="w") as tar:
        item=tarfile.TarInfo(name)
        if symlink:
            item.type=tarfile.SYMTYPE;item.linkname="outside"
        else:
            item.size=len(DATA)
        tar.addfile(item,io.BytesIO(DATA))
    return subprocess.run([bsd,"--format","7zip","-cf","-","@-"],input=buf.getvalue(),capture_output=True,check=True).stdout


def deny(payload):
    try:
        MODULE["convert"](payload)
    except ValueError:
        return
    raise AssertionError("invalid input unexpectedly accepted")


def main():
    tests={"RAR4":rar4(),"RAR5":rar5()}
    bsd=shutil.which("bsdtar")
    if bsd:
        tests["7z"]=seven_zip(bsd)
    for name,archive in tests.items():
        out=MODULE["convert"](archive)
        with zipfile.ZipFile(io.BytesIO(out)) as z:
            assert z.namelist()==["part.dxf"] and z.read("part.dxf")==DATA
            assert z.testzip() is None
        deny(archive[:24]);print("PASS",name,len(archive),"bytes ->",len(out),"identical contents")
    deny(rar4(b"../bad.dxf"));deny(rar4(password=True));deny(b"invalid")
    for data in (rar4(),rar5()):
        bad=bytearray(data);bad[-15]^=1;deny(bytes(bad))
    if bsd:
        deny(seven_zip(bsd,symlink=True))
    scope=MODULE["convert"].__globals__;old=scope["MAX_MEMBER"];scope["MAX_MEMBER"]=512
    try:
        deny(rar4())
    finally:
        scope["MAX_MEMBER"]=old
    print("PASS encrypted member, path traversal, invalid format, CRC, truncation, member quota and link check")


if __name__=="__main__":
    main()
