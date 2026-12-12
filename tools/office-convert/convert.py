#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Convert local binary Word, Excel and PowerPoint files with an isolated LibreOffice profile."""
import argparse
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

TARGETS = {".doc": ("docx", "word/document.xml"), ".xls": ("xlsx", "xl/workbook.xml"),
           ".ppt": ("pptx", "ppt/presentation.xml")}
PROFILE = '''<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
 <item oor:path="/org.openoffice.Office.Common/Security/Scripting">
   <prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>
   <prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop>
 </item>
 <item oor:path="/org.openoffice.Office.Calc/Content/Update">
   <prop oor:name="Link" oor:op="fuse"><value>2</value></prop>
 </item>
 <item oor:path="/org.openoffice.Office.Writer/Content/Update">
   <prop oor:name="Link" oor:op="fuse"><value>2</value></prop>
 </item>
</oor:items>'''


def executable():
    options = [shutil.which("soffice"), shutil.which("libreoffice"),
               "/Applications/LibreOffice.app/Contents/MacOS/soffice"]
    for root in (os.getenv("ProgramFiles"), os.getenv("ProgramFiles(x86)")):
        if root:
            options.append(Path(root) / "LibreOffice/program/soffice.com")
    for value in options:
        if value and Path(value).is_file():
            return str(Path(value).resolve())
    raise RuntimeError("找不到 LibreOffice。请使用已安装 LibreOffice 的本机。")


def convert(src, destination, pdf=False):
    src=Path(src).expanduser().resolve(strict=True)
    if src.suffix.lower() not in TARGETS or not src.is_file():
        raise ValueError("仅支持本地 DOC、XLS、PPT 二进制文档。")
    if src.stat().st_size>128*1024*1024:
        raise ValueError("输入文件超过 128 MiB。")
    with src.open("rb") as f:
        if f.read(8)!=bytes.fromhex("D0CF11E0A1B11AE1"):
            raise ValueError("文件不是有效的 OLE 复合文档，请检查扩展名。")
    extension, required=TARGETS[src.suffix.lower()]
    if pdf:
        extension="pdf"
    dest=Path(destination).expanduser().resolve();dest.mkdir(parents=True,exist_ok=True)
    final=dest / (src.stem+"."+extension)
    if final.exists() or final.is_symlink():
        raise FileExistsError(f"输出已存在，请换一个目录，未覆盖 {final.name}")
    with tempfile.TemporaryDirectory(dir=dest,prefix=".office-local-") as tmp:
        work=Path(tmp);profile=work/"profile";user=profile/"user";user.mkdir(parents=True)
        (user/"registrymodifications.xcu").write_text(PROFILE,encoding="utf-8")
        source=work/("input"+src.suffix.lower());shutil.copyfile(src,source)
        cmd=[executable(),"-env:UserInstallation="+profile.as_uri(),"--headless","--nologo",
             "--nodefault","--norestore","--convert-to",extension,"--outdir",str(work),str(source)]
        # On macOS, apply an outbound network denial to this conversion process only.
        if sys.platform=="darwin" and Path("/usr/bin/sandbox-exec").is_file():
            cmd=["/usr/bin/sandbox-exec","-p","(version 1) (allow default) (deny network-outbound (remote ip))"]+cmd
        env={**os.environ,"TMPDIR":str(work),"TMP":str(work),"TEMP":str(work)}
        proc=subprocess.run(cmd,stdin=subprocess.DEVNULL,cwd=work,env=env,capture_output=True,timeout=120,check=False)
        converted=work/("input."+extension)
        if proc.returncode or not converted.is_file() or not converted.stat().st_size:
            raise RuntimeError("本地转换失败，请确认文件完好、未加密，且 LibreOffice 提供该导入器。")
        if pdf:
            with converted.open("rb") as f:
                if not f.read(5)==b"%PDF-":
                    raise RuntimeError("输出 PDF 无效。")
        else:
            with zipfile.ZipFile(converted) as z:
                if required not in z.namelist() or z.testzip() is not None:
                    raise RuntimeError("输出的 OOXML 缺少主文档或校验失败。")
        with final.open("xb") as out,converted.open("rb") as f:
            shutil.copyfileobj(f,out)
    return final


def main():
    ap=argparse.ArgumentParser(description="本机转换 DOC、XLS、PPT，保留原文件。")
    ap.add_argument("files",type=Path,nargs="+")
    ap.add_argument("--out",type=Path,required=True,help="输出文件夹")
    ap.add_argument("--pdf",action="store_true",help="另存为 PDF，默认导出相应 OOXML")
    args=ap.parse_args();errors=0
    for source in args.files:
        try:
            print(convert(source,args.out,args.pdf))
        except (OSError,ValueError,RuntimeError,zipfile.BadZipFile,subprocess.TimeoutExpired) as error:
            errors+=1;print(f"{source.name}  {error}",file=sys.stderr)
    return int(errors>0)


if __name__=="__main__":
    raise SystemExit(main())
