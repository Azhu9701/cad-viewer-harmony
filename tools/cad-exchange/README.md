# IFC 与 Rhino 3DM 离线转换

在电脑上把本地 IFC2X3、IFC4 或 3DM 文件转换为分件 GLB。另生成一份同名 JSON 清单，记录原文件名和 SHA-256、长度单位、部件属性、变换、跳过的对象和原因。转换器不启动服务，不上传图纸。把 GLB 交给看图应用，在「工具 → 模型与文件交换 → 打开三维文件」中选择该文件。

## 安装和运行

使用 Python 3.12。在工具目录运行以下命令。安装时需要对应操作系统和 Python 的预编译依赖包。转换时无需联网。

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install --only-binary=:all: -r requirements.txt
.venv/bin/python convert.py /path/to/building.ifc /path/to/building.glb
.venv/bin/python convert.py /path/to/fixture.3dm /path/to/fixture.glb
```

Windows 可用 `py -3.12 -m venv .venv` 创建环境，再用 `.venv\Scripts\python.exe` 替换 `.venv/bin/python`。只处理一种输入时，可以只安装依赖清单里对应的 `ifcopenshell` 或 `rhino3dm`。版本未经匹配的平台需先确认有可用的官方安装包。

要在隔离设备安装，可用同操作系统、同架构和同 Python 版本的联网电脑先准备依赖。将 `wheels` 目录和工具源码复制到目标电脑，在目标虚拟环境中执行第二行。

```sh
python -m pip download --only-binary=:all: -r requirements.txt -d wheels
python -m pip install --no-index --find-links wheels -r requirements.txt
```

输出目录必须已存在，且支持硬链接。程序不会覆盖已有的 GLB、同名 JSON 或符号链接。若发现未支持实体，默认输出可读网格并在清单中逐项说明。需要任何跳过都中止时，加 `--strict`。无几何的场地、未网格化的曲面和有意忽略的开口也会触发严格模式。所有实体均无法转换时不生成文件。正常完成返回 0，读取或写入失败返回 1，缺少依赖或命令参数有误返回 2。

## 如何核对输出

- GLB 采用米，按 glTF 的右手 Y 向上坐标写入，原模型的 `(x, y, z)` 映射为 `(x, z, -y)`。每个分件独立保留名称，通过节点平移保存大坐标中心，顶点只保存相对坐标。应用打开后按毫米显示。
- `parts[].bounds_m` 使用原模型坐标方向，单位为米。`node` 是 GLB 节点序号。原始属性保留在节点 `extras` 和 JSON 中，查看器不一定展示所有扩展字段。原始属性中可能含作者或项目资料，对外分享前应核对。
- IFC 按项目长度单位读取，使用 IfcOpenShell 的世界坐标网格，包含构件局部坐标及父级定位。保留 GlobalId、STEP 编号、类型、名称、可获取的属性集和定位矩阵。定位矩阵沿用源文件单位。开口由主体几何扣除，不额外生成实体。地图投影和 `IfcMapConversion` 不应用。材质、二维图纸、参数化约束和 IFC 关系不能从 GLB 还原。
- 3DM 从模型设置读取长度单位，递归展开本地块实例并校正镜像三角面方向。保留对象 ID、实例路径、图层、对象和几何用户字符串，按图层色近似显示。支持三角形及四边形网格，也能使用包含完整渲染网格缓存的 Brep 和挤出体。无缓存的曲面、裸 NURBS、SubD、曲线、点、注释、外部参照及隐藏对象会列出跳过原因。程序不自动访问外链。
- 来源缺少长度单位、3DM 采用自定义单位、文件损坏或模型没有有效三角面时，程序明确报错。读写过程使用内存，超大模型建议先拆分。转换结果用于看图和核对，保留原件以便后续编辑。

## 生成可再分发样件和运行检查

```sh
.venv/bin/python examples.py sample-data
.venv/bin/python convert.py sample-data/station-2x3.ifc sample-data/station-2x3.glb
.venv/bin/python convert.py sample-data/station-4.ifc sample-data/station-4.glb
.venv/bin/python convert.py sample-data/assembly.3dm sample-data/assembly.glb
.venv/bin/python test_exchange.py
```

两版 IFC 分别使用毫米和米，表达同一组带旋转、父子定位及属性的构件。3DM 以厘米建模，含旋转和镜像实例、用户字符串及一个没有渲染网格的平面。每份样件应导出两个分件，每件 12 个三角面，尺寸为 1000 × 400 × 250 毫米，有向体积 0.1 立方米。两版 IFC 的构件中心距均为 1500 毫米。

验证完整看图入口时，另在虚拟环境安装 Playwright 和 Chromium。下列浏览器测试需要工程中的完整 `viewer` 资源，自动生成样件并通过实际页面的浏览器文件选择器导入。可选的 `--root` 指向工程根，`--screenshots` 指向已存在的截图目录。

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium
.venv/bin/python test_viewer.py
```

直接依赖、样件和脚本的许可说明见 [LICENSE.md](LICENSE.md)。
