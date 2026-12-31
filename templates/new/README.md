# 新建或扩展场景

提交场景规则和一道代表题。扩展已有场景时，写明原版本和改动。Host 与作者确认业务规则，再实施沙箱、工具回执和可核查的评分。

| 填写内容 | 手填位置 |
| --- | --- |
| 领域、场景与权限 | `task.scene` 写领域或场景名称。`scene.scope` 写任务范围、为什么选这道代表题。扩展注明原场景和改动。`scene.permissions` 写允许和禁止的操作 |
| 工具与测试条件 | `scene.tools` 写业务工具、参数及返回字段。可注明慢工具、中途取消、报错和越权拦截。无业务工具可填“无” |
| 初始状态与对照情形 | `scene.initial` 说明初态和重置方式。`scene.outcomes` 给各情形的变化及正确结果 |
| 适用轨道与运行环境 | 在 `scene.scope` 说明 Track A/B 的适用性。`scene.environment.mode` 可选 `uvb-python` 或 `special`，专用软件另填名称、版本、操作系统、许可与原因 |
| 真人音视频与代表题 | `data` 写素材大意、来源和许可。`task.context` 写开场可见资料和工具，`task.request` 逐问写原话、时点和音轨。`task.sequence` 写事件顺序及该题的工具回执设置 |
| 正反例与评分规则 | `output.expected` 写各情形的终态、答复和禁止操作。每条 `checks[]` 对应一项能力、适用情形、通过要求、正例、单项错例和核查依据 |

空表 ZIP 包含三个文件。

```text
proposal.json  含场景定义的空白表
example.json   已填购物案例
README.md      填写说明
```

参照 `example.json` 的补充行填写，可恢复网页里的测试条件、对照情形和轨道选择。音视频来源和用户提问的写法见 [已有场景空表](../existing/README.md)。

填写完成后，通过邀请人指定的受限渠道交 JSON 或附音视频 ZIP，等待维护者确认。公开 Issue 只写投稿方向。 [打开网页表单](https://bowen051206-collab.github.io/uvb-demo/proposal.html?route=new) · [申请投稿渠道](https://github.com/bowen051206-collab/uvb-demo/issues/new)
