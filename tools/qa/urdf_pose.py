# SPDX-FileCopyrightText: Azhu9701
# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise both KT-01 URDF preview paths in Chromium with the original model and its packaged copy."""
import argparse
import json
import math
import struct
from pathlib import Path
from typing import NamedTuple
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

from playwright.sync_api import sync_playwright


RAW = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile"
VIEWER = RAW / "viewer"
URL = "https://cadviewer.local/viewer/index.html"
INDEX = VIEWER / "linked/roboto-v2-index.json"
STATE = ".urdf-panel [role=status]"


class ModelReference(NamedTuple):
    triangles: int
    knee_limits_deg: tuple[float, float]
    ankle_delta_m: tuple[float, float, float]


def xyz(element, attribute="xyz"):
    return tuple(map(float, element.get(attribute, "0 0 0").split()))


def reference(urdf, triangles):
    """Derive the KT-01 test values independently of the browser renderer."""
    robot = ElementTree.parse(urdf).getroot()
    links = {link.attrib["name"]: link for link in robot.findall("link")}
    joints = {joint.attrib["name"]: joint for joint in robot.findall("joint")}
    assert set(links) == {f"KT{i:03}" for i in range(1, 25)}
    assert set(joints) == {f"J{i:03}" for i in range(2, 25)}
    for name, link in links.items():
        mesh = link.find("visual/geometry/mesh")
        assert Path(mesh.attrib["filename"]) == Path("meshes") / f"{name}.stl", name
    # KT-01 starts at zero, with parallel link frames. A positive quarter turn
    # about the knee's Y axis takes the ankle offset (x, y, z) to (z, y, -x).
    for name, joint in joints.items():
        assert joint.attrib["type"] == "revolute", name
        origin = joint.find("origin")
        assert origin is None or xyz(origin, "rpy") == (0, 0, 0), name
        limit = joint.find("limit")
        assert float(limit.attrib["lower"]) <= 0 <= float(limit.attrib["upper"]), name
    for i in (17, 21):
        knee, ankle = joints[f"J{i:03}"], joints[f"J{i+1:03}"]
        assert knee.find("child").attrib["link"] == ankle.find("parent").attrib["link"] == f"KT{i:03}"
        assert ankle.find("child").attrib["link"] == f"KT{i+1:03}"
        assert xyz(knee.find("axis")) == (0, 1, 0)
    limit = joints["J021"].find("limit")
    low, high = (math.degrees(float(limit.attrib[key])) for key in ("lower", "upper"))
    assert low <= 0 and high >= 90
    x, _, z = xyz(joints["J022"].find("origin"))
    assert math.hypot(x, z) > 0
    return ModelReference(triangles, (low, high), (z - x, 0, -x - z))


def entries(directory):
    repo = json.loads(INDEX.read_text())["files"]
    packaged = {item["path"]: item for item in repo}
    urdf = directory / "kt01.urdf"
    files = [urdf, *sorted((directory / "meshes").glob("*.stl"))]
    local = [dict(id=i, path=p.relative_to(directory).as_posix(), size=p.stat().st_size,
                  kind=p.suffix[1:].lower()) for i, p in enumerate(files)]
    assert len(local) == 25
    triangles = 0
    for source, item in zip(files, local):
        entry = packaged["KT-01/" + item["path"]]
        assert entry["kind"] == item["kind"] and entry["size"] == item["size"], source
        data = source.read_bytes()
        assert data == (RAW / "roboto/files" / entry["sha"]).read_bytes(), source
        if item["kind"] == "stl":
            # Binary STL has an 80-byte header, uint32 count and 50 bytes per facet.
            count, = struct.unpack_from("<I", data, 80)
            assert count > 0 and len(data) == 84 + 50 * count, source
            triangles += count
    return repo, local, files, reference(urdf, triangles)


