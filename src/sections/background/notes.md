# 问题背景与已有方法（成员 C · 汇报者 B · 80s）

## 页面结构与时间分配

| 页面 ID | 页面主题 | 预算 | 视觉形式 | 原文依据 |
|---|---|---:|---|---|
| `background-cover` | 封面（论文标题 + 第 67 组与 6 成员空位） | 5s | 纯白封面（主标题整块宋体） | Title, Abstract |
| `background-toc` | 目录（按主线列出 4 大板块） | 4s | 纯白极简 4 行目录（纯黑体） | `docs/plan.md` |
| `background-divider` | `01 问题背景与已有方法` | 2s | 公共 `sectionDivider` 过渡页 | — |
| `background-hardware` | RTX 4090 算力追平 A100，但受困于显存与带宽 | 17s | A100 vs RTX 4090 实物图 + 3 行大字对比 | §1, Table 9 |
| `background-pp-memory` | 低带宽只能选流水线并行，但激活值必须驻留 | 11s | Table 2 精简表 + Stage 0–3 激活驻留回路图 | §2.1–2.2, Table 2 |
| `background-activation-timeline` | Stage 0 最早产生激活值，最晚释放 | 8s | 左栏用时间线展示各 Stage 的驻留区间，右栏沿用前页回路图 | §2.1–2.2（单样本示意） |
| `background-schedules` | 微批交错粒度太粗，序列切分又积压全部样本 | 33s | 内嵌 9.6s 无框动画（1F1B vs TeraPipe）+ 整句宋体设问 | §2.1, Fig. 2–3, §3 |

## 排印与模板复用约定

- 全篇严禁在同一句或同一段落内混用黑体与宋体；常规标题、正文、表格与动画统一使用无衬线黑体（`Noto Sans SC`），仅在封面主标题、章节过渡大标题与核心设问等极少数独立整块克制使用宋体（`Noto Serif SC`）。
- D / E / F 在各自板块开头可直接调用 `ctx.addSlide({ id: '<section>-divider', layout: 'divider', seconds: 2 })` 与 `ctx.components.sectionDivider(slide, { number: '02', title: '...' })`，自动生成与 `01` 风格一致的章节过渡页。
