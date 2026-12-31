# UVB Platform 对接契约 v1

当前公开站使用 `static-demo`。下文定义 Platform 部署时应实现的前后端契约。发布配置只保存公开地址和显示参数。公开站默认无上传入口，照常提供 JSON／ZIP 下载和私密交件说明。

## 三个平面

| 平面 | 接收与存放 | 向外提供 |
| --- | --- | --- |
| Public Website Plane | 教学题、经许可音频、已批准榜单切片和经过汇总的队列状态。GitHub Pages 可公开访问并被缓存 | 编写与本机导出、公开目录、教学回放、Official Frozen；启用 API 时另读 Community Live |
| Authenticated Intake API Plane | 验证受邀作者身份，接私有提案或工程包；原件写入受限隔离区，登记哈希、所属作者、版本和审计日志 | 作者只能查询自己的投稿，审核员按角色读取待审工作单；独立的公开读接口只出脱敏快照 |
| Held-out Eval Plane · Host 35 | 题版锁、留出题、评测凭据、原始音频、回执和私有判据存于 Host 的受限区。P2 只获得本情形的可见输入及运行配置；P3 才收到私有判据及 P2 原件 | 只有经人工批准的脱敏发布包可出站。无来自网页的 Host 35 路由或直接执行入口 |

Intake 到 Host 采用经授权的内部工作单和独立服务身份。客户端拿不到对象存储地址、内部服务地址、留出计数明细或模型密钥。公开 JSON 生成前核对字段、许可与污染风险。队列仅按阶段聚合；样本过小时省略或将计数记为 `null`。

## HTTP v1

`apiBaseUrl` 是受信的 HTTPS 来源（允许跨来源部署），所有下列路径从该来源根目录起算。私有接口要求作者在受限渠道领到短时、有范围的提交凭据，使用 `Authorization: Bearer <invite-token>`。前端仅在当前页面使用凭据，不写 URL、磁盘或日志。服务端核验到期时间、作者白名单、权限（`submission:write`／`submission:read:self`）、每作者额度和速率，并记录审计 ID。公开 GET 无认证。跨来源部署只放行经登记的 Pages 来源；预检允许 GET、POST、Authorization、Content-Type、Idempotency-Key。响应无凭据重定向，私有响应使用 `Cache-Control: no-store`。

| 方法与路径 | 请求 | 成功响应 |
| --- | --- | --- |
| `POST /api/v1/submissions` | `multipart/form-data`，`kind`∈{`proposal`, `package`}，`file` 恰好一份，另传 `Idempotency-Key`（UUID）。proposal 接 UTF-8 JSON 或以 `proposal.json` 为根入口的 ZIP；package 接以 `manifest.json` 为根入口的 `uvb-package.zip` | `202`，`{schema, id, state, updated_at, next_action}`；状态资源须已可查询。同键同内容重放返回同一 ID |
| `GET /api/v1/submissions/{id}` | 同一作者凭据；ID 为 16–80 个 URL 安全字符（字母、数字、下划线和连字符） | `200`，同一结构。GET 不改变状态，作者不能查询其他人的 ID |
| `GET /api/v1/queue-status` | 公共 GET | `200`，`uvb-queue/0.4`，`mode:"live"`，只含阶段汇总 |
| `GET /api/v1/leaderboard/community` | 公共 GET | `200`，`uvb-leaderboard/0.4`，只含 `community_live` 的已签发切片，按场景和轨道分表 |

私有回执 `schema` 固定为 `uvb-submission/1`，`updated_at` 为 RFC 3339 UTC，`next_action` 为 `null` 或 `correct_and_resubmit`、`respond_via_invite`。客户端按固定中文提示渲染，不显示任意服务端文本。错误响应使用 `{ "error": { "code": "...", "request_id": "..." } }`。常用状态码为 400 格式错误、401 无效或过期、403 无权限、404 无可见记录、409 同键不同内容、413 超限、415 类型不符、422 文件不合规、429 限流、503 服务暂不可用。429／503 可用 `Retry-After` 建议重试间隔。