def serve(route, files, reads):
    url = urlsplit(route.request.url)
    path = unquote(url.path)
    if url.hostname != "cadviewer.local":
        return route.abort()
    if path.startswith("/project/file/"):
        source = files[int(path.rsplit("/", 1)[1])]
        reads.append(path)
    elif path.startswith("/roboto/file/"):
        source = RAW / "roboto/files" / Path(path).name
        reads.append(path)
    elif path == "/roboto/index.json":
        source = INDEX
    elif path.startswith("/viewer/"):
        source = RAW / path.lstrip("/")
    else:
        return route.fulfill(status=404)
    if not source.is_file():
        return route.fulfill(status=404)
    route.fulfill(path=source)


def start_page(page):
    page.goto(URL)
    page.evaluate("""() => {
      if (!window.UrdfPose || !window.Urdf3D) throw Error("URDF runtime not included");
      window.disposedViews = 0;
      window.Urdf3D.WebGLRenderer = class extends window.Urdf3D.WebGLRenderer {
        constructor(...args) {
          super(...args);
          const render = this.render, dispose = this.dispose;
          this.render = (scene, camera) => {
            window.poseScene = scene; window.poseCamera = camera;
            return render.call(this, scene, camera);
          };
          this.dispose = () => { disposedViews++; dispose.call(this); };
        }
      };
    }""")


def open_robot(page, data, local, reads, expected_triangles):
    reads.clear()
    page.evaluate("""([files,local]) => (local ? LocalProjectPreview : RobotoPreview).open(
      files.find(f => f.kind === "urdf" && f.path === (local ? "kt01.urdf" : "KT-01/kt01.urdf")), files)""", [data, local])
    page.wait_for_function("""() => document.querySelector('.urdf-stage span')?.textContent.startsWith('24 个外形')""")
    assert page.locator(".urdf-tree li").count() == 24
    assert page.locator(".urdf-tree button").count() == 24
    assert page.locator(".urdf-driver option:enabled").count() == 23
    assert len(reads) == len(set(reads)) == 25, reads
    assert all(r.startswith("/project/file/" if local else "/roboto/file/") for r in reads)
    triangles = page.evaluate("""() => { let n = 0; poseScene.traverseVisible(m => {
      if (m.isMesh && !m.geometry.isBoxGeometry) n += m.geometry.attributes.position.count / 3;
    }); return n; }""")
    assert triangles == expected_triangles, (triangles, expected_triangles)
    return triangles


def position(page, name):
    return page.evaluate("""name => poseScene.getObjectByName(name).getWorldPosition(new Urdf3D.Vector3()).toArray()""", name)


def screen_point(page, link, *, part=True):
    """Project the visible mesh centre (or a missing-mesh marker) through the actual camera."""
    return page.evaluate("""([name, part]) => {
      const link = poseScene.getObjectByName(name);
      const point = new Urdf3D.Vector3();
      if (part) {
        const mesh = link.children.find(child => child.children.some(node => node.isMesh))
          ?.children.find(node => node.isMesh);
        if (!mesh) throw Error("no visual for " + name);
        new Urdf3D.Box3().setFromObject(mesh).getCenter(point);
      } else link.getWorldPosition(point);
      point.project(poseCamera);
      const rect = document.querySelector(".urdf-stage canvas").getBoundingClientRect();
      return {x: rect.left + (1 + point.x) * rect.width / 2, y: rect.top + (1 - point.y) * rect.height / 2};
    }""", [link, part])


def tap_link(page, link, *, part=True):
    point = screen_point(page, link, part=part)
    page.touchscreen.tap(point["x"], point["y"])
    actual = page.locator(".urdf-relation").inner_text()
    assert actual.startswith("URDF · " + link), (link, point, actual, page.locator(STATE).inner_text())
    return point


def set_value(page, value):
    number = page.get_by_label("关节数值")
    number.fill(str(value))
    number.press("Tab")


