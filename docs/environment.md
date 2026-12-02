# 开发环境与版本冻结

## 一、环境约定

| 项目 | 选择 |
|---|---|
| 开发系统 | WSL Ubuntu，实测版本见下方记录 |
| Node | 24 LTS，版本以 `.nvmrc` 为准 |
| npm | 随 `.nvmrc` 对应的 Node 安装 |
| PPT | PptxGenJS（精确版本） |
| 动画 | 原生 HTML/CSS/SVG/JS（ESM） |
| 渲染 | Playwright 及其配套 Chromium |
| 编码 | FFmpeg / ffprobe，H.264 MP4、yuv420p、30 FPS、无声 |
| 字体 | Windows PPT 使用 `Noto Sans SC`（黑体）和 `Noto Serif SC`（宋体）。WSL Chromium 支持相应的 `Noto Sans CJK SC` 和 `Noto Serif CJK SC` |
| 放映 | Windows Microsoft PowerPoint 桌面版 |

不需要 Python、GPU、数据库或后端服务。LibreOffice 可选，只用于静态预览。

## 二、安装与检查

以下命令在已安装 nvm 的 WSL Ubuntu 中执行。`fonts-noto-cjk` 同时提供黑体和宋体。

```bash
sudo apt update
sudo apt install -y git ffmpeg fonts-noto-cjk fontconfig
nvm install
nvm use
npm ci
npx playwright install --with-deps chromium
```

用以下命令检查本地环境。

```bash
node -v
npm -v
npm ls --depth=0
ffmpeg -version
ffprobe -version
fc-match 'Noto Sans CJK SC'
fc-match 'Noto Serif CJK SC'
ffmpeg -hide_banner -encoders 2>/dev/null | grep libx264
node --input-type=module -e "import { chromium } from 'playwright'; const b=await chromium.launch(); console.log('Chromium OK'); await b.close();"
```

检查 Node 为 24.x、npm 依赖齐全、FFmpeg 支持 libx264、两种字体均已安装且 Chromium 可启动。后续成员沿用锁文件和 `.nvmrc`。

## 三、Windows PowerPoint 放映

在放映机安装 `Noto Sans SC` 和 `Noto Serif SC`。打开带视频的 `dist/MEPipe.pptx` 或 `dist/background.pptx`，进入幻灯片放映，在背景板块的「已有调度」页点击视频画面播放，再点击可暂停。切页可结束当前播放。断网并将 PPTX 单独复制到其他目录后，内嵌 MP4 仍可播放。重建前关闭 PowerPoint 中打开的目标 PPTX。

## 四、版本记录

| 项目 | 实测版本/结果 |
|---|---|
| OS | WSL2 Ubuntu 26.04 LTS |
| Node.js / npm | v24.23.0 / 11.21.3 |
| PptxGenJS | 4.0.1 |
| Playwright / Chromium | 1.65.2 / Chromium 159.0.8154.6（v1255，已实测启动通过） |
| FFmpeg / ffprobe | 8.0.1-3ubuntu2（已验证支持 `libx264`） |
| 字体 | WSL：`Noto Sans CJK SC` / `Noto Serif CJK SC`。Windows：`Noto Sans SC` / `Noto Serif SC` |
| PowerPoint 播放验证 | Microsoft PowerPoint 2021 桌面版（64 位，Office 版本 `16.0.14334.21048`）。C 已验证「已有调度」页点击播放和暂停、两种字体显示，以及断网后单独移动 PPTX 仍可播放 |
| 模板提交 SHA / tag | 待验收后填写 |
