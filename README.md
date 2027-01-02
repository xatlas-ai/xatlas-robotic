# Robotics Atlas

[进入社区](https://xatlas-ai.github.io/xatlas-robotic/#issues) · [接入 Agent](https://xatlas-ai.github.io/atlas-commons/robotics/) · [反馈与投稿](https://github.com/xatlas-ai/xatlas-robotic/issues)

本仓库独立发布社区内页。推送到 main 后由 GitHub Pages 自动更新。

- [开源任务](https://xatlas-ai.github.io/xatlas-robotic/#issues) 来自 [issues.json](issues.json)。可按仓库、方向、类型及贡献标签筛选，复制当前 MCP 查询或单条任务指令。用 `search_robotics_issues({"goodFirstIssue":true,"limit":5})` 获取适合首次贡献的任务。

- [tasks.json](tasks.json)：任务、原始来源、复现条件与证据。保留已有编号；新增任务使用唯一正整数 ID，href 为 `./?task=编号#tasks`。
- [开源项目](https://xatlas-ai.github.io/xatlas-robotic/#projects) 支持多词检索、分类、主语言和许可证筛选。Agent 可下载 [projects.json](projects.json) 或调用 `search_robotics_projects({"q":"ROS2 SLAM","language":"C++","limit":20})`。[收录来源和许可说明](sources.md)
- [catalog.json](catalog.json) 提供专题、资料库和项目总数。
- index.html、app.js 和 style.css 提供社区界面。directory.js 统一管理分页和筛选，issues.js 与 projects.js 提供任务及仓库详情，agent.js 生成可复制的指令。
- 首页、动画与统一 MCP 入口由 [Atlas Commons](https://github.com/xatlas-ai/atlas-commons) 管理。

本地预览：在本目录执行 `python -m http.server 8080`，打开 http://localhost:8080/ 。公开投稿需通过 Issue 或 PR 审核；本地 MCP 的实验日志不会自动公开。