def check_layout(page):
    data = page.evaluate("""() => {
      const body = document.getElementById("linked-body");
      const visible = [...body.querySelectorAll(".urdf-pose :is(button,input,select)")].filter(b => b.offsetWidth);
      return { overflow: body.scrollWidth - body.clientWidth, minHeight: Math.min(...visible.map(b => b.offsetHeight)),
        clipped: visible.filter(b => b.tagName === "BUTTON" && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent),
        fontPx: parseFloat(getComputedStyle(body.querySelector(".urdf-relation")).fontSize),
        canvasWidth: body.querySelector("canvas").offsetWidth,
        statusVisible: body.querySelector(".urdf-panel [role=status]").getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom };
    }""")
    assert data["overflow"] <= 1 and data["minHeight"] >= 44 and data["canvasWidth"] > 150, data
    assert not data["clipped"] and data["statusVisible"], data
    return data


def check_gestures(page):
    """Dispatch real touch streams. Neither rotating nor pinching may change the active link."""
    rect = page.locator(".urdf-stage canvas").bounding_box()
    x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
    session = page.context.new_cdp_session(page)

    def touch(kind, *offsets):
        session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
            {"id": i + 1, "x": x + dx, "y": y} for i, dx in enumerate(offsets)]})

    def camera():
        return page.evaluate("() => [poseCamera.position.toArray(), poseCamera.zoom]")

    before, zoom = camera()
    touch("touchStart", -30)
    touch("touchMove", 30)
    touch("touchEnd")
    rotated, _ = camera()
    assert math.dist(before, rotated) > 0.01, (before, rotated)
    touch("touchStart", -28, 28)
    touch("touchMove", -52, 52)
    touch("touchEnd")
    session.detach()
    _, magnified = camera()
    assert magnified > zoom, (magnified, zoom)
    assert page.get_by_label("选择关节").input_value() == "J021"
    assert "未点中" not in page.locator(".urdf-stage span").inner_text()
    # Use the settings panel itself in this disposable browser profile.
    for enabled in (False, True):
        page.locator('[data-pref=doubleTap]').evaluate("button => button.click()")
        assert page.evaluate("KantuPrefs.get().doubleTap") is enabled
        for _ in range(2):
            page.touchscreen.tap(rect["x"] + 24, rect["y"] + 24)
        assert math.isclose(camera()[1], zoom if enabled else magnified, abs_tol=1e-6), camera()
    assert math.dist(before, camera()[0]) < 1e-7
    return {"zoom_before": zoom, "zoom_after_pinch": magnified, "zoom_after_double_tap": camera()[1]}


