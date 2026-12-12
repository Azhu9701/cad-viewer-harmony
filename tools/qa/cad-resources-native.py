# SPDX-License-Identifier: GPL-3.0-or-later
"""Build the bundled native driver offline. Temporary samples never enter the project."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import os
import subprocess
import sys

QA = Path(__file__).resolve().parent
ROOT = QA.parents[1]
CPP = ROOT / "entry/src/main/cpp"
ARCHIVE = ROOT / "third_party/libredwg/libredwg-0.15-build.tar.xz"


def run(work, args, env):
    subprocess.run(args, cwd=work, env=env, check=True)


def main():
    with ARCHIVE.open("rb") as stream:
        digest = hashlib.sha256(stream.read()).hexdigest()
    if digest != "dd43a53b42f6bd3f62aaaec61705004ab898430026bfaa7be8be8ebe843f442f":
        sys.exit("Unexpected LibreDWG build archive.")
    with TemporaryDirectory(prefix="cad-resources-",dir=os.environ.get("KANTU_QA_TMP")) as folder:
        tmp = Path(folder).resolve()
        src, build = tmp/"src", tmp/"build"
        src.mkdir();build.mkdir()
        env = dict(os.environ,CFLAGS="-O2",TMPDIR=str(tmp))
        run(tmp,["tar","-xJf",str(ARCHIVE),"--strip-components=1","-C",str(src)],env)
        run(build,[str(src/"configure"),"--disable-shared","--enable-static","--with-pic","--disable-json",
                   "--disable-bindings","--disable-python","--disable-docs","--disable-werror"],env)
        run(build,["make","-j4","-C","src","libredwg.la"],env)
        run(tmp,[env.get("CXX","c++"),"-std=c++20","-O2","-pthread","-I"+str(src/"include"),"-I"+str(CPP),
                 str(QA/"dwg-write.cpp"),str(CPP/"drawing_dwg.cpp"),str(CPP/"drawing_dxf.cpp"),
                 str(build/"src/.libs/libredwg.a"),"-lm","-lz","-o",str(tmp/"verify")],env)
        env.update(KANTU_RESOURCE_DRIVER=str(tmp/"verify"), KANTU_RESOURCE_TMP=str(tmp))
        location=env.get("KANTU_RESOURCE_SAMPLES")
        if location:
            fixtures=Path(location).resolve()
            env["KANTU_RESOURCE_SAMPLES"]=str(fixtures)
            for ext,digest in [("dwg","97156d13d70e04c4b3f7f379a6c4568ba24d384449d64127e743471b55bdfadf"),
                               ("dxf","d9bc12c75492edf3f4334a44c0138efee8fa6c441c14fab967493f67c7ce8139")]:
                p=fixtures/"2013"/("gh109_1."+ext)
                if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=digest:
                    sys.exit("Incorrect gh109 fixture: "+ext)
        else:
            print("External gh109 pair not provided. Skipping only the proxy sample check.",flush=True)
        run(tmp,["node","--test",str(QA/"cad-resources.test.mjs")],env)


if __name__ == "__main__":
    main()
