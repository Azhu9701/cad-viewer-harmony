# SPDX-License-Identifier: CC0-1.0
"""Generate original synthetic fixtures, each dedicated to the public domain under CC0 1.0."""
from __future__ import annotations

import argparse
import math
from pathlib import Path


def make_ifc(path, schema):
    import ifcopenshell as ifc

    model = ifc.file(schema=schema)
    create = model.create_entity
    guid = ifc.guid.new
    factor = 1000.0 if schema == "IFC2X3" else 1.0
    def point(*xyz):
        return create("IfcCartesianPoint", tuple(float(v)*factor for v in xyz))
    def orientation(x, y, z, turn=False):
        return create("IfcAxis2Placement3D", point(x,y,z),
                      create("IfcDirection",(0.,0.,1.)),
                      create("IfcDirection",(0.,1.,0.) if turn else (1.,0.,0.)))

    author = create("IfcPerson",FamilyName="Example")
    org = create("IfcOrganization",Name="CC0 Test Geometry")
    user = create("IfcPersonAndOrganization",author,org)
    app = create("IfcApplication",org,"1.0","Synthetic example","SYNTH")
    history = create("IfcOwnerHistory",OwningUser=user,OwningApplication=app,ChangeAction="ADDED",CreationDate=1700000000)
    context = create("IfcGeometricRepresentationContext",None,"Model",3,1e-5,orientation(0,0,0))
    unit = create("IfcSIUnit",UnitType="LENGTHUNIT",Name="METRE",Prefix="MILLI" if factor == 1000 else None)
    units = create("IfcUnitAssignment",[unit])
    project = create("IfcProject",guid(),history,"CC0 assembly",RepresentationContexts=[context],UnitsInContext=units)
    placement = create("IfcLocalPlacement",None,orientation(2.,3.,.5,True))
    site = create("IfcSite",guid(),history,"Station",ObjectPlacement=placement,CompositionType="ELEMENT")
    create("IfcRelAggregates",guid(),history,RelatingObject=project,RelatedObjects=[site])
    products = []
    for index,offset in enumerate((0.,1.5)):
        profile = create("IfcRectangleProfileDef","AREA",None,create("IfcAxis2Placement2D",point(0.,0.)),
                         1.0*factor,.4*factor)
        solid = create("IfcExtrudedAreaSolid",profile,orientation(0,0,0),create("IfcDirection",(0.,0.,1.)),.25*factor)
        body = create("IfcShapeRepresentation",context,"Body","SweptSolid",[solid])
        shape = create("IfcProductDefinitionShape",Representations=[body])
        local = create("IfcLocalPlacement",placement,orientation(offset,0.,0.))
        part = create("IfcBuildingElementProxy",guid(),history,f"支座-{index+1}",ObjectPlacement=local,Representation=shape)
        prop = create("IfcPropertySingleValue","Code",None,create("IfcLabel",f"K-{index+1:02}"))
        data = create("IfcPropertySet",guid(),history,"FixtureInfo",HasProperties=[prop])
        create("IfcRelDefinesByProperties",guid(),history,RelatedObjects=[part],RelatingPropertyDefinition=data)
        products.append(part)
    create("IfcRelContainedInSpatialStructure",guid(),history,RelatedElements=products,RelatingStructure=site)
    model.write(str(path))


def make_3dm(path, include_surface=True, empty=False):
    import rhino3dm as r

    model = r.File3dm()
    model.Settings.ModelUnitSystem = r.UnitSystem.Centimeters
    layer = r.Layer()
    layer.Name = "装配层"
    layer.Color = (68,127,201,255)
    model.Layers.Add(layer)
    def attr(name):
        a = r.ObjectAttributes()
        a.Name = name
        a.LayerIndex = 0
        a.SetUserString("Serial", "R-09")
        return a

    if not empty:
        mesh = r.Mesh()
        for xyz in [(0,0,0),(100,0,0),(100,40,0),(0,40,0),
                    (0,0,25),(100,0,25),(100,40,25),(0,40,25)]:
            mesh.Vertices.Add(*xyz)
        for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            mesh.Faces.AddFace(*face)
        mesh.Normals.ComputeNormals()
        mesh.SetUserString("Material", "Aluminium")
        block = model.InstanceDefinitions.Add("支座","Local part",r.Point3d(0,0,0),[mesh],[attr("支座实体")])
        turn = r.Transform.Rotation(math.pi/2,r.Vector3d(0,0,1),r.Point3d(0,0,0))
        matrix = r.Transform.Multiply(r.Transform.Translation(200,300,50),turn)
        model.Objects.AddInstanceObject(block,matrix,attr("旋转实例"))
        mirror = r.Transform.Translation(400,300,50)
        mirror.M00 = -1
        model.Objects.AddInstanceObject(block,mirror,attr("镜像实例"))
    if include_surface:
        surface = r.PlaneSurface(r.Plane.WorldXY,r.Interval(0,20),r.Interval(0,10))
        model.Objects.AddSurface(surface,attr("没有渲染网格的曲面"))
    if not model.Write(str(path),8):
        raise RuntimeError("3DM 样件生成失败。")


def generate(directory):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    targets = [directory / name for name in ("station-2x3.ifc","station-4.ifc","assembly.3dm")]
    if any(path.exists() or path.is_symlink() for path in targets):
        raise FileExistsError("已有同名样件，请使用空目录。")
    make_ifc(targets[0],"IFC2X3")
    make_ifc(targets[1],"IFC4")
    make_3dm(targets[2])
    return targets


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="生成两版 IFC 和一个 3DM 的 CC0 测试样件")
    parser.add_argument("directory",type=Path)
    for item in generate(parser.parse_args().directory):
        print(item)
