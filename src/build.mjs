import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PptxGenJS from 'pptxgenjs';
import { TOKENS } from './theme/tokens.mjs';
import { LAYOUT_ZONES, registerSlideMasters, resolveMasterName } from './theme/masters.mjs';
import { createComponents } from './theme/components.mjs';
import { getSections } from './sections.mjs';
import {
  REPO_ROOT,
  getMediaDescriptor,
  probeVideo,
  renderSectionsAnimations
} from './animation/render.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  let sectionId = null;
  let staticMode = false;
  let skipRender = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--section' && argv[i + 1]) {
      sectionId = argv[++i];
    } else if (arg === '--static') {
      staticMode = true;
    } else if (arg === '--skip-render') {
      skipRender = true;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { sectionId, staticMode, skipRender };
}

async function resolveMediaMap(targets, { skipRender, staticMode }) {
  if (!skipRender) {
    return renderSectionsAnimations(targets);
  }

  const map = new Map();
  for (const section of targets) {
    const secMap = new Map();
    for (const anim of section.animations || []) {
      const desc = getMediaDescriptor(section.id, anim);
      if (staticMode) {
        if (!fsSync.existsSync(desc.staticPath)) {
          throw new Error(
            `[${section.id}/${anim.id}] Missing pre-rendered static image (${desc.staticPath}). Re-run without --skip-render.`
          );
        }
      } else {
        if (!fsSync.existsSync(desc.mp4Path) || !fsSync.existsSync(desc.coverPath)) {
          throw new Error(
            `[${section.id}/${anim.id}] Missing pre-rendered MP4/cover (${desc.mp4Path}). Re-run without --skip-render.`
          );
        }
        await probeVideo(desc.mp4Path, anim);
      }
      secMap.set(anim.id, desc);
    }
    map.set(section.id, secMap);
  }
  return map;
}

async function main() {
  const { sectionId, staticMode, skipRender } = parseArgs(process.argv.slice(2));
  const targets = getSections(sectionId);
  const mediaBySection = await resolveMediaMap(targets, { skipRender, staticMode });

  const pptx = new PptxGenJS();
  pptx.layout = TOKENS.slide.layout;
  pptx.author = 'MEPipe Presentation Team';
  pptx.subject = 'EuroSys 2025 MEPipe 论文汇报';
  pptx.title = sectionId ? `MEPipe - ${sectionId}` : 'MEPipe 论文汇报';

  registerSlideMasters(pptx);
  const components = createComponents({ pptx, staticMode });

  const registeredSlideIds = new Set();
  const createdSlides = [];
  const sectionStats = [];

  for (const section of targets) {
    const sectionDir = path.join(REPO_ROOT, 'src', 'sections', section.id);
    const animMedia = mediaBySection.get(section.id) || new Map();
    let sectionSeconds = 0;
    let sectionSlides = 0;

    const ctx = {
      pptx,
      theme: TOKENS,
      zones: LAYOUT_ZONES,
      components,
      staticMode,
      section: {
        id: section.id,
        title: section.title,
        speaker: section.speaker,
        targetSeconds: section.targetSeconds
      },

      addSlide({ id, layout = 'content', title = '', titleRuns = null, subtitle = '', badge = '', source = '', seconds = 0, titleX, titleY } = {}) {
        if (!id || typeof id !== 'string') {
          throw new Error(`[${section.id}] addSlide requires a string id`);
        }
        if (!id.startsWith(`${section.id}-`)) {
          throw new Error(`[${section.id}] Slide id "${id}" must be prefixed with "${section.id}-"`);
        }
        if (registeredSlideIds.has(id)) {
          throw new Error(`[${section.id}] Duplicate slide id "${id}"`);
        }
        if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds < 0) {
          throw new Error(`[${section.id}/${id}] Slide seconds must be a non-negative number, got ${seconds}`);
        }

        registeredSlideIds.add(id);
        const masterName = resolveMasterName(layout);
        const slide = pptx.addSlide({ masterName });

        if (layout !== 'cover' && layout !== 'divider' && (title || (Array.isArray(titleRuns) && titleRuns.length > 0))) {
          components.header(slide, { title, titleRuns, subtitle, badge, titleX, titleY });
        }

        sectionSeconds += seconds;
        sectionSlides += 1;
        createdSlides.push({
          id,
          layout,
          source,
          seconds,
          sectionId: section.id,
          sectionTitle: section.title,
          slide
        });
        return slide;
      },

      asset(relativePath) {
        if (!relativePath || typeof relativePath !== 'string') {
          throw new Error(`[${section.id}] ctx.asset() requires a relative path`);
        }
        const resolved = path.resolve(sectionDir, relativePath);
        if (!resolved.startsWith(sectionDir)) {
          throw new Error(`[${section.id}] Asset path escapes section directory: ${relativePath}`);
        }
        if (!fsSync.existsSync(resolved)) {
          throw new Error(`[${section.id}] Asset file not found: ${resolved}`);
        }
        return resolved;
      },

      media(animationId) {
        const desc = animMedia.get(animationId);
        if (!desc) {
          throw new Error(
            `[${section.id}] Animation "${animationId}" is not declared in section.animations`
          );
        }
        return desc;
      }
    };

    try {
      await section.build(ctx);
    } catch (err) {
      throw new Error(`Build failed in section "${section.id}": ${err.message}`, { cause: err });
    }

    sectionStats.push({
      id: section.id,
      slides: sectionSlides,
      seconds: sectionSeconds,
      targetSeconds: section.targetSeconds,
      mediaCount: animMedia.size
    });
  }

  if (createdSlides.length === 0) {
    throw new Error('No slides were generated by the selected section(s).');
  }

  // 统一写入极简角标页脚（封面页与章节过渡页不显示页脚）
  createdSlides.forEach((meta, idx) => {
    if (meta.layout !== 'cover' && meta.layout !== 'divider') {
      components.footer(meta.slide, {
        source: meta.source,
        pageNumber: String(idx + 1).padStart(2, '0')
      });
    }
  });
  const totalPages = createdSlides.length;

  const distDir = path.join(REPO_ROOT, 'dist');
  await fs.mkdir(distDir, { recursive: true });
  const baseName = sectionId ? sectionId : 'MEPipe';
  const outFile = path.join(distDir, `${baseName}${staticMode ? '_static' : ''}.pptx`);
  try {
    await fs.rm(outFile, { force: true });
    await pptx.writeFile({ fileName: outFile });
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EBUSY' || err.code === 'EPERM')) {
      throw new Error(
        `Cannot write ${path.relative(REPO_ROOT, outFile)} (${err.code}). If it is open in PowerPoint, please close it first.`,
        { cause: err }
      );
    }
    throw err;
  }

  const totalSeconds = sectionStats.reduce((sum, s) => sum + s.seconds, 0);
  console.log('\nBuild Summary');
  console.log('------------------------------------------------------------');
  for (const stat of sectionStats) {
    console.log(
      `  ${stat.id.padEnd(18)} slides=${String(stat.slides).padStart(2)}  budget=${String(stat.seconds).padStart(3)}s (target ${stat.targetSeconds}s)  videos=${stat.mediaCount}`
    );
  }
  console.log('------------------------------------------------------------');
  console.log(`  Output : ${path.relative(REPO_ROOT, outFile)}`);
  console.log(`  Slides : ${totalPages}`);
  console.log(`  Budget : ${totalSeconds}s / 385s target (420s hard limit)`);
}

main().catch((err) => {
  console.error(`\n[BUILD ERROR] ${err.message}`);
  if (err.cause) {
    console.error(err.cause);
  }
  process.exitCode = 1;
});
