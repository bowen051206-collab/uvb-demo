# Ultimate Voice Bench 投稿 Demo

UVB 评测助手能否在用户打断、改口或指代前文时，按照最终要求和授权办事。我们用原声、工具操作、业务记录和完整答复核实结果。先[听会议题](https://bowen051206-collab.github.io/uvb-demo/#sample)，再看[任务规范](https://bowen051206-collab.github.io/uvb-demo/#spec)。

网页与离线填写都交一份 `proposal.json`（`voice-proposal/0.3.1`）。网页可将未填完的内容保存为本机草稿，下次导入续写。正式交件时用“检查并导出”，再把文件私下交给邀请人。还没有邀请人时，可[申请私下投稿渠道](https://github.com/bowen051206-collab/uvb-demo/issues/new?title=申请投稿渠道)。GitHub 留言公开可见，只写方向。请勿贴出提案、附件、答案或联系方式。

| 入口 | 网页表单 | 直接填写 |
| --- | --- | --- |
| 已有场景加题 | [空表](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing) · [会议示例](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=existing&view=example) | [空表 JSON](templates/existing/proposal.json) · [示例 JSON](examples/existing.json) · [填写说明](templates/existing/README.md) · [ZIP](packages/existing.zip) |
| 新建或扩展场景 | [空表](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new) · [购物示例](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new&view=example) | [空表 JSON](templates/new/proposal.json) · [示例 JSON](examples/new.json) · [填写说明](templates/new/README.md) · [ZIP](packages/new.zip) |

每个投稿 ZIP 解压后有 `proposal.json`（空表）、`example.json`（已填例）及 `README.md`（该类填写说明）。提交时交填好的 `proposal.json` 和获准分享的附件。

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
