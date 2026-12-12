"""Build one A4 landscape orthographic reference sheet per KT-01 link. No external CAD input."""
# SPDX-License-Identifier: GPL-3.0-or-later
from io import BytesIO
import zlib

import numpy as np
from PIL import Image


INK = (0.10, 0.20, 0.24)
TEAL = (0.01, 0.38, 0.35)
MUTED = (0.30, 0.39, 0.43)
NAMES = (
    "Waist", "Thorax", "Neck mount", "Head", "Right shoulder", "Right upper arm",
    "Right forearm", "Right wrist", "Right hand", "Left shoulder", "Left upper arm",
    "Left forearm", "Left wrist", "Left hand", "Right hip", "Right thigh", "Right shin",
    "Right ankle", "Left hip", "Left thigh", "Left shin", "Left ankle", "Right foot", "Left foot",
)


def mesh_projection(vertices, faces, basis, zoom, isometric=False):
    """Rasterize two-sided triangles with a depth buffer. Edges use depth and normal breaks."""
    p = vertices @ np.asarray(basis, dtype=float).T
    p = p - (p.min(axis=0) + p.max(axis=0)) * .5
    p[:, 1] *= -1
    size = np.ceil(np.ptp(p[:, :2], axis=0) * zoom).astype(int) + 8
    p[:, :2] = p[:, :2] * zoom + size * .5
    w, h = map(int, size)
    depth = np.full((h, w), -np.inf, dtype=np.float32)
    normals = np.zeros((h, w, 3), dtype=np.float32)
    triangles = p[faces]
    n = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    n[:, :2] *= zoom
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    n[n[:, 2] < 0] *= -1
    lo = np.floor(triangles[:, :, :2].min(axis=1)).astype(int)
    hi = np.ceil(triangles[:, :, :2].max(axis=1)).astype(int) + 1
    for triangle, normal, (x0, y0), (x1, y1) in zip(triangles, n, lo, hi):
        a, b, c = triangle
        u, v = b - a, c - a
        det = u[0] * v[1] - v[0] * u[1]
        if abs(det) < 1e-8:
            continue
        dx = np.arange(x0, x1)[None, :] - a[0]
        dy = np.arange(y0, y1)[:, None] - a[1]
        s = (v[1] * dx - v[0] * dy) / det
        t = (u[0] * dy - u[1] * dx) / det
        z = a[2] + s * u[2] + t * v[2]
        view = depth[y0:y1, x0:x1]
        mask = (s >= -1e-6) & (t >= -1e-6) & (s + t <= 1.000001) & (z > view)
        view[mask] = z[mask]
        normals[y0:y1, x0:x1][mask] = normal
    inside = np.isfinite(depth)
    assert inside.any()
    edge = np.zeros_like(inside)
    for axis in (0, 1):
        for direction in (-1, 1):
            other = np.roll(inside, direction, axis)
            neighbor = np.roll(normals, direction, axis)
            step = np.abs(np.subtract(depth, np.roll(depth, direction, axis),
                                      where=other & inside, out=np.zeros_like(depth)))
            edge |= inside & (~other | (step > 5 / zoom) | ((normals * neighbor).sum(axis=2) < .90))
    image = np.full((h, w, 3), 255, dtype=np.uint8)
    if isometric:
        light = np.clip((normals * [-.4, -.55, .72]).sum(axis=2), 0, 1)
        base = np.array([103, 153, 152]) + light[..., None] * [110, 80, 79]
        image[inside] = base[inside].astype(np.uint8)
    else:
        image[inside] = [247, 250, 250]
    image[edge] = [31, 63, 73]
    return Image.fromarray(image)


def stream(meta, body):
    return b"<< " + meta.encode() + f" /Length {len(body)} >>\nstream\n".encode() + body + b"\nendstream"


