# 看图 · 鸿蒙原生版（cad-viewer-harmony）

SolidWorks 零件在手机本地转成 STEP 并显示的鸿蒙原生应用。转换全部在本机完成，不联网、不上传。

## 架构

- **界面与渲染**：ArkUI 一个页面 `entry/src/main/ets/pages/Index.ets`，内嵌 ArkWeb 加载 `rawfile/viewer/index.html`（three.js + OrbitControls），模型由本地 HTTP 端点喂给页面。
- **转换内核**：`entry/src/main/cpp` 编出 `libcadconvert.so`（NAPI），源码直接引用仓库 `../cad-viewer/native/step_writer.cpp`，链接 `../openswx` 的三个静态库与内置 pugixml。
  - `convertToStep(in, out)`：精确曲面 STEP（AP214），曲面为平面/圆柱/圆锥/球/圆环/NURBS 与重建过渡面，边为折线。
  - `convertToMesh(in, out)`：紧凑三角网格（magic `CVM1`，uint32 三角数，随后 float32 xyz，单位毫米），用于秒级显示。
- **MCP 服务端**：`entry/src/main/ets/mcp/McpServer.ets`，TCP + 极简 HTTP + JSON-RPC，端口 18080。工具：
  - `viewer_status` 当前文件与网格数
  - `viewer_open` 打开沙箱内文件并渲染
  - `viewer_set_view` 前/顶/右/等轴
  - `viewer_reset_view` 复位全景
  - `viewer_wireframe` 线框切换
  - `viewer_section` 剖切开关（可传 `offset` 平移切面）
  - `viewer_measure` 两点距离，返回毫米
  - `viewer_screenshot` 视口截图（base64 JPEG）
  - `viewer_selftest` 用内置示例连杆样例跑端到端自检

实测（Mac 基准，示例连杆 3282 个面）：STEP 导出约 2 秒产出 27 MB；显示网格生成 0.84 秒、135,317 个三角面；STEP 路径首次解析需 191 秒，网格路径加载为亚秒级。

## 构建

```bash
export DEVECO_SDK_HOME=/Applications/DevEco-Studio.app/Contents/sdk
export JAVA_HOME=/opt/homebrew/opt/openjdk@17        # 资源打包需要 Java
export PATH=$JAVA_HOME/bin:/Applications/DevEco-Studio.app/Contents/tools/node/bin:/Applications/DevEco-Studio.app/Contents/tools/ohpm/bin:/Applications/DevEco-Studio.app/Contents/tools/hvigor/bin:$PATH
hvigorw --mode module -p module=entry@default -p product=default assembleHap --no-daemon
```

产物：`entry/build/default/outputs/default/entry-default-signed.hap`。

安装与运行（手机走 HDC 协议，不是 adb）：

```bash
HDC=/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony/toolchains/hdc
$HDC" install -r entry/build/default/outputs/default/entry-default-signed.hap
$HDC" shell aa start -a EntryAbility -b local.cadviewer.harmony
$HDC" fport tcp:18080 tcp:18080     # 把 MCP 端点转发到本机
```

## 签名

调试签名与包名绑定，材料在 `~/.ohos/config/default_cad-viewer-harmony_*.{cer,p7b,p12}`。首次生成需要在 DevEco Studio 里登录华为账号后 File → Project Structure → Signing Configs → 勾选自动生成；命令行无法替代这一步。

## 视图资源

`rawfile/viewer/` 由 `../cad-viewer/tools/bundle-harmony.mjs` 生成（esbuild 打包 viewer.js、内嵌 wasm base64、生成示例数据），不要手改。

## 已知问题

- STEP 路径首开很慢：27 兆文本交给 OCCT WASM 解析约 191 秒（安卓同样如此）。网格路径把它降到亚秒级，但个别面仍有阶梯边/瑕疵。
- 网格三角化：单环面走参数域耳切+细分；带孔面先做可见性桥接再耳切；桥接自交或针状三角形过多时回退网格路径。
- 文件选择器的「完成」按钮不响应 uitest 注入事件，自动化只能走到选中文件那一步，最后一步需要人工点。

## 工具链踩坑

- 鸿蒙 libc++ 没有浮点 `std::from_chars`，openswx 的 `xml_readers.cc` 里加了 `__OHOS__` 分支用 `strtod`。
- `libopenswstep/src` 里也有一个 `step_writer.h`，CMake 包含路径必须把自己的 `native/` 放最前。
- 生成头 `openswstep|openswx|openparasolid/version.h` 由 CMake configure_file 产生，鸿蒙侧直接复用 Mac 构建目录里的副本，放在 `cpp/generated/`。
- NAPI 的 `napi_module` 必须用指定初始化器（`nm_version/nm_register_func/nm_modname/...`），字段顺序与常见示例不同。
- ArcTS 严格模式：不允许无类型对象字面量、隐式 any；接口声明 + `JSON.parse(...) as T` 是最省事的写法。
- TCP 服务端监听需要 `ohos.permission.INTERNET`，否则 `Permission denied`；socket 收到的是 ArrayBuffer，需 `util.TextDecoder` 解码。
- ArkWeb 自定义端点必须带 `Access-Control-Allow-Origin`，且 `setResponseHeader` 要 `Array<Header>`。

## 本地质检

`../cad-viewer/tools/meshqa/` 用无头 Chrome 直接渲染 `CVM1` 网格文件出图，无需真机：

```bash
cd ../cad-viewer && npx esbuild tools/meshqa/app.js --bundle --format=iife --outfile=tools/meshqa/bundle.js
cd tools/meshqa && python3 -m http.server 8931 &
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu \
  --enable-unsafe-swiftshader --window-size=1200,900 --screenshot=/tmp/render.png \
  --virtual-time-budget=20000 http://127.0.0.1:8931/index.html
```