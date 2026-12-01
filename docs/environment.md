# 开发环境与版本冻结

## 一、环境约定

| 项目 | 选择 |
|---|---|
| 开发系统 | WSL Ubuntu 22.04（亦可使用兼容 Linux） |
| Node | 24 LTS，C 验证后将 `.nvmrc` 固定至具体版本 |
| npm | 随已验证 Node 使用，记录实际版本 |
| PPT | PptxGenJS（精确版本） |
| 动画 | 原生 HTML/CSS/SVG/JS（ESM） |
| 渲染 | Playwright 及其配套 Chromium |
| 编码 | FFmpeg / ffprobe，H.264 MP4、yuv420p、30 FPS、无声 |
| 字体 | Noto Sans CJK SC，PPT 与视频统一 |
| 放映 | Windows Microsoft PowerPoint 桌面版 |

不需要 Python、GPU、数据库或后端服务。LibreOffice 可选，只用于静态预览。

## 二、C 首次初始化

以下命令在 WSL Ubuntu 中执行，假定已安装 nvm。`package.json` 已存在，不需要重新 `npm init`。

```bash
sudo apt update
sudo apt install -y git ffmpeg fonts-noto-cjk fontconfig
nvm install
nvm use
npm install --save-exact pptxgenjs
npm install --save-dev --save-exact playwright
npx playwright install --with-deps chromium
```

验证后固定 Node 版本并保留锁文件：

```bash
node -v > .nvmrc
node -v
npm -v
npm ls --depth=0
ffmpeg -version
ffprobe -version
fc-match 'Noto Sans CJK SC'
ffmpeg -hide_banner -encoders 2>/dev/null | grep libx264
node --input-type=module -e "import { chromium } from 'playwright'; const b=await chromium.launch(); console.log('Chromium OK'); await b.close();"
```

预期：Node 为 24.x，npm 依赖无缺失，FFmpeg 支持 libx264，字体存在，Chromium 可启动。还需实际运行一次动画视频编码、嵌入及 PowerPoint 播放，才能完成模板验收。

提交 `package.json`、`package-lock.json`、精确版本的 `.nvmrc`，并填写本页下方的版本记录。骨架阶段未安装第三方依赖，因此不提供虚构 lockfile；版本由 C 实测冻结。

## 三、D/E/F 初始化（template-v1 之后）

```bash
sudo apt update
sudo apt install -y git ffmpeg fonts-noto-cjk fontconfig
nvm install
nvm use
npm ci
npx playwright install --with-deps chromium
npm ls --depth=0
```

已有系统依赖可跳过 apt。后续成员使用锁文件，不自行执行 `npm update`。正式播放机需安装相同字体并核验视频播放方式。

## 四、版本记录（C 填写）

| 项目 | 实测版本/结果 |
|---|---|
| OS | 待填写 |
| Node.js / npm | 待填写 |
| PptxGenJS | 待填写 |
| Playwright / Chromium | 待填写 |
| FFmpeg / ffprobe | 待填写 |
| 字体 | 待填写 |
| PowerPoint 播放验证 | 待填写 |
| 模板提交 SHA / tag | 待填写 |