def pdf(objects):
    result = BytesIO()
    result.write(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objects, 1):
        offsets.append(result.tell())
        result.write(f"{i} 0 obj\n".encode() + body + b"\nendobj\n")
    xref = result.tell()
    result.write(f"xref\n0 {1+len(objects)}\n0000000000 65535 f \n".encode())
    for address in offsets:
        result.write(f"{address:010} 00000 n \n".encode())
    result.write(f"trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return result.getvalue()


def sheet(code, points, triangles, parent, joint):
    """CVM is millimetres, front faces the +Z camera. Orthographic views share scale."""
    bounds = np.ptp(points, axis=0)
    assert len(NAMES) == 24 and min(bounds) > 0
    scale = min(272 / max(bounds[0], bounds[2]), 167 / max(bounds[1], bounds[2]))
    eye = np.array([1., .8, 1.2])
    eye /= np.linalg.norm(eye)
    right = np.cross([0, 1, 0], eye)
    right /= np.linalg.norm(right)
    iso = np.array([right, np.cross(eye, right), eye])
    iso_bounds = np.ptp(points @ iso.T, axis=0)
    iso_scale = min(272 / iso_bounds[0], 167 / iso_bounds[1])
    views = (
        ("TOP", 226, 411, [[1, 0, 0], [0, 0, -1], [0, 1, 0]], scale),
        ("ISOMETRIC", 619, 411, iso, iso_scale),
        ("FRONT", 226, 186, np.eye(3), scale),
        ("RIGHT", 619, 186, [[0, 0, -1], [0, 1, 0], [1, 0, 0]], scale),
    )
    ops = []
    images = []

    def line(x, y, a, b, thick=.5, rgb=(.72, .79, .79)):
        r, g, blue = rgb
        ops.append(f"{r} {g} {blue} RG {thick} w {x} {y} m {a} {b} l S")

    def text(x, y, label, size=10, color=INK, font="R"):
        r, g, blue = color
        ops.append(f"BT /{font} {size} Tf {r} {g} {blue} rg {x} {y} Td ({label}) Tj ET")

    line(28, 526, 814, 526, 1.4, TEAL)
    text(30, 550, f"{code}   /   {NAMES[int(code[2:]) - 1]}", 22, INK, "B")
    text(620, 560, "KT-01   /   KANTU", 13, TEAL, "B")
    text(620, 541, "REFERENCE   /   REV A   /   1 of 1", 9, MUTED)
    line(28, 300, 814, 300)
    line(421, 76, 421, 526)
    for k, (name, x, y, projection, ratio) in enumerate(views):
        raster_scale = 3.5
        picture = mesh_projection(points, triangles, projection, raster_scale * ratio, k == 1)
        w, h = picture.size
        images.append(stream(f"/Type /XObject /Subtype /Image /Width {w} /Height {h} "
                             "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode",
                             zlib.compress(picture.tobytes(), 9)))
        a, b = w / raster_scale, h / raster_scale
        ops.append(f"q {a:.4f} 0 0 {b:.4f} {x-a/2:.4f} {y-b/2:.4f} cm /I{k} Do Q")
        text(x-180, y+89, name, 9, TEAL, "B")
    line(28, 76, 814, 76, 1.0, INK)
    text(30, 53, "MESH EXTENTS   /   X  x  Y  x  Z   /   mm", 9, MUTED)
    text(30, 30, "  x  ".join(f"{e:.2f}" for e in bounds), 16, INK, "B")
    text(346, 53, "PARENT   /   JOINT", 9, MUTED)
    text(346, 31, f"{parent}   /   {joint}", 13, INK, "B")
    text(540, 53, "MESH ESTIMATE   /   NOT TO SCALE", 10, TEAL, "B")
    text(540, 32, "Educational model. Not for manufacture.", 11, MUTED)
    xobjs = " ".join(f"/I{i} {i+7} 0 R" for i in range(4))
    return pdf([b"<< /Type /Catalog /Pages 2 0 R >>",
                b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
                ("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << "
                 "/Font << /R 4 0 R /B 5 0 R >> /XObject << " + xobjs +
                 " >> >> /Contents 6 0 R >>").encode(),
                b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
                b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
                stream("", "\n".join(ops).encode("ascii")), *images])
