# UVB Contributor Package v0.4

## 选择渠道

| 入口 | 渠道 | 交付 |
| --- | --- | --- |
| Level 1 业务提案 | 网页填写，导出后交邀请方指定的受限渠道 | `proposal.json` 使用 `voice-proposal/0.3.1`。可把获准的录音一同装入 `proposal-bundle.zip`。Host 补足音轨、时间轴、沙箱和判据实现 |
| Level 2 工程目录包 | 通过 GitHub 联系维护者；由维护者提供受限交件入口。仅明确获准公开的教学包可发公开 PR | 包根目录包含 `manifest.json`，每题有可验证的 WAV、逐问时间轴、输入、预期和判据；运行 `uvb check` |
| 外部 Agent | 通过 GitHub 联系维护者获取受限交件入口 | 提交 `agent-manifest.json`、薄适配器和计量映射；凭据通过 Host 另行配置 |

两档都区分 **Existing（已有场景加题）** 和 **New/Extended（新建或扩展场景）**。现有工具、账号权限、数据、重置与证据足够时选 Existing，引用 Host 提供的确切场景版本。New 由业务专家定义变化，交至少一题能实际覆盖新增规则的代表题。扩展时另锁原版本，保持场景编号并递增版本。

## 作者交件前逐项确认

| 项目 | Level 1 必填或选填 | Level 2 必填或选填 |
| --- | --- | --- |
| 场景与题目 | 必填场景、题名、主考能力和关键声音；升级既有场景时说明原版与变化 | 必交 `manifest.json` 与每题的 `task.json`。Existing 从 Host 获取已登记的场景文件；New 另交 `scene.json` 与代表题；Extended 再填 `extends` |
| 听到与开场已知 | 必填用户原话、开场资料、素材来源或查找线索；新场景必填业务顺序，旧场景有强制时机时写清 | 必填逐情形、逐问时间轴及可见工具、语音触发、结束和断连处置。工具跑完才返回的数据从开场资料中移除 |
| 做对与取证 | 必填各情形预期、通过条件、单错例和证据，至少一项对应主考；新场景每条另填触发与正例 | 必填逐情形初态与终态、可接受答复、禁止动作和原子判据。每条绑定能力、问次、证据和适用轨道 |
| 环境 | 既有用 Host 现成环境；新场景交角色、规则、工具、初态、重置和结果。Host 拟时间轴并实现或接入沙箱 | 参考业务代码与轨迹可选。专用运行环境另交版本、依赖、访问条件和复位方式。Host 审核后安装，上传的代码不直接执行 |
| 音频 | 有授权可附文件及逐轨许可说明；没有授权时只交素材线索，请 Host 选材 | 每个引用音频交 WAV、摘要和逐轨 `CREDITS.md`。角色对话和关键重叠片段要能独立定位 |

录音保留原始取样和自然停顿，处理副本转为 16 kHz 单声道 PCM16（遇双工按可独立定位的音轨分别保存）。用波形确定片段起止和有效话音边界，复听成品，记录剪辑、重采样或去标识处理。授权说明逐轨列文件、来源链接或归档出处、时间范围、作者或数据集、许可依据、允许的用途和署名。私有许可证明随受限材料交 Host。正式题用可核权的真实语音；合成教学音频显式标记。

## 五要素及兼容映射

| 对外要素 | 业务编辑器 v0.3.1 | 工程目录 v0.4 |
| --- | --- | --- |
| `task` | 场景、题名、主考能力、关键声音 | 题号、题版、场景版与摘要、语言、目标、主考、轨道、来源与声音必要性 |
| `data` | 素材来源 `data`、顺序 `task.sequence` | `assets` 声音片段和授权、`timeline` 逐问播放、触发、结束及断连处置 |
| `input` | `task.request` 与 `task.context` | 角色、规则、公开资料及工具引用，委托原声由 `data` 按时播放 |
| `output` | `output.expected` | 逐情形初态、业务终态、可接受答复、禁止动作与参考 |
| `rubrics` | `checks[]` | 每行能力、问次、适用情形、通过条件、正例、单错例与按轨取证；在 v0.3 校验器中只改字段名为 `metrics` |

`manifest.json` 标记 `uvb-package/0.4`。每题的 `task.json` 标记 `uvb-task/0.4`，保留 `kind`（实际提案用 `submission`，有音频的教学例用 `demo`）。v0.3 的 `voice-task/0.3` 仍可作为单题或同一包内题目，沿用 `metrics`。同一题不能同时用 `metrics` 和 `rubrics`。网页与手填仍使用同一份 v0.3.1 问卷，结构检查通过只说明可以准备制题。

## Level 2 文件树

```text
uvb-package-<id>/
├── manifest.json
├── scene.json                新建或扩展必交
├── sandbox/                  可选，参考实现或依赖说明
│   └── business.py           Host 审核并绑定后可接入
└── tasks/<task-id>/
    ├── task.json
    ├── audio/a01.wav         16 kHz 单声道 PCM16
    ├── CREDITS.md            各轨来源与使用权
    └── examples/             可选，参考轨迹与单错例
```

清单列出题号、作者、许可、路线与 `scene: {id, version, sha256}`，扩展另有同结构的 `extends`。场景摘要复用 v0.3 的排序键 JSON 摘要。Existing 包不含 `scene.json`，校验时传入 Host 已登记的原文件。New 包的 `scene.samples` 与 `manifest.tasks` 须一致。原件按 `data.assets[].file` 在 `audio/` 下用中性文件名登记，使用 WAV 文件的 SHA-256。附带参考脚本只作为审核材料，检查器不会执行。

## 本地预检

解压 `uvb-check.zip`，在其根目录使用 Node.js 22。可以直接运行 `node contributing/v0.4/uvb.mjs check`（后接同样参数），或运行 `npm install --global --offline --ignore-scripts --no-audit ./contributing/v0.4` 后使用以下命令。保留解压目录供本机命令读取。

```sh
uvb check ./proposal.json
uvb check ./author-package --scene ./host-registered-scene.json
uvb check ./new-package
uvb check ./extended-package --base-scene ./original-scene.json
uvb check ./teaching-example --scene ./registry/meeting.json --demo
```

预检检查文件树与版本、现有场景摘要、题与情形引用、能力绑定、WAV 文件与摘要、结构化防泄题字段和显式答案标记。不能证明语义无泄漏、授予权利或替代人工独立审核。教学包输出 `DEMO_ONLY`，工程提交输出 `STRUCTURE_ONLY`，轻量问卷输出 `PROPOSAL_ONLY`。各类结果均不能自动触发交接或运行。

Host 经独立复核后按同版分开开场与音轨、运行端初态与回执、评分端预期及判据。被测助手只获得有权看到的资料。留出集、内部材料和未准公开的原件在受限目录。

在 [工程示例](../docs.html#engineering-examples) 逐个查看或复制完整 JSON、参考 [Python 沙箱](business.py) 和命令；外部 Agent 用 [清单示例](agent-manifest.example.json)，凭据由 Host 另行配置。参见 [题型及判据](AUTHORING_ZH.md) 与 [Platform 对接](PLATFORM-BRIDGE_ZH.md)。