幂等键按已认证作者分域。原子保存键、文件摘要、kind 和回执，至少保留七天或覆盖最长重试窗口，取更长者。超时后用原键、原 kind 与相同字节重试；同键不同内容拒绝。修订为新投稿，审核员在私有档案中关联旧 ID。不同幂等键提交相同摘要由 Gate 0 去重，不能重复排队。提案 JSON 上限 1 MiB，ZIP 上传上限 64 MiB、解压上限 128 MiB 且不超过 256 个条目。入口检查内容签名、大小、归一化路径、扩展名、ZIP 重名/链接/嵌套压缩包和文件树。拒绝异常路径、密钥或未许可材料，隔离后再做白名单文件和授权检查；上传成功仅代表收件，任何附件都不在 Intake 内执行。服务端不得信任浏览器校验。

## 状态与交接

| 状态 | 谁负责进入 | 进入下一步的条件 |
| --- | --- | --- |
| `RECEIVED` → `GATE0_PRECHECK` | API 写入原件与回执后自动排预检 | 结构、摘要、去重、防泄题、安全扫描通过。检查失败形成回执 |
| `PENDING_AUTHORING` · Level 1 | Gate 0 自动分流 | Host 补齐音频、逐问时间轴、环境与判据，作者确认业务真值，产出候选题 |
| `P1_BLIND_AUDIT` · 两档汇合 | Level 2 从 Gate 0 入队；Level 1 由 Host 完成制题后入队 | 两席分两阶段盲审，人工终审签署。新建或扩展场景先审代码、依赖、初态、权限和取证，再批准关联题版 |
| `P2_SANDBOX_RUN` | Host 核同版 P1 回执并另行授权，由 35 号机执行器领取 | 按准入轨道采集音频／文字、时间、Token、成本和工具证据，交齐本批回执。断连或缺证暂停该批，禁止盲重发 |
| `P3_DUAL_EVAL` | 程序校验 P2 回执后生成判卷包 | Channel A 客观证据与 Channel B 三席语义票分别核验；人工处理缺证、分歧与发布资格 |
| `PUBLISHED` | 人工签发发布范围后，发布服务更新公开切片 | 数据方保存版本、匹配分母、签发与替换记录。Public Plane 只读发布物 |

中间可进入 `NEEDS_CHANGES`、`REJECTED` 或 `BLOCKED`。作者通过邀请渠道补材料；Host 保存旧题版和失败回执，重新审核后的新版本以新工作单进入。不得由网页跳过审核或触发 P2。正式归档还应记题版、场景摘要、证据引用、授权时间及责任人。

## 前端切换与双榜隔离

配置文件为 [data/platform-config.json](../data/platform-config.json)，结构见 [platform-config.schema.json](platform-config.schema.json)。切换时只设置 `mode: "platform-api"`、已验收的 `apiBaseUrl` 及对应的 `dataEndpoints`。允许 5–300 秒轮询。启用后在 Contribute 选择 JSON／ZIP、输入邀约凭据并主动提交，也可用回执 ID 查进度；榜单同时刷新 Community Live 与队列。打开或填写本地问卷不会上传。API 失联时标注暂时不可读或保留最近成功值并标注；正式榜继续读取站内冻结文件。

- **Community Live** 读已批准的公开切片。可增量发布，分别保留 Track A／B 与各行分母。
- **Official Frozen** 由站内 `data/leaderboard.json` 发布，用冻结版、同题分母和独立签发，禁止用社区切片覆盖。
- **内部复核** 留在 Platform。静态数据可以保留无分数的旧占位，网页和 API 都不展示内部榜。

上线前先用接收端测试夹具验契约，再由 Host 验 CORS、身份隔离、幂等、限制、人工闸口和两榜独立发布。回退只切回 `static-demo`，在途收件由 Host 保持原回执并另行处理。
