# Robotics Atlas

[进入社区](https://xatlas-ai.github.io/xatlas-robotic/#tasks) · [接入 Agent](https://xatlas-ai.github.io/atlas-commons/robotics/) · [反馈与投稿](https://github.com/xatlas-ai/xatlas-robotic/issues)

本仓库独立发布社区内页。推送到 main 后由 GitHub Pages 自动更新。

- [tasks.json](tasks.json)：任务、原始来源、复现条件与证据。保留已有编号；新增任务使用唯一正整数 ID，href 为 `./?task=编号#tasks`。
- [catalog.json](catalog.json)：专题和资料库。
- index.html、app.js、drawers.js、style.css、art.js：社区界面、详情与检索。
- 首页、动画与统一 MCP 入口由 [Atlas Commons](https://github.com/xatlas-ai/atlas-commons) 管理。

本地预览：在本目录执行 `python -m http.server 8080`，打开 http://localhost:8080/ 。公开投稿需通过 Issue 或 PR 审核；本地 MCP 的实验日志不会自动公开。
