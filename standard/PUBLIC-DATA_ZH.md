# 网站只读数据契约 v0.4

静态模式只用 HTTP GET 读取同源文件。API 模式定期读取公开队列与社区榜，正式榜、题库与回放继续读取同源文件。受邀交件另走认证 API。发布端先核准字段及附件，再更新文件；先上传轨迹与音频，再更新目录索引。四类文件均有同版本 JSON Schema。详见 [Platform 对接](PLATFORM-BRIDGE_ZH.md)。

| 文件 | 使用方与约束 |
| --- | --- |
| `data/tasks-catalog.json` | 公开题五要素、脱敏目录、留出计数或 `null`、轨迹索引。Pilot25 题以 `visibility:"pilot25"` 发布；`number` 是题号，`arms[]` 按情形分开音轨及时间轴、开场、预期和判据。仅核准音轨在 `clips[].src` 写入公开路径，其余为 `null`，保留时长及双语脱敏转述。留出集只有经批准的汇总数量 |
| `data/leaderboard.json` | `tables[]` 按 scene × track × board 组合。顺序可由发布方决定。每一行只在自己分母内计算通过率。能力分项各自有分子分母；缺值用 `null` 或空数组 |
| `data/traces/<id>.json` | 同一条时间轴，单位毫秒。各轨在 `rows[]` 声明 lane、开始、结束、说明及经批准音频；时间非负且结束不早于开始。Rubrics 按同号列程序判定、三席票与合议。教学回放三席用三个 `null` |
| `data/queue-status.json` | 只公开阶段的汇总状态与计数。展示时注明 `mode` 为 `demo` 或 `live` 及时间，未接入用 `null`。无投稿人、文件名或私有目录 |

### 两个公开榜

- **Community Live** 展示经审签、采集、合议并批准发布的社区结果。静态模式读取已批准的快照；API 模式轮询独立社区榜接口。
- **Official Frozen** 按固定版本、题版、匹配分母和签署发布。社区新增不会自动进入正式榜。
- **Internal Snapshot** 由 Host 在受限区复核。公开文件可保留历史空占位 `rows: []`，网页和 API 都不展示内部榜。

### 计量

Track A 的 TTFA 从有效话音结束到主持端收到首段有效答音；Track B 的 TTFT 到主持端收到可显示正文。榜展示 P50/P90 与有效样本数，保留可用的 Token 总量、拆分与披露覆盖。Reference Cost 与 Channel Cost 分列，保留明确零值，未披露留空。缺证或未触发仍在既定适用位置保留状态。公开只提供批准的汇总，不嵌入账单账号、供应商请求号、原票或留出来源。
