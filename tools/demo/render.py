# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Render the original assembly. No source photos, textures or external fonts."""

import ctypes
import json
from math import sin, cos, radians
import os
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from PIL import Image


def camera(yaw, pitch):
    a, b = radians(yaw), radians(pitch)
    return np.array([[cos(a), 0, -sin(a)],
                     [-sin(a)*sin(b), cos(b), -cos(a)*sin(b)],
                     [sin(a)*cos(b), sin(b), cos(a)*cos(b)]])


class Scene:
    def __init__(self, links, library):
        self.studio = ctypes.CDLL(str(library)).studio
        self.studio.argtypes = [ctypes.c_int]*4 + [ctypes.c_void_p]*5
        self.studio.restype = None
        shapes = [(l, s) for l in links for s in l.mesh.shapes]
        self.tri = np.vstack([s.vertices[s.faces] for _, s in shapes])
        self.normals = np.vstack([s.normals() for _, s in shapes])
        self.finish = np.concatenate([np.full(len(s.faces), l.number << 24 | s.color,
                                              dtype=np.uint32) for l, s in shapes])
        self.delta = np.repeat([l.explode for l, _ in shapes],
                               [len(s.faces) for _, s in shapes], axis=0)[:, None, :]
        self.targets = [l for l in links if l.target is not None]
        assert [l.number for l in self.targets] == [6, 21]

    def frame(self, t, *, cover=False, ss=3):
        w, h = (840, 840) if cover else (980, 700)
        view = camera(26, 9) if cover else camera(0, 7.3)
        triangles = (self.tri+t*self.delta) @ view.T
        normals = np.ascontiguousarray(self.normals @ view.T, dtype=np.float32)
        points = triangles.reshape(-1, 3)
        lo, hi = points.min(axis=0), points.max(axis=0)
        center = (lo+hi)/2
        k = min((w-60)/(hi[0]-lo[0]), (h-48)/(hi[1]-lo[1]))

        def project(xyz):
            return (xyz-center)*[k, -k, k] + [w/2, h/2, 0]

        pos = np.ascontiguousarray(project(triangles)*ss, dtype=np.float32)
        rgba = np.zeros((h*ss, w*ss, 4), dtype=np.uint8)
        ids = np.zeros((h*ss, w*ss), dtype=np.uint8)
        self.studio(w*ss, h*ss, ss, len(pos), pos.ctypes.data, normals.ctypes.data,
                    self.finish.ctypes.data, rgba.ctypes.data, ids.ctypes.data)
        image = Image.fromarray(rgba).resize((w, h), Image.Resampling.LANCZOS)
        box = image.getbbox()
        assert box[0] > 16 and box[1] > 16 and box[2] < w-16 and box[3] < h-16, box
        xy = []
        if not cover:
            for link in self.targets:
                x, y, _ = project((link.target+t*link.explode) @ view.T)
                svg = np.round([x*350/w, y*250/h], decimals=2)
                # Test the visible ID at the rounded dot center and throughout its radius.
                u, v = svg*(w/350)*ss
                r = int(np.ceil(2.7*w/350*ss))
                yy, xx = np.mgrid[int(v)-r:int(v)+r+1, int(u)-r:int(u)+r+1]
                disk = (xx+.5-u)**2 + (yy+.5-v)**2 <= (2.7*w/350*ss)**2
                assert np.all(ids[yy[disk], xx[disk]] == link.number), (t, link.key, svg)
                xy.extend(svg.tolist())
            if t == 1:
                assert set(np.unique(ids)) == set(range(25))
        return image, xy, ids[ss//2::ss, ss//2::ss].copy()


def render_all(links, here, base):
    positions = base / "about/positions"
    positions.mkdir(exist_ok=True, parents=True)
    anchors = []
    with tempfile.TemporaryDirectory(dir=here) as tmp:
        library = Path(tmp) / "studio.so"
        env = dict(os.environ, TMPDIR=tmp, CLANG_MODULE_CACHE_PATH=tmp)
        subprocess.run([os.getenv("CXX", "c++"), "-std=c++17", "-O3", "-fPIC", "-shared",
                        str(here / "studio.cpp"), "-o", str(library)], env=env, check=True)
        scene = Scene(links, library)
        for i in range(25):
            image, xy, _ = scene.frame(i/24)
            image.save(positions / f"position-{i:02}.webp", lossless=True, method=5)
            anchors.append(xy)
        cover, _, _ = scene.frame(0, cover=True)
        cover.save(base / "arm-cover.png", optimize=True)
    (here / "anchors.json").write_text(json.dumps(anchors, ensure_ascii=False, indent=2)
                                        + "\n", encoding="utf-8")
    print("25 lossless frames, 50 visible surface markers, one cover")
