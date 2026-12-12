# 嵌入光栅与 DXF 线型

在绘图编辑器选择「更多 → 嵌入图片与线型」。可点开只读预览，按图层切换显示、暂时改用实线，或把图层线型改为图纸中已有的简单定义。图层和线型改动可用编辑器的撤销、重做恢复。

## 支持范围

- 只读检查 OLE2FRAME 和旧 OLEFRAME 的 DXF 二进制组。可识别连续、完整的 PNG、JPEG、24/32 位非压缩 BMP。连续的 40 字节 BITMAPINFOHEADER 非压缩 DIB 可在内存补上 BMP 文件头，用于显示。不会执行对象、激活 Office、调用系统 OLE、跟随外链或读取网络地址。
- 只把识别出的光栅字节交给图片解码器。图像边长最高 8192 像素，单幅至多 1200 万像素，单条记录最多 16 MiB。单张图纸预览预算为 64 MiB 源数据和 3200 万像素。PNG 校验块长度与 CRC，JPEG 检查图像尺寸和结束标记，BMP 核对像素区和行跨度。
- 不承诺解析所有复合文档流。跨不连续扇区的内容、压缩位图、WMF、EMF、矢量文档及缺乏可辨位图的对象可能无法预览。链接项和无法确认的数据会标出原因。原格式 DXF 保留未改记录，兼容重建或另存 DWG 可能省略对象，查看转换损失清单后再保存。
- 画布、图片和 PDF 出图使用同一预览光栅。预览只用于显示和打印，不提供嵌入对象的原生编辑。
- 线型读取 LTYPE 正负段长和点、图层及图元线型、BYLAYER / BYBLOCK 继承、全局 `$LTSCALE` 和图元比例。复杂文字或形状线型降为实线。全图及按层临时实线开关不改原始定义。点击「应用图层线型」可写回，已隐藏图层的图片不参与显示。

## 接口

在 `dxf.js` 和工作台脚本之后加载 `embedded.js`，并在用户打开图纸之前就绪。`doc.embedded` 独立于可编辑图元。解析成功时包含 `mime`、`bytes`、像素宽高及左下、右下、左上三个图纸坐标点。失败时包含 `reason`。

- `await KantuEmbedded.ready(doc)` 预解码并返回成功数。
- `KantuEmbedded.paint(ctx, doc, layout, screen, shown, onReady)` 保留已有画布变换，以 `screen([x,y])` 映射坐标，以 `shown(layer)` 判定图层可见性，返回本次绘制数量。
- `KantuEmbedded.dash(doc, entity, pixelsPerUnit)` 返回可传给 Canvas `setLineDash` 的数组。
- `KantuEmbedded.setLayer(doc, name, {visible,lineTypeEnabled,lineType})` 返回新的文档副本，结合 `KantuDrawing.replaceDocument` 支持撤销。

## 复验

测试样件由 `tools/qa/embedded_fixture.py` 在内存中合成，使用自制双色光栅，不包含第三方文档。浏览器测试依赖 Python Playwright 与 Chromium，通过完整应用入口、浏览器文件选择器和下载功能验证。

```sh
node --test tools/qa/embedded.test.mjs
python3 -B tools/qa/embedded.py
python3 -B tools/qa/drawing-aids.py
python3 -B tools/qa/raster.py --historic --independent-dxf
```

另核对过项目 LibreDWG 归档的 `test/test-data/2018/oleframe.dxf`。其中没有本工具可确认的连续光栅，标记未预览，原字节另存一致。
