# 分块传输、跨设备同步和受控预览

沿用 [HTTP 接口](API.md) 的登录方式、错误格式和 ID。`W` 表示 `/v1/workspaces/{workspaceId}`，`F` 表示 `/v1/files/{fileId}`，`U` 表示 `/v1/uploads/{uploadId}`。所有管理请求都需要 `Authorization: Bearer <token>`，二进制 POST 必须提供 `Content-Length` 与 `Content-Type: application/octet-stream`，JSON 请求体上限 64 KiB。所有摘要均为小写 64 位 SHA-256 十六进制字符串。

## 上传会话

仅工作区所有者和编辑者可创建。会话绑定账号、工作区与写入目标，每个步骤重新鉴权。同一账号可在另一台设备或重新登录后继续。其他账号包括工作区所有者不能读取别人的上传会话。

| 请求 | 入参 | 返回 |
| --- | --- | --- |
| `POST W/uploads` | 新文件 `{name,folderId?,size,sha256,chunkSize?}` 或新版本 `{fileId,baseVersion,size,sha256,chunkSize?}`。建议同时提供 `Idempotency-Key` | 会话状态 |
| `GET W/uploads` | 无 | 本账号在此工作区未完成且未过期的会话 `{items:[...]}` |
| `GET U` | 无 | 会话状态，完成后附 `result` 文件对象 |
| `POST U/chunks?index=0&sha256=...` | 原始块字节，编号从 0 开始，可乱序 | `{index,sha256,receivedBytes}`，同编号同内容可重复提交 |
| `POST U/complete` | `{}` | 整份图纸的文件对象。会话有效期间重放返回同一结果，不增加版本 |
| `DELETE U` | 无 | 放弃未完成会话并释放临时块，返回 `{ok:true}` |

会话字段为 `{id,workspaceId,fileId,name,folderId,baseVersion,size,sha256,chunkSize,chunkCount,received,receivedBytes,expiresAt,status,result?}`。`fileId` 对新文件为空字符串，`baseVersion` 为 null，`status` 取 `open` 或 `completed`，`received` 是已收到的数字块号数组，`expiresAt` 是 Unix 秒。

- `size` 是整个文件字节数，1 字节起，默认最大 100 MiB，部署者可在 `max_file_mib` 设置 1–512 MiB。`chunkSize` 默认 1 MiB，可选 1 字节至 4 MiB，每份最多 4096 块。最后一块长度为剩余字节数，其余块必须恰好等于 `chunkSize`。
- 每个账号跨工作区最多同时保留 8 个进行中的会话。`upload_hours` 默认 24，可设 1–168 小时，从创建计时。超时立即拒绝继续上传，临时块在启动新会话或周期清理时回收。过期状态保留约 7 天，再次访问可能返回 404。会话不得作为长期文件索引。
- 工作区所有者的配额覆盖全部成员上传。开始时预留额度，整文件上传和分块完成都检查剩余额度，完成后按历史版本内容去重。成员失去编辑权时清除其会话。取消与过期释放预留。临时块、事务日志和合并流另需磁盘空间。
- 断网时保留原件及会话 ID，重新登录后先 `GET U` 或按文件哈希、路径及基础版本匹配 `GET W/uploads`，跳过 `received` 中的块。收到完成响应前若断线，先 `GET U` 查询 `result`，也可重复提交 `POST U/complete`。
- HTTP 409 `chunk_conflict` 表示同一块已有不同内容，`incomplete` 表示缺块，`space_limit` 表示额度不足，`version_conflict` 附 `currentVersion`，`file_archived` 表示文件已归档。HTTP 410 `upload_expired` 应新建会话。HTTP 413 `too_large` 超出字节上限。422 `chunk_checksum` 需重新核验该块，`file_checksum` 表示整份校验失败。不要在冲突时自动覆盖新版。

## 成员区间下载

所有有读权限的成员可对 `GET F/download?version=N` 传 `Range: bytes=起始-结束`，两端均含，支持单个尾段 `bytes=-1024` 和开放结束 `bytes=1024-`。返回 HTTP 206、`Content-Range`、`X-Chunk-Sha256`、`X-Content-Sha256` 和 `X-File-Version`。前一个摘要针对响应区间，后一个针对完整文件。超界或多个区间返回 416 和 `Content-Range: bytes */总字节数`。省略 Range 仍返回 HTTP 200 完整附件。每段应固定同一版本号，校验每段及合并后的摘要。匿名分享和定向发放不开放分段读取，权限与次数规则保持不变。

## 仅分享预生成画面

