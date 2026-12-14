# 汇报验收与返修记录

基于 `docs/MEPipe_PPT_refinement_plan_v2.md`（第二轮精修方案）与 `docs/notes/` 资料完成全量精修后的核查记录。严格区分**已执行的自动化校验**与**待人工完成的 PowerPoint 放映及试讲验证**。

## 一、内容与结构验收（对照第二轮精修方案 v2）

- [x] 第一章（7 页，118 s）：将原训练/显存页拆分为 `background-training-data`（静态参数 `W0/W1/W2` + `Y=XW` + 激活生命周期条）与新增独立机制图 `background-memory-model`（分层显存容量 + 两因素乘积模型）；前移 `background-parallelism`（TP/CP/PP）至 `background-activation-lifecycle` 之前；微调 `background-hardware` 表头与 `background-schedules` 面积可比说明。
- [x] 第二章（7 页，126 s）：新增 `svpp-attention-arch` 独立机制图（横向 `Xᵢ→Q/K/V→Score→Mask/Softmax→Oᵢ→Yᵢ`、中性深色共享参数、紫色虚线同层历史 K/V、两切片对比）；放大 `svpp-slice-layer-arch` 并去除重复小图；`svpp-slice-deps` 标清 `∂K₀, ∂V₀ 的额外贡献`；`svpp-core-rules` 与 `svpp-memory-budget` 回扣 BG-04 显存配色与两因素；修正 `svpp-schedule-animation` 及动画文案的 `t=8 启动首次反向、t=9 完工释放` 精确时序。
- [x] 第三章（6 页，83 s）：`weight-gradient-bubbles` 直接复用 SV-01 两切片 `Q₀K₀ᵀ` vs `Q₁[K₀;K₁]ᵀ`；`weight-gradient-two-grads` 统一“后一层反传的输出梯度 G”并区分中性深色参数 `W` 与绿色任务 `W-GEMM`；`weight-gradient-gemm-queue` 对齐 SV-01 Block 并给出具体示例 `dW_Q / dW_O / dW_FFN,up`；修复 `weight-gradient-schedule` 动画中 Stage 1/2 跨阶段箭头与文字重叠（新增 36 px 独立白色跨阶段通信通道与偏移胶囊）；将原第 17 页拆为 `weight-gradient-memory-cost`（立即算 W vs 延迟算 W 生命周期对照图）与 `weight-gradient-system`（离线准备 vs 运行时执行极简流程图）。
- [x] 第四章（4 页，53 s，全静态）：`evaluation-memory-budget` 补全 `GBS=128` 并将 19 GB 改标为“其他占用与预留（估算）”、将 DAPPLE 措辞调整为“论文中 DAPPLE 采用 CP=2 与激活重计算”；`evaluation-weight-ablation` 确认采用 PDF 矢量提取的 Figs. 11–12 实测 trace 重绘并保留唯一主指标 `+9.4%`；`evaluation-efficiency-cost` 明确论文时期采购价口径与 `1.68× / 1.86×` 备注；`evaluation-os-summary` 将局限精简为三个短语并以单一总结句收束全篇。
- [x] 讲稿与累计时间：已同步更新全部 24 页 `slide.addNotes()`、各板块 `notes.md` 与连续讲稿 [docs/notes/speaker-script.md](notes/speaker-script.md)（累计 `0:00–6:20`，含换页与交接约 `6:35–6:45`，不超过 420 s 硬上限）。

## 二、自动化检查与构建验证

- [x] `npm run check`：四板块顺序、24 页 ID、来源、380 s 时间预算全部通过（0 errors）。
- [x] 语义调度验证器（`validateSceneSchedule`）：已覆盖全部正式动画场景，并通过 6 类反例回归测试。
- [x] 动画渲染与媒体校验：3 段核心动画（`bg-existing-schedules` 9.0 s、`svpp-fig4a-contrast` 14.0 s、`weight-gradient-schedule` 11.5 s，共 34.5 s）均完成 Playwright 逐帧渲染、FFmpeg H.264 / `yuv420p` / 30 FPS 编码与 `ffprobe` 校验；已逐图目视核查修改后的 `svpp-fig4a-contrast` 与 `weight-gradient-schedule` 封面帧/静态代表帧，确认跨阶段箭头与文字零重叠。
- [x] 全量构建：`dist/MEPipe.pptx`（内嵌视频版，24 页）与 `dist/MEPipe_static.pptx`（静态代表图版，24 页）均生成成功。
- [x] `git diff --check`：无空白符格式错误。

## 三、待人工完成的最终验收项（尚未执行）

- [ ] 在 Windows Microsoft PowerPoint 桌面版中逐页放映 `dist/MEPipe.pptx`，核查字体显示（`Noto Sans SC` / `Noto Serif SC`）、全部 24 页排版（特别是新增的 BG-04、SV-01、WG-05、WG-06 机制图）及 3 段内嵌视频的点击播放、暂停与结束状态。
- [ ] 将 `dist/MEPipe.pptx` 移动至无媒体素材的独立目录并在断网状态下验证离线播放。
- [ ] 由 PowerPoint 桌面版导出静态 PDF 备份（基于 `dist/MEPipe_static.pptx`），抽检每页离线静态可读性。
- [ ] A / B 两位汇报者完成至少一次连续试讲并实际计时（目标含换页和视频 6:30–6:50，不超过 7:00）。

## 四、最终发布记录

| 项目 | 实际结果 |
|---|---|
| 成品页数与时间预算 | 24 页 · 380 s 核心讲解（含 3 段动画共 34.5 s） |
| 自动化构建产物 | `dist/MEPipe.pptx`、`dist/MEPipe_static.pptx`（本地生成，不入 Git） |
| 连续讲稿与答辩材料 | `docs/notes/speaker-script.md` |
| PowerPoint 桌面版放映验证 | 待人工在 Windows PowerPoint 执行 |
| 正式试讲时长 | 待 A/B 联排实测 |
| A/F 确认 | 待签核 |
