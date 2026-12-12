# 看图 0.1.50 使用与验收说明

## 先在本机打开一张图

在首页选择“绘图”。可以创建空图，也可以选择 DWG 或 DXF 副本。已有的“打开文件”保留快速预览，进入绘图可直接编辑已选图纸的副本。切换编辑文件前请另存修改。

| 想做什么 | 从哪里开始 | 需要注意 |
|---|---|---|
| 绘制和量测 | 绘图 → 绘制、编辑、测量、图层 | 捕捉、虚拟鼠标、定距和快捷键适合小屏。比例要按图纸单位核对，投影误差会影响换算。 |
| 分图、统计与导表 | 绘图 → 更多 → 数据与测量 | 支持选区文字、表格、块与测量记录。表格依据坐标重建，需复核合并格。Excel 以文字存储文字图元。 |
| 保存尺寸 | 绘图 → 更多 → 尺寸标注与定位 | 以可见基础实体保存。同步比例文件只携带单位、比例和精度。 |
| [批注和交接](kantu-markup.md) | 绘图 → 更多 → 图纸批注 | 审阅文件含原图、历史和选中的附件，可能包含删改前内容。发送前核实收件范围。 |
| [版本比对](kantu-compare.md) | 绘图 → 更多 → 图纸对比 | 支持自动和手动对齐。重复结构、大变动和跨单位图纸请手工核实。 |
| [兼容副本](kantu-dwg-write.md) | 绘图 → 更多 → DXF / DWG 另存 | DWG 导出限 R2000 的基础图元，需查看转换明细。原始 DXF 可选保留记录。 |
| [打印和 PDF](kantu-plot.md) | 首页 → 转换 | 支持合并出图、按窗口出图和矢量页转 DXF。扫描件没有可提取的矢量。窗口裁切不作脱敏用。 |
| [三维分析](../tools/qa/model-lab.md) | 打开三维模型 → 工具 → 三维分析 | 网格物性为估算。开口网格不算重量，重叠部分未扣除。制造标注只定位有可追溯关联的记录。 |
| 交换模型 | 工具 → 模型与文件交换 | 支持 STL、OBJ、GLB、STEP、IGES 和 BREP。STL、OBJ 与文本 BREP 按毫米。离线 HTML 仅包含可见件的原位网格与名称，收件人可以提取。 |
| [项目协作](kantu-cloud.md) | 首页 → 协作 | 本机草稿可离线打开。连接用户自己的服务才可共享，默认不发送到第三方网盘。 |

## 使用约束

- 内置原生交换一次最多 128 MiB。网格交换有 250 万面导入上限，网页分享有独立大小限制。大图应按布局、图层或选区拆分。
- 原生系统选择器由用户授权另存。打印、分享面板打开不代表已打印或已发送。临时分享文件保存在应用私有缓存中，接收完成后无需手动清理。
- 制造信息读取取决于 STEP 源记录与关联关系。64 MiB 以上模型不解析 PMI。WebXR 需要支持的浏览器和头显或摄像头。
- 部署参考[协作服务说明](../services/kantu-sync/README.md)。跨设备使用可信 HTTPS，限制允许的来源。匿名链接、文件发放和团队角色分开控制。归档不会自动撤销现有外链，回收不能删除接收者已经保存的文件。
- 原有数据与已有图纸由用户自行管理。请勿将密钥、私人附件、测试账号、个人样件或开发签名放入公开源码。

- 系统相机只在用户选择拍照后打开。点“现场录音”后才请求本次使用麦克风，拒绝后仍可从文件选择器添加已有附件。
- 书签按文件内容识别。图纸修改后，旧内容对应的书签不会自动迁移到新版本。
- 视图与文件交换的适用范围详见[标准视图与书签巡览](kantu-tour.md)和[本机导入 IGES 与 BREP](kantu-cad-import.md)。

## 第三方依赖

二维阅读使用已有 GNU LibreDWG，兼容转换继续使用仓库随附的源码与许可。移动网页按需加载本地 Three.js（MIT）、PDF.js（Apache-2.0）和 Adobe CMap。详见[出图组件许可与重建](kantu-plot.md)。协作服务只需 Python 标准库与 SQLite，浏览器语音使用 WebRTC。

## 可重复的验证

从仓库根目录运行。测试依赖 Python 3.11+、Playwright Chromium、Pillow、NumPy、PyMuPDF、requests、openpyxl，以及 Node.js 和原生工具链。打印与文件桥的模拟结果须与实际设备分开记录。

```sh
out=$(mktemp -d)
node --test tools/qa/*.test.mjs
python3 -B tools/qa/studio-data.py "$out/data"
python3 -B tools/qa/drawing-editor.py
python3 -B tools/qa/plot.py
python3 -B tools/qa/compare-2d.py --output "$out/compare"
python3 -B tools/qa/markup.py
python3 -B tools/qa/model-lab.py
python3 -B tools/qa/pmi.py
python3 -B tools/qa/exchange.py
python3 -B tools/qa/dimensions.py
python3 -B tools/qa/cad-import.py
python3 -B tools/qa/model-camera.py
python3 -B tools/qa/hatch.py --root .
python3 -B tools/qa/tour.py --output "$out/tour"
python3 -B tools/qa/cloud-client.py --evidence "$out/cloud"
python3 -B tools/qa/kantu-theme.py --output "$out/theme"
(cd services/kantu-sync && python3 -B -m unittest discover -v && python3 -B browser_smoke.py && python3 -B preview_browser.py && python3 -B voice_test_browser.py)
```

参阅[公开收费依据与功能差异](cad-feature-comparison.md)。
