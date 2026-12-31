## 变更类型

- [ ] 已有场景加题（`uvb-package/0.4`, `route: "existing"`）
- [ ] 新建或扩展场景（`uvb-package/0.4`, `route: "new"`）
- [ ] 外部 Agent 接入清单（`uvb-agent/0.5`）
- [ ] 公开网页 / 文档 / 样式更新

## 提交内容概要

<!-- 简要说明改动范围、场景 ID / 版本、主考能力编号或模型快照。 -->

## 本地检查回执

请粘贴 `uvb check` 的退出码与 JSON 输出摘要（不含私有音频、参考答案或凭据）：

```text
# node contributing/v0.4/uvb.mjs check <target>
```

## 安全与规范自查

- [ ] 未包含未授权的私有录音、参考答案、API Key、凭据或内部 IP
- [ ] 所有文档与页面未使用任何 LaTeX 数学定界符（金额统一写 USD 或 元）
- [ ] 涉及音频文件均为 16 kHz 单声道 PCM16 WAV，并已更新 `CREDITS.md`
- [ ] 如为 `uvb-agent/0.5`，已逐层声明五层 `cancellation`（`inference` / `running_tool` / `stale_result` / `queued_audio` / `played_audio`）与 `billing_mode`
