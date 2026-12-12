# 图纸出图、打印与 PDF 转 DXF

## 使用方法

- 在“图纸转换与打印”选择 DWG 或 DXF，或在二维编辑器的“更多”中使用当前图纸。DWG 先交给应用的本地转换器。浏览器单独调试可直接使用 DXF。
- 默认居中适配 A4，支持 A0 至 A4、Letter、横向、纵向、自动方向、彩色和黑白。页边距按毫米输入。比例分母填 0 自动适配，填 100 表示 1∶100。无单位图纸按毫米处理，打印机另有缩放时应选择实际大小。
- 可选整图、编辑器已选图元或框选窗口。框选可直接拖动，也可输入两角坐标。白色线条在白纸上转为黑色。仅输出当前选定布局的可见图层。
- “添加图纸”可合并多张图纸。“复制此页”可对同一文件的不同图框或布局分别出图。可上移、移除并逐页预览。纸张、比例和颜色应用于本批全部页。
- 在出图面板选择“导出图片”，可保存当前页的 PNG 或 JPEG 白底图片。长边可设为 128 至 4096 像素。选择“完整纸面”保留纸面和留白，选择“仅图形范围”或“仅框选窗口”裁掉外围部分。
- “系统打印”调用鸿蒙打印界面，应用不判断打印机是否完成任务。系统打印不可用或失败时，可保存 PDF，再用系统文件管理器打开并打印。
- PDF 转 DXF 支持逐页编辑、逐页保存、指定页码和多页合并。例如 `1-3,5` 读取四页。合并时按所选顺序向右排布，相邻纸张相隔 10 mm，图层名称保留页码。

## 数据与精度

- 所有运行时解析在本机完成。模块不发送 PDF、DXF、DWG 或文件名。PDF.js、简繁体 CMap 在首次导入时从本地资源加载，不创建远端 Worker。
- 出图直接写入 PDF 1.7 矢量路径、RGB 颜色和带 ToUnicode 映射的文字。圆、圆弧及椭圆使用三次贝塞尔。中文使用 PDF 标准简体中文字体 STSong-Light 和 UniGB-UCS2-H，依赖阅读器的中日韩字体支持，不附带原 CAD 字体。字形、间距、罕见汉字和特殊符号可能不同。
- PDF 导入以纸张左下角为原点，按 72 pt 等于 25.4 mm 处理裁剪框、旋转、页面单位和对象变换。原始模型比例、尺寸约束、图块关系和 CAD 图层不能从普通 PDF 可靠复原。需用已知长度校准。
- 矢量路径转为直线、圆或多段线，常规四段圆弧组成的整圆尝试恢复为圆。其余曲线细分。文字以可提取的 Unicode 文字和位置为准，转曲文字仍是轮廓。复杂裁剪按矩形边界近似，复杂填充、渐变、透明、特殊字形或缺少 Unicode 映射的文字可能失真。三角形与四边形可写成 SOLID，复杂填充保留边界。
- 扫描页和混合页可通过“识别扫描底图”复核位图。混合页的原生矢量和文字单独保留。确认或跳过各页位图后可合并。详情见 [图片识别说明](kantu-raster.md)。
- 支持的内嵌光栅预览随图纸输出。PDF 将底图按纸面渲染为 JPEG，线条和文字仍为矢量。隐藏图层与仅图元选区不额外携带底图。虚线、点线按线型定义及比例出图。
- CAD 图像外链不随矢量出图嵌入，未支持图元会显示跳过数量。框选通过 PDF 裁剪路径限制显示，不能用作不可恢复的内容脱敏。PNG 和 JPEG 仅编码导出范围内的像素。
- 单份输入 PDF 限 64 MiB，单次最多 60 页，最多 15 万个导入图元、120 万个坐标点。超限可分批选页。超大文件、加密文件和特殊格式可能无法转换。

## 集成与复现

`linked/studio/plot.js` 在 `studio.js` 之后加载，样式为同目录 `plot.css`。`KantuPlot.open()` 打开转换入口，`KantuPlot.open(doc,name)` 打开当前图纸，`back()` 关闭最上层面板。宿主对接 `KantuFiles`、`KantuUI`、`KantuDrawing`、`KantuStudio` 和 `KantuDxf`。

`KantuPlot.exportPdf([{doc, selection?, window?}], options)` 返回 Uint8Array。窗口为图纸坐标 `[x1,y1,x2,y2]`，选项包括 `paper`、`orientation`、`margin`、`ratio` 和 `mono`。`await KantuPlot.importPdf(bytes, range)` 返回含 `page`、`kind`、`width`、`height`、`images` 和 `doc` 的页数组。`KantuPlot.combine(pages)` 生成可交给统一编辑器和 DXF 写入器的毫米文档。

`await KantuPlot.exportImage({doc, selection?, window?}, {format, pixels, trim})` 返回单页 Blob。格式取 `png` 或 `jpeg`，`trim` 为真时按窗口或有效图形范围裁切。`await KantuPlot.rasterPage(bytes, pageNumber)` 返回当前页的位图画布与纸面宽高，交给 `KantuRaster.review` 复核。

`await KantuPlot.openPdf(bytes)` 返回完整 PDF.js 文档代理，调用方需在 `finally` 中执行 `await pdf.destroy()`。`await KantuPlot.exportPdfReady(items, options)` 会等待内嵌图片解码后再输出。普通纯矢量文档可直接使用同步的 `KantuPlot.exportPdf`。

从工程根目录运行下列命令。运行时不需要安装 Python 或 npm 包。

```sh
python3 -B tools/qa/plot.vendor.py
python3 -m pip install pymupdf playwright pillow
python3 -m playwright install chromium
python3 -B tools/qa/plot.py
python3 -B tools/qa/plot.py --independent-dxf
```

- 重建脚本从 npm 下载锁定的 `pdfjs-dist@6.5.438`，用写在脚本内的 SHA-512 校验完整性。构建只改写尾部模块导出和模块 URL，包裹为兼容本地 WebView 的普通脚本，并打包 77 个简繁体 CMap。已随应用分发的资源无需在常规构建时重新下载。
- Mozilla PDF.js 采用 Apache-2.0，许可随 `plot-vendor/LICENSE` 分发。Adobe 映射表保留 `plot-vendor/cmaps-LICENSE` 中的版权和再分发条款。矢量输出代码自主实现。
- 标准测试通过 Playwright Chromium 和 PyMuPDF 生成、读回测试文件，离线验证页面、颜色、尺寸、文字、选择与编辑交接。可选 `--independent-dxf` 仅在测试时下载 MIT 许可的 `dxf-parser@1.1.2` 并校验 SHA-512，在内存中独立回读 DXF，不随应用分发。
- 测试模拟宿主打印和 DWG 转换桥，未替代鸿蒙真机与物理打印机验收。
