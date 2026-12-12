# 图纸协作服务 HTTP API v1

[分块续传、多人同步审图、受控分享、回收站、ZIP、个人清单及项目管理契约](TRANSFER.md) 给出了扩展接口、字节上限与重试规则。

服务以站点根路径对外提供 HTTP。默认地址为 `http://127.0.0.1:8765`。每次跨设备访问使用部署者配置的 HTTPS 域名。网页管理入口为 `/`，`GET /healthz` 用于存活检查。

## 通用约定

- 登录成功后使用请求头 `Authorization: Bearer <token>`。身份凭据不进入 URL。登录、存活检查、固定的网页资源和持签名链接的指定分享是公开入口。
- 有正文的请求使用 `application/json` 和 UTF-8，文件上传使用 `application/octet-stream`。提供准确的 `Content-Length`。不接收 HTTP Transfer-Encoding 分块、表单上传或重复参数。应用层分块通过独立的上传会话完成。JSON 最大 64 KiB。
- 成功业务请求返回 HTTP 200，区间下载返回 206，预检为 204。列表为 `{ "items": [...] }`。ID 是 32 位小写十六进制字符串，时间是 Unix 秒，版本号从 1 开始，文件大小以字节计。
- 下表中 `W` 表示 `/v1/workspaces/{workspaceId}`，`F` 表示 `/v1/files/{fileId}`。路径参数替换为实际 ID，查询参数用 UTF-8 做 URL 编码。字段后缀 `?` 表示可选。
- 文件下载始终为 `application/octet-stream`，附 `Content-Disposition: attachment`、`X-Content-Sha256` 和 `X-File-Version`。不要执行或内嵌用户提供的文件。
- 失败返回 `{ "error": { "code": "...", "message": "..." } }`。400 入参非法，401 缺少有效会话，403 权限不足或来源被拒，404 不存在或不属于当前用户，409 版本、重试键、审批、配额或状态冲突，410 分享或发放失效，413 超限，415 类型错误，429 登录繁忙，503 存储不可用。

仅本服务的本地账号可以登录。第三方账号、厂商会员及厂商接口凭证不能代替本地账号或 Bearer 会话。跨源白名单是浏览器访问约束，对成员接口仍逐次核验当前账号、工作区和资源权限。

## 登录和工作区

| 请求 | 入参和返回 |
| --- | --- |
| `POST /v1/login` | `{username,password}` → `{token,expiresAt,user:{id,username}}`。用户名不区分大小写 |
| `GET /v1/me` · `POST /v1/logout` | 查询本人 `{id,username}` 或注销当前会话 |
| `GET /v1/usage` | `{spaceUsed,spaceLimit,projectCount,projectLimit}`。统计本人名下工作区，两个限额的 0 均表示不限 |
| `GET /v1/workspaces` · `POST /v1/workspaces` | 列出本人参与的工作区，或以 `{name}` 创建。项为 `{id,name,role}` |
| `GET W/members` · `POST W/members` | 仅所有者可列出成员或以 `{username,role}` 添加、调整已有账户。项为 `{id,username,role}` |
| `DELETE W/members/{userId}` | 所有者移除普通成员，同时撤销该成员在本工作区发出的链接和定向发放 |
| `POST W/transfer` | 所有者提交 `{username,removeSelf?}` 转交现有成员。默认退出，设 `false` 时原所有者成为编辑者。返回 `{id,owner,formerRole}`。接任者配额不足时整笔回滚 |

`viewer` 可读工作区、版本、批注、消息、看板和活动。`commenter` 增加批注、回复、归档自己的批注、发消息和处理指派给自己的审批。`editor` 另可建目录、写入版本、恢复、管理批注与分享、定向发放并发起审批。`owner` 另可管理成员和转交。管理成员不能直接授予 `owner`。降至 `viewer` 或移除时，该成员尚待处理的审批自动取消。降至 `commenter` 或以下时，原编辑者发出的链接与发放自动失效。

## 图纸、版本和批注

