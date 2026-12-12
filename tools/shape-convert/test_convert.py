# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline OCCT tests using a generated off-centre through hole, no private samples."""
import argparse
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut
from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCylinder
from OCP.IGESControl import IGESControl_Reader, IGESControl_Writer
from OCP.IFSelect import IFSelect_RetDone
from OCP.PCDM import PCDM_SS_OK
from OCP.TCollection import TCollection_ExtendedString as String
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_FACE
from OCP.XCAFDoc import XCAFDoc_DocumentTool as XDE
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt

import convert as cad

CLI = Path(__file__).with_name("convert.py")
FORMATS = ("step", "iges", "brep", "xbf")
VOLUME = 40 * 25 * 10 - math.pi * 4**2 * 10
AREA = 2 * (40 * 25 + 40 * 10 + 25 * 10 - math.pi * 4**2) + 2 * math.pi * 4 * 10


def plate():
    axis = gp_Ax2(gp_Pnt(12, 10, -2), gp_Dir(0, 0, 1))
    box = BRepPrimAPI_MakeBox(40, 25, 10).Shape()
    cutter = BRepPrimAPI_MakeCylinder(axis, 4, 14).Shape()
    return BRepAlgoAPI_Cut(box, cutter).Shape()


def xbf_fixture(path, unit_m, second=False):
    app = cad.xbf_application()
    doc, = app.NewDocument(String("BinXCAF"), TDocStd_Document(String("BinXCAF")))
    try:
        if unit_m is not None:
            XDE.SetLengthUnit_s(doc, unit_m)
        tool = XDE.ShapeTool_s(doc.Main())
        tool.AddShape(plate(), False)
        if second:
            tool.AddShape(BRepPrimAPI_MakeBox(gp_Pnt(50, 0, 0), 1, 2, 3).Shape(), False)
        if app.SaveAs(doc, String(str(path), True)) != PCDM_SS_OK:
            raise RuntimeError("Failed to create XBF fixture")
    finally:
        app.Close(doc)


def samples(folder):
    # Generate the inputs independently and run the public CLI in a fresh process for every export.
    folder.mkdir(exist_ok=False)
    source = folder / "source.step"
    cad.write_shape(plate(), source)
    for ext in FORMATS:
        subprocess.run([sys.executable, "-B", CLI, source, folder / ("hole." + ext)], check=True)
    subprocess.run([sys.executable, "-B", CLI, folder / "hole.xbf", folder / "via-xbf.stp"], check=True)


