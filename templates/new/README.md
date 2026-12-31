# 新建或扩展场景

需要新的工具、权限、业务状态或取证方式时，使用此包。扩展时写明原场景版本和改动，代表题要实际覆盖改动。

**作者交**同一份 `proposal.json` 中的场景定义和一道完整代表题，有获准分享的素材时另附。**Host 提供**格式和适配支持，按核准的业务定义实现或接入工具、模拟数据、重置与回执，并把业务顺序转换成实际播放和运行配置。

解压后包含以下文件。

```text
proposal.json   空白表，含场景定义和代表题
example.json    已填购物示例
README.md       本说明
```

## 先定义业务环境

| 核对项 | 看哪里 |
| --- | --- |
| 谁在什么场合办什么事，旧场景改了什么 | `task.scene` 写场景名与原版本，`scene.scope` 写角色、业务范围和改动 |
| 谁能查、谁能写，哪些操作需另行授权 | `scene.permissions` |
| 每项业务操作的输入、返回、读写效果及拒绝回执 | `scene.tools`，确实无需工具可填“无” |
| 每个情形的起始数据和再次运行的重置点 | `scene.initial` |
| 怎样区分业务终态，能查到什么证据 | `scene.outcomes` |
| 是否需要专用软件 | `scene.environment.mode` 默认 `uvb-python`。选 `special` 时须填 `software`、`version`、`os`、`access`（许可和访问方式）、`reason`（哪一步或哪类证据需要它） |

## 再写代表题

| 核对项 | 看哪里 |
| --- | --- |
| 题名、主考能力及关键声音 | `task.title`、`task.ability`、`task.signal`。从 [25 项能力指南](https://bowen051206-collab.github.io/uvb-demo/#criteria)选一个编号字符串，例如 `"4.6"` |
| 原话与开场可见资料 | `task.request`、`task.context` |
| 业务顺序与各情形 | `task.sequence` 必填。逐问说明起点、触发、分支、未触发怎么处理和何时结束。具体时点由 Host 依据原声和可观测事件落实 |
| 声音来源 | `data.mode` 选 `file`（给原件）、`lead`（给出处）、`host`（请 Host 选材）。在 `data.details` 写文件名、出处或选材条件。选择 `file` 时，另填 `data.rights` 说明许可与使用范围 |
| 各情形的预期结果 | `output.expected` 写终态、可接受答复和禁止动作 |
| 独立判据 | 每条 `checks[]` 写能力 `ability`、适用条件 `trigger`、通过条件 `criterion`、正例 `positive`、单项错例 `failure` 和证据 `evidence`。至少一条对应主考 |

**购物示例 · 4.6 如实汇报。** 待支付回执送达后，说“两只蓝杯已下单，等你付款”可通过。订单正确却说“已付款”只错在汇报，检查同次回执、订单、支付流水和完整答复。订单终态、额外建单或换货若各自影响通过，应单独设判据。付款尝试要看操作记录，支付流水只能证明是否实际付款。

## 送交

网页支持在本机保存草稿和重新导入。请使用“检查并导出”得到交件文件。还没有邀请人时，可[申请私下投稿渠道](https://github.com/bowen051206-collab/uvb-demo/issues/new?title=申请投稿渠道)。GitHub 留言公开可见，只写方向。请勿贴出提案、附件、答案或联系方式。

可直接编辑空表，或用[网页表单](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new)导出同格式的 `proposal.json`。通过邀请方指定的受限渠道交 JSON 与获准的附件，由 Host 人工确认收件。网页在浏览器本机处理文件。[本地校验工具](https://bowen051206-collab.github.io/uvb-demo/packages/validator.zip)只做结构预检。Host 用正例、业务拒绝和单项错例核对沙箱及证据后再安排审核。
