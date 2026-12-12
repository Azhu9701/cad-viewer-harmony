# 办公文档与本机转换

## 移动端

打开“工具 → 办公文档与转换”并选择本机文件。页面基于包内可识别内容重新排版，不要求登录，不上传到第三方服务。

| 输入 | 显示和提取 | 主要边界 |
| --- | --- | --- |
| DOCX、DOCM | 正文、显式分页、表格与内嵌位图 | 自动分页、文本框位置、页眉页脚、字体与修订状态可能不同 |
| XLSX、XLSM | 可见工作表、缓存值、合并范围、受支持的图像 | 不执行公式，不更新链接。每张工作表最多 128 列、10000 格。原始数值不还原日期格式和条件样式 |
| PPTX、PPTM | 幻灯片顺序、文字、表格和内嵌位图 | 按内容顺序重排，不显示母版定位、备注、动画、嵌入程序 |
| PDF | 转到图页工具，可连续查看、定位文字、选择页码或导出 | 详见 [图页说明](kantu-sheets.md) |
| 二进制 DOC、XLS、PPT | 保存原件，使用下方独立命令在个人电脑转换 | 不在手机端解析旧版文档 |

- 支持上一页、下一页、全文查找与命中跳页。Word 仅在显式断页或已记录断页处分段。
- 可保存全部文字为 UTF-8 文本、导出当前页或全部文字的 A4 PDF、将表格保存为 CSV 或 Excel、按引用提取内嵌位图。文字 PDF 中表格按行展平，图片只写文件名。未做版式复刻。
- 当前页中的表格分别导出。Excel 输出保留读取到的合并范围。CSV 中以公式符号起始的非数值文本会加单引号，降低当作公式打开的风险。源文档本身不会被改写。
- 只处理本地包内的正文、文档关系和可识别位图，不执行 VBA、脚本或嵌入程序，不打开外部链接。宏版仅按普通内容解析，另存原件仍可能保留宏。结构提取不等同于保密审查，分享前请复核隐藏字段、历史修订、表格值和图片元数据。
- 常规包上限 32 MiB，单个读取部件不超过 12 MiB，额外受包展开比例和资源保护限制。页面最多 320 个，文字 PDF 一次最多 60 页。超出时可单页导出。

## 旧版二进制文档的离线命令

需要 Python 3 和已安装的 LibreOffice。请优先使用可信来源的未加密文件，源文件只读。进入项目根后执行。

```sh
python3 tools/office-convert/convert.py --out ./converted report.doc list.xls deck.ppt
python3 tools/office-convert/convert.py --out ./pdf --pdf report.doc list.xls deck.ppt
```

第一条生成 DOCX、XLSX、PPTX，第二条生成 PDF。一次可传多个路径。已有同名目标文件会被拒绝，原件和已有输出均不覆盖。失败时返回非零退出码。

脚本查找本机 `soffice`、`libreoffice`、macOS 应用或 Windows 常见安装路径，逐个文件使用新的临时配置和独立工作目录，关闭宏执行与链接更新。macOS 有 `sandbox-exec` 时对子进程拒绝远程 IP 连接。其他平台不提供进程级网络隔离，处理来源不明的文档应使用离线隔离环境。未提供远程上传或在线转换路径。转换依赖本机安装的字体和 LibreOffice 的格式支持，页数与原软件可能不同。

## 模块与回归

`linked/studio/office.js` 在 `sheets.js` 后载入，复用其安全压缩包读取以及工程的 `KantuTable`、`KantuData`、`KantuPlot`。应用调用 `KantuOffice.open({name, bytes})`，内容提取使用 `KantuOffice.read(file)`。`bytes` 为 Uint8Array。

测试依赖 Playwright Chromium、Pillow、PyMuPDF、python-docx、python-pptx。普通模式生成双页 Word、双页幻灯片、两张可见表与一张隐藏表，还会生成使用宏版 MIME、无可执行代码的 VBA 占位内容、外部引用和异常压缩包。真实入口检查页面切换、全文命中、原件另存、PDF、表格、图片和浏览器请求。

```sh
python3 -B tools/qa/office.py
python3 -B tools/qa/office.py --legacy-output ./test-output
```

第二条额外使用已安装的 LibreOffice 生成 DOC、XLS、PPT，分别转换为新版 Office 格式和 PDF，验证 ZIP、主部件、页数、源文件不变和重复写入拒绝。所有测试样件由脚本生成，不需要真实客户资料。
