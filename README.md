# ultimate-voice-bench

[打开投稿 Demo](https://bowen051206-collab.github.io/uvb-demo/)。网页提供可试听的会议教学题、25 项能力指南和两类投稿模板。问卷在浏览器本机生成 proposal.json，通过邀请方指定的渠道提交。

- [已有场景投稿包](packages/existing.zip)
- [新建或扩展场景投稿包](packages/new.zip)
- [本地提案校验工具](packages/validator.zip)
- [会议音频来源、许可和剪辑说明](audio/CREDITS.md)

解压校验工具后，在解压目录用 Node.js 22 运行 `node contributing/v0.3/proposal/verify-proposal.mjs <proposal.json 的路径>`。
