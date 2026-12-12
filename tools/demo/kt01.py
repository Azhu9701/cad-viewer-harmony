# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""KT-01 小衡. All dimensions and offsets are authored in millimetres."""

from dataclasses import dataclass, field
from math import cos, sin, pi

import numpy as np

from geometry import Mesh, X, Y, Z, unit

ICE, PEARL, SILVER = 0xE8EEF0, 0xCDD7DC, 0x8B9DAA
STEEL, GUN, INK = 0x5C7281, 0x344753, 0x152733
RUBBER, GLASS, TEAL = 0x1C2A34, 0x0E222F, 0x109C95
SEA, LIGHT, WARM = 0x0B676D, 0x67FFF0, 0xF6B85C

NAMES = ("", "腰座", "胸架", "颈座", "头舱", "右肩轴", "右臂支座", "右前臂",
         "右腕轴", "右手", "左肩轴", "左臂支座", "左前臂", "左腕轴", "左手",
         "右髋轴", "右大腿", "右小腿", "右踝轴", "左髋轴", "左大腿", "左小腿",
         "左踝轴", "右脚掌", "左脚掌")


@dataclass
class Link:
    number: int
    color: int
    origin: np.ndarray
    explode: np.ndarray
    parent: int = 0
    axis: np.ndarray | None = None
    limits: tuple = ()
    mesh: Mesh = field(default_factory=Mesh)
    target: np.ndarray | None = None

    @property
    def key(self):
        return f"KT{self.number:03}"

    @property
    def label(self):
        return f"{self.key}_{NAMES[self.number]}-1"


def fastener(m, p, axis=Z, r=4.5):
    """Flush hex-socket screw."""
    p = np.asarray(p)
    m.drum(STEEL, p, axis, r, 2.2, .45, sides=10)
    m.drum(INK, p + axis*1.1, axis, r*.53, .55, sides=6)


def hub(m, p, side, width, r, accent=TEAL):
    """Bearing around the transverse axis, from an axle to its outer end cap."""
    p = np.array(p)
    out = side*X
    m.drum(INK, p, X, r, width, 4)
    m.drum(STEEL, p, X, .83*r, width+8, 2)
    m.drum(accent, p + out*(width/2+3), out, .76*r, 7, 1.5, hole=.59*r)
    m.drum(GUN, p + out*(width/2+5), out, .56*r, 7.5, 1.5)
    m.drum(SILVER, p + out*(width/2+8), out, .26*r, 4.5, 1)
    for angle in np.arange(4)*pi/2+pi/4:
        fastener(m, p + out*(width/2+8) + (cos(angle)*Y+sin(angle)*Z)*(.41*r), out, 3.5)


