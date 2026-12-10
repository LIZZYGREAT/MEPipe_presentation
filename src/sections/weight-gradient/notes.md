# 成员 E（2411046 梁家瑞）：细粒度权重梯度调度

## 内容边界

- 依据论文 §5、§6 和 Figure 7，解释线性层 `Y=XW` 的两类梯度：输入梯度 `G·Wᵀ` 与权重梯度 `Xᵀ·G`。
- 强调输入梯度属于关键路径；权重梯度拆分为独立的 W-GEMM 后，可以在满足依赖与显存约束时延迟执行。
- 与 D 的 SVPP 页面共用 `p=4,n=4,s=2,v=1` 调度案例；绿色 W 任务、W-GEMM 队列和紫色激活值条必须保持同一语义。

## 页面与时间

| 页面 | 目标 | 秒数 |
|---|---|---:|
| `weight-gradient-divider` | 章节过渡 | 2 |
| `weight-gradient-concept` | 两类梯度、拆分规则和系统数据流 | 24 |
| `weight-gradient-animation` | B 完成、W 入队、空闲窗口执行的动态演示 | 45 |
| `weight-gradient-summary` | 依赖、队列、显存三条约束与交接 | 14 |

总计 85 秒。动画入口为 `animations/weight-gradient-schedule.html`，由 `createPaperPipelineScene()` 绘制，并通过 `window.renderAt(seconds)` 确定性渲染。

## 讲解检查点

1. 不要把 W 说成“可以无条件延迟”；只有输入数据就绪、显存允许且存在可用计算窗口时才出队。
2. W 延迟不能破坏激活值释放时机；底部紫色条用于提示激活生命周期。
3. 不宣称 MEPipe 首次提出梯度拆分；本节贡献是将权重梯度进一步细化为独立 GEMM 并动态调度。

## 来源

- MEPipe 论文 §5 Fine-Grained Weight Gradient Scheduling。
- MEPipe Figure 7（W-GEMM 队列与流水线气泡填充）。
- 共用案例与符号：`src/shared/example.mjs`、`src/shared/pipeline.mjs`。
