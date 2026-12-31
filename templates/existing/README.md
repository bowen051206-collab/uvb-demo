# 已有场景加题

沿用“会议助手 · meeting v1”的作者填写一份提案。Host 提供已有场景、工具和权限，核对音视频许可并落实播放顺序。

| 填写内容 | 手填位置 |
| --- | --- |
| 场景、题名、主测能力 | `task.scene`、`task.title`、`task.ability`。到 [25 项能力指南](https://bowen051206-collab.github.io/uvb-demo/docs.html#criteria)查能力编号 |
| 会议大意、原件或选材要求 | `data.mode` 用 `file`（附件）、`lead`（链接或出处）、`host`（委托选材）。在 `data.details` 写会议主题、相关片段和来源。提供原件或链接时，用 `data.rights` 写许可与署名 |
| 开场输入和用户提问 | `task.context` 写身份、公开规则、初始可见资料和工具。`task.request` 写用户实际说的话。多轮逐问写时点、原话和可提供的提问音轨 |
| 播放顺序与沙箱回执 | `task.sequence` 写播放、提问、工具等待或插话、答复的顺序。工具题写清何时触发、返回什么字段、状态怎样变化。Host 确认规则并实现沙箱 |
| 正反例与逐条评分 | `output.expected` 写各情形的终态、答复和禁止操作。`checks` 每条绑定能力，写通过要求、单项错例和核查依据。适用问次和正例可记在 `evidence` 的补充说明里 |

空表 ZIP 包含三个文件。

```text
proposal.json  空白表
example.json   已填会议案例
README.md      填写说明
```

手填可用正文。参照 `example.json` 的补充行写法，网页导入时可恢复附测编号、互动步骤、用户提问和勾选的工具。补充行以“UVB 表单补充：”开头，接一行 JSON。音视频链接可在 `data.details` 单列一行，使用“音频原件链接：”前缀。

填写完成后，通过邀请人指定的受限渠道交 JSON 或附音视频 ZIP，等待维护者确认。公开 Issue 只写投稿方向。 [打开网页表单](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing) · [申请投稿渠道](https://github.com/bowen051206-collab/uvb-demo/issues/new)
