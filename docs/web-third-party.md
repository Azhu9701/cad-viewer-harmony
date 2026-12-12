# 网页查看器构建与第三方许可

网页查看器使用 **Open CASCADE Technology 7.6.1** 读取 CAD 模型。应用自有代码由 Azhu9701 按 GPL-3.0-or-later 提供。第三方组件保留各自的版权、许可证和例外条款。分发应用时应一并提供本文引用的许可与通知。分发含导入器的程序时，还应在相同下载渠道提供与二进制相对应、可修改和重新构建的源码。

## 0.1.51 模型交换与本机工具

[扩展读取器源码](../tools/web-viewer/extended-mesh.js)与[构建脚本](../tools/web-viewer/build.mjs)使用相同锁文件中的 Three.js r170 和随附 MIT 许可。`npm --prefix tools/web-viewer run build` 还会生成 `linked/studio/extended-mesh.js`，`run check` 会比较全部三份产物。构建时为 FBX 加载器保留上轴、方向和单位信息，修正 ASCII 数值向量空格解析。依赖的原文件保持不变。

- VRML 加载器包含 Chevrotain 9.0.1，遵循 [Apache License 2.0](../entry/src/main/resources/rawfile/viewer/linked/studio/Chevrotain.LICENSE)。
- 压缩包和模型读取使用 fflate，见 [MIT 许可](../entry/src/main/resources/rawfile/viewer/linked/fflate.LICENSE)。
- [IFC 与 3DM](../tools/cad-exchange/README.md)、[旧办公文件](kantu-office.md)和[压缩包](kantu-library.md)在用户电脑上运行。仓库只提供脚本和依赖说明，使用者按说明自行安装所需库。

## 0.1.50 新增组件

- `linked/studio/mesh-kit.js` 与查看器共用锁定的 Three.js 及 MIT 许可。`npm --prefix tools/web-viewer run build` 使用 `mesh-kit.js` 源码重新生成，`run check` 同时验证两份产物。
- `linked/studio/plot-vendor/` 的 PDF.js 6.5.438 和 Adobe CMap 均带许可。见[许可证与确定性重建](kantu-plot.md)。
- [自部署协作服务](../services/kantu-sync/README.md) 的自有代码遵循仓库根许可，用户数据存放在部署者指定目录。

## 重建网页查看器

在仓库根目录运行以下命令。验证时使用 Node.js 26.14.0 和 npm 11.21.3。首次安装需要从公共 npm 仓库获取[锁文件](../tools/web-viewer/package-lock.json)指定的依赖。保留平台可选依赖，让 esbuild 使用匹配的本机程序。

```sh
npm --prefix tools/web-viewer ci --ignore-scripts
npm --prefix tools/web-viewer run check
```

修改[可编辑入口](../tools/web-viewer/viewer.js)后运行下列命令。构建会重写[查看器脚本](../entry/src/main/resources/rawfile/viewer/viewer.js)、网格交换脚本和扩展读取器。`check` 在内存中打包并按字节比较，差异会导致非零退出，不会覆盖文件。

```sh
npm --prefix tools/web-viewer run build
npm --prefix tools/web-viewer run check
```

入口保留了鸿蒙 WebView 的原生调用接口、视角同步、测量、装配和 URDF 功能。网页示例按钮的回退资源为 `assets/review/r19.step`，显示名为 `KT101.step`。

