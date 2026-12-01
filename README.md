# MEPipe 论文汇报

EuroSys 2025 · 操作系统课程汇报。六人协作，正式汇报约 6 分钟，不超过 7 分钟；核心算法占主要时间，不固定页数。

本仓库采用 PptxGenJS 生成 PPT、SVG/JavaScript 编写动画、Playwright 逐帧渲染、FFmpeg 导出 MP4 的方式。Git 管理源码，最终统一生成一份内嵌视频的 PPTX。

## 当前状态

这是初始化骨架（尚未达到 `template-v1`）。已提供目录、论文、开发方案、环境配置及协作规范；未提供页面、模板、动画、构建脚本的实现。`package.json` 中的四个 npm scripts 是 C 必须实现的约定入口，目前运行会因目标文件不存在而失败。C 完成依赖安装后提交 `package-lock.json`，并将 `.nvmrc` 固定到实际验证的 Node 24 小版本。不要在模板验收前启动 D/E/F 的正式实现。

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

各板块预留 `assets/` 和 `animations/`。C 创建公共构建入口 `src/build.mjs`、注册表 `src/sections.mjs` 与四个板块的入口 `index.mjs`；其他人只在各自模块增加页面、场景、素材与讲解说明。计划中的文件名及接口见主文档第五至七节。

## 四、环境与构建

推荐 WSL Ubuntu 22.04 + Windows PowerPoint。使用 Node.js 24、npm、PptxGenJS、Playwright Chromium、FFmpeg、Noto Sans CJK SC。详细安装见 [环境说明](docs/environment.md)。

C 首次安装：

```bash
nvm install
nvm use
npm install --save-exact pptxgenjs
npm install --save-dev --save-exact playwright
npx playwright install --with-deps chromium
```

模板合入后，其他成员从仓库克隆并运行：

```bash
nvm install
nvm use
npm ci
npx playwright install --with-deps chromium
```

以下命令在 C 完成模板后生效：

```bash
npm run check
npm run preview -- --section svpp
npm run render -- --section svpp
npm run build -- --section svpp
npm run build
npm run build -- --static
```

预期分别完成结构检查、动画预览、视频渲染、单模块 PPTX、完整 PPTX 及静态 PPTX；不提交生成物。正式放映使用 PowerPoint 验证内嵌视频，并导出 PDF 备份。

## 五、首次上传 GitHub

由 A 上传到仓库根目录执行初始化，创建空的团队仓库后首次推送，其他成员再 clone；详见 [Git 协作](docs/git-workflow.md)。
