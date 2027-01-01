# 投稿要交什么

这份手册给出题人和准备工程包的人看。第一次出题可以只填一份表。会写代码的团队也可以把录音、题卡和环境一起交给维护者。

**例子。** 你想考“复核刚才那笔原型成本，帮我记个待办”。选已有会议场景，你写委托、声音线索和判法，维护者用现成待办工具。想考“下单两只蓝杯但别付款”，则要再说明下单、付款、库存和账号各有什么规则。

## 先选你要做的事

- **给现有场景加题。** 工具、账号权限和后台记录都够用时，沿用维护者给的场景版本。
- **做一个新场景或加新规则。** 写明角色、能做什么、工具收到和返回什么、从哪个起点重来，以及什么记录能证明结果。至少给一道能测出新增规则的题。扩展要注明从哪版改、改了什么。
- **接入自己的助手。** 单独交 [Agent 清单](agent-manifest.example.json)、接入代码和用量说明。固定助手和运行版本，凭据由维护者另行配置。

## 两种交法

**网页提案（Level 1）。** 填表后下载 `proposal.json`。有权分享的录音可一起打到 `proposal-bundle.zip`，没有许可时先给线索。维护者补录音、时间轴、场景工具和能用来评分的检查项。

**工程包（Level 2）。** 下载模板，放一份清单、每题的题卡、WAV 和授权说明。建新场景或扩展时再交场景定义和代表题。沙箱代码和参考轨迹可选。维护者在使用之前审环境和代码，收件时不会运行上传的程序。

目前通过邀请人指定的私密渠道交文件。GitHub 可以公开联系维护者，只说想出什么方向的题。只有明确获准公开的教学包适合公开 PR。收到维护者回复才算交件。

## 写清这五件事

| 填什么 | 网页提案 | 工程包 |
| --- | --- | --- |
| 考什么 | 场景、题名、主考能力、听声音才能分清的地方 | 另写题号、题版、场景版与摘要、语言、来源和轨道 |
| 听什么、何时听 | 写录音、线索或请维护者找。新场景必填业务顺序。已有题有不能变的时机也请注明 | 写每个情形、每一问用哪段音、何时触发、等到哪儿结束、断线怎么处理 |
| 助手一开始知道什么 | 用户会讲的原话、账号、提前给的资料和可用工具 | 写角色、规则、开场资料、工具引用。用户原声按时间轴播放，仓库和库存等工具回来的值留在后来 |
| 怎么算办成 | 写不同情形下正确结果、可接受答复和禁止动作 | 各情形分别列起始状态、最终状态、答复、禁止动作和参考 |
| 每项怎么判 | 每条绑定能力与适用问次或情形，写通过条件、正例、单错例与证据。至少一条对应主测 | 写问次、情形、适用轨道、通过、正例、单错例和证据。分别注明整题必查与能力计分 |

专用软件要告诉维护者版本、操作系统、依赖、访问条件和复位办法。普通的播放顺序由维护者安排；你知道非得插在某一刻的地方，就在提案里写清。

## 录音和授权

原录音保留自然停顿。准备工程包时再做 16 kHz 单声道 PCM16 WAV；需要实测重叠的对话，保存成可分别定位的音轨。按波形标片段和有效话音边界，复听最终文件。

**音频来源标准（已定稿）。** 会议主音频（多人会议背景与真实插话）必须 **100% 为真人真实录音**（`origin: "original" | "recorded"`）；触发提问音频（`query`）**允许使用 TTS**，并须在资产清单中如实标明 `origin: "synthetic"`，不得冒充真人录音。

把每个文件的来源、作者或语料库、起止时间、怎样剪过、许可链接和可使用的范围记下来。工程包写进对应题的 `CREDITS.md`。细节不宜公开的授权证明随私下交件寄给维护者。

## 工程参考

