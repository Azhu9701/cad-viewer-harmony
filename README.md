# 看图 · HarmonyOS

看图是一款在鸿蒙设备上查看机械模型、图纸和工程清单的应用。可以从 3D 模型选中零件，打开关联图纸，再从表格中的编号反查装配位置。展开折叠屏后，模型和图纸可以并排查看。

## 0.1.51 更新

从首页的「绘图」进入多图切换、图层与 CAD 资源库，从「工具」进入三维分析、本机资料库和装配技术说明。团队审图可以连接自己部署的协作服务。

- [操作入口、验证方法和已知限制](docs/kantu-0.1.51.md)
- [六款产品的逐项对照与证据](docs/cad-feature-parity-0.1.51.csv)
- [天正代理缓存、模板、线型与填充的读写范围](docs/kantu-cad-resources.md)
- [可选的 STEP、IGES、BREP 和 XBF 桌面互转](tools/shape-convert/README.md)

## 新增绘图与协作

首页的绘图、转换和协作入口支持本地读写图纸、测量标注、图元编辑、图纸对比、PDF 出图和团队同步。在三维模型中打开“工具”可分析物性和装配、读制造标注、导出可离线旋转的网页。

- [使用说明、格式边界与验证步骤](docs/kantu-studio.md)
- [0.1.50 原始权益对照](docs/cad-feature-comparison.md)
- [部署自己的协作服务](services/kantu-sync/README.md)

本地查看和转换不要求协作账号。团队文件由部署者管理。涉及联网的操作请确认地址、权限和传输范围。

## 从内置样件开始

1. 在首页打开 **小衡 KT-01 → 整机装配**。先选中右臂支座 KT006，切换到清单，点左小腿 KT021。模型会定位到左小腿，切回图纸可查看对应的网格投影图。手机上点零件名称打开资料。
2. 在 **小衡工程资料** 打开机器人描述文件，转动关节或播放姿态。55 份资料包括 24 个连杆的 STL、24 份教学投影图、整机清单、URDF、教学板压缩包和两件独立审图样件的 STEP 与 PDF。
3. 在 **审图** 中核对 KT101 和 KT102。KT101 图纸要求 R19 ±0.05 mm，实体半径 18.70 mm，低于下限 0.25 mm。KT102 有两段同轴的 Ø8 外圆，单靠端视图无法选定其中一段，需人工复核。

小衡是原创教学模型。网格投影图的外形尺寸来自三角网格估算，不作为制造依据。两件检具是独立的审图练习，未关联到机器人上的任何连杆。详见[机器人模型](tools/demo/README.md)、[检具证据](tools/demo/drawings.md)和[复现步骤](tools/qa/README.md)。

## 构建未签名安装包

使用带 HarmonyOS 6.0.0（API 20）SDK、ArkTS 和原生 C++ 工具链的 DevEco Studio，安装 JDK 17、OHPM 和 Hvigor。仓库包含打包所需的网页资源、原生转换器和模型，首次获取构建插件可能需要网络。示例适用于 macOS，可按安装位置调整环境变量。

```sh
export STUDIO=/Applications/DevEco-Studio.app/Contents
export DEVECO_SDK_HOME="$STUDIO/sdk"
export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
export PATH="$JAVA_HOME/bin:$STUDIO/tools/node/bin:$STUDIO/tools/ohpm/bin:$STUDIO/tools/hvigor/bin:$PATH"
ohpm install
hvigorw --mode module -p module=entry@default -p product=default assembleHap --no-daemon
```

未签名输出为 `entry/build/default/outputs/default/entry-default-unsigned.hap`。真机安装需要在 DevEco Studio 的 Project Structure → Signing Configs 中配置自己的设备和调试签名。签名材料、口令和本地配置请勿提交。使用同一包名覆盖已有应用前，请核对签名和数据保留要求。

## 代码与数据边界

- [ArkUI 入口](entry/src/main/ets/pages/Index.ets)承载 ArkWeb、文件选择、原生转换、图纸渲染和相册保存。查看器使用[网页入口](entry/src/main/resources/rawfile/viewer/index.html)及[可编辑渲染源码](tools/web-viewer/viewer.js)。
- 进入「设置 → 关于看图 → 项目仓库」可打开 [GitHub](https://github.com/Azhu9701/cad-viewer-harmony)、[Gitee](https://gitee.com/chentai_admin/cad-viewer-harmony)、[GitCode](https://gitcode.com/gcw_javqMRzf/cad-viewer-harmony) 上的源码。开发者主页可打开或复制。微信赞赏完全自愿，未附正式图片时无法保存。
- 读取用户选定的模型和图纸在设备上完成。工程匹配有多个候选时，请人工确认。保留原始文件，测量和修复结果需结合原生几何与制图条件判断。
- 机器人库、账号服务和在线助手需要联网。发送当前样件的证据前可查看发送内容并确认。参阅[助手说明](docs/mobile-review-harness.md)、[参考资料授权](docs/engineering-knowledge-sources.md)和[预览插件](docs/preview-plugins.md)。
- [本机调试服务](entry/src/main/ets/mcp/McpServer.ets)监听设备回环地址 `127.0.0.1:18080`，可读取当前视口、设置视角、复位、剖切和测量。需要 USB 调试时可用 `hdc fport tcp:18080 tcp:18080`，仅连接可信主机。服务没有单独的身份验证。
- 最终源码树含可重建的教学资料。为保护原件与隐私，早期开发历史中省略了样件、相关索引与个人配置。请使用当前 `main` 构建。

## 作者与许可

开发者 [Azhu9701](https://github.com/Azhu9701)。在设置中打开 **关于看图**，拖动滑杆可以拆开或合拢小衡。赞赏完全自愿。

应用自有代码和原创教学样件采用 [GNU GPL 第 3 版或更新版本](LICENSE)（`GPL-3.0-or-later`），不提供担保。第三方代码和文档按各自许可分发，作者个人收款信息不属于软件许可授予的权利。

- [原生组件与 DWG 构建](docs/native-dependencies.md)涵盖 openswx、STEP 写入器、pugixml 和 [GNU LibreDWG](third_party/libredwg/README.md)。
- [网页组件及许可](docs/web-third-party.md)包含 Three.js、OpenUI、Pi、文档预览与图标的出处。导入器附[对应源码](third_party/web/occt-sources.tar.gz)及[重新链接和替换方法](third_party/web/occt-build.md)。
- 分发应用或衍生版本时应履行适用的源码及通知义务。随应用提供匹配的源代码、脚本和第三方声明。