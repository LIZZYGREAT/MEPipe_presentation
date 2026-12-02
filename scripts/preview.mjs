import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import { getSections } from '../src/sections.mjs';
import {
  REPO_ROOT,
  getAnimationPaths,
  startRepoStaticServer,
  validateAnimationSpec
} from '../src/animation/render.mjs';

function parseArgs(argv) {
  let sectionId = null;
  let keyframes = false;
  let port = 4173;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--section' && argv[i + 1]) {
      sectionId = argv[++i];
    } else if (arg === '--keyframes') {
      keyframes = true;
    } else if (arg === '--port' && argv[i + 1]) {
      port = Number(argv[++i]) || 4173;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { sectionId, keyframes, port };
}

async function captureKeyframes(targets) {
  const animList = [];
  for (const sec of targets) {
    for (const anim of sec.animations || []) {
      validateAnimationSpec(sec.id, anim);
      animList.push({ secId: sec.id, anim, paths: getAnimationPaths(sec.id, anim) });
    }
  }

  if (animList.length === 0) {
    console.log('No animations declared for selected section(s).');
    return;
  }

  const { server, baseUrl } = await startRepoStaticServer(REPO_ROOT);
  const browser = await chromium.launch({ headless: true });

  try {
    for (const item of animList) {
      const { secId, anim, paths } = item;
      const outDir = path.join(REPO_ROOT, 'dist', 'preview', secId, anim.id);
      await fs.mkdir(outDir, { recursive: true });

      const page = await browser.newPage({
        viewport: { width: anim.width, height: anim.height },
        deviceScaleFactor: 1
      });
      await page.goto(`${baseUrl}${paths.entryUrlPath}`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__animationReady === true, null, { timeout: 15000 });

      const marks = [
        { name: 'start', sec: 0 },
        { name: 'mid', sec: Number((anim.durationSeconds * 0.5).toFixed(2)) },
        { name: 'end', sec: Math.max(0, Number((anim.durationSeconds - 0.1).toFixed(2))) }
      ];

      for (const m of marks) {
        await page.evaluate((t) => window.renderAt(t), m.sec);
        const outPath = path.join(outDir, `${m.name}.png`);
        await page.screenshot({ path: outPath });
        console.log(`Keyframe [${secId}/${anim.id}] ${m.name} (${m.sec}s) -> ${path.relative(REPO_ROOT, outPath)}`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

async function servePreview(targets, port) {
  const items = [];
  for (const sec of targets) {
    for (const anim of sec.animations || []) {
      validateAnimationSpec(sec.id, anim);
      const paths = getAnimationPaths(sec.id, anim);
      items.push({ sectionId: sec.id, sectionTitle: sec.title, anim, entryUrlPath: paths.entryUrlPath });
    }
  }

  const indexHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>MEPipe 动画本地预览列表</title>
  <style>
    body { font-family: "Noto Sans CJK SC", sans-serif; margin: 40px auto; max-width: 820px; color: #263344; }
    h1 { font-size: 26px; margin-bottom: 16px; }
    li { margin: 12px 0; line-height: 1.7; }
    a { color: #2B4C7E; font-weight: 600; text-decoration: none; margin-right: 14px; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <h1>MEPipe 动画预览入口</h1>
  <ul>
    ${items
      .map(
        (it) =>
          `<li><strong>[${it.sectionId}] ${it.anim.id}</strong> (${it.anim.width}×${it.anim.height}, ${it.anim.durationSeconds}s) — <a href="${it.entryUrlPath}?autoplay=1" target="_blank">自动循环播放</a><a href="${it.entryUrlPath}?t=0" target="_blank">起始帧</a><a href="${it.entryUrlPath}?t=${(it.anim.durationSeconds * 0.5).toFixed(2)}" target="_blank">中段帧</a></li>`
      )
      .join('\n    ')}
  </ul>
</body>
</html>`;

  const { server: staticServer, port: staticPort } = await startRepoStaticServer(REPO_ROOT);
  const proxyServer = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(indexHtml);
      return;
    }
    const upstream = await fetch(`http://127.0.0.1:${staticPort}${reqUrl.pathname}${reqUrl.search}`);
    const body = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream'
    });
    res.end(body);
  });

  proxyServer.on('close', () => staticServer.close());
  proxyServer.listen(port, '127.0.0.1', () => {
    console.log(`Preview server ready: http://127.0.0.1:${port}/`);
    for (const it of items) {
      console.log(`  - [${it.sectionId}/${it.anim.id}] http://127.0.0.1:${port}${it.entryUrlPath}?autoplay=1`);
    }
    console.log('Press Ctrl+C to stop.');
  });
}

const { sectionId, keyframes, port } = parseArgs(process.argv.slice(2));
const targets = getSections(sectionId);

if (keyframes) {
  await captureKeyframes(targets);
} else {
  await servePreview(targets, port);
}