def check_robot(page, repo, local, reads, out, expected):
    report = {"repo_triangles": open_robot(page, repo, False, reads, expected.triangles)}
    panel = page.locator(".urdf-panel")
    joint = page.get_by_label("选择关节")
    number = page.get_by_label("关节数值")
    saved = page.get_by_label("恢复姿态")
    report["picked_knee_px"] = tap_link(page, "KT021")
    assert joint.input_value() == "J021"
    assert "角度（°）" in panel.locator(".urdf-inputs span").inner_text()
    report["gestures"] = check_gestures(page)
    left = position(page, "KT022")
    right = position(page, "KT018")
    page.get_by_label("调节关节").tap(position={"x": 124, "y": 22})
    page.wait_for_function("() => document.querySelector('.urdf-pose input[type=number]').valueAsNumber > 0")
    report["slider_tap_deg"] = float(number.input_value())
    set_value(page, -500)
    low = float(number.input_value())
    assert "已到下限" in page.locator(STATE).inner_text()
    assert math.isclose(low, expected.knee_limits_deg[0], abs_tol=1e-4)
    set_value(page, 500)
    high = float(number.input_value())
    assert "已到上限" in page.locator(STATE).inner_text()
    assert math.isclose(high, expected.knee_limits_deg[1], abs_tol=1e-4)
    report["knee_limits_deg"] = [low, high]
    set_value(page, 45)
    panel.get_by_text("保存姿态", exact=True).tap()
    set_value(page, 90)
    panel.get_by_text("保存姿态", exact=True).tap()
    delta = [a - b for a, b in zip(position(page, "KT022"), left)]
    assert math.dist(delta, expected.ankle_delta_m) < 1e-7, (delta, expected.ankle_delta_m)
    assert math.dist(position(page, "KT018"), right) < 1e-10
    report["left_ankle_delta_m"] = delta
    report["phone"] = check_layout(page)
    page.screenshot(path=out / "urdf-phone.png")
    joint.select_option("J017")
    set_value(page, 35)
    tap_link(page, "KT021")
    panel.get_by_text("本轴回零", exact=True).tap()
    assert float(number.input_value()) == 0
    assert math.dist(position(page, "KT022"), left) < 1e-7
    joint.select_option("J017")
    assert float(number.input_value()) == 35
    report["right_knee_after_left_zero_deg"] = float(number.input_value())
    panel.get_by_text("全部回零", exact=True).tap()
    assert float(number.input_value()) == 0
    assert math.dist(position(page, "KT018"), right) < 1e-7
    joint.select_option("J021")
    saved.select_option("0")
    assert float(number.input_value()) == 45
    play = panel.get_by_text("播放动作", exact=True)
    button = play.bounding_box()
    play.tap()
    page.wait_for_function("""() => { const v = document.querySelector('.urdf-pose input[type=number]').valueAsNumber; return v > 0 && v < 45; }""")
    page.touchscreen.tap(button["x"] + button["width"] / 2, button["y"] + button["height"] / 2)
    panel.get_by_text("已停止", exact=True).wait_for(timeout=5000)
    report["stopped_deg"] = float(number.input_value())
    assert 0 < report["stopped_deg"] < 90, report
    panel.get_by_text("播放动作", exact=True).tap()
    panel.get_by_text("播放完成", exact=False).wait_for(timeout=25000)
    assert float(number.input_value()) == 90
    report["playback"] = page.locator(STATE).inner_text()
    assert math.dist(position(page, "KT022"), [a + b for a, b in zip(left, delta)]) < 1e-7
    report["repo_reads_after_playback"] = len(reads)
    assert len(reads) == len(set(reads)) == 25, reads
    page.locator("#linked-close").tap()
    page.wait_for_function("() => disposedViews === 1")
    page.set_viewport_size({"width": 862, "height": 805})
    start_page(page)
    report["local_triangles"] = open_robot(page, local, True, reads, expected.triangles)
    assert report["local_triangles"] == report["repo_triangles"]
    assert joint.input_value() == "J021"
    assert float(number.input_value()) == 90 and saved.locator("option").count() == 3
    report["fold"] = check_layout(page)
    page.screenshot(path=out / "urdf-fold.png")
    tap_link(page, "KT017")
    assert joint.input_value() == "J017" and float(number.input_value()) == 0
    tap_link(page, "KT021")
    assert joint.input_value() == "J021" and float(number.input_value()) == 90
    report["local_reads_after_picking"] = len(reads)
    assert len(reads) == len(set(reads)) == 25, reads
    panel.get_by_text("删除姿态", exact=True).tap()
    assert float(number.input_value()) == 45
    set_value(page, 20)
    panel.get_by_text("保存姿态", exact=True).tap()
    page.set_viewport_size({"width": 320, "height": 680})
    page.emulate_media(color_scheme="light")
    start_page(page)

    open_robot(page, local, True, reads, expected.triangles)
    assert joint.input_value() == "J021"
    assert float(number.input_value()) == 20
    report["light_tokens"] = check_layout(page)
    page.screenshot(path=out / "urdf-light-phone.png")
    report["restored_deg"] = float(number.input_value())
    report["font_scale"] = {}
    for scale in (90, 115, 130, 100):
        page.locator(f'[data-pref=font][data-value="{scale}"]').evaluate("button => button.click()")
        assert page.evaluate("KantuPrefs.get().font") == scale
        if scale == 130:
            page.screenshot(path=out / "urdf-large-font.png")
        layout = check_layout(page)
        assert math.isclose(layout["fontPx"], 13 * scale / 100, abs_tol=0.01), layout
        report["font_scale"][scale] = layout
    return report


