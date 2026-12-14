# 板块 03：细粒度权重梯度调度（汇报者 A · 5 页 · 90 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `weight-gradient-bubbles` | 静态流水线调度中的两类剩余空闲时间 | 18 s | Slice 0 vs Slice 1 计算不均衡条 + 4-Stage 尾部空闲轴 + 宋体设问 | §5, Fig. 7 |
| `weight-gradient-two-grads` | 反向传播的两类梯度：输入梯度与权重梯度 | 22 s | 线性层 `Y=XW` 反向分叉数据流架构图（区分 Zero Bubble 与 MEPipe 贡献） | §5 |
| `weight-gradient-gemm-queue` | 细粒度 GEMM 拆分与 Worker 本地任务队列 | 20 s | Transformer Block 拆分独立 GEMM → 本地队列 → 等待窗口执行流程图 | §5, Fig. 7 |
| `weight-gradient-animation` | 细粒度权重梯度的动态调度过程（局部示意） | 18 s | 内嵌 11.5 s 局部动画 `weight-gradient-schedule`（Stage 1 & Stage 2 五状态演进） | §5, Fig. 7 |
| `weight-gradient-memory-cost` | 延迟计算的显存代价与 MEPipe 系统执行流程 | 12 s | Stage 0 vs 后续 Stage 显存代价对照 + §6 三组件架构图 | §5–6, Fig. 7(a)(b) |
| **合计** | | **90 s** | **5 页 + 1 段局部动态队列动画** | |

- 动画 `weight-gradient-schedule` 直接由 `createLocalWeightGradientScene()` 及 `validateSceneSchedule()` 驱动，严格区分本地入队/出队、非抢占 GEMM 边界切换及 `X, G` 延长驻留直至对应 W 完成才释放的生命周期。
