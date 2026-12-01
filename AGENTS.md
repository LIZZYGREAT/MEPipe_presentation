# Agent 开发规范

## 项目目标

以 `docs/MEPipe.pdf` 为论文依据，完成约 6 分钟（不超过 7 分钟）的操作系统课程汇报。核心算法优先，不固定 PPT 页数；单页只承担一个主要表达任务，注重投影可读性和计算对象的连续变化。

## 开工前

阅读 `README.md`、`docs/plan.md`、`docs/template.md`、`docs/environment.md`、`docs/git-workflow.md` 和负责章节的论文原文。确认当前分支及成员职责；模板尚未完成时，只有 C 可实现公共基础设施及背景板块，D/E/F 可准备内容草稿。

## 修改边界

- C：`src/theme/`、`src/shared/`、`src/animation/`、`scripts/`、公共构建入口、背景板块及环境配置。
- D：`src/sections/svpp/`；E：`src/sections/weight-gradient/`；F：`src/sections/evaluation/`。
- A/B：`docs/notes/` 中各自讲稿；A/F 维护验收记录。
- 公共接口、共享案例、依赖及主题变更先协调，单独 PR；不要修改其他成员模块来规避本模块问题。

## 内容与技术约束

1. 以原论文为依据标注 Section、Figure、Table；实验配置、单位、基线必须准确。最高加速比采用 Figure 8/摘要的 1.68×，备注原文不一致。
2. 主线为背景与资源瓶颈 → SVPP → 细粒度权重梯度 → 实验验证。教学案例采用 p=4,n=4,s=2,v=1；改变配置时明确说明。
3. 全部页面通过统一母版、主题和组件构建。颜色语义 F 蓝、B 橙、W 绿、激活值紫、等待灰；不能依赖颜色作为唯一标识。
4. 核心动画以结构化任务事件驱动，保证依赖、时间轴与激活值生命周期正确。场景暴露 `window.renderAt(seconds)` 和 `window.__animationReady`，使用本地素材，禁止不确定时间和随机帧。
5. 生成物不提交，保留源码、实验数据和必要原始素材。依赖通过 `npm ci` 安装，不私自升级或引入无关库。禁止提交密钥。
6. 先验证内容与动画关键状态，再生成完整视频和 PPT；使用实际 PowerPoint 做最终播放验证。

## 提交前

模板完成后，执行本板块 `npm run check -- --section <id>`、`npm run build -- --section <id>`、`git diff --check`，检查画面、时间预算、动画、来源与章节衔接。报告实际执行结果和未完成事项，不能将未运行的检查描述为通过。PR 说明改动范围、原文依据、预览及待确认问题。A/F 发现问题后交由原负责人返修。
