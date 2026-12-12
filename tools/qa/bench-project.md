# 本地工程联查与版本比较

从仓库自带的公开演示模型和五本合成清单生成 `KTProject`。全程使用本地文件，无需其他工程、账号或服务。

## 从仓库根目录复跑

生成样件只需要 Python 3.9 或更高版本的标准库。浏览器回归需要 Python Playwright 及其 Chromium。首次准备环境可在独立虚拟环境中运行 `python3 -m pip install playwright` 和 `python3 -m playwright install chromium`。依赖就绪后，以下命令可离线执行。请使用普通 Python 模式，`-O` 会关闭断言。

```sh
set -e
OUT="$(mktemp -d)"
python3 tools/qa/fixture-project.py "$OUT"
PROJECT="$OUT/KTProject"
python3 tools/qa/bench-project.py . "$PROJECT" --rounds 5 --expect cache --output "$OUT/results.json"
python3 tools/qa/project-lookup.py . "$PROJECT" --screens "$OUT/lookup"
python3 tools/qa/project-bindings.py . "$PROJECT"
python3 tools/qa/version-diff.py --samples "$PROJECT" --screens "$OUT/versions" --cases "$OUT/cases"
```

[生成器](fixture-project.py)会写出工程目录、`KTProject.zip` 和逐文件摘要 `KTProject.sha256.json`，逐项核对压缩包与目录并拒绝覆盖已有样件。同一组输入和压缩库下，换一个输出目录生成应得到相同的 ZIP 和摘要。浏览器脚本读取解压后的目录。单独运行 `python3 tools/qa/version-diff.py` 时，脚本会在临时目录自动生成工程。

## 工程里有什么

| 内容 | 文件数 | 用途 |
| --- | ---: | --- |
| [KT-01 关节树](../demo/model/kt01.urdf)及其本地 STL | 25 | 保留 24 个网格的相对引用，用真实零件做反查和网格比较 |
| [KT101 关节检具和 KT102 导向销](../demo/drawings.md)的 STEP、PDF 及副本 | 7 | 两个独立教学样件，各有一份模型和图纸。另有 KT101 同名模型与图纸副本、KT102 异名图纸副本 |
| 合成 XLSX | 5 | 一张跨样件索引、两本辅助清单和两本受控变更清单，覆盖共享字符串与内联字符串 |

共 37 份文件。KT101 和 KT102 都独立于 KT-01，索引中的 `QA` 编号只为测试构造。清单不代表实际物料用量。两个路径下的 KT101 同名文件分别逐字节相同，用来验证是否保留所有路径。

## 结果怎么核对

[联查基准](bench-project.py)每轮新建浏览器上下文，依次查询下列六个编号两遍。每次核对 `05_清单/Parts.xlsx` 的文件路径、`Sheet1` 工作表、B 列、目标行、完整编号和高亮单元格可见性。

| 编号 | KT006 | KT007 | KT008 | KT009 | KT101 | KT102 |
| --- | --- | --- | --- | --- | --- | --- |
| 单元格 | B7 | B8 | B9 | B10 | B21 | B32 |

提交前读取计数应为零。首查取表 5 次、解压 5 次、解析 XML 18 次，此后 11 次查询应全部复用缓存。查看 `results.json` 中的 `summary` 和 `measurements` 可核对直达行数、操作序列、计数和本次耗时。对比两份兼容源码时可加 `--baseline` 并传入另一份源码根目录，脚本会轮换先后顺序，两个版本共用同一个样件。

- [目录反查](project-lookup.py)从 `KT007.stl` 和 `KT101_关节检具.step` 返回 B8 和 B21。`QA201_01` 有三个清单候选，`QA201_02` 只命中 B31，`QA201_0` 不应命中。另测五组触屏尺寸与字号、表格读取失败重试、跨工程切换、富文本重复编号和只浏览文件时的读取计数。
- [实例绑定](project-bindings.py)保留两条 KT101 图纸路径。把 KT102 的一个实例手动绑定到 `04_待绑定/复查副本.pdf`，重载后应保持，其他实例和工程应隔离。解除绑定后恢复同编号图纸，损坏的绑定记录应原样保留。装配实例名和原生工程图目录条目只在浏览器内模拟，预览回调只记录所选路径。生成器不会写出 SLDASM、SLDPRT 或 SLDDRW 文件。
- [版本比较](version-diff.py)从 `BOM-A.xlsx` 到 `BOM-B.xlsx`，`QA201_01` 数量由 1 变 3，`QA202_01` 不变，移除 `QA203_01`，新增 `QA204_01`。交换版本后应反向变化。
- 版本比较通过内置 OCCT 读取 KT101 和 KT102 的 STEP，并通过 STL 解析器读取 KT006 和 KT004。这两组各自比较不同零件，不代表历史改版。`--cases` 另存 KT006 原件及缺口、补面、凹陷、低于容差、面重排和原样复制对照。51,048 面的界面响应测试在内存中平移排列九份 KT004，再逆序排列全部三角面。

## 测量边界

桌面 Chromium 运行仓库中的页面和脚本，浏览器内存模拟已导入的工程目录、文件传输和原生接口。计时从查询提交开始，分别记录匹配完成、结果写入页面、原表行写入和单元格可见时间。可见性检查等待两个动画帧再做点击命中测试。首页到首次可见另计。

回归不覆盖设备上的目录或 ZIP 导入、真实读盘、输入法、系统文件选择器、原生装配解析及图纸预览，也不能据此推算真机速度。
