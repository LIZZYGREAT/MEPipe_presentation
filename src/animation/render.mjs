import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

/**
 * 启动基于仓库根目录的本地静态 HTTP 服务，用于加载 ES Module 动画场景
 */
export function startRepoStaticServer(rootDir = REPO_ROOT) {
  const resolvedRoot = path.resolve(rootDir);
  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const decodedPath = decodeURIComponent(reqUrl.pathname);
      const targetPath = path.resolve(resolvedRoot, '.' + decodedPath);

      if (!targetPath.startsWith(resolvedRoot)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      const stat = await fs.stat(targetPath).catch(() => null);
      if (!stat || !stat.isFile()) {
        res.writeHead(404);
        res.end(`Not found: ${decodedPath}`);
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const body = await fs.readFile(targetPath);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      res.end(body);
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        port,
        baseUrl: `http://127.0.0.1:${port}`
      });
    });
  });
}

export function getAnimationPaths(sectionId, animSpec) {
  const sectionDir = path.join(REPO_ROOT, 'src', 'sections', sectionId);
  const entryPath = path.resolve(sectionDir, animSpec.entry);
  const mediaDir = path.join(REPO_ROOT, 'dist', 'media', sectionId);
  const frameDir = path.join(REPO_ROOT, '.cache', 'frames', sectionId, animSpec.id);

  return {
    sectionDir,
    entryPath,
    entryUrlPath: '/' + path.relative(REPO_ROOT, entryPath).split(path.sep).join('/'),
    frameDir,
    mediaDir,
    mp4Path: path.join(mediaDir, `${animSpec.id}.mp4`),
    coverPath: path.join(mediaDir, `${animSpec.id}.cover.png`),
    staticPath: path.join(mediaDir, `${animSpec.id}.static.png`)
  };
}

export function getMediaDescriptor(sectionId, animSpec) {
  const paths = getAnimationPaths(sectionId, animSpec);
  return {
    id: animSpec.id,
    sectionId,
    width: animSpec.width,
    height: animSpec.height,
    fps: animSpec.fps,
    durationSeconds: animSpec.durationSeconds,
    mp4Path: paths.mp4Path,
    coverPath: paths.coverPath,
    staticPath: paths.staticPath
  };
}

export function validateAnimationSpec(sectionId, animSpec) {
  if (!animSpec || typeof animSpec !== 'object') {
    throw new Error(`[${sectionId}] Invalid animation declaration`);
  }
  const { id, entry, width, height, fps, durationSeconds } = animSpec;
  if (!id || typeof id !== 'string') {
    throw new Error(`[${sectionId}] Animation missing string id`);
  }
  if (!entry || typeof entry !== 'string') {
    throw new Error(`[${sectionId}/${id}] Animation missing entry path`);
  }
  if (!Number.isInteger(width) || width <= 0 || width % 2 !== 0) {
    throw new Error(`[${sectionId}/${id}] Width must be a positive even integer, got ${width}`);
  }
  if (!Number.isInteger(height) || height <= 0 || height % 2 !== 0) {
    throw new Error(`[${sectionId}/${id}] Height must be a positive even integer, got ${height}`);
  }
  if (typeof fps !== 'number' || fps <= 0) {
    throw new Error(`[${sectionId}/${id}] fps must be > 0, got ${fps}`);
  }
  if (typeof durationSeconds !== 'number' || durationSeconds <= 0) {
    throw new Error(`[${sectionId}/${id}] durationSeconds must be > 0, got ${durationSeconds}`);
  }
  const paths = getAnimationPaths(sectionId, animSpec);
  if (!paths.entryPath.startsWith(paths.sectionDir)) {
    throw new Error(`[${sectionId}/${id}] Entry escapes section dir: ${entry}`);
  }
  if (!fsSync.existsSync(paths.entryPath)) {
    throw new Error(`[${sectionId}/${id}] Animation entry not found: ${paths.entryPath}`);
  }
}

/**
 * 使用 ffprobe 校验 MP4 编码、分辨率、像素格式、帧率与时长
 */
export async function probeVideo(mp4Path, expected) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,width,height,pix_fmt,r_frame_rate:format=duration',
    '-of', 'json',
    mp4Path
  ]);

  const parsed = JSON.parse(stdout);
  const stream = parsed.streams?.[0];
  const duration = Number(parsed.format?.duration);
  if (!stream) {
    throw new Error(`ffprobe found no video stream in ${mp4Path}`);
  }

  if (stream.codec_name !== 'h264') {
    throw new Error(`Expected h264 codec in ${mp4Path}, got ${stream.codec_name}`);
  }
  if (stream.pix_fmt !== 'yuv420p') {
    throw new Error(`Expected yuv420p pix_fmt in ${mp4Path}, got ${stream.pix_fmt}`);
  }
  if (stream.width !== expected.width || stream.height !== expected.height) {
    throw new Error(
      `Expected ${expected.width}x${expected.height} in ${mp4Path}, got ${stream.width}x${stream.height}`
    );
  }
  if (stream.r_frame_rate !== `${expected.fps}/1`) {
    throw new Error(`Expected frame rate ${expected.fps}/1 in ${mp4Path}, got ${stream.r_frame_rate}`);
  }
  if (!Number.isFinite(duration) || Math.abs(duration - expected.durationSeconds) > 2 / expected.fps + 0.05) {
    throw new Error(
      `Expected duration ~${expected.durationSeconds}s in ${mp4Path}, got ${duration}s`
    );
  }

  return {
    codec: stream.codec_name,
    width: stream.width,
    height: stream.height,
    pixFmt: stream.pix_fmt,
    frameRate: stream.r_frame_rate,
    duration
  };
}