def check_semantics(page):
    xml = """<robot name="metric">
      <link name="a"><visual><geometry><mesh filename="missing.stl"/></geometry></visual></link>
      <link name="b"/><link name="c"/><link name="d"/><link name="e"/>
      <joint type="prismatic" name="slide"><parent link="a"/><child link="b"/>
        <origin rpy="0 0 1.5707963267948966"/><axis xyz="2 0 0"/><limit lower="0.01" upper="0.2"/></joint>
      <joint type="prismatic" name="copy"><parent link="a"/><child link="c"/>
        <limit lower="-0.1" upper="0.2"/><mimic joint="slide" multiplier="-1" offset="0.02"/></joint>
      <joint type="continuous" name="turn"><parent link="a"/><child link="d"/>
        <axis xyz="0 0 1"/><limit velocity="3"/></joint>
      <joint type="fixed" name="fixed"><parent link="d"/><child link="e"/><origin xyz="0.1 0 0"/></joint>
    </robot>"""
    page.evaluate("""xml => RobotoStructure.renderUrdf(new TextEncoder().encode(xml).buffer,
      LinkedDocs.openContent('metric'), { resolveMesh: () => ({ kind: "stl" }),
      loadMesh: async () => { throw Error("file unavailable"); } })""", xml)
    assert "连杆骨架 · 1 个未载入" in page.locator(".urdf-stage span").inner_text()
    assert page.locator(".urdf-driver option:enabled").count() == 2
    assert page.get_by_label("关节数值").input_value() == "10"
    set_value(page, 50)
    assert math.dist(position(page, "b"), [0, 0.05, 0]) < 1e-8
    assert math.dist(position(page, "c"), [-0.03, 0, 0]) < 1e-8
    set_value(page, 500)
    assert math.dist(position(page, "c"), [-0.1, 0, 0]) < 1e-8
    panel = page.locator(".urdf-panel")
    joint = page.get_by_label("选择关节")
    number = page.get_by_label("关节数值")
    zero = panel.get_by_text("本轴回零", exact=True)
    fit = page.locator(".urdf-stage button")
    fit.tap()
    tap_link(page, "c", part=False)
    assert "联动 -100 mm" in panel.inner_text() and "跟随 slide" in panel.inner_text()
    assert joint.input_value() == "slide"
    zero.tap()
    assert number.input_value() == "10" and "最近限位 10 mm" in page.locator(STATE).inner_text()
    assert math.dist(position(page, "c"), [0.01, 0, 0]) < 1e-8
    set_value(page, 50)
    joint.select_option("turn")
    set_value(page, 450)
    assert number.input_value() == "450" and "无位置限位" in panel.inner_text()
    assert float(page.get_by_label("调节关节").get_attribute("max")) >= 630
    assert math.dist(position(page, "e"), [0, 0.1, 0]) < 1e-8
    fit.tap()
    tap_link(page, "e", part=False)
    assert "固定，不能单独调节" in panel.inner_text()
    assert zero.is_disabled() and number.is_hidden() and joint.input_value() == ""
    joint.select_option("turn")
    zero.tap()
    assert number.input_value() == "0" and math.dist(position(page, "e"), [0.1, 0, 0]) < 1e-8
    joint.select_option("slide")
    assert number.input_value() == "50"
    panel.get_by_text("全部回零", exact=True).tap()
    assert number.input_value() == "10" and "最近限位" in page.locator(STATE).inner_text()
    page.evaluate("() => { Storage.prototype.setItem = () => { throw Error('QuotaExceeded'); }; }")
    page.locator(".urdf-panel").get_by_text("保存姿态", exact=True).tap()
    assert "未能保存" in page.locator(STATE).inner_text()
    assert page.locator(".urdf-panel").get_by_text("播放动作", exact=True).is_disabled()
    assert page.evaluate("""() => {
      try { RobotoStructure.renderUrdf(new TextEncoder().encode('<!DOCTYPE robot><robot/>').buffer,document.createElement('div')); }
      catch (e) { return e.message.includes('文档类型'); } return false;
    }""")


