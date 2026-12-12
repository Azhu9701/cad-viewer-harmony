# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Read back the exported files and compare their geometry and callout targets."""

import json
import math
import struct
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw

from kt01 import build
from robot import HERE, MODEL, RAW


def vector(text):
    values = np.array([float(x) for x in text.split()])
    assert values.shape == (3,) and np.isfinite(values).all()
    return values


def load_cvm(links):
    folder = RAW / "demo"
    parts = json.loads((folder / "kt01.json").read_text(encoding="utf-8"))["parts"]
    data = (folder / "kt01.cvm").read_bytes()
    magic, nf, nv, _ = struct.unpack_from("<4sIII", data)
    assert magic == b"CVM4" and len(data) == 16 + 24*nv + 12*nf
    assert len(parts) == len(links) == 24
    vertices = np.frombuffer(data, "<f4", nv*3, 16).reshape(-1, 3)
    normals = np.frombuffer(data, "<f4", nv*3, 16+nv*12).reshape(-1, 3)
    index = np.frombuffer(data, "<u4", nf*3, 16+nv*24)
    assert np.isfinite(vertices).all()
    np.testing.assert_allclose(np.linalg.norm(normals, axis=1), 1, atol=1e-6)
    np.testing.assert_allclose(np.ptp(vertices, axis=0), [658, 1400, 299.5], atol=1e-4)
    assert parts[5]["name"] == "KT006_右臂支座-1"
    assert parts[20]["name"] == "KT021_左小腿-1"
    triangles = []
    first = base = 0
    for link, part in zip(links, parts):
        assert part["name"] == link.label and part["color"] == link.color
        assert part["first"] == first and part["vfirst"] == base
        count, size = part["count"], part["vcount"]
        assert count > 0 and count % 3 == 0 and size > 0
        ix = index[first:first+count]
        assert np.array_equal(np.unique(ix), np.arange(base, base+size))
        tri = vertices[ix].reshape(-1, 3, 3)
        expected = np.vstack([s.vertices[s.faces] for s in link.mesh.shapes])
        np.testing.assert_allclose(tri, expected, atol=.0001, rtol=0)
        triangles.append(tri)
        first += count
        base += size
    assert first == nf*3 and base == nv
    print(f"CVM4 valid: {nf} triangles, {nv} vertices, {len(parts)} contiguous ranges")
    return triangles


def load_stl(path):
    data = path.read_bytes()
    n, = struct.unpack_from("<I", data, 80)
    assert n > 0 and len(data) == 84+50*n
    records = np.frombuffer(data, [("n", "<f4", 3), ("p", "<f4", (3, 3)), ("attr", "<u2")],
                            count=n, offset=84)
    tri = records["p"].astype(float)
    assert np.isfinite(tri).all()
    edges = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
    length = np.linalg.norm(edges, axis=1)
    assert length.min() > 0 and (tri[:, 0]*edges).sum() > 0
    np.testing.assert_allclose(edges / length[:, None], records["n"], atol=2e-4)
    # Every undirected edge must occur twice, once in each direction.
    _, ix = np.unique(tri.reshape(-1, 3), axis=0, return_inverse=True)
    indices = ix.reshape(-1, 3)
    ordered = np.column_stack((indices.ravel(), np.roll(indices, -1, axis=1).ravel()))
    assert len(np.unique(ordered, axis=0)) == len(ordered)
    counts = np.unique(np.sort(ordered, axis=1), axis=0, return_counts=True)[1]
    assert np.all(counts == 2), path.name
    return tri


def check_urdf(links, triangles):
    root = ET.parse(MODEL / "kt01.urdf").getroot()
    nodes = {n.get("name"): n for n in root.findall("link")}
    assert len(root.findall("link")) == len(nodes) == 24
    assert len(root.findall("joint")) == 23
    # The root is at the waist, 801 mm above the support plane.
    origins = {"KT001": np.array((0., 0., .801))}
    turns = {}
    for j in root.findall("joint"):
        child, parent = (j.find(tag).get("link") for tag in ("child", "parent"))
        assert parent in origins and child not in origins
        assert j.get("type") == "revolute" and j.get("name") == "J" + child[2:]
        assert j.find("origin").get("rpy") == "0 0 0"
        origins[child] = origins[parent] + vector(j.find("origin").get("xyz"))
        axis = vector(j.find("axis").get("xyz"))
        assert np.isclose(np.linalg.norm(axis), 1)
        low, high = (float(j.find("limit").get(k)) for k in ("lower", "upper"))
        assert low <= 0 <= high and low < high
        link = links[int(child[2:])-1]
        assert parent == f"KT{link.parent:03}" and (low, high) == link.limits
        np.testing.assert_allclose(axis, link.axis[[2, 0, 1]])
        turns[child] = (axis, min(high, .25))
    assert set(nodes) == set(origins)
    error = 0
    for link, cvm in zip(links, triangles):
        node = nodes[link.key]
        assert node.find("visual/origin").attrib == dict(xyz="0 0 0", rpy="0 0 0")
        file = node.find("visual/geometry/mesh").get("filename")
        assert file == f"meshes/{link.key}.stl"
        local = load_stl(MODEL / file)
        assembled = (local+origins[link.key])[..., [1, 2, 0]]*1000
        assert assembled.shape == cvm.shape
        error = max(error, np.max(np.abs(assembled-cvm)))
        if link.key in turns:
            axis, angle = turns[link.key]
            # Rotate each part about its own joint and check rigidity and nonzero travel.
            v = local.reshape(-1, 3)
            c, s = math.cos(angle), math.sin(angle)
            turned = v*c + np.cross(axis, v)*s + (v@axis)[:, None]*axis*(1-c)
            assert np.linalg.norm(turned-v, axis=1).max() > .001
            np.testing.assert_allclose(np.linalg.norm(turned, axis=1), np.linalg.norm(v, axis=1))
    assert error < .00015, error
    print(f"URDF valid: 24 closed meshes, 23 moving joints, max CVM error {error:.7f} mm")


