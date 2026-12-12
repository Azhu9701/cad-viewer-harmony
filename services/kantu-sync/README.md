# 图纸协作服务

为小团队和个人工作站提供本地部署的图纸库、版本历史、批注、审批、团队消息、定向发放和有期限的只读分享。运行只需要 Python 3.11 或更新版本及其自带的 SQLite。没有内置账户、默认口令、第三方登录或付费服务。

## 本机启动

在本目录执行以下命令。服务会创建数据目录和数据库，账户密码由部署者在终端交互输入。

```sh
python3 --version
cp -n config.example.toml config.toml
python3 server.py --config config.toml add-user alice
python3 server.py --config config.toml add-user bob
python3 server.py --config config.toml serve
```

打开 [本机协作台](http://127.0.0.1:8765/)。用第一个账户新建工作区，在「团队与审批」添加另一个已有账户，在「图纸」创建目录、上传图纸和发起审批。第二个人可用独立浏览器会话登录，刷新后处理审批或在收件箱领取图纸。网页只在当前页面内存中保留会话，重新加载页面需要再次登录，页面内的「刷新」保留登录状态。

`GET /healthz` 返回 `{ "ok": true }` 表示进程在运行。前台运行时可用 Ctrl+C 停止。用户名使用 1–80 位英文字母、数字或 `_.@-`，统一小写，密码长度为 12–512 个字符。管理员修改密码会注销该用户所有现有会话。

```sh
python3 server.py --config config.toml passwd alice
python3 server.py --config config.toml set-limits alice --space-mib 2048 --projects 8
python3 server.py --config config.toml set-limits alice --space-mib 0 --projects 0
```

第二条命令将 Alice 的总空间限制为 2048 MiB、自有工作区限制为 8 个。第三条取消限制。默认两者都不限。配额归属工作区所有者，按其拥有的全部工作区去重统计图纸历史版本。相同内容与恢复旧版不重复占额。降低限额不会删除现有数据。数据库、日志和临时上传还会消耗额外磁盘空间。

## 配置与跨设备访问

[示例配置](config.example.toml) 中的相对数据库路径以配置文件所在目录为起点。没有指定 `--config` 时，数据库默认在启动目录下的 `data/kantu.sqlite3`。每次执行账户、限额、运行命令都应使用同一份配置。

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `database` | `data/kantu.sqlite3` | 单机本地可写文件系统。不要将数据库放到网络共享盘或静态站点目录 |
| `port` | 8765 | 服务固定监听 IPv4 回环地址 `127.0.0.1` |
| `max_file_mib` | 100 | 每个文件 1–512 MiB 的上限，空文件不可上传 |
| `session_hours` | 168 | 会话有效小时数，范围 1–8760 |
| `max_share_hours` | 720 | 分享和发放有效小时数的上限，范围 1–8760 |
| `allow_origins` | `[]` | 跨域来源精确列表，不能填通配符。同源网页和不带 Origin 的原生客户端无需开启 |

手机上的 `127.0.0.1` 指手机自身。跨设备请在部署机前置自己管理的 HTTPS 反向代理，保留原始 Host 和 Authorization，请求体先缓冲并传递准确长度，限制入口、登录和口令尝试频率。下面是 Nginx 的配置片段，域名和证书路径需换成部署者自己的值。`limit_req_zone` 放在 `http` 块内，站点使用独立域名根路径。

```nginx
limit_req_zone $binary_remote_addr zone=kantu_login:10m rate=10r/m;
server {
    listen 443 ssl;
    server_name drawings.example.org;
    ssl_certificate /etc/nginx/tls/fullchain.pem;
    ssl_certificate_key /etc/nginx/tls/privkey.pem;
    client_max_body_size 100m;
    access_log off;
    proxy_set_header Host $http_host;
    proxy_set_header Authorization $http_authorization;
    proxy_request_buffering on;
    location ~ ^/(v1/login|s/[^/]+/open)$ {
        limit_req zone=kantu_login burst=5 nodelay;
        proxy_pass http://127.0.0.1:8765;
    }
    location / {
        proxy_pass http://127.0.0.1:8765;
    }
}
```

仅将已信任的 Web 来源写入 `allow_origins`，例如 `["https://cad.example.org"]`。若本地 ArkWeb 实际发送 `Origin: null`，可选择 `["null"]`。浏览器沙箱和其他本地文档也可能发送相同来源，无法凭 `null` 识别特定应用。默认关闭该例外。所有工作区读写均检查 Bearer 会话及当前成员角色。分享链接与会话同样需要保密，避免代理、监控和分析系统记录完整请求目标。

## 同步与安全边界

- [API 协议](API.md) 给出完整字段、权限、错误码、游标和重试流程。离线副本和待提交队列由客户端保管。服务支持增量拉取、相同操作安全重试和版本冲突检测，二进制文件整版传输，不自动合并差异。
- SQLite 开启 WAL。文件和元数据同事务提交，SHA-256 去重，分块写入不可变内容。用户上传文件名不作为磁盘路径，HTML、SVG 等一律按附件返回，不执行、不解压、不内嵌。下载内容仍应按不可信文件处理。
- 分享必须设置期限，支持口令、次数、隐藏文件名、可选批注和禁止下载。禁下载只显示授权的说明和批注，不提供在线图形预览。定向发放要求接收人登录。已下载副本不能远程收回。
- 密码使用独立随机盐和 PBKDF2-HMAC-SHA256，600,000 次迭代。数据库保留会话凭据摘要和独立随机签名密钥。图纸和业务记录未做应用层磁盘加密，应使用权限受限的专用系统账户、加密磁盘和受保护的备份。
- 该实现适用于受信内网中的单机服务。默认 24 个并发连接、最多 4 个同时登录校验、30 秒连接读写超时。公开部署前需由运维配置入口控制、限流、磁盘监控和备份。网页按需刷新，未设置自动删除历史、重试记录或消息的策略。

## 成员预览与文件归档

选择工作区和图纸后，网页以当前成员的登录凭据读取指定版本。预览前会核对文件长度，在支持 Web Crypto 的 HTTPS 或本机回环页面还会校验 SHA-256 摘要。预览仅在成员页面展示。版本选择器和历史中的「预览 V1」等按钮只切换画面，点击「恢复为新版」才会写入历史。查看旧图时，发布批注、发放与分享仍以最新版本为目标。画布支持拖动、滚轮或双指缩放、双击适合窗口。聚焦画布后也可使用 `+`、`-` 和 `0`。

| 格式 | 预览范围 |
| --- | --- |
| DXF | 最多 64 MiB。展示可见图层的常见二维图元，可切换布局。曲线采样为折线，外部图片仅显示边框，不请求外部地址 |
| `.kantureview` | 最多 96 MiB。读取 `org.kantu.review` v1 内嵌 DXF，按保存的事件游标还原批注。隐藏、删除和已撤销的批注不显示。云线简化为虚线框，照片和音视频只标记位置与文字，不读取或播放附件 |
| PDF | 最多 64 MiB、5,000 页，一次绘制一页。关闭动态代码执行、XFA、PDF 交互批注和外部字体请求。加密文件需先在本地解锁 |
| PNG、JPEG、WebP、GIF、BMP | 最多 32 MiB、2,500 万像素。校验格式签名后绘制静态位图，动画只显示首帧 |

图纸显示最多 15 万个 DXF 图元、150 万个采样点和 1 万条审阅标记。网页预览用于核对内容，复杂图纸的文字、线型和尺寸标注可能简化。HTML、SVG、DWG 以及没有可用解析器的格式保留附件下载入口。页面不使用上传内容拼接脚本、内嵌网页或加载外部资源。分享与定向发放仍遵循原下载权限。

在「图纸目录」切换在用、已归档或全部图纸。工作区所有者和编辑者可在文件标题下归档或恢复，所有成员可查看归档人、时间、团队看板数量与活动记录。归档保留文件名、空间占用、批注和全部版本，暂停提交新版和版本回滚。**归档不撤销已有分享**，定向发放也保留。若要停止外部访问，请在相应列表逐一撤销或回收。

## 预览组件来源与独立复制

完整工程默认读取 `entry/src/main/resources/rawfile/viewer/linked/studio/` 目录下的可信脚本。服务仅提供固定的文件白名单，按原始字节发送，不允许按 URL 浏览目录。DXF 脚本来自本项目，许可证为 GPL-3.0-or-later。PDF.js 为本项目适配的 pdfjs-dist 6.5.438，许可证为 Apache-2.0。内置 CMap 使用随包的 Adobe 授权条款。复制或分发时保留源码、文件头、相应许可证及版权声明。

若只部署服务子目录，可在完整工程的根目录执行以下命令，再复制整个服务目录到目标机。请先核对源文件来自可信的同一工程版本，且不要把上传目录作为预览组件目录。

```sh
studio=entry/src/main/resources/rawfile/viewer/linked/studio
libs=services/kantu-sync/preview-libs
mkdir -p "$libs/plot-vendor"
cp -n "$studio/dxf.js" "$libs/"
for asset in pdf.js pdf.worker.js cmaps.js LICENSE cmaps-LICENSE; do
    cp -n "$studio/plot-vendor/$asset" "$libs/plot-vendor/"
done
```

启动时若服务目录内存在 `preview-libs/`，只从这个目录读取列出的资产。`cp -n` 会保留已有文件，升级前须确认文件版本一致。未复制组件且无完整工程时，DXF、审阅包或 PDF 会提示缺少对应组件。位图、归档、协作和下载仍可独立使用。

## 双人语音审图

打开工作区内的具体图纸即可使用[网页语音审图](VOICE.md)。两位用户都须具备该图纸的读取权限，浏览器须支持 WebRTC 和麦克风授权。跨设备使用 HTTPS。语音协商单独鉴权，不写入离线请求记录和团队活动。切换图纸、切换到其他页签或退出时清理通话。

## 备份和恢复

使用 SQLite 在线备份接口可得到一致副本。下例针对默认数据路径，在服务目录运行，拒绝覆盖同名备份。备份完成后移至权限受限的独立存储。

```sh
python3 - <<'PY'
import os, sqlite3
from contextlib import closing
from pathlib import Path
os.umask(0o077)
source = Path("data/kantu.sqlite3").resolve(strict=True)
backup = Path("data/kantu-backup.sqlite3")
backup.touch(exist_ok=False)
with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as src, closing(sqlite3.connect(backup)) as dst:
    src.backup(dst)
    print(dst.execute("PRAGMA integrity_check").fetchone()[0])
PY
```

恢复前停服并保留原库及其 WAL 文件。将备份复制到新的私有目录，配置 `database` 指向该副本，核对完整性、成员、文件版本和下载校验值，再切换入口。还原会恢复备份时的会话和分享状态，可能重新激活后来撤销的授权。先在回环环境核对并撤销风险授权，再开放访问。

## 验收

```sh
python3 -B -m unittest -v test_sync test_voice test_preview
python3 -B browser_smoke.py
python3 -B preview_browser.py
```

第一条只需标准库，创建临时目录、独立数据库和本机随机端口，覆盖配置与备份恢复、多账户隔离、跨工作区目录、角色降级、登录失效、跨域、并发版本冲突、恢复、分享次数竞争、过期、撤销、配额、审批、消息、跨页同步、重新登录后的幂等重放、定向发放、所有权转交和语音接口的权限、会话绑定、消息校验、超时及不留存检查。

后两条是可选的 Chromium 验收，需提前安装 Python Playwright 及其 Chromium。第二条检查浅色桌面与深色窄屏、长名称、双账户图纸和团队操作及语音入口。第三条需安装完整预览组件，使用自动生成的 DXF、审阅包、两页 PDF 和五种位图检查画布和版本切换，并测试权限撤销、文件归档、超大位图、同长度内容替换、伪装为图片的 SVG、HTML 和缺少组件时的降级。

独立的音频链路验收见[语音说明](VOICE.md)。测试使用临时账户和数据，结束自动停服并清理。生产服务运行不依赖 Playwright。