[构建脚本](../tools/web-viewer/build.mjs)用 esbuild 0.24.2 生成浏览器脚本。Three.js 和 OrbitControls 同取自 [three 0.170.0](https://www.npmjs.com/package/three/v/0.170.0)，按 [MIT 许可](../third_party/web/three.LICENSE)使用。esbuild 属于构建工具。

## 导入器源码和替换方式

| 组件 | 版本与源码 | 随附声明 |
| --- | --- | --- |
| occt-import-js | [0.0.23，提交 c2148e54b456](https://github.com/kovacsv/occt-import-js/tree/c2148e54b456b571238d35cac037d304053d64b2) | [GNU LGPL 2.1](../third_party/web/occt-import-js.LICENSE) |
| Open CASCADE Technology | [7.6.1，子模块提交 d2abb6d84423](https://github.com/Open-Cascade-SAS/OCCT/tree/d2abb6d844231cb8f29be6894440874a4700e4a5) | [GNU LGPL 2.1](../third_party/web/OCCT.LICENSE)、[头文件例外 1.0](../third_party/web/OCCT-LGPL-exception.txt)、[其他版权声明](../third_party/web/OCCT-additional-notices.txt) |
| Emscripten 运行库 | 上游构建脚本指定 [3.1.69](https://github.com/emscripten-core/emscripten/tree/3.1.69) | [Emscripten](../third_party/web/Emscripten.LICENSE)、[musl](../third_party/web/musl.COPYRIGHT)、[libc++](../third_party/web/libcxx.LICENSE)、[libc++abi](../third_party/web/libcxxabi.LICENSE) |

OCCT 的例外限于指定的头文件材料。库本身仍适用各自的 LGPL 条款。允许为自用修改库、重新链接和替换库，也允许为调试这些修改进行逆向工程。以上库均不提供担保。详见[编译、重新链接和替换说明](../third_party/web/occt-build.md)。

### 准备对应源码包

仓库已包含 [OCCT 与导入器对应源码](../third_party/web/occt-sources.tar.gz)，SHA-256 为 `70eb7761f20b1ac7f75e7c3c9b0f878319b6502f78370786cab2477241e027e3`。使用随包源码无需重新下载。以下步骤用于复核和重新打包。

在仓库根目录执行以下命令，需 Python 3、curl 和一个新的临时目录。两份上游归档固定到完整提交。若上游重新压缩导致 SHA-256 不匹配，应复核内容与来源后再更新校验值。

```sh
work=$(mktemp -d)
curl -fL --output "$work/importer.tar.gz" https://codeload.github.com/kovacsv/occt-import-js/tar.gz/c2148e54b456b571238d35cac037d304053d64b2
curl -fL --output "$work/occt.tar.gz" https://codeload.github.com/Open-Cascade-SAS/OCCT/tar.gz/d2abb6d844231cb8f29be6894440874a4700e4a5
python3 third_party/web/pack-occt-source.py "$work/importer.tar.gz" "$work/occt.tar.gz" "$work/occt-sources.tar.gz"
```

[源码打包脚本](../third_party/web/pack-occt-source.py)先校验两份归档，再按上游 CMake 的 WASM 目标筛选编译所需的源码、头文件、构建脚本和授权文件。生成的 `occt-sources.tar.gz` 可随应用提供，包含 Windows 和 POSIX 编译说明。若修改库或构建参数，需同步提供实际修改后的源码与构建方式。保留每个发行版的对应源码包，上游链接仅供溯源。

### 核对原始发行文件

使用 [occt-import-js 0.0.23 的 npm 发行包](https://registry.npmjs.org/occt-import-js/-/occt-import-js-0.0.23.tgz)。以下命令校验 npm 公布的 SHA-512，仅提取 JavaScript 和 WASM，不需要运行包内脚本。

```sh
work=$(mktemp -d)
curl -fL --output "$work/importer.tgz" https://registry.npmjs.org/occt-import-js/-/occt-import-js-0.0.23.tgz
expected="RFfYQXYFX5C1mB1Aywm0ShcUKzXOr/VzTnlzhBSDJOR6YCAPt1HYCzeXWg1vwwjn/cUxwqRNhhtf1dlewoZYCQ=="
test "$(openssl dgst -sha512 -binary "$work/importer.tgz" | openssl base64 -A)" = "$expected" &&
  tar -xzf "$work/importer.tgz" -C "$work" package/dist/occt-import-js.js package/dist/occt-import-js.wasm
```

发行包中的 JS 与应用资源相同。WASM 在应用内以 Base64 写入 `window.__OCCT_WASM_BASE64`，解码后保持上游原始字节。对照值使用 SHA-256。

| 文件 | SHA-256 |
| --- | --- |
| [occt-import-js.js](../entry/src/main/resources/rawfile/viewer/occt-import-js.js) | `3fb44ce11d00611f9b3f3c5775d520ebab48930c1f08279b7b1316f05f0d3379` |
| 原始 `occt-import-js.wasm` | `33391fc9d94ea5c869a6718488bf0a9a464222bac9bdc764dfe1690cef281952` |
| [occt-wasm.js](../entry/src/main/resources/rawfile/viewer/occt-wasm.js) | `871fe5b7e68a226d2be8668447ec7bd39d401dbe28bc0346267d806ddea37cc2` |

## 审图界面和本地代理

[审图工具的锁文件](../tools/review-harness/package-lock.json)记录版本、下载地址和完整性摘要。按[构建脚本](../tools/review-harness/build.mjs)生成的浏览器脚本中，以下包有实际代码输出。

| 产物 | 包和版本 | 许可与版权 |
| --- | --- | --- |
| [OpenUI 界面](../entry/src/main/resources/rawfile/viewer/assets/review/openui.bundle.js) | `react` 19.3.1、`react-dom` 19.3.1、`scheduler` 0.28.0 | [MIT，Meta Platforms, Inc. and affiliates](../third_party/web/React.LICENSE) |
| OpenUI 界面 | `@openuidev/lang-core` 1.3.0、`@openuidev/react-lang` 1.3.0、`@openuidev/observability` 0.0.4 | [MIT，Thesys Inc.](../third_party/web/OpenUI.LICENSE) |
| OpenUI 界面 | `zod` 4.6.7 | [MIT，Colin McDonnell](../third_party/web/Zod.LICENSE) |
| [Pi 代理](../entry/src/main/resources/rawfile/viewer/linked/review/pi.bundle.js) | `@mariozechner/pi-agent-core` 0.60.0、`@mariozechner/pi-ai` 0.60.0 | [MIT，Mario Zechner](../entry/src/main/resources/rawfile/viewer/linked/review/Pi.LICENSE) |

Pi 适配器替换了部分入口，最终脚本仍包含 pi-ai 的事件流实现。两包的 [共同源码提交](https://github.com/badlogic/pi-mono/tree/b0026866bf3459e06afb244f8b4334bc3782f7b0) 使用同一份 MIT 许可。OpenUI CLI 0.6.4 用于生成[审图提示词](../entry/src/main/resources/rawfile/viewer/linked/review/review-ui.prompt)。CLI 与 esbuild 0.28.2 只用于构建。

如需单独重建审图资源，建议在干净副本执行。CLI 还会生成 `review-ui.spec.json`，供构建时检查。

```sh
npm --prefix tools/review-harness ci --ignore-scripts
npm --prefix tools/review-harness run build
```

## 图标和文档预览

保留 Tabler Icons 的 [MIT 许可与 Paweł Kuna 署名](../third_party/web/Tabler.LICENSE)。仓库未锁定独立的图标包版本，许可原文来自[上游固定快照](https://github.com/tabler/tabler-icons/blob/aaef5f4c3d6a7ce3317b60118980e1ce2f78ee02/LICENSE)。

| 组件 | 用途和源文件 | 许可与说明 |
| --- | --- | --- |
| fflate 0.8.2 | 离线 ZIP 解包，取自 `umd/index.js` | [MIT，Arjun Barrett](../entry/src/main/resources/rawfile/viewer/linked/fflate.LICENSE) |
| UTIF 3.1.0 | TIFF 预览，已对 LZW 和 CCITT Group 4 分段解码增加边界限制，变更说明见[脚本文件头](../entry/src/main/resources/rawfile/viewer/linked/vendor/UTIF.js) | [MIT，Photopea](../entry/src/main/resources/rawfile/viewer/linked/vendor/UTIF.LICENSE) |
| pako 1.0.11 | Inflate 解压，取自 `dist/pako_inflate.min.js` | [MIT，Vitaly Puzrin 和 Andrei Tuputcyn](../entry/src/main/resources/rawfile/viewer/linked/vendor/pako.LICENSE)，另见 zlib 声明 |
| docx-preview 0.3.7 | Word 文档预览，取自 `dist/docx-preview.min.js` | [Apache-2.0，Volodymyr Baydalka](../entry/src/main/resources/rawfile/viewer/linked/vendor/docx-preview.LICENSE) |
| JSZip 3.10.1 | 解包 Office 文档，取自 `dist/jszip.min.js` | [双许可原文](../entry/src/main/resources/rawfile/viewer/linked/vendor/jszip.LICENSE)，本项目选用 MIT |

JSZip 浏览器包还含 pako、lie、immediate 和 setImmediate。[依赖声明](../third_party/web/JSZip-dependencies.txt)保留了 zlib 和三个异步处理组件的版权与许可。UTIF 的 JPEG 解码段标注了 `PDFJS.JpegImage`。另附 [Mozilla Foundation 的 Apache-2.0 声明](../third_party/web/PDFjs-JPEG.LICENSE)，参照 [PDF.js 的 JPEG 解码源码](https://github.com/mozilla/pdf.js/blob/v2.0.943/src/core/jpg.js)。该引用仅用于核对署名，UTIF 未标明所用 PDF.js 的精确版本。
