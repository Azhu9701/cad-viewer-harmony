# 重建或替换网页 STEP 导入器

本项目使用 Open CASCADE Technology 7.6.1。occt-import-js 0.0.23 与 OCCT 的库代码按 GNU LGPL 2.1 分发，OCCT 另附 1.0 版头文件例外。可以修改库并重新链接、替换它，也可为调试这些修改进行逆向工程。库不享有任何担保。保留各源文件的原始版权与许可声明。

源码包的顶层包含 occt-import-js 的 `LICENSE.md`、`CMakeLists.txt`、`occt-import-js/src` 和 Windows 构建脚本，`occt/` 下含 OCCT 的 `LICENSE_LGPL_21.txt`、`OCCT_LGPL_EXCEPTION.txt` 和导入器构建使用的源文件。这里保留上游源码原文，省略测试模型、示例、预编译包和网页演示。

- [occt-import-js 源码提交](https://github.com/kovacsv/occt-import-js/tree/c2148e54b456b571238d35cac037d304053d64b2)
- [OCCT 子模块源码提交](https://github.com/Open-Cascade-SAS/OCCT/tree/d2abb6d844231cb8f29be6894440874a4700e4a5)

## 编译

上游 WASM 工作流使用 Windows 2022、Node.js 18.x、Emscripten 3.1.69 和 MinGW 7.1.0。可在独立构建环境按上游 `tools/setup_emscripten_win.bat` 准备这些工具，再从解压目录运行 `tools/build_wasm_win_release.bat`。安装脚本需要联网。这里只构建库，不运行上游示例和测试。

在已启用 Emscripten 3.1.69 的 POSIX 环境，也可按相同 CMake 选项构建。需要 `cmake` 和 `make`。CMake 4 若要求指定兼容版本，可增加 `-DCMAKE_POLICY_VERSION_MINIMUM=3.6`。

```sh
emcmake cmake -S . -B build/wasm -G "Unix Makefiles" -DEMSCRIPTEN=1 -DCMAKE_BUILD_TYPE=Release
emmake make -C build/wasm
```

输出位于 `build/wasm/Release/`。修改工具链或库源码后，输出字节可能变化。替换时应同时使用同一次构建的 `occt-import-js.js` 和 `occt-import-js.wasm`。

## 替换

在应用仓库根目录运行以下命令。将 `DIST` 设为刚构建的 Release 目录，或从经校验的 npm 发行包中提取的 `package/dist`。操作会替换两份应用资源，请先保留自己的本地改动。

```sh
DIST=./build/wasm/Release
python3 - "$DIST" <<'PY'
from base64 import b64encode
from pathlib import Path
import sys

src = Path(sys.argv[1])
out = Path("entry/src/main/resources/rawfile/viewer")
js = (src / "occt-import-js.js").read_bytes()
wasm = (src / "occt-import-js.wasm").read_bytes()
if not js or not wasm.startswith(b"\0asm\x01\0\0\0"):
    raise SystemExit("Expected a matching loader and WebAssembly module")
(out / "occt-import-js.js").write_bytes(js)
(out / "occt-wasm.js").write_bytes(b'window.__OCCT_WASM_BASE64="' + b64encode(wasm) + b'";\n')
PY
```

页面按顺序读取 `occt-wasm.js` 和 `occt-import-js.js`。查看器把解码后的字节作为 `wasmBinary` 传给 `occtimportjs`。替换后按应用构建说明重新打包，用有权使用的 STEP 文件验证导入。独立的查看器 JS 构建命令不会覆盖这两个文件。