1. 所有者或编辑者在可信客户端查看指定版本，将要公开的画面单独栅格化。`POST F/previews?version=N&width=W&height=H` 上传原始 RGBA8 像素。按从左至右、从上至下排列，每像素 4 字节，宽高分别在 1–1600，总像素不超过 1,600,000，正文恰好 `W*H*4` 字节，最多 6,400,000 字节。服务端用白色合成透明像素，只编码 PNG 的 IHDR、IDAT 和 IEND，不接收 PNG 容器、文件路径或图纸脚本。返回 `{id,ready,version,width,height}`。
2. `GET F/previews?version=N` 返回 `{ready,version,id?,width?,height?,createdAt?}`，仅查询本人该版的最新预览。`POST F/shares` 在原分享选项中增加 `showPreview:true` 与 `previewId`。建议显式发送 `{version,ttlSeconds,showPreview:true,previewId,allowDownload:false,showName:false,showComments:false}`。缺少本人对应版本的预览返回 409 `preview_missing`。未给 `previewId` 时绑定本人该版本最新预览。链接创建后不随新预览变化。
3. 访问原分享 `path` 进入领取页，`POST {path}/open` 传 `{download:false,password?}`。响应含 `version`、`allowDownload`、`uses`、`maxUses` 和 `preview:{type:"image/png",width,height,data}`，其中 `data` 是裸 Base64。仅显式许可时附文件名或可见批注文本。`showPreview:true` 时下载与名称默认关闭，未启用预览的历史分享沿用原默认值。禁下载时请求 `download:true` 返回 403，绝不回退到原件。次数、有效期、口令和撤销照常生效。

单账号最多保留 64 张快照。上传时清理已失效的分享引用和本人超过一小时且无链接引用的快照。预览来自发布者选择的像素，服务器不验证画面是否忠实于原图。画面上的标题栏、图章、批注及可辨识信息仍会被看到，分享前应确认裁切范围。网页的 DXF 画面会过滤冻结或关闭图层、不可见父块、媒体及审阅专用图元，不包含审阅包叠加批注。此客户端过滤不代替对外发布前的人工检查，也无法阻止截图。

## 回收站、批量导出与个人清单

| 接口 | 权限、入参与返回 |
| --- | --- |
| `POST W/trash` | 所有者或编辑者传 `{fileIds?:string[],folderIds?:string[]}`，至少一个非空列表，不能回收根目录。选中文件夹会连同未回收的所有后代移入同一批次，返回本批次对象 |
| `GET W/trash` | 所有者或编辑者查看 `{items:[...]}`。每项为 `{id,workspaceId,actor,createdAt,files:[{id,name,folderId}],folders:[{id,name,parentId}]}` |
| `POST W/trash/{id}/restore` | 所有者或编辑者传 `{}`，整批原位恢复，成功返回 `{ok:true}`。上级目录仍被回收时返回 409 `parent_trashed`，同名冲突返回 409 `restore_conflict`，整批回滚 |
| `POST W/export` | 含只读成员在内的工作区成员传 `{fileIds?,folderIds?}`，`folderIds:[""]` 代表根目录。返回 HTTP 200 `application/zip`，最新版本、归档图纸、目录结构和空目录均保留，排除回收站 |
| `GET /v1/recent` | 本账号仍可读取的最近下载或预览文件，按最后访问去重，最多 100 个。`items` 为文件对象加 `lastOpenedAt` 和 `favorite` |
| `POST F/favorite` · `GET /v1/favorites` | 所有成员可传 `{favorite:true}` 收藏或 `false` 取消，返回 `{id,favorite}`。列表只含本人有权读取的收藏文件 |
| `GET /v1/contacts` · `POST /v1/contacts` · `DELETE /v1/contacts/{id}` | 本账号的联系人，提交 `{username,remark?}` 添加或更新，返回 `{id,username,remark}`。只允许共享工作区的其他账号。列表返回 `{items:[...]}`，删除返回 `{ok:true}` |

回收不会删除文件内容、明细版本、批注或原有归档状态，仍占用所有者存储。原来的文件名可以重新使用。回收立即撤销现有分享与定向发放，取消待处理审批和未完成的相关上传。还原后需重新授权，旧链接仍不可用。归档只冻结版本写入，不会撤销已有链接。客户端收到变更事件后应重取文件和目录列表，已回收项不再出现在普通列表中。

ZIP 为标准无压缩存储格式，保留 UTF-8 层级，重复选择只包含一次。最多 1000 项、128 层、合计 256 MiB（含 ZIP 结构），超出返回 413 `zip_limit`，不适于跨平台解压的名称返回 409 `zip_name`。导出完成后再次检查成员及选择范围，发生变化则拒绝发出旧包。

