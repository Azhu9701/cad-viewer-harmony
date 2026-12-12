# DXF 填充面积与孔洞

在二维绘图中打开图纸，进入「更多 → 填充面积与孔洞」。选择图纸空间，点开一条填充即可查看轮廓、净面积、外周长、内周长、总周长及孔洞数量。点「定位到图纸」会切到对应布局并居中。隐藏的图层和图元不绘制，列表中会注明隐藏状态。

每条 HATCH 独立计量。相邻填充记录可能覆盖同一片区域，因此列表不跨记录求和。普通线条、关联边界和填充图案的重复线条不参与第二次计算。

## 面积与单位

面板沿用绘图工具的「测量 → 比例与精度」。设一个图纸单位对应的实际长度为 `r`，周长乘 `r`，面积乘 `r²`。单位来自 DXF 的 `$INSUNITS`。未声明单位时显示「图纸单位」，不会猜测为毫米。

例如外轮廓是边长 10 mm 的正方形，中间有边长 4 mm 的方孔。比例设为 2 时，净面积为 `(100 − 16) × 2² = 336 mm²`，外周长 80 mm，内周长 32 mm，总周长 112 mm。

| 填充规则（组码 75） | 区域和周长如何计算 |
| --- | --- |
| 0，奇偶交替 | 最外环和孔里的岛计入面积与外周长。孔扣除面积并计入内周长 |
| 1，仅最外层 | 只计最外环及第一层孔，忽略孔内更深的环 |
| 2，忽略内部环 | 只计最外环，不扣孔，也不增加内周长 |

同一条 HATCH 可能包含多个互不相交的区域。程序按几何包含关系判定层级，不依赖记录顺序和轮廓顺逆方向。直线、圆弧、椭圆弧及多段线凸度按曲线积分计算面积。圆弧长度按半径和圆心角计算。椭圆弧长度用数值积分，非周期有理样条按节点和权重采样，近似结果以 `≈` 标记。块平移、旋转、反射、非均匀缩放和阵列均按各个实例变换。

## 保留范围和未计量原因

- 画布仅对有效边界着色并扣孔，不复刻原始剖面线的纹样和线距。显示和计量按导入时的边界进行。编辑块或关联线后不会自动重算 CAD 的关联填充。
- 未知边类型、未闭合、重叠、相交、折返、退化、过于接近而无法判定关系、非平面方向、周期样条或边界不完整时，整条填充标为「未计量」。不以零替代未知值，也不跳过未知孔后报告外框面积。
- 曲线的拓扑关系按采样线段判定，圆弧与椭圆弧包含弦差余量。极细缝隙、相切和复杂样条存在数值限制，请用 CAD 原图复核。单个填充最多 4096 环，每环最多约 12 万采样点。整图超过 200 万填充采样点或 1200 万次拓扑比较后，超出预算的填充不再计量。
- 原始填充记录单独保留在 DXF 原文中。原格式另存保留选定空间内未改动的 HATCH。重建版本的 DXF、DWG 和拆块后的关联关系不保证保留。不要以兼容副本替代原图。

## 接口与复验

`KantuDxf.parse` 返回的 `doc.hatches` 与 `doc.entities` 分开。`valid` 为真时有 `area`、`outerPerimeter`、`innerPerimeter`、`perimeter`、`regions`、`holes`、`loops` 和 `box`，为假时只有未计量原因 `reason` 和来源信息。`KantuHatch.measure(hatch, KantuDrawing.measurementOptions())` 返回换算后的值，无法计量时返回 `null`。`bounds` 与 `paint` 分别供适合屏幕和画布绘制调用。

在已集成完整页面的工程根目录执行以下命令。浏览器测试需要 Python Playwright 和 Chromium，可用 `--root` 指定另一份正式工程。测试加载实际 HTML 入口，靠浏览器的文件选择器、触屏按钮和下载操作完成验证。

```sh
node --test tools/qa/hatch.test.mjs tools/qa/dxf-io.test.mjs
python3 -B tools/qa/hatch.py --root "$PWD"
```

联网复验使用 [GDAL 的圆弧与三角形样本](https://github.com/OSGeo/gdal/blob/master/autotest/ogr/data/dxf/hatch.dxf) 和 [含交叉环的样本](https://github.com/OSGeo/gdal/blob/master/autotest/ogr/data/dxf/hatch_as_multipolygon.dxf)。脚本会校验公开样本的 Git 对象哈希。第一个样本含两组方向相反的组合圆弧和一个三角形，净面积分别为 `1 + π/2`、`1 + π/2`、`0.5`。第二个样本的五个边界环之间有四个线段交点，因此仅保留原始记录并列出原因。

```sh
samples=https://raw.githubusercontent.com/OSGeo/gdal/master/autotest/ogr/data/dxf
curl -fsSL "$samples/hatch.dxf" | KANTU_HATCH_GDAL=arcs node tools/qa/hatch.test.mjs
curl -fsSL "$samples/hatch_as_multipolygon.dxf" | KANTU_HATCH_GDAL=crossing node tools/qa/hatch.test.mjs
curl -fsSL "$samples/hatch.dxf" | python3 -B tools/qa/hatch.py --root "$PWD" --gdal-stdin
```

边界组码依据 [Autodesk DXF Boundary Path Data](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-DC5215D6-E73F-4DFF-8BE9-01CA9610FAEE.htm)。顺时针曲线的角度换算参照 [ezdxf 边界路径实现](https://github.com/mozman/ezdxf/blob/master/src/ezdxf/entities/boundary_paths.py)。
