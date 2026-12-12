# 图页与链接、当前分图

## PDF 图页

打开“工具 → 图页与链接”，选择本机 PDF 或 DWFx。可切换单页或连续 3 页、输入页码、放大、按页查找文字和另存原件。连续模式下点页头或图面选定当前页。

- PDF 的页内跳转使用目标页索引、命名目标或上一页、下一页等本地动作。蓝框表示可跳转位置。外部网址仅以文字显示，不打开链接，不执行动作。无链接的页面会显示检查结果。
- 搜索按可取出的文字片段匹配，点击结果跳页并标记位置。转曲字、未识别的扫描文字和跨多个文字片段的字符串可能无法命中。
- “批量导出”按 `1-3,5` 等范围输出逐页 PNG 压缩包、逐页 DXF 压缩包或合并 DXF。每次上限 60 页，待打包内容总计不超过 60 MiB。PNG 可选是否随页输出独立 PDF 批注，无法分离已烧录进页面内容的标记。
- “编辑当前页”将可提取图形和文字交给二维编辑器。带底图的 PDF 会进入扫描复核。DXF 批量输出只保留可提取的矢量与文字，纯扫描页应先走识别流程。

## 固定页面与模型边界

[Autodesk 的 DWFx 说明](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Architecture/files/GUID-3A7D0415-C281-4DD0-B60A-5ED5609F9D29.htm) 介绍基于 XPS 的固定页面。[ECMA-388](https://ecma-international.org/publications-and-standards/standards/ecma-388/) 定义开放固定文档格式。此功能只读支持声明 DWFx 内容类型、固定文档序列、固定文档与 XPS 固定页的 ZIP 包，按文档引用顺序读取。

- 可转换的内容包括简写 `Path.Data` 的直线、闭合折线、椭圆弧、二次与三次贝塞尔、画布仿射变换、矩形裁切及含 Unicode 的 `Glyphs`。折线近似曲线，复杂填充只取边界。路径数据按每英寸 96 个单位换算为纸面毫米。
- 不重建模型约束、专有三维流、图案、图像刷、字体资源或带遮罩的复杂图形。不对二进制 DWF 推断几何。此类文件只显示说明并允许原件另存。
- 包内容仅在内存中读取，不解压到磁盘，不访问包外链接。校验目录范围、压缩方法、重复路径、校验码、页数和大小，拒绝跨目录路径及带 DTD 的 XML。单包 64 MiB，最多 4096 个条目、256 MiB 声明展开量，每个解析的 XML 部件不超过 12 MiB。

## 分图与定位

从“二维绘图 → 更多 → 当前分图与定位”选择当前可见布局、屏幕范围、选中图元或候选矩形。候选来自轴对齐的闭合矩形，最多按面积列出 60 个。表格边框也可能成为候选，请在打印前确认。选中图框后，批量出图只使用已选择的候选。

- 已冻结、关闭、隔离不可见、隐藏及其他布局的图元会被排除。勾选“包含已应用的审阅批注”可保留应用到当前文档的批注。通用打印面板也可调整“审阅批注”。重新打开普通 DXF 后若批注已没有独立标识，就无法和普通线条区分。
- 对分图边界，文字按插入点筛选，跨界线条裁切，跨界曲线按采样点分段。完整落在区域内的闭合图形可继续量测。分图只复制几何和文字，需另存原件保留原图包的图像、批注媒体和其他未支持内容。

## 测试

```sh
python3 -B tools/qa/sheets.py
python3 -B tools/qa/sheets.py --public-samples
```

普通测试在内存生成多页 PDF、带变换的固定页和 6 类异常包，使用真实入口核对超链、查找、批注开关、文字定位、裁切和原件逐字节一致。可选公开样件测试只在内存下载并校验 SHA-256，样件未加入应用分发。来源为 [GroupDocs](https://github.com/groupdocs-conversion/GroupDocs.Conversion-for-.NET/blob/master/Examples/GroupDocs.Conversion.Examples.CSharp/Resources/SampleFiles/sample.dwfx) 与 [Autodesk](https://github.com/Developer-Autodesk/viewer-javascript-tutorial/blob/master/Sample%20files/House.dwfx)。