/**
 * 渲染单个动画：Playwright 逐帧截图 -> FFmpeg 编码 MP4 -> 导出封面/静态图 -> ffprobe 校验
 */
export async function renderAnimation(sectionId, animSpec, { browser, baseUrl } = {}) {
  validateAnimationSpec(sectionId, animSpec);
  const paths = getAnimationPaths(sectionId, animSpec);
  const totalFrames = Math.max(1, Math.round(animSpec.durationSeconds * animSpec.fps));

  await fs.rm(paths.frameDir, { recursive: true, force: true });
  await fs.mkdir(paths.frameDir, { recursive: true });
  await fs.mkdir(paths.mediaDir, { recursive: true });

  let ownServer = null;
  let ownBrowser = null;
  const activeBaseUrl = baseUrl || ((ownServer = await startRepoStaticServer(REPO_ROOT)).baseUrl);
  const activeBrowser = browser || (ownBrowser = await chromium.launch({ headless: true }));

  try {
    const page = await activeBrowser.newPage({
      viewport: { width: animSpec.width, height: animSpec.height },
      deviceScaleFactor: 1
    });

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        pageErrors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        pageErrors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });

    await page.goto(`${activeBaseUrl}${paths.entryUrlPath}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__animationReady === true, null, { timeout: 15000 });

    const hasRenderFn = await page.evaluate(() => typeof window.renderAt === 'function');
    if (!hasRenderFn) {
      throw new Error(`[${sectionId}/${animSpec.id}] Missing window.renderAt(seconds)`);
    }

    for (let i = 0; i < totalFrames; i++) {
      const sec = i / animSpec.fps;
      await page.evaluate((t) => window.renderAt(t), sec);
      const frameFile = path.join(paths.frameDir, `frame-${String(i).padStart(6, '0')}.png`);
      await page.screenshot({ path: frameFile });
    }

    // 导出封面图与静态代表状态图
    const coverSec =
      animSpec.coverSeconds !== undefined
        ? animSpec.coverSeconds
        : Math.min(0.6, animSpec.durationSeconds * 0.15);
    const staticSec =
      animSpec.staticSeconds !== undefined
        ? animSpec.staticSeconds
        : Math.max(0, animSpec.durationSeconds - 0.1);

    await page.evaluate((t) => window.renderAt(t), coverSec);
    await page.screenshot({ path: paths.coverPath });

    await page.evaluate((t) => window.renderAt(t), staticSec);
    await page.screenshot({ path: paths.staticPath });

    await page.close();

    if (pageErrors.length > 0) {
      throw new Error(
        `[${sectionId}/${animSpec.id}] Runtime errors during render:\n  ${pageErrors.join('\n  ')}`
      );
    }

    await execFileAsync('ffmpeg', [
      '-y',
      '-framerate', String(animSpec.fps),
      '-start_number', '0',
      '-i', path.join(paths.frameDir, 'frame-%06d.png'),
      '-c:v', 'libx264',
      '-crf', '18',
      '-preset', 'medium',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-an',
      paths.mp4Path
    ]);

    const probe = await probeVideo(paths.mp4Path, animSpec);
    return {
      ...getMediaDescriptor(sectionId, animSpec),
      totalFrames,
      probe
    };
  } finally {
    if (ownBrowser) await ownBrowser.close();
    if (ownServer) ownServer.server.close();
  }
}

/**
 * 批量渲染多个板块的所有声明动画（共用一次 Chromium 与静态服务）
 */
export async function renderSectionsAnimations(sections) {
  const results = new Map();
  const totalAnims = sections.reduce((sum, sec) => sum + (sec.animations?.length || 0), 0);
  if (totalAnims === 0) {
    return results;
  }

  const { server, baseUrl } = await startRepoStaticServer(REPO_ROOT);
  const browser = await chromium.launch({ headless: true });

  try {
    for (const section of sections) {
      const secMap = new Map();
      for (const anim of section.animations || []) {
        console.log(`Rendering [${section.id}/${anim.id}] (${anim.width}x${anim.height} @ ${anim.fps}fps, ${anim.durationSeconds}s)...`);
        const desc = await renderAnimation(section.id, anim, { browser, baseUrl });
        secMap.set(anim.id, desc);
      }
      results.set(section.id, secMap);
    }
  } finally {
    await browser.close();
    server.close();
  }

  return results;
}

function parseCliArgs(argv) {
  let sectionId = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--section' && argv[i + 1]) {
      sectionId = argv[++i];
    }
  }
  return { sectionId };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { getSections } = await import('../sections.mjs');
  const { sectionId } = parseCliArgs(process.argv.slice(2));
  const targets = getSections(sectionId);
  const mediaBySection = await renderSectionsAnimations(targets);

  let renderedCount = 0;
  for (const [secId, animMap] of mediaBySection.entries()) {
    for (const desc of animMap.values()) {
      renderedCount += 1;
      console.log(
        `OK [${secId}/${desc.id}] -> ${path.relative(REPO_ROOT, desc.mp4Path)} (${desc.probe.codec}, ${desc.probe.pixFmt}, ${desc.probe.width}x${desc.probe.height}, ${desc.probe.duration.toFixed(2)}s)`
      );
    }
  }
  if (renderedCount === 0) {
    console.log('No animations declared for selected section(s).');
  }
}
