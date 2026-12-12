# CAD 资源库与代理图形复验

从首页「绘图 → CAD 资源库」或编辑器「更多 → CAD 资源库」打开。所有导入先读取副本。编辑器内应用后可撤销、重做，从「另存 DXF」保存结果。

| 文件 | 可执行操作 | 边界 |
| --- | --- | --- |
| DWT | 校验 DWG 完整签名并调用本地解码器。预览可读线条，从首页新建图纸副本，已有图纸时可另存模板图形或导入图层 | 仅取可读图形与标准表。不会恢复专有模板设置、插件或未识别对象 |
| DWS | 预览图层和颜色，添加缺失层或明确确认后更新同名层。同步可用的简单线型、冻结、关闭、锁定状态 | 不运行标准检查插件，不向当前图纸添加原标准文件内的图形。同名线型冲突及复杂线型会跳过 |
| LIN | 按名称筛选、预览、单独导入定义或应用到指定图层。继承图层线型的对象立即更新 | 支持 A 对齐的数字段长。正值画线，负值留空，零表示点。含 SHX 形或文字的复杂定义会说明原因，不读取外部资源 |
| PAT | 预览和旋转图案，按图纸单位设置比例。可另存示例，或应用到圆、闭合多段线及可替换的独立 HATCH | 原始图纸需为 DXF 2000 或更新版本。保留原轮廓，生成独立填充。关联、渐变、块内及部分扩展填充不直接替换，复杂对象应先在原软件中核对 |

文本库支持 UTF-8、带字节序标记的 UTF-16 以及 GB18030，输入上限 4 MiB。每个图案最多 128 组线。过密图案可能在缩小显示时省略部分线条，图案数据仍会写入图纸。主画布按填充规则裁切孔洞。缩略图只显示部分模型空间线条。

## 可复制的最小定义

以下定义由本项目独立构造，可直接保存为 UTF-8 文本。简单线型的数据约定参考 [ezdxf 线型教程](https://ezdxf.readthedocs.io/en/stable/tutorials/linetypes.html)。

```text
*AXIS,中心线
A,8,-2,0,-2
```

[图案定义说明](https://ezdxf.readthedocs.io/en/stable/tutorials/hatch_pattern.html) 给出了 DXF 原点与偏移向量的写法。PAT 各行第五个值是相邻线的垂直行距，不能为零。第四、第五个值使用图案线的局部坐标，写入 HATCH 时换算成经旋转和缩放的世界坐标向量。

```text
*GRID,正交网格
0,0,0,0,8
90,0,0,0,8
```

## 天正代理样件与实际边界

核验使用上游 LibreDWG 0.15 源码归档的 `test/test-data/2013/gh109_1` 配对文件。上游 [DWG 样本](https://github.com/LibreDWG/libredwg/blob/master/test/test-data/2013/gh109_1.dwg) 的 Git 对象哈希为 `e104794b02b654b0b3a002c9e0bb5e786deb3650`，[DXF 样本](https://github.com/LibreDWG/libredwg/blob/master/test/test-data/2013/gh109_1.dxf) 为 `2edc805ab5a09dad65b1fbaaed4455fa196f3888`。二者与项目归档一致。[上游问题 109](https://github.com/LibreDWG/libredwg/issues/109) 说明样件来自社区投稿。未确认图纸另有独立再分发授权。复验只使用现有归档的临时解压内容，工程没有新加入样件、截图或转换出的派生图纸。不要把该样件当成可自行再分发的产品素材。

直接读取 DXF 与通过 LibreDWG 把 DWG 转为 DXF 得到相同统计。原始 ENTITIES 段有 51 条记录，包含 25 条 ACAD_PROXY_ENTITY 和 26 条其他记录，其中有 14 个尺寸标注、1 个块引用、1 个填充和 2 个视口。尺寸及块展开后，可绘制的普通图元为 135 个。另从代理缓存中提取 192 个基础图元，含 165 条直线、12 条多段线、11 个文字和 4 个圆。标准 R2000 副本按模型空间转换后，读回 327 个基础图元，未残留代理对象。填充和视口等另有记录的对象不包含在这个基础图元数量中。

| 代理类 | 原始对象 | 提取的图元 |
| --- | ---: | ---: |
| TCH_WALL | 9 | 47 |
| TCH_OPENING | 7 | 42 |
| TCH_COLUMN | 3 | 15 |
| TCH_AXIS_LABEL | 1 | 12 |
| TCH_DIMENSION2 | 2 | 20 |
| TCH_RECTSTAIR | 1 | 56 |
| TCH_BLOCK_INSERT | 2 | 0 |

代理缓存按 [LibreDWG DXF 输出](https://github.com/LibreDWG/libredwg/blob/master/src/out_dxf.c) 中可见图形段和私有数据段的边界读取，命令编号、壳体与压缩路径参照 [ezdxf 代理图形说明](https://github.com/mozman/ezdxf/blob/master/src/ezdxf/proxygraphic.py) 和[压缩数字读取规则](https://github.com/mozman/ezdxf/blob/master/src/ezdxf/tools/binarydata.py)。新识别 9 个压缩多段线命令和 3 个网格面命令。材质、部分图层样式未完全恢复，网格面只提取二维轮廓。两个 TCH_BLOCK_INSERT 没有可读的可见缓存，原格式保留源记录，兼容转换会列出未恢复项目。

[厂商公开说明](https://yun.gstarcad.com/news/1082/) 将专业对象转换为普通 DWG 图元称为天正转换。实测样本带真实 TCH 类名和 AC1027 文件头，只能证明存在天正对象和该 DWG 存储版本。未找到有明确来源、可核实为 T20 或 T30 所生成的公开对照图纸及原始专业参数真值。当前能力不能证明完整天正 T3 转换、语义等价或墙体门窗参数恢复。

## 复验

公开仓未分发上游图纸。可选的代理测试需要用户合法取得 [LibreDWG 样件](https://github.com/LibreDWG/libredwg/tree/master/test/test-data/2013) 并将 `KANTU_RESOURCE_SAMPLES` 设为含 `2013/gh109_1.dxf` 和 `2013/gh109_1.dwg` 的目录。脚本会校验文件哈希，未提供时只跳过此项。

在工程根目录运行下列命令。第一行运行纯 JavaScript 检查。第二行校验公开构建归档，在临时目录编译驱动并验证真实 DWG 负载。代理配对样件需单独提供。第三行用 Python Playwright 和 Chromium 从完整页面导入、预览、应用、撤销、下载、重开并测试无效输入。

```sh
node --test tools/qa/cad-resources.test.mjs
python3 -B tools/qa/cad-resources-native.py
python3 -B tools/qa/cad-resources.py
```

原生复验使用 Node.js、Python 3、tar、make、C/C++20 工具链和 zlib，可用 `KANTU_QA_TMP` 指定临时构建父目录。浏览器脚本接受 `--root` 和 `--proof` 指定工程根目录与已有的证据目录。模板测试将真实写出的 AC1015 DWG 字节分别交给 DWT 和 DWS 的应用分派函数，解码使用工程的实际 C++ 驱动。测试不包含厂商专有模板语义或手机系统选择器。

`KantuResources.load(file)` 校验并读取资源。`parseLibrary(bytes,kind)` 返回有效项和跳过原因。`standards(doc,source,includeExisting)` 返回合并计划，`addLine` 与 `applyPattern` 返回新文档。`KantuResources.paintPatterns` 在工作台渲染图案，`KantuDxf.applyPattern` 负责标准组码写入与重读。
