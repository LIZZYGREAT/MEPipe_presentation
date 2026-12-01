# Git 协作流程

## 一、首次建仓（A/C 一人完成）

创建空的 GitHub 团队仓库，建议设为私有或遵循课程要求。解压 ZIP 后在 `MEPipe-Presentation` 根目录执行：

```bash
git init -b main
git add .
git diff --cached --check
git commit -m "chore: initialize MEPipe presentation scaffold"
git remote add origin <团队仓库地址>
git push -u origin main
```

将占位地址替换为真实仓库 URL；如果远程已存在提交，先协调保留或合并，禁止直接强制覆盖。邀请组员加入仓库，具备权限时开启 main 分支保护与 PR 审核。

## 二、分支与依赖

```mermaid
flowchart TD
    A[main 初始骨架] --> C[C: feat/template-background]
    A --> R[D/E/F 并行阅读与内容草稿]
    C --> T[A/F 模板审核]
    T --> M[main + template-v1]
    M --> D[D: feat/svpp]
    M --> E[E: feat/weight-gradient]
    M --> F[F: feat/evaluation]
    R -.内容准备.-> D
    R -.内容准备.-> E
    R -.内容准备.-> F
    D <-->|统一案例/数据| E
    D --> I[A/F PR 审核与合并]
    E --> I
    F --> I
    I --> V[全量构建与试讲验收]
    V -->|返修| X[原负责人 fix 分支]
    X --> I
    V -->|通过| Z[发布终版]
```

C 创建 `feat/template-background` 并完成环境、模板、背景板块与视频样例。A/F 审核合并后在 main 上建立共同基线：

```bash
git switch main
git pull --ff-only origin main
git tag -a template-v1 -m "Validated shared presentation template"
git push origin template-v1
```

只有实际验收通过才打 tag。D/E/F 此后从最新 main 新建对应分支。A/B 可提前提交各自讲稿，避免与公共模板分支修改同一文件。

## 三、日常开发（以 D 为例）

```bash
git clone <团队仓库地址>
cd MEPipe-Presentation
git switch main
git pull --ff-only origin main
git switch -c feat/svpp
nvm install
nvm use
npm ci
npx playwright install --with-deps chromium
```

E、F 分别使用 `feat/weight-gradient`、`feat/evaluation`。克隆目录名以实际仓库名为准。更新基线：

```bash
git fetch origin
git merge origin/main
```

提交前：

```bash
npm run check -- --section svpp
npm run build -- --section svpp
git diff --check
git status --short
git add src/sections/svpp/
git commit -m "feat: implement SVPP section"
git push -u origin feat/svpp
```

在 GitHub 创建指向 main 的 PR；附带预览、原文依据、时间预算、自检和问题。生成 PPTX/MP4 通过共享目录或附件交付，不提交到源码。D/E 共享数据变更以独立 PR 先行合并；公共模板问题由 C 协调。

## 四、合并与返修

F 与 A 负责整合；F 自己的实验 PR 由 A/B 审核。避免多个成员同时修改模块注册表，C 已预留全部入口。合并源码后统一构建，禁止复制粘贴各模块的二进制 PPT。

A/F 将问题记录到 `docs/review.md`，标记模块/稳定 ID、依据、负责人及复验标准。未合并 PR 在原分支修改；已合并内容从最新 main 新建 `fix/<section>-<issue>` 分支提交 PR，原负责人修订、A/F 复验，F 全量重建。

## 五、发布

全量构建、静态备份、实际 PowerPoint 试讲通过后，由 F 记录源码提交 SHA，A 确认，再创建 `presentation-v1.0` 标签和 Release。最终 PPTX/PDF/讲稿放 Release 附件或共享目录，`release/` 仅本地存放。不要提交未验收的生成物。
