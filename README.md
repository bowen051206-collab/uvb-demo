# Ultimate Voice Bench 投稿 Demo

UVB 对照原声、工具操作、业务记录和完整答复，评估助手是否按用户最后的要求和授权办事。公开站提供 Pilot25 的 25 道会议题。购物仅作为新场景投稿范本；购物、客服和日程尚未接入公开评测。 [打开公开站](https://bowen051206-collab.github.io/uvb-demo/)

## 两档交付

- **Level 1 · 网页提案。** 分步填写、保存草稿或导入续写。导出统一的 `voice-proposal/0.3.1`，也可将获准音频附在 ZIP 中，通过邀请方指定的受限渠道交件。 [打开投稿页](https://bowen051206-collab.github.io/uvb-demo/contribute.html)
- **Level 2 · GitHub 侧目录包。** 交 `uvb-package/0.4`。可先用 `node contributing/v0.4/uvb.mjs init-package <proposal.json> <out-dir> --audio-dir <wavs>` 生成骨架，再运行 `uvb check` 预检，通过 GitHub 三类结构化表单（`.github/ISSUE_TEMPLATE/`）联系维护者交件。公开留言只写方向。 [已有场景 ZIP](packages/engineering-existing.zip) · [新建或扩展 ZIP](packages/engineering-new.zip) · [下载检查工具](packages/uvb-check.zip)
- **外部 Agent。** 交 `uvb-agent/0.5` 清单（支持 `track`、`session_protocol`、`returns_platform_tool_ack`、完整五层 `cancellation` 与 `token / duration_seconds / hybrid` 计费模式，向下兼容 `0.4`）、薄适配器和计量映射。 [清单示例 v0.5](standard/agent-manifest.example.json) · [Schema](standard/agent-manifest.schema.json)
- **100×10 双轨榜单同步。** `node scripts/sync-100x10-portal.mjs` 自动校验并同步 T4 产出的 `uvb-leaderboard-100x10/1` 总表（拒绝私钥/内网 IP，严格分列 `Channel Cost` 与 `Reference Cost`）。

[工程包规范](standard/PACKAGE_ZH.md) · [网站只读数据契约](standard/PUBLIC-DATA_ZH.md)

## Level 1 空表与已填示例

| 入口 | 网页表单 | 直接填写 |
| --- | --- | --- |
| 已有场景加题 | [空表](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing) · [会议示例](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing&view=example) | [空表 JSON](templates/existing/proposal.json) · [示例 JSON](examples/existing.json) · [填写说明](templates/existing/README.md) · [ZIP](packages/existing.zip) |
| 新建或扩展场景 | [空表](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new) · [购物示例](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new&view=example) | [空表 JSON](templates/new/proposal.json) · [示例 JSON](examples/new.json) · [填写说明](templates/new/README.md) · [ZIP](packages/new.zip) |

上表的空表 ZIP 含 `proposal.json`（空表）、`example.json`（已填例）及 `README.md`（该类填写说明）。提交时交填好的 `proposal.json` 和获准分享的附件。

## 从填写到收件

1. **选择类型。** 复用场景已有工具、权限、状态和证据时选已有场景。需要增加或改变这些业务规则时，提交场景定义和一题代表题。
2. **检查材料。** 有原件时写明素材来源与使用权限。每个预期结果、禁止操作及可独立失败的业务行为都要能找到判据与证据。[会议音频来源与许可](audio/CREDITS.md)
3. **交给 Host。** 浏览器本机读取和导出。邀请方提供受限渠道，Host 人工确认收件并复核原件、授权、业务规则和判据。真实提案、原件和私有判据通过该渠道交付。
4. **验收题目。** Host 用作者给出的定义实现可重置沙箱及播放时间轴。已有场景未提供业务顺序时，Host 拟定后请作者确认。预期和判据留在评分侧。正式出题需独立审核及签署，采集另需运行授权。

解压[本地校验工具](packages/validator.zip)，在解压目录用 Node.js 22 运行以下命令。

```sh
node contributing/v0.3/proposal/verify-proposal.mjs "/path/to/proposal.json"
```

成功时返回 `PROPOSAL_ONLY`。检查覆盖字段、条件项及能力编号。Host 另核声音是否清晰、素材许可、题意和判据覆盖、沙箱行为与证据。该工具没有收件、审签、运行或评分权限。

## 设计参考

- ALE 的公开专家指南和论文把任务、输入、软件、预期交付物及评价方式分开，并展示从专家投稿到工程实现和复核的过程。 [ALE 投稿指南](https://agents-last-exam.org/submit) · [ALE 论文 §2.3](https://snorkel.ai/pdfs/agents-last-exam.pdf#page=5)
- SkillsBench 的贡献文件明确列出任务、可复现环境、参考执行和结果验证。维护者指南在结构检查和参考执行之后还要求人工核对题意、环境、产物与判据。 [贡献文件](https://github.com/benchflow-ai/skillsbench/blob/main/CONTRIBUTING.md) · [维护者验收](https://github.com/benchflow-ai/skillsbench/blob/main/MAINTAINER.md)

## 本机查看冻结答卷

在网站根目录运行 `node scripts/preview-replays.mjs "<本机 ReviewCurrent.html 的路径>"`，打开 [本机 Traces](http://127.0.0.1:8791/uvb-demo/traces.html)。选择与此次审核对应的 P88 原版工作台文件（含 data 和 media 两个 JSON 区块）。只读预览从该档案中按题号、情形和模型取一份答卷，呈现原版判据、原票、当时的合议及整题结论。题卡改版后仍按各自的判据核读。没有原票条目的位置保持缺项。

公开站只读取站内核准材料。[公开数据范围](standard/PUBLIC-DATA_ZH.md)