[已有场景工程包](../packages/engineering-existing.zip) · [新场景工程包](../packages/engineering-new.zip) · [本地检查工具](../packages/uvb-check.zip) · [外部助手接入申请](https://github.com/bowen051206-collab/uvb-demo/issues/new?template=03-agent-onboarding.yml)

### 文件与格式

```text
uvb-package.zip
├── manifest.json
├── scene.json                新建或扩展必交
├── sandbox/
│   └── business.py           可选参考实现
└── tasks/<task-id>/
    ├── task.json
    ├── audio/a01.wav
    ├── CREDITS.md
    └── examples/             可选参考与反例
```

工程包根目录为 `manifest.json`，版本 `uvb-package/0.4`，列出题号、作者、许可、路线和 `scene: {id, version, sha256}`。Existing 从已登记的场景取文件，包内不附 `scene.json`。New 自带场景，且 `scene.samples` 须与 `manifest.tasks` 一致。Extended 加同结构的 `extends`，沿用场景编号并递增版本。场景摘要沿用 v0.3 的排序键 JSON 摘要。

题卡五要素是 `task / data / input / output / rubrics`。工程题标 `uvb-task/0.4`；正式提案的 `kind` 为 `submission`，带音频的教学例为 `demo`。兼容 `voice-task/0.3` 单题或同包旧题，使用 `metrics`，不要和 `rubrics` 同时出现。每段 WAV 用中性文件名，写在 `data.assets[].file` 并计算 WAV 文件 SHA-256。

网页与手填用同一 `voice-proposal/0.3.1`，将五要素写入 `task`、`data`、`task.sequence`、`task.request`、`task.context`、`output.expected` 与 `checks[]`。扩展表单信息保存在既有文本字段的末行，写法见 [已有场景模板](../templates/existing/README.md)和 [新场景模板](../templates/new/README.md)。编译器接收提案后由维护者补题。会议工程包能离线准备审题材料。非会议教学工程包可通过 `uvb check`，接入 P88 前需登记场景并实现适配。

### 本机检查

解压 `uvb-check.zip`，用 Node.js 22 在解压目录运行 `node contributing/v0.4/uvb.mjs` 加子命令。也可用 `npm install --global --offline --ignore-scripts --no-audit ./contributing/v0.4` 后使用：

```sh
# 1. 从 Level 1 提案一键生成 Level 2 工程包骨架（支持 --audio-dir 接入真实 16 kHz WAV）
uvb init-package ./proposal.json ./my-package --scene ./host-registered-scene.json --audio-dir ./wavs

# 2. 结构预检（同时支持 uvb-agent/0.5 与旧版 0.4）
uvb check ./proposal.json
uvb check ./author-package --scene ./host-registered-scene.json
uvb check ./new-package
uvb check ./extended-package --base-scene ./original-scene.json
uvb check ./agent-manifest.json
uvb check ./teaching-example --scene ./registry/meeting.json --demo
```

程序检查文件树、场景摘要、题号、问次和情形引用、能力绑定、WAV 与摘要、显式答案标记和禁用字段。轻量问卷输出 `PROPOSAL_ONLY`，工程包为 `STRUCTURE_ONLY`，教学例为 `DEMO_ONLY`。这些结果只说明结构，仍需复听、核权和审题。通过预检不会触发交接、运行或评分。工程示例及检查工具可在 [交付文件](../contribute.html#engineering) 下载。

### 维护者交接

先对提案运行 `uvb check`，或使用 v0.3.1 的 `verify-proposal.mjs`。正式收件保存原 JSON、附件和工作单。P88 将提案标为「待制题」，须另核结构预检回执。Host 按以下对照制作候选题卡。

| 作者给什么 | v0.3.1 字段 | Host 还要核什么 |
| --- | --- | --- |
| 会议大意、原声线索、许可、每问原话和录音位置 | `data.details`、`data.rights`、`task.signal`、`task.request` | 核对许可与实际附件。将会议原声、逐问提问音轨和插话按文件与片段对应。尚无音轨的提案可收件，正式审题前要补齐 |
| 助手身份、开场可见资料、公开规则和可用工具 | `task.context`，新建或扩展另有 `scene.*` | 已有场景核正式版本及工具列表。新场景核角色权限、入参与返回、初态、重置和适配器。扩展另核原版本及改动 |
| 播放顺序、问次与触发、建议的沙箱回执和时机 | `task.sequence` | 实现并核验音频触发和工具运行脚本。沙箱按设定时点返回工具结果，开场资料只放当时可知的信息 |
| 各情形的终态、答复、禁止操作及逐条判法 | `output.expected`、`checks[]` | 为每条匹配问次、情形、轨道、公开题面依据和独立证据。核对终态、答复与禁止操作都有判项，再完成两轮独立审题和人工确认 |

网页填的扩展信息沿用各文本字段里的「UVB 表单补充」行。收件工作单保留这些内容，由 Host 核对并落实到题卡。播放时间轴、可执行沙箱及审签材料要另行准备。助手只接收核准的开场输入、原声和本轮实际工具回执。私有预期、反例和判据单独交评审。 [怎样出题](AUTHORING_ZH.md) · [P1 五步](../docs.html#proposal-intake) · [平台如何接上](PLATFORM-BRIDGE_ZH.md)
