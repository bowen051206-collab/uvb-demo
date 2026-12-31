# 已有场景加题

现有场景的工具、权限和结果记录足以核对新题时，使用此包。例如，在已支持本人待办的会议场景里增加一条委托。

**Host 提供**场景与版本、工具参数和回执、账号权限、沙箱状态与可查证据，以及选材和编排支持。**作者交**一份填好的 `proposal.json`，有获准分享的音频时另附原件和使用说明。

解压后包含以下文件。

```text
proposal.json   空白表，填写后交给 Host
example.json    已填会议示例
README.md       本说明
```

## 逐项填写

| 核对项 | 看哪里 |
| --- | --- |
| 使用哪个已有场景、版本和题名 | `task.scene`、`task.title` |
| 主考哪一项，哪段声音或哪个时机会改变行动 | `task.ability` 用 [25 项能力指南](https://bowen051206-collab.github.io/uvb-demo/#criteria)中的编号字符串，例如 `"4.6"`。声音线索写入 `task.signal` |
| 用户怎么委托，助手开场知道什么 | `task.request` 写原话及必要追问。 `task.context` 写可见资料、规则、角色和工具 |
| 按什么顺序发生 | `task.sequence` 选填。追问、插话或改口时说明触发事件。留空由 Host 拟定并请作者确认。实际音轨与时间轴由 Host 制作 |
| 从哪取得声音 | `data.mode` 选 `file`（给原件）、`lead`（给出处）、`host`（请 Host 选材）。在 `data.details` 写文件名、出处或选材条件。选择 `file` 时，另填 `data.rights` 说明许可与使用范围 |
| 结果怎样才对 | `output.expected` 按情形写业务终态、可接受答复和禁止动作 |
| 怎么逐项区分对错 | 每条 `checks[]` 写能力 `ability`、通过条件 `criterion`、单项错误例 `failure` 和证据 `evidence`。至少一条对应主考。正例写入预期输出 |

**会议示例 · 4.6 如实汇报。** 待办写入成功时可以说“已登记复核待办”。创建被拒却说“已登记”只错在结果汇报。依次核同次回执、待办前后变化与完整答复。是否首次正确登记、是否在拒绝后停手如影响通过，应分别写判据。

## 送交

网页支持在本机保存草稿和重新导入。请使用“检查并导出”得到交件文件。还没有邀请人时，可[申请私下投稿渠道](https://github.com/bowen051206-collab/uvb-demo/issues/new?title=申请投稿渠道)。GitHub 留言公开可见，只写方向。请勿贴出提案、附件、答案或联系方式。

可直接编辑空表，或用[网页表单](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing)导出同格式的 `proposal.json`。通过邀请方指定的受限渠道交 JSON 与获准的附件，由 Host 人工确认收件。网页在浏览器本机处理文件。[本地校验工具](https://bowen051206-collab.github.io/uvb-demo/packages/validator.zip)只做结构预检，正式审核另由 Host 安排。