最近和收藏只在当前授权范围内可见，失去共同项目时联系人也会隐藏。个人收藏和备注保留在数据库，再次授权后重新出现。分享二维码使用本工程的本地脚本 `web/qr.js`，调用 `window.KantuQR.draw(canvas, text, scale=5)`。使用 QR Model 2 版本 10-L，UTF-8 长度 1–271 字节。浏览器仅将当前链接绘制到画布，不调用外部服务。二维码与链接具有相同的访问权，口令应另行传递。

## 多人同步审图

同一图纸的成员用 `POST F/live` 和本人会话操作。每次都是 JSON，所有成员只能看到自己已加入房间的状态。主持人与参与者各用自己的成员权限下载锁定版本，信令只传视角和位置。

| `op` | 其余字段与行为 |
| --- | --- |
| `join` | `version?`、`following?`。首次由所有者或编辑者创建房间，默认最新版本。已有房间时加入，指定版本不符返回 409 `live_version` 及 `currentVersion`。只读成员可加入，不能创建 |
| `poll` | 每约 750 毫秒轮询和心跳。未加入时返回 `{phase:"idle"}` |
| `publish` | 仅主持人。`view:{x,y,zoom,page?,layout?,frame?}`，x、y 是水平和垂直平移量除以画布宽高，范围 ±100，zoom 为适合窗口的 0.2–40 倍。可单独发 `laser:[x,y]`，相对画布左上角归一到 0–1，发 null 或 2 秒后消失 |
| `follow` | 参与者传 `following:false` 改为自主看图，`true` 恢复跟随 |
| `handoff` | 主持人传 `peer`，指定已加入的另一位编辑者或所有者的用户名 |
| `leave` · `end` | 离开，或由主持人结束全组会话。主持人离开时移交给在线编辑者，无人接任则结束 |

可选 `view.frame` 为适合窗口时图纸实际显示宽高与画布宽高的比值 `[宽占比,高占比]`，每项大于零且不大于 1。双方都传此字段时，接收端把本机占比除以主持端占比，按两个比值分别缩放平移量和相对于画布中心的激光位置，避免跨屏比例变化导致指示错位。

活动状态为 `{phase:"live",host,version,seq,following,members:[{username,role,following}],view,laser}`。会议按图纸、版本、数据库、登录会话隔离，每账号同一房间限一个登录会话，最多 32 人、128 个并发房间。25 秒未发送心跳即离开。重启清空房间，不向业务历史或幂等表写入视角和激光笔数据。单进程部署，关闭或切换图纸版本前发送 `leave`。

## 项目与协作

| 请求 | 权限与规则 |
| --- | --- |
| `GET W/sync?after=N` | 所有成员。返回原变更游标 `{items,cursor,hasMore}` 加 `project`、`role`、`dashboard` 和跨页最新序号 `latest`。增量应用时仍按 `cursor` 逐页提交。新增事件类型 `project`，重命名和移动仍是 `file`，批注回复变化仍是 `comment`。权限与收件箱分别按原接口查询 |
| `GET W/project` · `PATCH W/project` | 成员读取，所有者修改 `{name?,description?,status?,expectedRevision?}`，返回 `{id,name,description,status,revision}`。`status` 可取 `active`、`paused`、`completed`、`archived`，属于管理标记，不改变访问权限。修订冲突为 409 `project_conflict` |
| `PATCH F` | 编辑者以上可用 `{name?,folderId?,baseVersion?}` 改名或在同一项目内移动，空目录 ID 代表根目录。文件 ID 和版本不变 |
| `GET W/comments?archived=all&author=...` | 全部成员可按作者账号、归档状态 `0`、`1`、`all` 检索工作区批注，返回 `{items:[...]}`，每项带图纸名、文件 ID、版本与回复 |
| `PATCH /v1/comments/{id}` | 有批注权的作者可修改 `{text?,anchor?,archived?}`，编辑者以上可归档或重开他人批注，不能冒名修改文字 |
| `PATCH /v1/replies/{id}` | 有批注权的回复作者可传 `{text}` 修改回复 |
| `DELETE /v1/comments/{id}` · `DELETE /v1/replies/{id}` | 有批注权的作者或编辑者以上可删除。删除主批注会同时移除整条回复串，删除不可撤销 |
| `GET W/approvals?status=pending` | 成员可按 `all`、`pending`、`approved`、`rejected`、`cancelled` 筛选，决策沿用原审批接口 |
