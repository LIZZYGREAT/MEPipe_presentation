# MEPipe 论文汇报

EuroSys 2025 · 操作系统课程汇报。六人协作，正式汇报约 6 分钟，不超过 7 分钟；核心算法占主要时间，不固定页数。

本仓库采用 PptxGenJS 生成 PPT、SVG/JavaScript 编写动画、Playwright 逐帧渲染、FFmpeg 导出 MP4 的方式。Git 管理源码，最终统一生成一份内嵌视频的 PPTX。

## 当前状态

已完成基于 `docs/MEPipe_PPT_refinement_plan_v2.md` 的第二轮全量精修与可视化升级：共 **24 页**（预算 **380 秒 / 6:20**，预留 15–25 秒换页与交接，正式约 6:35–6:45，低于 7 分钟硬上限），保留 **3 段核心确定性动画**（总时长 34.5 秒，均通过语义依赖、激活/梯度生命周期与本地队列校验，附带 6 类反例回归测试），补齐 GPU 显存构成与因果 Attention 机制图，并修复权重梯度动态调度动画中的跨阶段通信通道排版。连续讲稿与答辩速查见 [docs/notes/speaker-script.md](docs/notes/speaker-script.md)。

## 一、文档导航

| 文档 | 用途 |
|---|---|
| [docs/plan.md](docs/plan.md) | 完整内容规划、分工、技术契约、构建及验收方案（主文档） |
| [docs/environment.md](docs/environment.md) | 环境安装与版本冻结 |
| [docs/git-workflow.md](docs/git-workflow.md) | 初始推送、分支、PR、合并与返修 |
| [docs/template.md](docs/template.md) | C 的模板开发清单与验收、接口定位 |
| [docs/review.md](docs/review.md) | A/F 联合检查与返修记录 |
| [docs/notes/](docs/notes/) | A/B 讲稿及答辩材料 |
| [docs/MEPipe.pdf](docs/MEPipe.pdf) | 原始论文 |
| [AGENTS.md](AGENTS.md) | 所有 Agent 的共同开发约束 |

## 二、职责与分支

| 成员 | 职责 | 分支 |
|---|---|---|
| A（组长） | 核心算法汇报、技术审核、与 F 联合验收 | `docs/speaker-a` / 审核 main |
| B | 背景与实验汇报、计时与衔接 | `docs/speaker-b` |
| C | 背景 PPT、公共模板、构建和动画基础设施 | `feat/template-background` |
| D | SVPP 核心算法 | `feat/svpp` |
| E | 细粒度权重梯度 | `feat/weight-gradient` |
| F | 实验分析、与 A 合并验收与发布 | `feat/evaluation` / 整合 main |

C 首先开发模板和背景；D/E/F 可以同步阅读论文、设计内容。C 的 PR 由 A/F 验收后合入 main，建立 `template-v1`。D/E/F 从这个共同基线分支开发。F 负责整合，发现问题交回原负责人修订。

## 三、目录说明

```text
MEPipe-Presentation/
├── .github/                 # PR 模板
├── docs/                    # 论文、方案、环境、Git、模板、验收、讲稿
├── src/
│   ├── theme/               # C：主题变量、母版、公共组件
│   ├── shared/              # C：共享案例与图形；D/E 协同核对
│   ├── animation/           # C：动画运行时、逐帧渲染、视频编码
│   └── sections/
│       ├── background/      # C
│       ├── svpp/            # D
│       ├── weight-gradient/ # E
│       └── evaluation/      # F
├── scripts/                 # C：检查及预览入口
├── .cache/                  # 本地临时帧与缓存
├── dist/                    # 本地生成物
├── release/                 # 本地最终成品
├── AGENTS.md
├── CLAUDE.md
├── package.json
└── .nvmrc
```

公共构建入口 `src/build.mjs` 通过 `src/sections.mjs` 按顺序加载四个板块的 `index.mjs`。各成员在自己的模块中添加页面、场景、素材和讲解说明。章节过渡页的复用方式见 `docs/template.md`。

## 四、环境与构建

在 WSL Ubuntu 中构建，在 Windows PowerPoint 桌面版放映。Node 版本由 `.nvmrc` 固定，npm 依赖由 `package-lock.json` 锁定。FFmpeg、双端字体和放映环境见 [环境说明](docs/environment.md)。首次克隆后在 WSL 中运行以下命令。

```bash
nvm install
nvm use
npm ci
npx playwright install --with-deps chromium
```

在 WSL 中运行下列命令。`--section background` 可替换为要开发的板块 ID。

```bash
npm run check
npm run preview -- --section background
npm run render -- --section background
npm run build -- --section background
npm run build
npm run build -- --static
npm run build -- --skip-render
```

`check` 检查页面和素材结构，`preview` 启动本地动画预览，`render` 生成 MP4、封面和静态图。单板块构建输出 `dist/background.pptx`，全量构建输出 `dist/MEPipe.pptx`，静态构建输出 `dist/MEPipe_static.pptx`。仅改页面且已有最新媒体时，可用 `--skip-render` 复用 `dist/media/` 中的媒体。重建前关闭 PowerPoint 中对应的文件。PPTX 和媒体等生成物保留在本地，正式汇报前用 PowerPoint 桌面版检查放映并导出 PDF 备份。

## 五、首次上传 GitHub

由 A 上传到仓库根目录执行初始化，创建空的团队仓库后首次推送，其他成员再 clone；详见 [Git 协作](docs/git-workflow.md)。