| 请求 | 入参和返回 |
| --- | --- |
| `GET W/folders` · `POST W/folders` | 列出所有文件夹，或提交 `{name,parentId?}` 创建。项为 `{id,name,parentId,workspaceId}`，根目录 ID 为 `""` |
| `GET W/files` | 默认仅在用图纸，`?archived=1` 仅已归档，`?archived=all` 返回两类。可叠加 `folderId=` 仅根目录或 `folderId={id}` 仅指定目录 |
| `PATCH F/archive` | 所有者或编辑者提交 `{archived,baseVersion?}`。`archived` 为布尔值，传 `true` 归档，`false` 恢复。建议提供 `baseVersion` 避免归档时错过他人刚提交的新版本。返回更新后的文件对象 |
| `POST W/files?name=...&folderId=...` | 原始二进制，`folderId` 可省略。成功返回文件对象。同目录同名返回 409 `name_taken` |
| `GET F` · `GET F/download?version=N` | 文件对象或指定版本附件。省略版本即最新 |
| `GET F/versions` | 最新在前。项为 `{fileId,version,sha256,size,author,createdAt,restoredFrom}` |
| `POST F/versions?baseVersion=N` | 新版原始二进制，基于当前版本提交。成功返回新文件对象 |
| `POST F/restore` | `{version,baseVersion}` 指定历史版本及当前版本。新增一版并记录来源，保留原版本 |
| `GET F/comments` · `POST F/comments` | 可用 `?version=N` 筛选。提交 `{text,version?,anchor?}` 新建批注，省略版本绑定提交时的最新版。`anchor` 是最多 8192 字节的定位对象，客户端自行定义坐标系 |
| `POST /v1/comments/{id}/replies` | `{text}` → `{id,commentId,text,author,createdAt}`。已归档时返回 409 `archived` |
| `PATCH /v1/comments/{id}` | `{archived:true}` 归档，`false` 重开，返回完整批注 |

文件对象包含 `{id,workspaceId,folderId,name,version,size,sha256,updatedAt,author,archived,archivedAt,archivedBy}`。未归档时 `archived` 为 `false`，后两项为空。批注包含 `{id,fileId,version,text,anchor,author,createdAt,archived,replies}`。`author` 为用户名。文件名和目录名最多 255 个 UTF-8 字节，不含路径分隔符或控制字符。

语音审图通过 `POST F/voice` 传递短期协商信令，参数和浏览器限制见[双人语音审图](VOICE.md)。该接口要求当前图纸的成员读取权限，跳过离线重试和团队活动记录。

文件归档独立于批注归档。所有成员仍可按 ID 获取文件、合法下载并预览各版本。归档不撤销已有分享或定向发放，不影响成员的批注和审批权限。提交新版本及版本回滚返回 409 `file_archived`，恢复图纸后才可继续。归档状态变化会产生 `kind=file` 事件和 `archive_file` 或 `unarchive_file` 活动。迁移时服务启动会为已有数据库自动创建独立归档表，已有文件默认为在用。

网页按 `GET F/download?version=N` 下载并在本地画布预览。支持 Web Crypto 时将文件与历史列表中的 `sha256` 比对，摘要不一致则拒绝显示。跨文件切换会清除上一张画面。解析库、格式上限和部署说明见[服务说明](README.md)。

## 离线同步

1. 每个账户和工作区分别保存同步游标。`GET W/changes?after=0` 从头读取，返回 `{items:[{seq,kind,id,fileId,createdAt}],cursor,hasMore}`。每次最多 200 个事件，`seq` 不保证连续。`kind` 有 `folder`、`file`、`comment`、`message`、`approval`、`project`。用 `fileId` 拉取相应文件或批注，其他类型刷新相应列表。
2. 只有在本地成功应用整批变化后才保存 `cursor`。`hasMore` 为真时继续用该值作为 `after`。每轮重取工作区、角色和收件箱。权限变化、发放、分享和审计使用各自接口。被移出后停止重试并按本地策略处置缓存。
3. 普通登录后写请求可附 `Idempotency-Key`。实时信令、导出、分块接收、合并和取消使用各自的状态规则。建议为每次操作生成一个随机 UUID。取值 1–128 个 ASCII 字母、数字或 `._:-`。同账户同键同请求返回原业务结果，不重复写入。改用不同正文、文件、目标或基础版本时须换新键，否则 409 `key_reused`。服务持久保留成功请求结果，并在重放前重新检查权限。注销、登录和匿名领取不使用此机制。转交后原所有者已失去权限，应重新查询工作区确认结果。
4. 上传新版和恢复都必须填写 `baseVersion`。版本冲突返回 HTTP 409，示例为 `{ "error": { "code": "version_conflict", "message": "..." }, "currentVersion": 4 }`。保留本地变更，拉取新版本，由用户决定另存或在核对后重新提交，切勿静默覆盖。下载后校验 SHA-256 和版本号。

