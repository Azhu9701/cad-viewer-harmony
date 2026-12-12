# 机电硬件大师

鸿蒙「看图」首页、查看器和审图页可打开同一个工程搭档。图纸里的「读当前页」使用 PDFKit 的当页文字摘录。关闭助手后仍保留本次 App 会话。Pi 单轮循环与 OpenUI 渲染器随安装包分发。通用对话保留当前 App 会话最近五轮问答。采了么请求和审图记录由原生层管理。

## 本地资料

从助手点「导入资料」，选择有授权的 JSON。资料保存在应用本地。每条必须包含 `id`、`title`、`text`、`source` 和 `license`。`source` 使用不带查询串的 HTTPS 链接。单包最多 300 条且小于 2 MiB。导入新包会替换当前资料包。

「查本地资料」显示带来源的摘录。选择「结合参考回答」时，对话内深色确认卡会列出实际发送的摘录。PDF 当前页和审图证据也使用这张卡。审图时，命中的参考摘录会随所选样件证据展示并确认。

## 嘉立创机械设计手册

- [官方目录](https://www.jlcfa.com/mcbook)列出 24 个一级分类，另有常用资料及公式入口。
- [官方站点地图](https://www.jlc-jdgf.com/sitemap.xml)核实有 6,893 个唯一手册条目链接。此数字是索引覆盖。
- 抽样正文可打开。 [基本符号](https://www.jlcfa.com/mcbook/003.htm) · [箱内吸油过滤器](https://www.jlcfa.com/mcbook/21699.htm) · [形位公差未注公差值](https://www.jlcfa.com/mcbook/w2-3-5.htm)
- 全文清洗和入库待书面许可或授权数据包。 [平台使用协议](https://www.jlcfa.com/text/protocol)

## 重建浏览器资源

在 `tools/review-harness` 目录执行 `npm ci` 和 `npm run build`。构建生成 Pi WebView 适配包、OpenUI 渲染器和审图回复规范。
