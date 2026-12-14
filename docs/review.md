# 汇报验收与返修记录

基于 `docs/MEPipe_PPT_revision_plan.md` 与 `docs/notes/` 新增前置资料完成全量重构后的核查记录。严格区分**已执行的自动化校验**与**待人工完成的 PowerPoint 放映及试讲验证**。

## 一、内容与结构验收（对照修订方案 P0/P1）

- [x] 第一章（6 页，108 s）：整合封面与 4 板块主线概览，删去独立空白目录与过渡页；明确解释参数、梯度、优化器状态、激活值及 `Y=XW` 前反向关系；三幅结构图对比 TP/CP/PP；1F1B 与 TeraPipe 统一教学配置 `p=4, n=4` 并保留文字规则。
- [x] 第二章（6 页，125 s）：先区分 Layer / Stage / Slice 与单层因果注意力 K/V 本地复用，再给出 Stage 粒度依赖图、三步静态调度规则、同配置 Fig. 4(a) 对比动画（`8 块 → 5 块`）、8 层 4 卡 VPP `L3→L4` 回环依赖及显存预算与三步生成流程。
- [x] 第三章（5 页，90 s）：阐明切片不均衡与尾部空闲来源；用分叉数据流图区分输入梯度 `G Wᵀ` 与权重梯度 `Xᵀ G` 并明确区分 Zero Bubble 与 MEPipe 的贡献；展示独立 GEMM 与本地待执行队列；重做 2-Stage 局部时间窗口动态队列动画，明确延迟 W 延长 `X, G` 驻留的显存代价；串联 §6 系统三组件架构。
- [x] 第四章（4 页，62 s，全静态）：移除原实验视频依赖；Llama 34B 单卡 24 GB / 约 5 GB 激活预算静态对照；从论文 PDF 矢量提取 Figs. 11–12 真实 8-Stage trace 静态对照（主数字仅保留 `+9.4%`）；端到端加速统一采用 `1.68×`（备注记录 §7.2 `1.86×` 不一致）与采购成本口径说明；以两级调度回顾、三组 OS 课程映射和适用边界作为正式结束页。
- [x] 讲稿与累计时间：已同步更新全部 21 页 `slide.addNotes()`、各板块 `notes.md` 与连续讲稿 [docs/notes/speaker-script.md](notes/speaker-script.md)（累计 `0:00–6:25`，含换页与交接约 `6:40–6:50`，不超过 420 s 硬上限），清除旧版错误计时。

## 二、自动化检查与构建验证

- [x] `npm run check`：四板块顺序、21 页 ID、来源、385 s 时间预算全部通过（0 errors）。
- [x] 语义调度验证器（`validateSceneSchedule`）：已覆盖全部正式动画场景（`bg-1f1b`、`bg-terapipe`、`svpp-fig4a`、`svpp-terapipe`、`fig5a/b/c`、`fig6`、`wg-local`），并通过 6 类反例回归测试（缺失 Slice B、同级 B 逆序颠倒、VPP 回环违例、W 未就绪提前启动、跨 Worker 错误出队、W 完成前过早释放激活/梯度）。
- [x] 动画渲染与媒体校验：3 段核心动画（`bg-existing-schedules` 9.0 s、`svpp-fig4a-contrast` 14.0 s、`weight-gradient-schedule` 11.5 s，共 34.5 s）均完成 Playwright 逐帧渲染、FFmpeg H.264 / `yuv420p` / 30 FPS 编码与 `ffprobe` 校验，并人工检查了全部封面帧、静态代表帧及实测 trace 图的文字可读性与对齐。
- [x] 全量构建：`dist/MEPipe.pptx`（内嵌视频版）与 `dist/MEPipe_static.pptx`（静态代表图版）均生成成功。
- [x] `git diff --check`：无空白符格式错误。

## 三、待人工完成的最终验收项（尚未执行）

- [ ] 在 Windows Microsoft PowerPoint 桌面版中逐页放映 `dist/MEPipe.pptx`，核查字体显示（`Noto Sans SC` / `Noto Serif SC`）、各页排版及 3 段内嵌视频的点击播放、暂停与结束状态。
- [ ] 将 `dist/MEPipe.pptx` 移动至无媒体素材的独立目录并在断网状态下验证离线播放。
- [ ] 由 PowerPoint 桌面版导出静态 PDF 备份（基于 `dist/MEPipe_static.pptx`），抽检每页离线静态可读性。
- [ ] A / B 两位汇报者完成至少一次连续试讲并实际计时（目标含换页和视频 6:30–6:55，不超过 7:00）。

## 四、最终发布记录

| 项目 | 实际结果 |
|---|---|
| 成品页数与时间预算 | 21 页 · 385 s 核心讲解（含 3 段动画共 34.5 s） |
| 自动化构建产物 | `dist/MEPipe.pptx`、`dist/MEPipe_static.pptx`（本地生成，不入 Git） |
| 连续讲稿与答辩材料 | `docs/notes/speaker-script.md` |
| PowerPoint 桌面版放映验证 | 待人工在 Windows PowerPoint 执行 |
| 正式试讲时长 | 待 A/B 联排实测 |
| A/F 确认 | 待签核 |