## 分享和定向发放

| 请求 | 规则 |
| --- | --- |
| `POST F/shares` | `{ttlSeconds,version?,password?,maxUses?,allowDownload?,showName?,showComments?,showPreview?,previewId?}` → `{id,fileId,version,path,expiresAt}`。前端拼接站点根地址与 `path` |
| `GET F/shares` · `DELETE /v1/shares/{id}` | 列表含 `hasPassword`、`uses`、`maxUses`、各可见性开关、`expiresAt`、`revokedAt` 和 `author`，不回显口令或签名链接。删除操作立即撤销后续访问 |
| `GET {path}` | 默认直接下载指定版本。设置口令、禁下载、开启栅格预览或显示批注时进入领取页。不要改写签名路径 |
| `POST {path}/open` | `{password?,download}`。`true` 领取二进制，`false` 获取 `{name?,version,allowDownload,uses,maxUses,comments?}`。分享批注仅含本版纯文本和回复 |
| `GET F/distributions` · `POST F/distributions` | 列出发放记录，或按 `{username,ttlSeconds,version?}` 发放给另一个已有账户，无需加入工作区 |
| `GET /v1/inbox` | 本人收件记录，项为 `{id,name,version,sender,username,expiresAt,claimedAt,revokedAt}` |
| `POST /v1/distributions/{id}/claim` | 指定接收者登录领取，重复操作保持首次领取时间 |
| `GET /v1/distributions/{id}/download` | 仅已领取的指定账户可下载。未领取返回 409，过期或已回收返回 410 |
| `DELETE /v1/distributions/{id}` | 所有者或编辑者回收 |

两类授权都固定具体版本。每条匿名链接各自计次、校验口令和撤销，不能凭同一文件的另一条链接取得额外字段。文件名获准展示时使用分享时的名称，存量链接以首次升级时的可见名称为准。`ttlSeconds` 最小 1，默认上限 30 天。口令长度 4–128 字符，应使用高强度随机口令并与链接分开发送。`maxUses` 默认为 0，即不限，最多 1,000,000。普通分享默认开启 `allowDownload` 和 `showName`。若启用 `showPreview`，默认关闭这两项。`showComments` 默认关闭。说明和下载分别计次，成功授权后即扣次，传输中断不会回补。普通 GET 的直接附件下载也会计次，聊天软件的链接预取可能消耗次数。口令页本身不扣次。

禁下载时仅提供许可的安全字段和可选的预生成栅格画面，未启用受控预览时只提供授权字段。隐藏文件名时附件使用 `drawing.bin`。可见批注随该版本的批注变化动态更新，含历史归档内容和新增回复。隐藏文件名无法清除文件自身或批注里的信息。撤销只能阻止后续访问，无法抹掉已收到的数据或中止正在传输的响应。

## 团队与追溯

| 请求 | 规则 |
| --- | --- |
| `GET W/messages?after=N` · `POST W/messages` | 分页同变更游标，默认 0。提交 `{text}`，项为 `{id,seq,author,text,createdAt}` |
| `GET W/messages/export` | 导出整个工作区消息，返回 `{workspaceId,items}` JSON |
| `POST F/approvals` | `{assignee,version?,note?}`，指派本工作区另一名有批注权限的成员，固定图纸版本 |
| `GET W/approvals` | 列表含 `{id,fileId,name,version,requester,assignee,status,events:[{author,action,note,createdAt}]}` |
| `POST /v1/approvals/{id}/decision` | `{decision,note?}`。指定审批人可 `approved` 或 `rejected`，发起人或所有者可 `cancelled`。已结束返回 409 `already_decided` |
| `GET W/dashboard` | `memberCount`、`folderCount`、`fileCount`（含归档）、`archivedFileCount`、`versionCount`、`openComments`、`pendingApprovals`、`messageCount`、`activeShares`、`activeDistributions` 和 `spaceUsed` |
| `GET W/activity?after=N` | 分页同变更游标。项为 `{seq,actor,action,targetId,fileId,createdAt}`，匿名访问的 `actor` 为空。记录业务写入、下载授权与消息导出，不保存口令、签名链接和消息正文 |

审批为单人、单步流程，不限制另行上传新版本。看板和活动按请求刷新。活动表与工作数据同库，数据库管理员可修改，不能当作防篡改审计凭证。
