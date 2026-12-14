# 板块 02：SVPP 切片级流水线调度（汇报者 A · 7 页 · 126 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `svpp-attention-arch` | Attention 的执行结构与显存占用（新增独立机制图） | 23 s | 横向计算主线 `Xᵢ→Q/K/V→Score→Mask/Softmax→Oᵢ→Yᵢ` + 共享参数深色框 + 紫色虚线历史 K/V + 两切片对比 | §2.1–2.2, Fig. 3（教学补充） |
| `svpp-slice-layer-arch` | 序列切片、Layer 与 Stage 的关系 | 15 s | 放大版 2-Stage × 4-Layer × 2-Slice 架构图（区分跨卡隐藏状态与本层 K/V）+ 与 CP 的对比 | §4.1, Fig. 3 |
| `svpp-slice-deps` | 切片任务的三类依赖 | 16 s | 单微批 `m0` 前反向依赖有向图（标注 `∂K₀, ∂V₀ 的额外贡献`）+ 三条规则 | §4.1, Fig. 3–4(a) |
| `svpp-core-rules` | SVPP 静态调度规则 | 18 s | 三条离线规划规则 + TeraPipe (8 块) vs SVPP (5 块) 对照 + 回扣 BG-04 两因素 | §4.1–4.3 |
| `svpp-schedule-animation` | SVPP 与 TeraPipe 调度对比 | 23 s | 内嵌 14.0 s 核心动画 `svpp-fig4a-contrast`（修正 `t=8 启动、t=9 完工释放`） | §4.1, Fig. 4(a) |
| `svpp-vpp-chunks` | VPP 模型块划分 | 15 s | 8 层 4 卡普通 PP vs VPP (`v=2`) 映射与 `L3→L4` 回环依赖图（明确作用与代价） | §4.1, §7.3, Fig. 4(b) |
| `svpp-memory-budget` | 显存预算与调度生成 | 16 s | 复用 BG-04 配色显存条 + 宽松/紧张局部调度示意 + 三步规划流程 | §4.2–4.5, Fig. 5–6 |
| **合计** | | **126 s** | **7 页 + 1 段核心动画** | |

- 动画 `svpp-fig4a-contrast`（`animations/svpp-order-contrast.html`）直接由 `buildTeraPipeBaselineSchedule()`、`buildFig4aSchedule()` 及 `validateSceneSchedule()` 驱动，严格区分任务启动与完工释放时刻。
