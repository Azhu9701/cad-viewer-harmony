# SPDX-License-Identifier: GPL-3.0-or-later
"""Small synthetic OLE2FRAME raster payloads; no installed office application required."""
import base64
import struct
import zlib


def png(width=8, height=6):
    def block(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind+data))
    header=struct.pack(">2I5B",width,height,8,2,0,0,0)
    rows=b"".join(b"\0"+((b"\xe0\x28\x24" if y<height//2 else b"\x16\xb3\x63")*width) for y in range(height))
    return b"\x89PNG\r\n\x1a\n"+block(b"IHDR",header)+block(b"IDAT",zlib.compress(rows))+block(b"IEND",b"")


def jpeg():
    # Self-generated 8×6 two-colour test raster. No image libraries required.
    return base64.b64decode("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAAGAAgDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgf+FQ+Gv+f6+/7+p/8RX5V/q/g/5pfev8j5X/AIqJ+Nf/AEL8v/8ABWJ/+az/2Q==")


def bitmap():
    pixels=(b"\x63\xb3\x16"*8*3)+(b"\x24\x28\xe0"*8*3)
    dib=struct.pack("<IiiHHIIiiII",40,8,6,1,24,0,len(pixels),0,0,0,0)
    return struct.pack("<2sIHHI",b"BM",54+len(pixels),0,0,54)+dib+pixels


def pairs(*items):
    return "\n".join(map(str,items))+"\n"


def make_dxf(kind="png", payload=None, mode=2):
    if payload is None:
        payload={"png":png,"jpeg":jpeg,"bmp":bitmap,"dib":lambda:bitmap()[14:],"unknown":lambda:b"unknown-data"}[kind]()
    # 128-byte frame header, then a contiguous synthetic raster preview.
    header=bytearray(128)
    header[:2]=b"\x80\x55"
    for n,pt in enumerate([(0,60),(80,60),(80,0),(0,0)]):
        struct.pack_into("<3d",header,2+n*24,*pt,0)
    struct.pack_into("<I",header,124,len(payload))
    raw=bytes(header)+payload
    binary="".join(pairs(310,raw[i:i+127].hex().upper()) for i in range(0,len(raw),127))
    return (pairs(0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",9,"$LTSCALE",40,1.5,0,"ENDSEC",
                  0,"SECTION",2,"TABLES",0,"TABLE",2,"LTYPE",70,1,0,"LTYPE",2,"DASHED",3,"Dashed",72,65,73,2,40,6,49,4,74,0,49,-2,74,0,0,"ENDTAB",
                  0,"TABLE",2,"LAYER",70,2,0,"LAYER",2,"预览",6,"CONTINUOUS",62,7,70,0,0,"LAYER",2,"虚线",6,"DASHED",62,1,70,0,0,"ENDTAB",0,"ENDSEC",
                  0,"SECTION",2,"ENTITIES",0,"OLE2FRAME",5,"21",100,"AcDbEntity",8,"预览",100,"AcDbOle2Frame",70,2,3,"Preview",
                  10,0,20,60,30,0,11,80,21,0,31,0,71,mode,72,0,73,1,90,len(raw)) + binary
            + pairs(1,"OLE",0,"LINE",5,"22",8,"虚线",6,"BYLAYER",48,2,10,0,20,-10,11,80,21,-10,0,"ENDSEC",0,"EOF")).encode()


if __name__=="__main__":
    import sys
    sys.stdout.buffer.write(make_dxf(sys.argv[1] if len(sys.argv)>1 else "png"))
