# 板块 03：细粒度权重梯度调度（汇报者 A · 6 页 · 83 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `weight-gradient-bubbles` | 静态流水线调度中的两类剩余空闲时间 | 12 s | 复用 SV-01 两切片 `Q₀K₀ᵀ` vs `Q₁[K₀;K₁]ᵀ` 范围对比 + 4-Stage 尾部空闲轴 | §5, Fig. 7 |
| `weight-gradient-two-grads` | 反向传播的两类梯度：输入梯度与权重梯度 | 19 s | 线性层 `Y=XW` 反向分叉图（深色参数 `W` vs 绿色任务 `W-GEMM`，区分 Zero Bubble 与 MEPipe） | §5 |
| `weight-gradient-gemm-queue` | 细粒度 GEMM 拆分与 Worker 本地任务队列 | 15 s | 对齐 SV-01 的 Block + 具体示例 `dW_Q / dW_O / dW_FFN,up` → 本 GPU 队列 → 等待窗口 | §5, Fig. 7 |
| `weight-gradient-animation` | 细粒度权重梯度的动态调度过程 | 19 s | 内嵌 11.5 s 局部动画 `weight-gradient-schedule`（独立跨阶段通信通道，零文字箭头重叠） | §5, Fig. 7 |
| `weight-gradient-memory-cost` | 延迟权重梯度会延长激活数据的驻留时间（拆页） | 10 s | 立即算 W vs 延迟算 W 生命周期对照图 + Stage 0 与后续 Stage 显存余量对比 | §5, Fig. 7(a)(b) |
| `weight-gradient-system` | MEPipe 系统实现流程（拆页） | 8 s | 训练前调度准备（Profiler → SVPP Scheduler）与运行时执行（Execution Engine → 本地队列 → 同步更新）极简流程图 | §6 |
| **合计** | | **83 s** | **6 页 + 1 段局部动态队列动画** | |

- 动画 `weight-gradient-schedule` 在 Stage 1 与 Stage 2 之间设置独立 36 px 白色跨阶段通信通道并将文字胶囊置于箭头右侧，彻底消除文字与箭头、红线及等待框的重叠，并注明独立槽位教学示意口径。
