# 板块 01：研究背景与已有方法（汇报者 B · 7 页 · 118 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `background-cover` | 封面及论文定位（集成四板块主线概览） | 7 s | 极简封面 + 4 板块主线条（主标题宋体） | Title, Abstract |
| `background-hardware` | 消费级 GPU 的硬件约束 | 15 s | `指标 \| A100 \| RTX 4090 \| 说明` 清洁对比表 + 关键约束条 | §1, Table 9 |
| `background-training-data` | 大模型训练中的计算与数据生命周期 | 19 s | 三层网络（静态 `W0/W1/W2`）+ `Y=XW / G / ∂L/∂W` + 激活生命周期条 | §1, §4.5 |
| `background-memory-model` | GPU 显存构成与影响因素（新增独立机制图） | 22 s | 分层容量条（长期常驻 vs 动态激活/临时区）+ 两因素乘积机制图 | §1, §4.5 |
| `background-parallelism` | TP、CP、PP 的划分对象与跨卡通信特征（前移） | 17 s | 同模型三列结构对比图（示例集合通信 / K/V 交换 / 隐藏状态与梯度） | §2.1–2.2, Table 2 |
| `background-activation-lifecycle` | 流水线并发与激活值累积（后移） | 16 s | 单微批驻留条与气泡 + 两微批重叠累积对照 | §2.1, Fig. 2 |
| `background-schedules` | 1F1B 与 TeraPipe 的不足 | 22 s | 内嵌 9.0 s 动画 `bg-existing-schedules`（统一 `p=4,n=4` 示意）+ 面积可比说明 | §2.1, Fig. 2–3 |
| **合计** | | **118 s** | **7 页 + 1 段动画** | |

- 遵循第二轮精修方案：原 P03 拆分为 `background-training-data` 与 `background-memory-model`，原 P04/P05 交换顺序，先解释 PP 的模型划分再解释流水线气泡与激活重叠。
- 动画 `bg-existing-schedules` 直接由 `createBg1F1BSchedule()`、`createBgTeraPipeSchedule()` 及 `validateSceneSchedule()` 驱动。
