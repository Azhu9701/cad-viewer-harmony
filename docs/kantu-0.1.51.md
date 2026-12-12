# 看图 0.1.51 · 功能差距与复验

2026 年 12 月 12 日核对。六款软件的资料拆成 1,375 条产品、平台、版本及功能记录。不同产品可能描述同一操作。样件验证限于所列文件与运行环境，不能推算成全格式通过率。

[下载分项对照表](cad-feature-parity-0.1.51.csv) · [查 0.1.50 的 378 条原始记录](cad-feature-comparison.csv)

## 怎样读这份表

先按“0.1.51 结论”筛选，再按产品或平台缩小范围。“已验证”指相关实现通过了所列工作流中的可复验样件或操作，设备和授权边界见该行。“部分实现”保留已做的子集或可操作的替代方式。“已有但缺验证”不能据此声明兼容。“未实现”表示没有可用的完整路径。厂商账号、客服和专属套餐等另外统计。

| 产品 | 条数 | 已验证 | 部分实现 | 未实现 | 已有但缺验证 | 商业或平台 |
|---|---:|---:|---:|---:|---:|---:|
| 广联达 CAD快速看图 | 253 | 135 | 78 | 18 | 14 | 8 |
| 浩辰CAD看图王 | 488 | 254 | 156 | 42 | 29 | 7 |
| 3D看图王 | 74 | 28 | 9 | 29 | 8 | 0 |
| CAD Assistant | 128 | 57 | 33 | 28 | 9 | 1 |
| eDrawings | 126 | 32 | 41 | 34 | 17 | 2 |
| 图纸通 | 306 | 116 | 101 | 66 | 18 | 5 |
| 合计 | 1375 | 622 | 418 | 217 | 95 | 23 |

原始表中 375 项有直接对应。E136、E242、E243 分别涉及整体会员清单、鸿蒙和安卓逐项收费门槛，原始表保留这三条资料限制。新增 797 条未直接关联旧编号的记录。核对资料来自 90 个不含页内锚点的地址，其中 369 条有收费证据、254 条有免费证据、752 条收费待核实。资料发布日期不同，历史版本记录不能代表今天的价格。3D 看图王部分依据仅见历史分发页，具体收费和当前版本未确认。

原来 495 条未找到实现的记录中，本轮 142 条通过了对应样件或操作验证，136 条已有部分实现，1 条已有入口但缺验证，216 条仍未实现。原来 385 条部分实现的记录中，95 条通过了对应工作流验证。新版重新核查了旧项，资料口径与验证强度也有变化。

## 从哪里开始

| 任务 | 入口和检验重点 |
|---|---|
| 打开多份图纸 | 绘图 → 更多 → 多图切换。比较两个同名文件、并排预览、跨单位粘贴和未保存关闭保护。 |
| 修改和量测 | [绘图与测量](kantu-drawing.md)支持插入、删除或重取自由面积点，复查周长和面积。选用坐标与精确绘图，可输入 `L 0,0 @30,0 @20<90`。 |
| 检查图层与文字 | [按区域提取文字](kantu-drawing-text.md)，用本机字体临时替代。选择“数据与测量”可逐条替换、导出工作簿和保存视点。 |
| 制图资源 | [图块库与编号](kantu-block-library.md)、[CAD 资源库](kantu-cad-resources.md)和[嵌入图片](kantu-embedded.md)。打开含孔填充，检查图层显隐、线型和净面积。 |
| 表格数据 | 在“Excel 表格管理”插入、刷新、更新全部关联表。每个来源要重新选择，全部核对成功后才能提交，可一次撤销。不执行公式或宏。 |
| 归档和批注 | [本机资料库](kantu-library.md)只保留主动添加的副本。[批注](kantu-markup.md)支持水印、附件和历史交换。 |
| 图纸转换 | [DWG 副本](kantu-dwg-write.md)、[扫描底图复核](kantu-raster.md)、[打印](kantu-plot.md)、[图页与 DWFx](kantu-sheets.md)、[办公文档](kantu-office.md)。 |
| 三维 | 从“模型与文件交换”打开模型。[静态格式](kantu-model-formats.md)、[物性和剖切](kantu-model-analysis.md)、[组合测量](kantu-spatial-measure.md)、[输出](kantu-model-output.md)、[装配技术说明](kantu-manual.md)均有独立复测命令。 |
| 团队 | [部署协作服务](../services/kantu-sync/README.md)，用两个账号检查[断点续传、版本锁定与多人审图](../services/kantu-sync/TRANSFER.md)。[移动端用法](kantu-cloud.md)说明授权与断网操作。 |

## 仍有差距的地方

- [KKF](https://club.everdrawing.com/question/detail/5774) 私有容器没有可靠的双向读写依据。只有内容实际为可校验 DWG 的 KKF 或 BIN 走 DWG 入口。开放审阅包使用 `.kantureview`。
- [天正专业转换](https://yun.gstarcad.com/news/1082/)需要保留或转换专业对象。两份 gh109 样件中各有 25 个天正代理。可读取 23 个对象的可见几何，另有 2 个块缺少缓存。R2000 副本读回 327 个基础图元，不能由此认定完整兼容 T3、T20 或 T30。
- DWG 写出限 R13、R14、2000。三版分别测试 50,000 条线段与 13 个图层。R12 和 2004 至 2018 不开放写出。GDAL 独立检查的是回转的 DXF。
- [IFC 与 Rhino](../tools/cad-exchange/README.md)通过电脑转换为分件 GLB。3DM 裸曲面需先网格化。[精确实体交换](../tools/shape-convert/README.md)在电脑上处理 STEP、IGES、BREP、XBF。四种输入与输出交叉读回均保留通孔样件的一个实体、六个平面和一个圆柱面。
- 二进制 DWF、原生 CATIA、NX、Creo、Parasolid 和 eDrawings 专属格式没有完整解码支持。建议用来源软件导出中性格式。三维测量基于显示网格，复杂 PMI、自由折弯展开、专业仿真、光线追踪、部分企业账号和云平台对接仍有缺口。
- 设备相机、实际打印机、AR 头显、生产 TLS 和大规模并发不属于本次桌面验证结论。自部署服务仅向用户选择的地址发起请求。已经下载的副本无法通过撤销链接收回。

## 在项目根目录复验

按 [测试说明](../tools/qa/README.md) 安装本地依赖。`OUT` 应位于工程以外的可写目录。

```sh
OUT=$(mktemp -d)
node --test tools/qa/*.test.mjs tools/qa/*.test.cjs
python3 -B tools/qa/measurement.py
python3 -B tools/qa/studio-data.py "$OUT/measure"
python3 -B tools/qa/table-tabs.py --output "$OUT/tables"
python3 -B tools/qa/extended-import.py --output "$OUT/mesh"
python3 -B tools/qa/model-formats.py --output "$OUT/formats"
python3 -B tools/qa/cad-resources-native.py
python3 -B tools/qa/sheets.py
python3 -B tools/qa/office.py
python3 -B tools/qa/cloud-client-extended.py --evidence "$OUT/cloud"
```

公开副本单独构建，保留教学模型。分发仅含授权源码与必要运行资源。测试用的外部样件、生成的个人文件、运行数据库及签名材料不属于本次提交。