def build():
    links = {}

    def link(i, color, origin, shift, parent=0, axis=None, limits=()):
        links[i] = Link(i, color, np.array(origin), np.array(shift), parent, axis, limits)
        return links[i].mesh

    # The waist is the root of the kinematic tree.
    m = link(1, GUN, (0, 801, 0), (0, -33, 0))
    m.shell(INK, [0, 709, 0], [0, 850, 0], [
        (0, 100, 110, 32), (.18, 185, 148, 50), (.66, 290, 163, 54),
        (.93, 278, 164, 59), (1, 256, 146, 49)])
    m.box(STEEL, (0, 832, -2), (290, 181, 35), 53, 7, axis=Y)
    m.box(PEARL, (0, 834, 0), (306, 188, 26), 58, 5, axis=Y)
    m.drum(GUN, (0, 855, 0), Y, 81, 27, 4)
    m.drum(TEAL, (0, 861, 0), Y, 85, 11, 2, hole=70)
    m.plate(PEARL, (0, 784, 84), [(-81, 28), (81, 28), (50, -25), (27, -42),
                                  (-27, -42), (-50, -25)], 28, 4)
    m.box(INK, (0, 800, 101), (72, 13, 9), 5, 2)
    m.box(TEAL, (0, 800, 106), (52, 7, 4), 3, 1)
    for s in (-1, 1):
        m.plate(SILVER, (s*104, 794, 73), [(s*x, y) for x, y in
                [(-26, 17), (31, 17), (27, -22), (-1, -36)]], 26, 3)
        fastener(m, (s*118, 799, 86))
    # Ribbed abdomen, tapered thorax and protective plates.
    m = link(2, PEARL, (0, 859, 0), (0, 51, 0), 1, Y, (-.92, .92))
    m.drum(RUBBER, (0, 922, 0), Y, 77, 125, 6)
    for j in range(3):
        m.box((GUN, STEEL, GUN)[j], (0, 887+30*j, -1),
              (175+j*14, 147+j*5, 21), 46, 6, axis=Y)
    m.shell(GUN, [0, 934, -5], [0, 963, -5], [
        (0, 189, 160, 54), (.81, 216, 170, 54), (1, 207, 162, 50)])
    m.shell(ICE, [0, 958, -6], [0, 1133, -6], [
        (0, 213, 166, 54), (.04, 231, 180, 56), (.49, 310, 208, 64),
        (.92, 342, 193, 58), (1, 332, 188, 57)])
    m.shell(STEEL, [0, 1132, -6], [0, 1140, -6], [
        (0, 328, 184, 56), (1, 321, 180, 55)])
    m.shell(ICE, [0, 1139, -6], [0, 1171, -6], [
        (0, 325, 183, 55), (.51, 296, 170, 51), (1, 250, 145, 47)])
    m.box(GUN, (0, 1066, -103), (194, 151, 34), 35, 10)
    m.box(PEARL, (0, 1068, -120), (173, 130, 18), 30, 6)
    for j in range(4):
        m.box(STEEL, (0, 1044+14*j, -130), (112, 7, 7), 3, 1)
    for s in (-1, 1):
        m.rod(STEEL, (s*76, 860, -24), (s*118, 993, -26), 16, 2)
        m.rod(INK, (s*93, 908, -25), (s*116, 980, -26), 21, 3)
        m.box(INK, (s*167, 1100, -2), (112, 110, 49), 48, 8, axis=X)
        m.drum(TEAL, (s*173, 1100, 0), X, 61, 13, 3)
        m.plate(GUN, (0, 1052, 90), [(s*x, y) for x, y in
                [(21, 27), (146, 57), (122, 2), (81, -46), (32, -56)]], 24, 4)
        m.plate(PEARL, (0, 1048, 103), [(s*x, y) for x, y in
                [(14, 29), (134, 56), (111, 3), (78, -40), (27, -53)]], 20, 4)
        m.plate(TEAL, (0, 1058, 114), [(s*x, y) for x, y in
                [(56, 14), (121, 30), (114, 18), (59, 4)]], 5, 1)
        fastener(m, (s*71, 1023, 113))
        fastener(m, (s*117, 1119, 90))
    # A split lozenge with a central luminous dash is the family mark.
    m.plate(INK, (0, 1054, 115), [(0, 43), (46, 21), (35, -23), (0, -45),
                                   (-35, -23), (-46, 21)], 20, 4)
    for s in (-1, 1):
        m.plate(TEAL, (0, 1055, 126), [(s*x, y) for x, y in
                [(6, 26), (30, 14), (26, 2), (6, 12)]], 5, 1)
    m.box(LIGHT, (0, 1043, 126), (33, 7, 4), 3, 1)
    m.drum(INK, (0, 1162, 2), Y, 72, 29, 3)
    m = link(3, STEEL, (0, 1166, 0), (0, 127, 0), 2, Y, (-1.2, 1.2))
    m.drum(STEEL, (0, 1197, 0), Y, 45, 69, 5)
    for y, r, c in ((1175, 55, GUN), (1193, 49, TEAL), (1215, 51, INK)):
        m.drum(c, (0, y, 0), Y, r, 13, 2, hole=37)
    m.drum(GUN, (0, 1221, 0), X, 24, 91, 4)
    # Head pod. The optical mask and signal lights are geometry, not textures.
    m = link(4, ICE, (0, 1224, 0), (0, 234, 0), 3, X, (-.5, .65))
    m.shell(PEARL, (0, 1218, 0), (0, 1400, 0), [
        (0, 102, 111, 42), (.07, 161, 146, 60), (.28, 209, 180, 64),
        (.67, 220, 192, 72), (.85, 201, 175, 71), (.97, 159, 149, 62),
        (1, 109, 111, 48)], 5)
    m.box(ICE, (0, 1316, 40), (212, 147, 132), 62, 27, steps=6)
    m.box(GUN, (0, 1314, 80), (195, 117, 70), 49, 21, steps=6)
    m.box(GLASS, (0, 1315, 97), (182, 106, 48), 45, 19, steps=6)
    m.box(STEEL, (0, 1246, 92), (66, 10, 11), 4, 2)
    m.box(TEAL, (0, 1376, 95), (54, 8, 10), 3, 1)
    m.box(GUN, (0, 1303, -87), (111, 55, 22), 23, 8)
    for s in (-1, 1):
        m.drum(GUN, (s*104, 1311, 0), X, 54, 28, 5)
        m.drum(TEAL, (s*117, 1311, 0), X, 49, 14, 3, hole=35)
        m.drum(ICE, (s*120, 1311, 0), X, 34, 20, 5)
        m.drum(STEEL, (s*130, 1311, 0), X, 17, 5, 1)
        m.box(SEA, (s*40, 1313, 120), (35, 58, 7), 17, 2, steps=5)
        m.box(LIGHT, (s*40, 1315, 124), (21, 45, 6), 10, 2, steps=5)
        m.box(ICE, (s*40, 1324, 127), (11, 15, 3), 5, 1)
    for j in (-1, 0, 1):
        m.box(SILVER, (18*j, 1304, -98), (8, 29, 5), 3, 1)

    for s in (-1, 1):
        # Each arm has two shoulder axes, elbow flexion, wrist twist and palm flexion.
        def p(x, y, z=0):
            return np.array((s*x, y, z), float)

        a = 5 if s < 0 else 10
        elbow, shoulder, wrist = p(260, 864), p(223, 1060), p(286, 662, 68)
        m = link(a, STEEL, p(212, 1100), p(153, 74), 2, X, (-2.4, 1.15))
        hub(m, p(214, 1100), s, 80, 60)
        m.shell(ICE, p(219, 1093), p(219, 1167), [
            (0, 110, 141, 46), (.06, 114, 146, 48), (.63, 112, 142, 48),
            (.86, 100, 128, 43), (1, 78, 101, 35)], 4)
        m.box(TEAL, p(219, 1087), (108, 140, 15), 46, 3, axis=Y)
        m.drum(GUN, shoulder, Z, 34, 89, 5)
        m.drum(SILVER, shoulder+Z*44, Z, 25, 7, 2)
        fastener(m, shoulder+Z*48, r=10)
        # The upper arm casing and its recessed instrument strip.
        m = link(a+1, ICE, shoulder, p(365, 68), a, s*Z, (-.28, 1.45))
        up = unit(shoulder-elbow)
        across = np.cross(up, Z)
        mid = (shoulder+elbow)/2
        m.rod(GUN, elbow, shoulder, 37, 4, 24)
        m.drum(TEAL, elbow+up*55, up, 47, 22, 3)
        m.shell(ICE, elbow+up*61, shoulder-up*26, [
            (0, 81, 85, 35), (.055, 91, 97, 39), (.68, 105, 113, 43),
            (.91, 104, 110, 41), (1, 90, 90, 36)], 4)
        m.box(PEARL, mid+up*19+Z*50, (67, 94, 17), 22, 6, right=across)
        if s < 0:
            links[a+1].target = mid+up*18+Z*58.5-across*5
        m.box(GUN, mid+up*37+Z*58, (39, 16, 6), 7, 2, right=across)
        m.box(TEAL, mid+up*37+Z*61, (25, 7, 4), 3, 1, right=across)
        for k in (-1, 1):
            fastener(m, mid+Z*58-up*10+across*17*k, r=4)
        # A second telescopic stay braces the forearm.
        m = link(a+2, PEARL, elbow, p(581, 113), a+1, -X, (0, 2.2))
        hub(m, elbow, s, 79, 44)
        up = unit(elbow-wrist)
        across = unit(np.cross(up, Z))
        front = np.cross(across, up)
        m.rod(INK, wrist, elbow-up*21, 34, 4, 20)
        m.rod(STEEL, wrist+s*across*32, elbow+s*across*30, 9, 2)
        m.drum(GUN, wrist+up*36, up, 44, 27, 3)
        m.shell(PEARL, wrist+up*45, elbow-up*49, [
            (0, 69, 84, 31), (.055, 77, 91, 34), (.73, 106, 108, 45),
            (.92, 106, 109, 45), (1, 94, 98, 40)], 4)
        m.box(ICE, wrist+up*111+front*48, (69, 111, 19), 22, 7, axis=front, right=across)
        for j in range(3):
            m.box(GUN, wrist+up*(115+j*12)+front*57, (37, 6, 4), 2, 1,
                  axis=front, right=across)
        m.box(TEAL, wrist+up*81+front*57, (12, 26, 6), 5, 2, axis=front, right=across)
        m = link(a+3, TEAL, wrist, p(739, 153), a+2, Y, (-1.5, 1.5))
        m.drum(GUN, wrist-Y*13, Y, 33, 68, 4)
        m.drum(TEAL, wrist-Y*5, Y, 43, 25, 3, hole=30)
        m.drum(SILVER, wrist-Y*23, Y, 38, 10, 2, hole=31)
        # Distinct thumb and four curled fingers. Hand is a single visual link.
        m = link(a+4, GUN, p(288, 620, 73), p(905, 152), a+3, X, (-.58, .58))
        m.box(INK, p(290, 595, 72), (63, 74, 79), 28, 10)
        m.box(PEARL, p(310, 595, 72), (72, 63, 33), 21, 8, axis=X)
        m.box(PEARL, p(290, 597, 102), (50, 53, 25), 19, 7)
        m.drum(GUN, p(292, 557, 76), Z, 24, 86, 4)
        for j, length in enumerate((40, 48, 53, 47)):
            root = p(290, 562, 44+j*21)
            knuckle = root + p(-3, -length*.56, 0)
            tip = root + p(-19, -length, 0)
            m.rod(STEEL, root, knuckle, 10, 2, 10)
            m.rod(INK, knuckle+Y*5, tip, 9.5, 2, 10)
            m.drum(SILVER, knuckle, Z, 9, 20, 1.5, sides=10)
        m.rod(PEARL, p(274, 595, 94), p(250, 568, 123), 13, 3)
        m.rod(GUN, p(253, 573, 121), p(250, 541, 118), 12, 3)

        # Hip abduction and flexion, knee and ankle flexion, then foot roll.
        b = 15 if s < 0 else 19
        hip = p(90, 718)
        thigh = p(93, 694)
        knee, ankle = p(108, 411, 22), p(115, 102, -12)
        m = link(b, STEEL, hip, p(78, -108), 1, s*Z, (-.65, .65))
        m.drum(INK, hip, Z, 67, 142, 7)
        m.drum(STEEL, hip+Z*52, Z, 64, 51, 4)
        m.drum(TEAL, hip+Z*77, Z, 54, 12, 2, hole=44)
        m.drum(GUN, hip+Z*74, Z, 42, 20, 4)
        m.drum(SILVER, hip+Z*82, Z, 25, 8, 2)
        fastener(m, hip+Z*86, r=12)
        m.drum(GUN, thigh, X, 45, 118, 4)
        m = link(b+1, PEARL, thigh, p(137, -181), b, X, (-1.5, .8))
        up = unit(thigh-knee)
        across = unit(np.cross(up, Z))
        front = np.cross(across, up)
        m.rod(GUN, knee+up*19, thigh, 42, 4, 24)
        m.drum(STEEL, thigh-up*40, up, 56, 31, 3)
        m.shell(ICE, knee+up*64, thigh-up*50, [
            (0, 100, 119, 44), (.055, 115, 132, 47), (.82, 143, 158, 52),
            (.94, 142, 151, 49), (1, 123, 136, 46)], 4)
        m.drum(GUN, knee+up*47, up, 53, 36, 4)
        m.drum(TEAL, knee+up*59, up, 56, 12, 2, hole=48)
        m.box(PEARL, knee+up*156+front*68, (94, 140, 20), 33, 7, axis=front, right=across)
        m.box(STEEL, knee+up*162+front*79+s*across*22, (11, 91, 5), 5, 1, axis=front, right=across)
        m.box(TEAL, knee+up*185+front*81+s*across*22, (9, 39, 4), 4, 1, axis=front, right=across)
        for h in (112, 204):
            fastener(m, knee+up*h+front*78-s*across*22, front, 5)
        # The transverse knee spindle and shin shell move as one module.
        m = link(b+2, PEARL, knee, p(219, -255), b+1, X, (0, 2.15))
        hub(m, knee, s, 115, 56)
        m.box(STEEL, knee+Z*52, (96, 79, 32), 28, 9)
        m.box(PEARL, knee+Z*66, (85, 66, 21), 25, 7)
        m.box(GUN, knee+Z*77, (50, 11, 5), 5, 1)
        up = unit(knee-ankle)
        across = unit(np.cross(up, Z))
        front = np.cross(across, up)
        m.rod(INK, ankle+up*18, knee-up*20, 35, 4, 24)
        for k in (-1, 1):
            off = across*36*k - front*11
            m.rod(STEEL, ankle+up*28+off, knee-up*21+off, 10, 2)
        m.drum(SILVER, ankle+up*62, up, 46, 36, 3)
        m.drum(TEAL, ankle+up*75, up, 51, 18, 3, hole=40)
        m.shell(PEARL, ankle+up*82, knee-up*62, [
            (0, 88, 101, 34), (.05, 95, 111, 37), (.68, 121, 142, 44),
            (.92, 122, 136, 45), (1, 104, 120, 40)], 4)
        m.box(ICE, ankle+up*168+front*64, (83, 145, 18), 27, 6, axis=front, right=across)
        if s > 0:
            links[b+2].target = ankle+up*179+front*73+across*10
        m.box(TEAL, ankle+up*172+front*73-s*across*22, (12, 91, 5), 5, 1, axis=front, right=across)
        for j in range(3):
            m.box(GUN, ankle+up*(121+j*11)+front*73+s*across*10, (29, 6, 5),
                  2.5, 1, axis=front, right=across)
        fastener(m, ankle+up*213+front*73+s*across*13, front, 5)
        m = link(b+3, GUN, ankle, p(292, -330), b+2, X, (-.65, .65))
        hub(m, ankle, s, 99, 43)
        m.box(STEEL, ankle-Y*27, (82, 84, 51), 22, 7, axis=Y)
        m = link(23 if s < 0 else 24, STEEL, p(115, 66, -8), p(373, -404),
                 b+3, Z, (-.4, .4))
        # Sole, forefoot, instep and a heel cradle. The support plane is y=0.
        m.box(RUBBER, p(115, 11, 39), (143, 253, 22), 42, 5, axis=Y, steps=4)
        m.box(STEEL, p(115, 27, 39), (145, 250, 23), 43, 5, axis=Y, steps=4)
        m.box(ICE, p(115, 45, 84), (142, 156, 33), 41, 12, axis=Y, steps=4)
        m.box(GUN, p(115, 51, -10), (126, 144, 44), 34, 11, axis=Y)
        m.box(PEARL, p(115, 65, 57), (109, 90, 38), 31, 11, axis=Y)
        m.box(TEAL, p(115, 29, 162), (63, 10, 8), 4, 2)
        for j in (-1, 1):
            m.box(GUN, p(115+j*16, 61, 117), (11, 35, 6), 5, 2, axis=Y)
    assert set(links) == set(range(1, 25))
    return [links[i] for i in sorted(links)]
