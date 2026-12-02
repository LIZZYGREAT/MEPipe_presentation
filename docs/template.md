# 公共模板与基础设施

本页记录公共模板的实现、调用方式和验收状态。整体设计见 `plan.md` 第五、六、七、九节，接口以源码为准。

## 一、模块划分

| 文件 | 职责 |
|---|---|
| `src/build.mjs` | 统一构建入口，处理 `--section`、`--static`、`--skip-render`，准备媒体并生成 PPTX |
| `src/sections.mjs` | 固定 background → svpp → weight-gradient → evaluation 注册顺序 |
| `src/theme/tokens.mjs` | 唯一字体、字号、色值、尺寸、间距定义 |
| `src/theme/masters.mjs` | 封面、章节过渡、常规、图形、图文、实验布局 |
| `src/theme/components.mjs` | 统一标题、页脚、图例、任务块、视频嵌入等 |
| `src/shared/example.mjs` | p=4,n=4,s=2,v=1 等示例配置及符号 |
| `src/shared/pipeline.mjs` | 流水线任务事件契约、共享绘图逻辑 |
| `src/animation/runtime.mjs` | 动画公共主题与运行约定 |
| `src/animation/render.mjs` | 本地服务、逐帧渲染、FFmpeg、媒体元数据 |
| `scripts/check.mjs` | 源码/模块/素材/ID/时间等检查 |
| `scripts/preview.mjs` | 局部场景预览与关键帧检查 |
| `src/sections/<id>/index.mjs` | 板块注册入口，C 为未实现模块提供空注册 |
| `src/sections/<id>/slides.mjs` | 各成员页面逻辑，可按需要拆分 |

每个模块使用自身的 `assets/`、`animations/` 和 `notes.md`，无需建立额外抽象层。

## 二、模板约定

- 16:9 全白画布，采用极简刊物风。用留白、对齐和字号区分层级，统一页边距、页码、来源标注和图形语义。使用 `src/theme/tokens.mjs` 中的字体、间距和配色。
- 禁止同一句或同一段混排黑体和宋体。常规标题、正文、表格及动画使用黑体 `Noto Sans SC`，封面主标题、章节过渡大标题和核心设问等少量独立文本块可整块使用宋体 `Noto Serif SC`。WSL 字体见 `docs/environment.md`。
- 单一 PPTX 实例、统一 `ctx.addSlide` 创建页面；模块不各自生成演示文稿。`ctx.theme`、`ctx.components`、`ctx.asset`、`ctx.media` 等接口由 C 提供。
- 动画共享视觉 tokens，确定性 `renderAt(seconds)` 和 ready 信号；导出 H.264/yuv420p/30 FPS MP4、封面和代表状态图。视频必须内嵌，不能依赖本地绝对路径或网络播放。
- 统一 Stage、Slice、Chunk、F/B/W 图形及编号；D/E 共用示例，跨模块数据修改经独立 PR。
- `check`、`preview`、`render` 和 `build` 都支持 `--section <id>`。`build -- --static` 用代表状态图替换视频，`build -- --skip-render` 复用已有媒体。完整命令见 `README.md`。

### 章节过渡页

D/E/F 在各自板块入口创建 `divider` 布局，再调用公共 `sectionDivider()`。过渡页自带章节排版，构建器跳过常规页标题和页脚。下面以 D 的 SVPP 板块为例，E/F 分别使用编号 `03` 和 `04` 及各自板块的 ID 和标题。

```js
const slide = ctx.addSlide({ id: 'svpp-divider', layout: 'divider', seconds: 2 });
ctx.components.sectionDivider(slide, { number: '02', title: 'SVPP 切片级调度' });
```

## 三、template-v1 验收

- [x] 锁定 Node 与 npm 依赖，提交 lockfile，记录实测环境。
- [x] 背景板块、封面及可复用母版正常生成，六页版式已在 PowerPoint 核验。
- [x] 公共任务块、流水线示例和章节过渡页可复用，D/E/F 可在各自模块开发。
- [x] 样例动画可预览、逐帧渲染、编码并嵌入 PPTX，静态构建保留代表状态图。
- [x] 单板块、全量、静态构建和检查入口可用。
- [x] C 已在 Windows PowerPoint 桌面版验证视频、字体和离线移动播放，操作见 `docs/environment.md`。
- [x] C 已更新 README 和本页的使用说明。
- [ ] A/F 在干净克隆或另一环境独立复核。

验收通过后才合并并创建 `template-v1`；此后 D/E/F 正式开始代码实现。
