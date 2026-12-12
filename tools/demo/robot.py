# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Export the same KT-01 geometry for the viewer, URDF and About page."""

import argparse
import json
from pathlib import Path
import struct
import xml.etree.ElementTree as ET

import numpy as np

from geometry import unit
from kt01 import build, PEARL

HERE = Path(__file__).resolve().parent
RAW = HERE.parents[1] / "entry/src/main/resources/rawfile"
MODEL = HERE / "model"
STL_RECORD = np.dtype([("normal", "<f4", 3), ("tri", "<f4", (3, 3)), ("attr", "<u2")])


def view_mesh(link):
    """Re-index the corners by position AND normal. Do not weld across links."""
    corners = np.vstack([np.concatenate((shape.vertices[shape.faces], shape.normals()), axis=2)
                         for shape in link.mesh.shapes]).reshape(-1, 6).astype("<f4")
    vertices, index = np.unique(corners, return_inverse=True, axis=0)
    return vertices, index.reshape(-1).astype("<u4")


def export_cvm(links):
    demo = RAW / "demo"
    demo.mkdir(exist_ok=True, parents=True)
    parts, vertices, indices = [], [], []
    first = vfirst = 0
    for link in links:
        points, index = view_mesh(link)
        vertices.append(points)
        indices.append(index + vfirst)
        parts.append(dict(name=link.label, first=first, count=len(index), vfirst=vfirst,
                          vcount=len(points), color=link.color))
        first += len(index)
        vfirst += len(points)
    data = np.vstack(vertices)
    with (demo / "kt01.cvm").open("wb") as f:
        f.write(struct.pack("<4sIII", b"CVM4", first//3, vfirst, PEARL))
        f.write(data[:, :3].astype("<f4").tobytes())
        f.write(data[:, 3:].astype("<f4").tobytes())
        f.write(np.concatenate(indices).astype("<u4").tobytes())
    (demo / "kt01.json").write_text(json.dumps({"parts": parts}, ensure_ascii=False, indent=2)
                                    + "\n", encoding="utf-8")
    print(f"CVM4: {len(parts)} parts, {first//3} triangles, {vfirst} vertices")


def urdf_coords(v):
    # Viewer (left, up, forward) -> ROS (forward, left, up), preserving handedness.
    return v[..., [2, 0, 1]]


def vec(v):
    return " ".join(f"{x:.9g}" if x else "0" for x in v)


def export_stl(link, path):
    world = np.vstack([shape.vertices[shape.faces] for shape in link.mesh.shapes])
    tri = urdf_coords(world-link.origin) / 1000
    records = np.zeros(len(tri), dtype=STL_RECORD)
    records["tri"] = tri
    records["normal"] = unit(np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]))
    header = f"KT-01 {link.key} | metre | Azhu9701 | GPL-3.0-or-later".encode("ascii")
    path.write_bytes(struct.pack("<80sI", header, len(records)) + records.tobytes())


def export_urdf(links):
    (MODEL / "meshes").mkdir(exist_ok=True, parents=True)
    robot = ET.Element("robot", name="KT-01")
    robot.append(ET.Comment(" Copyright (C) 2026 Azhu9701 | SPDX-License-Identifier: GPL-3.0-or-later "))
    for link in links:
        mesh = f"meshes/{link.key}.stl"
        export_stl(link, MODEL / mesh)
        node = ET.SubElement(robot, "link", name=link.key)
        visual = ET.SubElement(node, "visual")
        ET.SubElement(visual, "origin", xyz="0 0 0", rpy="0 0 0")
        ET.SubElement(ET.SubElement(visual, "geometry"), "mesh", filename=mesh)
        rgb = [(link.color >> bit & 255)/255 for bit in (16, 8, 0)]
        mat = ET.SubElement(visual, "material", name=f"finish_{link.key}")
        ET.SubElement(mat, "color", rgba=vec(rgb+[1]))
    for link in links[1:]:
        parent = links[link.parent-1]
        delta = urdf_coords(link.origin-parent.origin)/1000
        joint = ET.SubElement(robot, "joint", name=f"J{link.number:03}", type="revolute")
        ET.SubElement(joint, "parent", link=parent.key)
        ET.SubElement(joint, "child", link=link.key)
        ET.SubElement(joint, "origin", xyz=vec(delta), rpy="0 0 0")
        ET.SubElement(joint, "axis", xyz=vec(urdf_coords(link.axis)))
        low, high = link.limits
        ET.SubElement(joint, "limit", lower=str(low), upper=str(high), effort="1", velocity="1")
    ET.indent(robot, space="  ")
    (MODEL / "kt01.urdf").write_bytes(ET.tostring(robot, encoding="utf-8", xml_declaration=True) + b"\n")
    print(f"URDF: {len(links)} links, {len(links)-1} joints")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models-only", action="store_true", help="omit About and cover images")
    args = parser.parse_args()
    links = build()
    export_cvm(links)
    export_urdf(links)
    if not args.models_only:
        from render import render_all
        render_all(links, HERE, RAW / "viewer/linked")


if __name__ == "__main__":
    main()