def front_part(tri, ids, point):
    """Orthographic ray through the SVG center, independent of the image renderer."""
    hit = ((tri[:, :, :2].min(axis=1) <= point) &
           (tri[:, :, :2].max(axis=1) >= point)).all(axis=1)
    a, b, c = tri[hit].transpose(1, 0, 2)
    u, v, t = b-a, c-a, point-a[:, :2]

    def det(x, y):
        return x[:, 0]*y[:, 1] - x[:, 1]*y[:, 0]

    denom = det(u, v)
    ok = np.abs(denom) > 1e-10
    denom[~ok] = 1
    s, t = det(t, v)/denom, det(u, t)/denom
    ok &= (s >= 0) & (t >= 0) & (s+t <= 1)
    assert ok.any()
    depth = a[:, 2] + s*u[:, 2] + t*v[:, 2]
    return ids[hit][ok][np.argmax(depth[ok])]


def count_pieces(alpha):
    mask = alpha.point(lambda x: 255 if x > 127 else 0)
    count = 0
    while mask.getbbox():
        y, x = np.argwhere(np.asarray(mask) > 0)[0]
        ImageDraw.floodfill(mask, (int(x), int(y)), 0)
        count += 1
    return count


def check_art(links, parts):
    base = RAW / "viewer/linked"
    anchors = np.array(json.loads((HERE / "anchors.json").read_text(encoding="utf-8")))
    assert anchors.shape == (25, 4) and np.isfinite(anchors).all()
    assert np.all(anchors[:, 0] < 175) and np.all(anchors[:, 2] > 175)
    assert np.all(np.diff(anchors[:, 0]) < 0) and np.all(np.diff(anchors[:, 2]) > 0)
    ids = np.repeat(np.arange(1, 25), [len(p) for p in parts])
    tilt = math.radians(7.3)
    c, s = math.cos(tilt), math.sin(tilt)
    matrix = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    frames = base / "about/positions"
    assert len(list(frames.glob("position-*.webp"))) == 25
    for i, marks in enumerate(anchors):
        file = frames / f"position-{i:02}.webp"
        assert b"VP8L" in file.read_bytes()[:32]
        with Image.open(file) as im:
            assert im.format == "WEBP" and im.size == (980, 700) and im.mode == "RGBA"
            alpha = im.getchannel("A")
            x1, y1, x2, y2 = alpha.getbbox()
            assert min(x1, y1, 980-x2, 700-y2) >= 16
            if i == 0 or i == 24:
                assert count_pieces(alpha) == (1 if i == 0 else 24)
            # Project the CVM triangles with their own link offsets at this slider step.
            tri = np.vstack([p+l.explode*(i/24) for p, l in zip(parts, links)]) @ matrix.T
            vertices = tri.reshape(-1, 3)
            size = np.ptp(vertices, axis=0)
            k = min(920/size[0], 652/size[1])
            center = (vertices.min(axis=0) + vertices.max(axis=0))/2
            screen = (tri-center)*[k, -k, k] + [490, 350, 0]
            for mark, expected, tail in zip(marks.reshape(2, 2), (6, 21),
                                             (((53, 28), (12, 28)), ((259, 196), (333, 196)))):
                point = mark*2.8
                assert front_part(screen, ids, point) == expected, (i, expected)
                assert alpha.getpixel(tuple(point.astype(int))) == 255
                # Once a callout leaves the part it must not cross any other silhouette.
                line = np.vstack([np.linspace(mark, tail[0], 500), np.linspace(*tail, 500)])
                x, y = (line*2.8).astype(int).T
                occupied = np.asarray(alpha)[y, x] > 127
                assert occupied[0] and not occupied[-1]
                assert not (occupied[1:] & ~occupied[:-1]).any(), (i, expected)
    with Image.open(base / "arm-cover.png") as cover:
        assert cover.mode == "RGBA" and cover.size == (840, 840)
        x1, y1, x2, y2 = cover.getbbox()
        assert min(x1, y1, 840-x2, 840-y2) >= 16
    print("About: 25 images, 50/50 rays and leaders, 1 to 24 silhouettes. Cover OK.")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O so file checks remain enabled.")
    assembly = build()
    faces = load_cvm(assembly)
    check_urdf(assembly, faces)
    check_art(assembly, faces)
