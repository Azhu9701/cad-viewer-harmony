# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Closed lofts in millimetres. Local +X is left, +Y up and +Z forward."""

from dataclasses import dataclass
from math import cos, sin, pi

import numpy as np

X, Y, Z = np.eye(3)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def axes(n, right=X):
    """Orthonormal columns for a profile normal n and nominal horizontal axis."""
    n = unit(np.asarray(n, float))
    if abs(n @ right) > .999:
        right = Z
    v = unit(np.cross(n, right))
    return np.stack((np.cross(v, n), v, n), axis=1)


def rect(w, h, r, steps=3):
    """Rounded, counterclockwise ring with the same indexing at every size."""
    a, b = w / 2, h / 2
    assert 0 < r < min(a, b), (w, h, r)
    corners = [(a-r, b-r), (-a+r, b-r), (-a+r, -b+r), (a-r, -b+r)]
    return np.array([(cx + r*cos(q), cy + r*sin(q))
                     for i, (cx, cy) in enumerate(corners)
                     for q in np.linspace(i*pi/2, (i+1)*pi/2, steps+1)])


def bevel(radius):
    """Axial and radial insets for a quarter-round edge."""
    if radius == 0:
        return [(0, 0)]
    return [(0, radius), (.293*radius, .293*radius), (radius, 0)]


def quads(levels, segments, close):
    row = np.arange(levels if close else levels-1)[:, None] * segments
    col = np.arange(segments)
    v = row + col
    w = row + (col+1) % segments
    size = levels * segments
    # The second profile is above the first, so this order points outwards.
    a, b = (v+segments) % size, (w+segments) % size
    return np.stack((v, w, b, v, b, a), axis=-1).reshape(-1, 3)


@dataclass
class Shape:
    vertices: np.ndarray
    faces: np.ndarray
    color: int

    def normals(self):
        """Average adjacent face normals within 50 degrees, retaining creases."""
        tri = self.vertices[self.faces]
        fn = unit(np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]))
        flat = self.faces.ravel()
        degree = np.bincount(flat)
        adj = np.full((len(degree), max(degree)), -1, dtype=int)
        order = np.argsort(flat, kind="stable")
        rank = np.arange(len(order)) - np.repeat(degree.cumsum()-degree, degree)
        adj[flat[order], rank] = order // 3
        related = adj[flat]
        rays = fn[related]
        smooth = (rays * np.repeat(fn, 3, axis=0)[:, None, :]).sum(axis=2) > .643
        nc = unit((rays * (smooth & (related >= 0))[:, :, None]).sum(axis=1))
        return nc.reshape(-1, 3, 3)


class Mesh:
    def __init__(self):
        self.shapes = []

    def loft(self, color, center, axis, sections, *, hollow=False, right=X):
        """Join equal-length rings. A closed profile makes a through bore."""
        steps = len(sections[0][1])
        rings = np.concatenate([np.column_stack((ring, np.full(steps, t)))
                                for t, ring in sections])
        faces = quads(len(sections), steps, hollow)
        if not hollow:
            a = np.arange(1, steps-1)
            bottom = np.column_stack((a*0, a+1, a))
            top = bottom[:, ::-1] + len(rings)-steps
            faces = np.vstack((faces, bottom, top))
        world = np.asarray(center) + rings @ axes(axis, right).T
        self.shapes.append(Shape(world, faces, color))

    def box(self, color, p, size, r, edge=0, *, axis=Z, right=X, steps=3):
        """Rounded enclosure. Size is width, height, thickness along axis."""
        w, h, d = size
        assert 0 <= edge < d/2 and edge < r, (size, edge, r)
        side = [(t-d/2, rect(w-2*i, h-2*i, r-i, steps)) for t, i in bevel(edge)]
        self.loft(color, p, axis, side + [(-t, ring) for t, ring in side[::-1]], right=right)

    def shell(self, color, start, end, profiles, steps=3):
        """Variable cross-section along a limb, each row is t, width, depth, radius."""
        start, end = np.asarray(start), np.asarray(end)
        delta = end-start
        length = np.linalg.norm(delta)
        rings = [(t*length, rect(w, d, r, steps)) for t, w, d, r in profiles]
        self.loft(color, start, delta, rings)

    def lathe(self, color, p, axis, profile, *, sides=24, bore=False):
        angle = np.arange(sides) * (2*pi/sides)
        circle = np.column_stack((np.cos(angle), np.sin(angle)))
        self.loft(color, p, axis, [(t, r*circle) for t, r in profile], hollow=bore)

    def drum(self, color, p, axis, radius, width, edge=0, *, sides=24, hole=0):
        """Chamfered hub or machined annulus with a real axial opening."""
        h = width/2
        assert 0 <= edge < h and 0 <= hole < radius-edge
        contour = [(-h, radius-edge), (h, radius-edge)]
        if edge:
            contour[1:1] = [(-h+edge, radius), (h-edge, radius)]
        if hole:
            contour += [(h, hole), (-h, hole)]
        self.lathe(color, p, axis, contour, sides=sides, bore=bool(hole))

    def rod(self, color, start, end, r, edge=0, sides=14):
        a, b = np.asarray(start), np.asarray(end)
        self.drum(color, (a+b)/2, b-a, r, np.linalg.norm(b-a), edge, sides=sides)

    def plate(self, color, p, outline, d, edge=0, *, axis=Z, right=X):
        """Convex panel from its front elevation, including an optional edge break."""
        ring = np.array(outline, float)
        if np.linalg.det(np.stack([ring[1]-ring[0], ring[2]-ring[0]])) < 0:
            ring = ring[::-1]
        side = [(-d/2, ring), (d/2, ring)]
        if edge:
            center = ring.mean(axis=0)
            inset = center + (ring-center) * (1 - 2*edge / np.ptp(ring, axis=0))
            side = [(-d/2, inset), (edge-d/2, ring), (d/2-edge, ring), (d/2, inset)]
        self.loft(color, p, axis, side, right=right)
