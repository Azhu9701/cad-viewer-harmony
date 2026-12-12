# 许可与可选依赖

本目录中的转换器和验证脚本按项目的 [GNU GPL 3.0 或更新版本](https://www.gnu.org/licenses/gpl-3.0.html) 提供。`examples.py` 是独立编写的样件生成器，该文件及其生成的合成几何和虚构属性按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，可用于公开回归测试。用户导入或转换的图纸仍受其原有授权约束。

| 依赖 | 已验证版本 | 用途 | 发行许可 |
| --- | --- | --- | --- |
| [IfcOpenShell](https://pypi.org/project/ifcopenshell/) | 0.9.0.post1 | 读取 IFC 实体、属性、世界坐标及三角网格 | LGPL-3.0-or-later |
| [rhino3dm](https://pypi.org/project/rhino3dm/) | 9.2.0 | 读取和生成 Rhino 3DM，包括几何、属性与实例 | MIT |
| [Playwright](https://playwright.dev/python/) | 1.64.1 | 可选浏览器验证，不参与转换 | Apache-2.0 |

版本及许可依据所测 Python 发行包的元数据。库由使用方在本机单独安装。本目录没有附带库二进制文件、浏览器、商业 CAD 运行库或厂商样件。如果分发自行制作的依赖包、运行库或浏览器，还需遵守对应发行包及其传递依赖的许可、通知和源码提供要求。
