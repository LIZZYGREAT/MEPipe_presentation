# 公共模板与基础设施

本页为 C 的开发交付清单。详细设计和代码接口以 `plan.md` 第五、六、七、九节为准。本骨架不包含以下待实现文件。

## 一、模块划分

| 待实现文件 | 职责 |
|---|---|
| `src/build.mjs` | 统一构建入口，解析 section/static 参数，准备媒体，生成 PPTX |
| `src/sections.mjs` | 固定 background → svpp → weight-gradient → evaluation 注册顺序 |
| `src/theme/tokens.mjs` | 唯一字体、字号、色值、尺寸、间距定义 |
| `src/theme/masters.mjs` | 封面、常规、图形、图文、实验布局 |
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

- 16:9 画布；主题、页边距、字体、页码、来源、图形语义统一。具体配色及尺寸见 `plan.md` 第六节；字号优先保证投影可读性。
- 单一 PPTX 实例、统一 `ctx.addSlide` 创建页面；模块不各自生成演示文稿。`ctx.theme`、`ctx.components`、`ctx.asset`、`ctx.media` 等接口由 C 提供。
- 动画共享视觉 tokens，确定性 `renderAt(seconds)` 和 ready 信号；导出 H.264/yuv420p/30 FPS MP4、封面和代表状态图。视频必须内嵌，不能依赖本地绝对路径或网络播放。
- 统一 Stage、Slice、Chunk、F/B/W 图形及编号；D/E 共用示例，跨模块数据修改经独立 PR。
- `npm run check/preview/render/build` 支持 `--section <id>`，build 支持 `--static`。入口由 C 实现，命令与输出必须记录。

## 三、template-v1 验收

- [ ] 锁定 Node 与 npm 依赖，提交 lockfile，记录实测环境。
- [ ] 背景板块、封面及可复用母版正常生成；图形、公式、中文与来源可读。
- [ ] 公共任务块与流水线示例可复用，其他模块可不改公共入口独立开发。
- [ ] 最小动画可预览、逐帧渲染、编码并嵌入 PPTX；静态备用图正常。
- [ ] 单板块和全量构建、静态构建、检查脚本真实可用。
- [ ] 实际 Windows PowerPoint 播放无缺失媒体，记录播放触发方式及必要人工处理步骤。
- [ ] A/F 在干净克隆或另一环境复核，C 更新 README 和本页的使用说明。

验收通过后才合并并创建 `template-v1`；此后 D/E/F 正式开始代码实现。
