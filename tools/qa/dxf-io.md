# DXF 编辑内核与图纸工具

浏览器依次载入 `studio/dxf.js`、`studio/studio.js` 和 `studio/layout.js`。绘图模块在用户点击工具时提供当前文档。内核使用原生 JavaScript，不读取外链文件，不向服务器发送图纸。

## 开发接口

```js
const D = window.KantuDxf;
const doc = D.parse(file.bytes);
const rows = D.textRows(doc, {layout: "Model"});
const overview = D.stats(doc);
doc.entities.push({id:"new-1", type:"line", points:[[0,0],[20,10]], layer:"0", layout:"Model"});
await KantuFiles.save("图纸副本.dxf", D.encode(doc));
```

- `D.create()` 新建 AC1021 图纸，默认毫米。`D.parse(input)` 同步读取字符串、Uint8Array 或 ArrayBuffer。原始 DWG 和二进制 DXF 须先转换成文本 DXF。
- `D.write(doc, options)` 返回 DXF 字符串。`D.encode(doc, options)` 返回字节，更适合保存文件。默认使用原版格式，可传 `{layout:"Model"}` 或 `{layouts:["出图","明细"]}` 筛选原始图元。选择图纸空间不会自动投影视口。
- `D.versions` 提供 R12、2000、2004、2007、2010、2013 和 2018 对应的 AC 版本号。`{version:"R12"}` 等显式版本选项按可编辑图元重建副本，会拆分块和标注，舍弃无法绘制的对象、视口、原始样式与附加数据。旧版不能保留所有颜色、布局名或图片，R12 的椭圆和图片用外轮廓代替。复杂布局建议先转模型。
- `D.stats(doc)` 返回图元总数 `entities`、按类型计数 `types`、带 `count` 的 `layers`、`layouts`、`blocks` 及属性行 `attributes` 和 `unsupported`。图层、布局统计按当前可编辑图元计算。块引用和属性来自解析时的插入关系，拆块或删除之后可另存重读以更新关系。
- `D.textRows(doc, {layout})` 返回当前文字及其 `id,text,x,y,height,rotation,layer,layout,block,blockId,tag,hidden`，普通文字的 `tag` 为空。文字锚点和字宽依据 DXF 对齐信息估计，未加载原 CAD 字体。
- `D.sample(e, step)` 返回二维点列。默认按 5° 采样，步长以弧度计，闭合时末点重复首点。
- `D.reference(doc, name, path)` 重新指定 DXF 外部图纸路径。将第三个参数换成解析过的图纸文档，可用其模型空间基础图元替换外部块定义。两种操作都返回新文档。绑定沿用原始插入尺度与同名图层，需核对单位和原点。
- `KantuLayout.toModel(doc, layout)` 返回新文档，纸面图元按原坐标复制，顶视正投影矩形视口按比例投影并裁切。跨边界曲线转为线段，文字仅按锚点裁切，视口冻结图层和打印样式不还原。透视、非矩形和斜视视口跳过，详情见 `warnings`。

## 数据约定

文档 `unit` 为 DXF 原始图纸单位，例如 `mm`、`cm`、`m`、`in`、`ft`，空字符串表示未指定。`layers` 元素含 `name,color,visible,locked`。`layouts` 元素含 `name,count`。`blocks` 按名称给出定义摘要，`inserts` 列出块参照和属性，`xrefs` 记录外部图纸路径。`proxies` 记录代理对象展开数量和部分解析标志。

图元 `type` 小写。`points` 是 `[[x,y],…]`，x 向右、y 向上。`layer` 默认 `0`，`layout` 默认 `Model`。可选 `color` 用 `#rrggbb` 表示，省略表示随层。`hidden` 为真时只保留记录。`block`、`blockId`、`attributes` 表示所属块。`measurementId` 标识同一标注展开的图元。

| 类型 | 坐标及附加字段 |
| --- | --- |
| `point`、`line` | 点位置或直线两端 |
| `polyline` | 顶点、`closed`，多段线凸度和有理样条按曲线采样。实心三角形、四边形支持 `filled` |
| `circle`、`arc` | 圆心与 `r`，圆弧另含逆时针 `start,end` 弧度 |
| `ellipse` | 中心和长轴端点的绝对坐标，`ratio` 为短长轴比，`start,end` 为参数弧度 |
| `text` | 锚点、`text,height,rotation`，旋转以弧度计 |
| `image` | 左下、右下和左上三点，`path` 为外链，`width,height` 为原始像素数 |

## 保真边界与验证

编辑时保留原文档对象及图元 ID。浅拷贝会保留绑定原始数据的 Symbol，JSON 序列化会丢失它。复制或新建图元应使用独立 ID。原版保存逐记录对比，未修改记录直接保留。整体平移块、修改单个附着属性文本和常见简单图元可原位写回。局部改变块、尺寸、样条或多段线顶点时可能拆为基础图元，检查 `warnings`。旧版新增非 ASCII 文字使用 DXF Unicode 转义，未改文件用 `encode` 可保留原字节。

代理提取按 [ezdxf 的代理图形格式参考](https://raw.githubusercontent.com/mozman/ezdxf/master/src/ezdxf/proxygraphic.py) 解析 92 或 160 后的 310 可见缓存，支持平面点列、多边形、圆与圆弧。无法还原专有对象参数、文字、复杂变换、网格或保证天正 T3 兼容。未知记录只在原版保存时尽量保留。

测试命令为 `node --test tools/qa/dxf-io.test.mjs`。离线样本包含 R12 GBK、各档版本、10 万直线、块属性、曲线、布局、代理图形、外参绑定和异常输入。另可使用 [GDAL assorted.dxf](https://github.com/OSGeo/gdal/blob/master/autotest/ogr/data/dxf/assorted.dxf) 核对真实文件。测试覆盖内核和工具注册，未替代第三方 CAD 验证或鸿蒙真机测试。

## 图元保真与跨图引用

- `D.exportPlan(doc, {format:"dwg",version:"R14",layout:"Model"})` 返回 `drawing`、编码 `options` 和 `report`。`report.items` 按受影响的记录附带图元 ID、原句柄、图层、空间、处理方式与原因。一条记录可以有多项变化，变化项数与丢失的对象数量不同。原格式保留未修改记录，兼容格式会重建。
- `D.insertBlock(doc, definition, placement)` 生成真实块定义及插入引用，返回新文档。`definition` 包含 `name,base,entities,layers`，`placement` 可传 `point,scale,rotation,layer,layout,removeIds`。重名时默认拒绝，显式 `reuse:true` 复用原定义。`D.blockDefinition(doc,name)` 获取图中可独立绘制的块内容，跨图插入按基础图元处理。
- `D.reconnect(doc,name,source,path)` 刷新几何及保留外部路径，`D.bindCached(doc)` 将已加载的外链批量绑定为本地块，`D.imagePath(doc,handle,path)` 改写已有图片定义和共用该定义的引用，不会下载图片。
- 带凸度的多段线保留 `vertices,bulges,constantWidth,startWidths,endWidths`，样条保留 `spline.controlPoints,knots,weights,degree`。非均匀变形后不能用圆弧表示时降为采样路径。现代 DXF 可为文字图元的 `kantuDim` 保存不超过 4096 字节的可打印 ASCII 关联数据，按 `KANTU_DIM` 的 XDATA 分段存取。
- 代理缓存可读取部分平面矩阵、三点圆和圆弧、椭圆、点列、文字和网格线。复杂裁剪及未解释的命令记在 `proxies[].skipped`。原版未改记录继续保留专有数据，普通图元副本只含可绘制部分。
