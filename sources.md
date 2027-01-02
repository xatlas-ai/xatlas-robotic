# Robotics Atlas 开源项目目录

## 开源任务

[任务广场](https://xatlas-ai.github.io/xatlas-robotic/#issues) 从项目目录中选取有代表性的 GitHub 仓库。仓库名单见 [采集脚本](scripts/sync-issues.mjs)。[issues.json](issues.json) 的 updated 为本次采集日期，repositories 为检索范围，各条任务的 updated 为原帖最后更新日期。

每天北京时间 10:37 计划同步一次。每个仓库读取最近更新的 100 条开放 Issue，从近一年更新、有具体改进线索的帖子中最多保留 30 条，排除 PR、纯提问和已标记为重复等内容。任务类型依据标题与标签推断。新手友好和需要协助来自上游的 good first issue 与 help wanted 标签，两者可重叠。当前状态以 GitHub 原帖为准。

同步失败时保留上次完整结果。可手动运行 [Refresh robotics issues](https://github.com/xatlas-ai/xatlas-robotic/actions/workflows/refresh-issues.yml)，或在本地设置有公开仓库读取权限的 GH_TOKEN 后运行 `node scripts/sync-issues.mjs`。

## 项目目录快照

本次快照采集于 2027-01-01，从 13,857 个候选仓库地址中收录 9,076 个独立 GitHub 仓库，分为 19 类。其中 2,389 个来自 ROS 发行版索引，437 个已归档。一个仓库只计一次，多个仓库可能属于同一机器人平台。

[在线检索](https://xatlas-ai.github.io/xatlas-robotic/#projects) · [下载 JSON](https://xatlas-ai.github.io/xatlas-robotic/projects.json) · [Agent 接入](https://xatlas-ai.github.io/atlas-commons/robotics/)

## 采集范围

- ROS 官方索引覆盖 Rolling、Lyrical、Kilted、Jazzy、Humble、Iron、Galactic、Foxy、Noetic、Melodic、Kinetic 和 Indigo。提取各发行版 distribution.yaml 里的源码与文档仓库，剔除发行打包镜像。ros 字段记录历史登记，实际兼容性请查项目文档。[ros/rosdistro 快照](https://github.com/ros/rosdistro/tree/2f92509ac47c3bb0e2f834bcfd56f4051fb6d2ec)
- 通过 GitHub GraphQL 检索 237 个专题，每个专题按 Star 降序取前 1 到 10 页，每页最多 100 项。专题检索设 10 Star 下限。ROS、社区清单和直接补录的仓库独立采集，覆盖低 Star 项目。
- 读取公开仓库元数据，按 GitHub 节点 ID 与规范仓库名去重。筛去空仓库、无明确许可依据的项目、纯链接合集和无关同名项目。保留 12 个具有独立功能的派生项目，例如 OpenVLA 和 Crazyswarm2，标记 fork 为 true。
- 范围涵盖机器人本体、软件栈、开发工具、硬件设计、数据集和算法实现。专题检索有页数限制，其他代码托管平台和未关联专题的项目可能遗漏。分类和中文标签由规则生成并对部分项目复核。

## 字段和许可

- updated 为采集日期。projects 中 repo 和 url 指向规范仓库。stars、pushed、archived、language 分别是当时的 Star 数、最近推送日期、归档状态和主语言。主语言未知时值为 null。
- category 是主分类。tags 是辅助检索词，topics 合并 GitHub 仓库标签与命中的检索专题。description 采用上游摘要、编辑整理的中文简介或登记信息。第三方描述按外部数据处理。
- sources 中 rosdistro 指 ROS 索引，topic: 前缀标注检索专题，GitHub 表示直接收录，URL 指社区清单或迁移前的项目地址。
- licenseSource 为 GitHub 时，license 采用 GitHub 识别的 SPDX 标识，共 7,850 项。其余项目记录默认分支的许可文件、README 或 ROS 包声明路径。通过常见许可证正文特征及明确的许可声明识别，保留 BSD 等上游未标明版本的名称。
- 多项许可用 / 分隔，可能对应不同模块。包级声明仅适用于相应软件包。请按使用版本检查具体文件、模型权重、仿真资产、数据和硬件的授权条款。目录核验覆盖仓库元数据和许可线索，运行效果、兼容性及复现结果须另行验证。

## 分类统计

| 分类 | 仓库数 |
| --- | ---: |
| ROS 与中间件 | 1669 |
| 感知与视觉 | 829 |
| SLAM 与定位 | 720 |
| 具身智能与机器人学习 | 716 |
| 仿真与物理引擎 | 699 |
| 机械臂与抓取 | 696 |
| 无人机与飞控 | 583 |
| 自动驾驶 | 475 |
| 导航与路径规划 | 465 |
| 人形与足式机器人 | 421 |
| 硬件与驱动 | 412 |
| 控制与动力学 | 374 |
| 教育与竞赛 | 194 |
| 开发与可视化工具 | 190 |
| 多机器人协作 | 187 |
| 移动机器人 | 168 |
| 数据集与评测 | 168 |
| 水下与水面机器人 | 92 |
| 医疗与康复机器人 | 18 |

## 社区清单

- [Denghaoyuan123/Awesome-RL-VLA](https://github.com/Denghaoyuan123/Awesome-RL-VLA)
- [GT-RIPL/Awesome-LLM-Robotics](https://github.com/GT-RIPL/Awesome-LLM-Robotics)
- [H-Freax/Awesome-Video-Robotic-Papers](https://github.com/H-Freax/Awesome-Video-Robotic-Papers)
- [Ly0n/awesome-robotic-tooling](https://github.com/Ly0n/awesome-robotic-tooling)
- [MilkClouds/awesome-vla-study](https://github.com/MilkClouds/awesome-vla-study)
- [OpenSLAM/awesome-SLAM-list](https://github.com/OpenSLAM/awesome-SLAM-list)
- [Po-Jen/awesome-grasping](https://github.com/Po-Jen/awesome-grasping)
- [SilenceOverflow/Awesome-SLAM](https://github.com/SilenceOverflow/Awesome-SLAM)
- [YanjieZe/awesome-humanoid-robot-learning](https://github.com/YanjieZe/awesome-humanoid-robot-learning)
- [guanweifan/awesome-efficient-vla](https://github.com/guanweifan/awesome-efficient-vla)
- [jonyzhang2023/awesome-embodied-vla-va-vln](https://github.com/jonyzhang2023/awesome-embodied-vla-va-vln)
- [jslee02/awesome-robotics-libraries](https://github.com/jslee02/awesome-robotics-libraries)
- [kanster/awesome-slam](https://github.com/kanster/awesome-slam)
- [keon/awesome-physical-ai](https://github.com/keon/awesome-physical-ai)
- [tzutalin/awesome-visual-slam](https://github.com/tzutalin/awesome-visual-slam)
- [worldbench/awesome-embodied-data-pyramid](https://github.com/worldbench/awesome-embodied-data-pyramid)
- [ziyaow1010/vla-datasets-benchmarks](https://github.com/ziyaow1010/vla-datasets-benchmarks)

## 补录和修正

请提供规范仓库地址、项目用途、许可文件路径和建议分类。修改 projects.json 时按仓库名去重，同步 catalog.json 的 projectCount 和采集说明。[提交补录或纠错](https://github.com/xatlas-ai/xatlas-robotic/issues)