def check_read_only(page):
    # Known positions cover duplicate names, invalid drives and coincident surfaces.
    nodes = [
        ("driver", "turn", 0.30, "continuous", ""),
        ("jammed", "lock", 0.15, "prismatic", '<limit lower="0.01" upper="0.01"/>'),
        ("bad", "follower", -0.15, "continuous", '<mimic joint="missing"/>'),
        ("first", "duplicate", -0.30, "continuous", ""),
        ("second", "duplicate", -0.45, "continuous", ""),
        ("one", "overlapA", 0.45, "continuous", ""),
        ("two", "overlapB", 0.45, "continuous", ""),
    ]
    box = '<visual><geometry><box size="0.06 0.06 0.06"/></geometry></visual>'
    xml = [f'<robot name="readonly"><link name="base">{box}</link>']
    for link, joint, z, kind, extra in nodes:
        xml.append(f'<link name="{link}">{box}</link><joint name="{joint}" type="{kind}">'
                   f'<origin xyz="0 0 {z}"/><parent link="base"/><child link="{link}"/>{extra}</joint>')
    xml.append("</robot>")
    page.evaluate("""xml => RobotoStructure.renderUrdf(new TextEncoder().encode(xml).buffer,
      LinkedDocs.openContent("readonly"))""", "".join(xml))
    panel = page.locator(".urdf-panel")
    joint = page.get_by_label("选择关节")
    for link, reason in [("base", "根连杆"), ("jammed", "锁定在 10 mm"),
                         ("bad", "联动关系无效"), ("first", "关节重名"), ("second", "关节重名")]:
        tap_link(page, link)
        assert reason in panel.inner_text(), (link, panel.inner_text())
        assert panel.get_by_text("本轴回零", exact=True).is_disabled()
        assert page.get_by_label("关节数值").is_hidden() and joint.input_value() == ""
    joint.select_option("turn")
    where = screen_point(page, "one")
    page.touchscreen.tap(where["x"], where["y"])
    assert joint.input_value() == "turn" and "重叠" in page.locator(".urdf-stage span").inner_text()
    joint.select_option("overlapB")
    assert "URDF · two" in panel.inner_text()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("local", type=Path, help="directory containing kt01.urdf and meshes/ (tools/demo/model)")
    parser.add_argument("out", type=Path, help="save screenshots and numerical checks here")
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    repo, local, files, expected = entries(args.local)
    errors, reads = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 375, "height": 760}, is_mobile=True, has_touch=True,
                                color_scheme="dark")
        page.set_default_timeout(12000)
        page.route("**/*", lambda route: serve(route, files, reads))
        page.on("pageerror", lambda error: errors.append(error.stack or str(error)))
        try:
            start_page(page)
            report = check_robot(page, repo, local, reads, args.out, expected)
            check_read_only(page)
            check_semantics(page)
            assert not errors, errors
            report["extra_checks"] = [
                "real STL picks", "drag", "two-touch pinch", "double tap on/off", "single and full zero",
                "prismatic", "continuous", "fixed", "mimic", "nonzero lower bound", "RPY", "DOCTYPE",
                "missing STL skeleton picks", "storage failure", "root", "locked range", "duplicate names",
                "invalid mimic", "coincident surfaces and manual choice", "adjacent taps", "90/100/115/130% text",
            ]
            report["page_errors"] = errors
            text = json.dumps(report, indent=2, ensure_ascii=False)
            (args.out / "urdf-report.json").write_text(text + "\n")
            print(text)
        except Exception:
            print("page errors:", errors, "reads:", len(reads), "preview:", page.locator("#linked-body").text_content()[:230])
            print("status:", page.locator(STATE).all_inner_texts())
            page.screenshot(path=args.out / "urdf-failure.png")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