class Conversion(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="kantu-shape-test-")
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name) / "几何验证"
        self.work.mkdir()
        self.source = self.work / "通孔板.step"
        cad.write_shape(plate(), self.source)

    def check_plate(self, geom, factor=1):
        self.assertEqual(geom["solids"], 1)
        self.assertEqual(geom["surfaces"], {"Cylinder": 1, "Plane": 6})
        for actual, dim in zip(geom["size_mm"], [40, 25, 10]):
            self.assertAlmostEqual(actual, dim * factor, delta=1e-5)
        self.assertTrue(math.isclose(geom["volume_mm3"], VOLUME * factor**3, rel_tol=1e-7))
        self.assertTrue(math.isclose(geom["area_mm2"], AREA * factor**2, rel_tol=1e-7))

    def test_matrix(self):
        for ext in FORMATS:
            source = self.work / ("精确输入." + ext)
            cad.write_shape(plate(), source)
            before = cad.checksum(source)
            for target in FORMATS:
                with self.subTest(source=ext, output=target):
                    path = self.work / f"{ext}-output.{target}"
                    report = cad.convert(source, path)
                    self.assertEqual(json.loads(Path(str(path)+".json").read_text("utf-8")), report)
                    self.assertEqual(report["output"]["sha256"], cad.checksum(path))
                    self.assertTrue(report["verified"])
                    self.check_plate(report["before"])
                    self.check_plate(report["readback"])
                    # A second reader explicitly reopens the published file, not the staging copy.
                    self.check_plate(cad.inspect_shape(cad.read_shape(path)[0]))
                    if target == "iges":
                        reader = IGESControl_Reader()
                        self.assertEqual(reader.ReadFile(str(path)), IFSelect_RetDone)
                        self.assertEqual(reader.IGESModel().GlobalSection().AuthorName().ToCString(), "Kantu")
                    if target == "xbf":
                        self.assertEqual(report["output"]["unit_mm"], 1.0)
            self.assertEqual(before, cad.checksum(source))
        self.assertEqual(cad.xbf_application().NbDocuments(), 0)

    def test_unit_handling(self):
        cm = self.work / "centimetres.STP"
        cm.write_bytes(self.source.read_bytes().replace(b".MILLI.,.METRE.", b".CENTI.,.METRE."))
        self.check_plate(cad.convert(cm, self.work / "from-cm.xbf")["readback"], 10)
        with self.assertRaises(ValueError):
            cad.convert(cm, self.work / "wrong.brep", "mm")
        inch = self.work / "inches.IGS"
        writer = IGESControl_Writer("IN", 1)
        self.assertTrue(writer.AddShape(plate()))
        writer.ComputeModel()
        self.assertTrue(writer.Write(str(inch)))
        result = cad.convert(inch, self.work / "from-inch.brep")
        self.assertAlmostEqual(result["source"]["unit_mm"], 25.4)
        self.check_plate(result["readback"])
        brep = self.work / "inch-coordinate.brep"
        cad.write_shape(plate(), brep)
        self.check_plate(cad.convert(brep, self.work / "scaled.stp", "in")["readback"], 25.4)
        no_unit = self.work / "no-unit.xbf"
        xbf_fixture(no_unit, None)
        with self.assertRaisesRegex(ValueError, "input-unit"):
            cad.read_shape(no_unit)
        self.check_plate(cad.convert(no_unit, self.work / "manual.step", "cm")["readback"], 10)
        meters = self.work / "m.xbf"
        xbf_fixture(meters, 1.0)
        with self.assertRaisesRegex(ValueError, "不符"):
            cad.read_shape(meters, "mm")
        self.check_plate(cad.convert(meters, self.work / "from-m.brep")["readback"], 1000)

    def test_xbf_multiple_roots(self):
        source = self.work / "multi.xbf"
        xbf_fixture(source, 0.001, second=True)
        report = cad.convert(source, self.work / "parts.step")
        self.assertEqual(report["source"]["roots"], 2)
        self.assertEqual(report["readback"]["solids"], 2)
        self.assertAlmostEqual(report["readback"]["volume_mm3"], VOLUME + 6, places=5)
        self.assertEqual(cad.xbf_application().NbDocuments(), 0)

    def test_surface_only_has_no_solid_volume(self):
        sheet = self.work / "surface.brep"
        cad.write_shape(next(cad.subshapes(plate(), TopAbs_FACE)), sheet)
        result = cad.convert(sheet, self.work / "surface.step")
        self.assertEqual(result["readback"]["solids"], 0)
        self.assertIsNone(result["readback"]["volume_mm3"])

    def test_reject_bad_input_and_overwrite(self):
        dest = self.work / "new.brep"
        report = Path(str(dest) + ".json")
        for name, content in [("truncated.stp", self.source.read_bytes()[:-50]), ("x.iges", b"BAD"),
                              ("x.xbf", b"BAD"), ("x.brep", b"BAD"), ("mesh.stl", b"solid test"), ("empty.step", b"")]:
            bad = self.work / name
            bad.write_bytes(content)
            with self.assertRaises(ValueError):
                cad.convert(bad, dest)
            self.assertFalse(dest.exists() or report.exists())
        with self.assertRaises(FileExistsError):
            cad.convert(self.source, self.source)
        dest.write_bytes(b"must survive")
        with self.assertRaises(FileExistsError):
            cad.convert(self.source, dest)
        self.assertEqual(dest.read_bytes(), b"must survive")
        self.assertFalse(report.exists())
        other = self.work / "busy.xbf"
        sidecar = Path(str(other) + ".json")
        sidecar.write_bytes(b"reserved")
        with self.assertRaises(FileExistsError):
            cad.convert(self.source, other)
        self.assertEqual(sidecar.read_bytes(), b"reserved")
        self.assertFalse(other.exists())

    def test_bad_readback_never_publishes(self):
        original = cad.write_shape
        for mode in ("broken", "wrong_shape"):
            dest = self.work / (mode + ".brep")

            def damaged(_, path):
                if mode == "broken":
                    path.write_bytes(b"partial")
                else:
                    original(BRepPrimAPI_MakeBox(40, 25, 10).Shape(), path)

            with patch.object(cad, "write_shape", damaged), self.assertRaises(ValueError):
                cad.convert(self.source, dest)
            self.assertFalse(dest.exists() or Path(str(dest)+".json").exists())
            self.assertFalse(list(self.work.glob(".kantu-shape-*")))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run tests or emit synthetic files into a new folder.")
    parser.add_argument("--samples", type=Path)
    args, remaining = parser.parse_known_args()
    if args.samples:
        samples(args.samples)
    else:
        unittest.main(argv=[sys.argv[0], *remaining])
