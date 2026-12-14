# 板块 01：研究背景与已有方法（汇报者 B · 6 页 · 108 s）

| 页面 ID | 页面主题 | 预算 | 视觉与媒体形式 | 原文依据 |
|---|---|---:|---|---|
| `background-cover` | 封面及论文定位（集成四板块主线概览） | 8 s | 极简封面 + 4 板块主线条（主标题宋体） | Title, Abstract |
| `background-hardware` | 低成本 GPU 受限于显存与通信带宽 | 18 s | A100 vs RTX 4090 三行成对横条对比 | §1, Table 9 |
| `background-training-data` | 一轮大模型训练中的计算与显存构成 | 22 s | 三层网络前反向数据流 + `Y=XW` 放大 + 定性显存条 | §1, §4.5 |
| `background-activation-lifecycle` | 流水线并行中的激活值生命周期与气泡 | 18 s | 单样本驻留条 + 双微批重叠执行示意图 | §2.1, Fig. 2 |
| `background-parallelism` | TP、CP、PP 的划分对象与跨卡通信特征 | 18 s | 同模型三列结构对比图 + 三行精简对照表 | §2.1–2.2, Table 2 |
| `background-schedules` | 1F1B 与 TeraPipe 的激活显存瓶颈 | 24 s | 内嵌 9.0 s 动画 `bg-existing-schedules`（统一 `p=4,n=4` 示意）+ 文字规则 + 宋体设问 | §2.1, Fig. 2–3 |
| **合计** | | **108 s** | **6 页 + 1 段动画** | |

- 章节标题已融入页眉 `01  研究背景与已有方法`，不再单设空白目录页与章节过渡页。
- 动画 `bg-existing-schedules` 直接由 `createBg1F1BSchedule()`、`createBgTeraPipeSchedule()` 及 `validateSceneSchedule()` 驱动。
