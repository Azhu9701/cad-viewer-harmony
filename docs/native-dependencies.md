# 原生依赖与 DWG 回归测试

看图的原生模块由[应用 CMake 配置](../entry/src/main/cpp/CMakeLists.txt)构建。转换源码、第三方库和版本头都在本仓。配置不读取同级仓库，也不从网络下载源码。编译鸿蒙目标仍需 DevEco 的原生 SDK。

## 来源与许可

| 组件 | 固定版本与仓内范围 | 许可和变更 |
| --- | --- | --- |
| openswx | `a749831980011f5c2d4a860e8ef84b6a6660cdba`，仅 [libopenparasolid](../third_party/openswx/libopenparasolid/) 与 [libopenswx](../third_party/openswx/libopenswx/) 的 40 个实现文件、29 个头文件 | [MIT](../third_party/openswx/LICENSE)，© 2026 openswx contributors。所选文件与原提交逐字一致。 |
| STEP 写入器 | `1bf212b39cb9b582197a7017ce5232339c4b6b50` 中的 `native/step_writer.cpp` 和 `native/step_writer.h`，现位于 [step_writer](../third_party/step_writer/) | Azhu9701 授权这两个文件按 GPL-3.0-or-later 发布。添加许可和署名，将 STEP 产品名、文件名和生成程序名改为 `Model`、`model.step`、`Kantu`。 |
| pugixml | [1.14](../third_party/pugixml/pugixml-1.14/src/) | [MIT 全文与署名](../third_party/pugixml/pugixml-1.14/readme.txt)，© 2006–2023 Arseny Kapoulkine。直接编译实现文件。 |
| GNU LibreDWG | [0.15 构建源码与校验值](../third_party/libredwg/README.md) | [GPL-3.0-or-later](../third_party/libredwg/COPYING)。[构建脚本](../third_party/libredwg/libredwg.cmake)验证本地包的 SHA-256，编译位置无关的静态库并链接到 `libcadconvert.so`。 |

openswx 的文件清单取自应用调用的符号、链接映射和编译器头文件依赖。应用的 STEP 入口调用 [ConvertPartToStep](../third_party/step_writer/step_writer.cpp)，无需 openswx 的另一套 STEP 导出实现。更新依赖或增加接口时，应同步核对源码清单、[版本头](../entry/src/main/cpp/generated/)和完整原生链接。

公开版仅打包构建所需的 GNU 源码、生成配置所需的模板和许可声明，未改动库源码。已移除上游测试图及示例数据。分发链接此库的应用时，应提供完整对应源码和构建脚本，遵守 GPL-3.0-or-later，并保留 jsmn 的 MIT 声明。

## 单独构建鸿蒙原生库

在仓库根目录执行。`OHOS_NATIVE_SDK` 指向安装的 OpenHarmony SDK 的 `native` 目录。还需 POSIX shell、GNU Make 和可用的本机编译环境。

```sh
cmake_bin="$OHOS_NATIVE_SDK/build-tools/cmake/bin"
"$cmake_bin/cmake" -S entry/src/main/cpp -B build/native-arm64 -G Ninja \
  -DCMAKE_MAKE_PROGRAM="$cmake_bin/ninja" \
  -DCMAKE_TOOLCHAIN_FILE="$OHOS_NATIVE_SDK/build/cmake/ohos.toolchain.cmake" \
  -DOHOS_ARCH=arm64-v8a -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_SHARED_LINKER_FLAGS=-Wl,--no-undefined
"$cmake_bin/cmake" --build build/native-arm64 --parallel 4
```

已用 SDK 自带的 CMake 3.28.2 链接 ARM64 共享库。产物定义 `dwg_read_file` 和 `dxf_write_file`，动态依赖中没有 LibreDWG。这个检查覆盖 N-API、项目导入和转换相关源文件的编译链接，不含应用签名、安装或设备运行。

## 在开发机验证 DWG 转换

使用 CMake 3.20 及以上、CTest、C 和 C++20 编译器、GNU Make 及 POSIX shell。在仓库根目录执行以下命令，无需安装鸿蒙 SDK。

```sh
sh tools/qa/dwg-smoke.sh
```

[测试入口](../tools/qa/dwg-smoke.sh)在临时目录中用同一份 LibreDWG 配置构建[测试程序](../tools/qa/dwg-smoke/main.cpp)与应用的 [DWG](../entry/src/main/cpp/drawing_dwg.cpp)、[DXF](../entry/src/main/cpp/drawing_dxf.cpp) 适配器。程序现场生成一个 R2000 二进制 DWG（`AC1015`），再调用 `drawing::DwgToCvm5`。退出脚本时删除本次构建和图纸。

- 直线两端为 `(-3, 4, 0)`、`(17, 9, 0)`，圆心为 `(30, 20, 0)`，半径为 `4`。测试检查 CVM5 魔数、记录数与长度、坐标有限性、直线端点、圆上各端点的半径和离散后的总周长。
- 无效 DWG 必须返回失败和非空错误，不得留下新输出或改写已有输出。输入输出同路径必须被拒绝。转换后不得残留临时 DXF。
- 在 macOS ARM64、Apple Clang 21 和 CMake 4.4.0 上实测得到 1 条直线、72 段圆周线和 1,764 字节 CVM5 数据。测试没有覆盖其他 DWG 版本、复杂图元、第三方写入器的兼容性或真机渲染。
