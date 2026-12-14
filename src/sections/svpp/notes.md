# 板块 02：SVPP 切片级流水线调度（汇报者 A · 6 页 · 125 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `svpp-slice-layer-arch` | 序列切片与模型层之间的计算结构 | 24 s | 2-Stage × 4-Layer × 2-Slice 架构图 + 4×4 因果注意力掩码放大 | §4.1, Fig. 3 |
| `svpp-slice-deps` | Stage 粒度的切片任务依赖关系 | 18 s | 单微批 `m0` 前反向依赖有向图 + 三条依赖规则 | §4.1, Fig. 3–4(a) |
| `svpp-core-rules` | SVPP 的核心执行规则 | 24 s | 三步静态调度规则 + TeraPipe (8 块) vs SVPP (5 块) 流程对照 | §4.1–4.3 |
| `svpp-schedule-animation` | SVPP 与 TeraPipe 的同配置调度动画对比 | 25 s | 内嵌 14.0 s 核心动画 `svpp-fig4a-contrast`（`p=4,n=4,s=2,v=1`） | §4.1, Fig. 4(a) |
| `svpp-vpp-chunks` | 结合 VPP：沿模型深度进一步划分 Chunk | 18 s | 8 层 4 卡普通 PP vs VPP (`v=2`) 映射与 `L3→L4` 回环依赖图 | §4.1, §7.3, Fig. 4(b) |
| `svpp-memory-budget` | 显存预算如何决定调度变体与生成过程 | 16 s | 单卡显存预算条 + 宽松/紧张权衡图 + §4.3 三步生成流程图 | §4.2–4.5, Fig. 5–6 |
| **合计** | | **125 s** | **6 页 + 1 段核心动画** | |

- 动画 `svpp-fig4a-contrast`（`animations/svpp-order-contrast.html`）直接由 `buildTeraPipeBaselineSchedule()`、`buildFig4aSchedule()` 及 `validateSceneSchedule()` 驱动，在 `t=5`、`t=8..9`、`t=22` 留有清晰观察窗口。
- 其余旧版探索动画保留在 `animations/` 目录作为附录参考，不在正式主线中注册播放。
