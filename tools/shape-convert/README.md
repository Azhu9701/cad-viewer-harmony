# 离线精确几何转换

在桌面上用 Open CASCADE Technology（OCCT）读取曲面和实体，按目标扩展名写出，再从磁盘重新打开并核对几何。转换过程不使用云端服务。读写库作为可选依赖单独安装，手机安装包无需包含它。

| 格式 | 输入与输出 | 说明 |
|---|---|---|
| STEP | `.step`、`.stp` | ISO 10303-21 文本，按文档长度单位转为毫米 |
| IGES | `.iges`、`.igs` | 按文档单位读取。写出用 IGES BRep 模式 1，保留可表达的闭合实体。作者字段固定为 Kantu |
| OCCT 文本 BREP | `.brep` | 无单位时默认毫米，可显式指定。写出 V1 文本，不附三角网格或法线缓存 |
| XCAF 二进制文档 | `.xbf` | 实际 BinXCAF 读写。按文档标签读取单位，无标签时必须显式指定。输出带毫米标签 |

四种格式均可互转，也能同格式重写到新路径。手机查看器可打开生成的 STEP、IGES 和文本 BREP。XBF 请先在桌面转成这三种格式之一。

## 安装

以下命令在工程根目录执行。建议使用 CPython 3.12 和独立的虚拟环境。示例使用 POSIX shell，Windows 对应的 Python 路径为 `Scripts/python.exe`。请选用有匹配 wheel 的系统和架构。

```sh
TOOLS=tools/shape-convert
WORK=$(mktemp -d)
python3.12 -m venv "$WORK/venv"
PY="$WORK/venv/bin/python"
"$PY" -m pip download --only-binary=:all: --dest "$WORK/wheels" -r "$TOOLS/requirements.txt"
"$PY" -m pip install --no-index --only-binary=:all: --find-links "$WORK/wheels" -r "$TOOLS/requirements.txt"
```

只有下载依赖时需要联网。要在无网络设备使用，可提前在相同操作系统、架构和 Python ABI 上下载 wheel，核对发行方公布的 SHA-256，然后把 wheel 目录带到目标设备执行最后一行。不要在同一环境混装带 VTK 和无 VTK 的 OCP 绑定。

## 用自己的文件转换

```sh
"$PY" -B "$TOOLS/convert.py" part.step part.iges
"$PY" -B "$TOOLS/convert.py" part.iges part.xbf
"$PY" -B "$TOOLS/convert.py" part.xbf part.brep
"$PY" -B "$TOOLS/convert.py" part.brep roundtrip.stp --input-unit mm
```

- `--input-unit` 可取 `mm`、`cm`、`m`、`in`。仅用于 BREP 或 XBF。XBF 已有标签时若指定不同单位，命令拒绝执行。
- 目标目录须存在，且支持同卷硬链接。模型和追加 `.json` 后缀的报告都不得已存在，包含悬空符号链接。例如 `part.iges` 的报告是 `part.iges.json`。先在目标目录内临时写入，读回校验通过后才创建两份文件。
- 成功返回 0。处理失败返回 1，参数有误或缺少可选绑定返回 2。OCCT 可能向终端打印统计信息。自动化读取报告中的 `source`、`output`、`before`、`readback`、`warnings` 和 `verified` 即可。
- 校验包含 OCCT 拓扑有效性、实体数、包围盒、面积中心、整体表面积和各个实体的体积。坐标绝对容差为 0.0001 mm，面积及每个实体体积的相对容差为 0.00001。开口曲面可以转换，报告不为其虚构实体体积。多实体体积按件相加，不扣交叠。

## 能保留什么

操作对象是边界表示几何。只含三角网格的文件、孤立点线、无有效曲面的面和未完整传入的根形状会被拒绝。若原件本身是以大量平面构成的近似实体，转换无法恢复原来的解析曲面。几何核验只比较所列指标，不保证拓扑编号、曲面拆分或制造语义相同。

程序会合并多个自由形状到复合体，写出新的几何文档。原装配树、产品名称、颜色、材料、纹理、PMI、历史、约束、配置和外部链接可能丢失。请保留原件。浏览器只能显示经查看器离散化后的模型，不能据显示网格推断手机具备精确几何再导出能力。

## 离线复验

```sh
"$PY" -B "$TOOLS/test_convert.py" -v
"$PY" -B "$TOOLS/test_convert.py" --samples "$WORK/samples"
```

第一行独立构造 40 × 25 × 10 mm 的板，沿厚度打半径 4 mm 的偏心通孔。以 6 个平面、1 个圆柱面和 `10000 − 160π` mm³ 的体积核对 16 种输入输出组合。另测厘米 STEP、英寸 IGES 与 BREP、米制和无单位 XBF、多根 XBF、仅有曲面的模型、错误回读、文件损坏及拒绝覆盖。第二行要求新目录。它在独立进程分别生成四种输出，再从新进程打开 XBF 并写出 `via-xbf.stp`。

如已有项目浏览器测试环境（Playwright、Chromium、Pillow），用该解释器另跑应用入口检查。命令通过 `--python` 指定内核环境，两个解释器可分开。

```sh
python3 -B "$TOOLS/verify_viewer.py" --python "$PY"
```

测试复用 [CAD 导入检查](../qa/cad-import.py)，将浏览器请求限定到随工程提供的资源。从真实查看器页面调用 `KantuStudio.openFile`，读回 STEP、IGES、BREP 和 XBF 转出的 STP 四份结果，检查文件身份、毫米尺寸、三角面绘制、像素差异和页面错误。测试使用临时生成的几何，不需要用户模型、账号或实物设备。

## 许可

本目录脚本采用 GPL-3.0-or-later。可选绑定 [cadquery-ocp-novtk 8.0.1.1.0](https://pypi.org/project/cadquery-ocp-novtk/8.0.1.1.0/) 与 [cadquery-ocp-proxy 8.0.1.1.0](https://pypi.org/project/cadquery-ocp-proxy/8.0.1.1.0/) 标注 Apache-2.0。底层内核适用 [Open CASCADE 的许可说明](https://dev.opencascade.org/resources/licensing)及 [OCCT 附加例外](https://raw.githubusercontent.com/Open-Cascade-SAS/OCCT/master/OCCT_LGPL_EXCEPTION.txt)，即 LGPL 2.1 加该例外。仓库不附带内核、wheel、已生成模型或二进制缓存。若另行分发二进制包，需核对对应发行版本与所含第三方组件的声明、许可、源代码及可替换性要求。
