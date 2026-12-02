import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';
import { TOKENS } from '../src/theme/tokens.mjs';
import { LAYOUT_ZONES, registerSlideMasters, resolveMasterName } from '../src/theme/masters.mjs';
import { createComponents } from '../src/theme/components.mjs';
import { getSections, SECTIONS } from '../src/sections.mjs';
import { createDemoSchedule } from '../src/shared/example.mjs';
import { validateSchedule } from '../src/shared/pipeline.mjs';
import { REPO_ROOT, getMediaDescriptor, validateAnimationSpec } from '../src/animation/render.mjs';

const EXPECTED_ORDER = ['background', 'svpp', 'weight-gradient', 'evaluation'];

function parseArgs(argv) {
  let sectionId = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--section' && argv[i + 1]) {
      sectionId = argv[++i];
    } else {
      throw new Error(`Unknown CLI argument: ${argv[i]}`);
    }
  }
  return { sectionId };
}

async function checkHtmlNoRemoteDeps(htmlPath, label, errors) {
  const html = await fs.readFile(htmlPath, 'utf8');
  if (/<(script|link|img)[^>]+(src|href)\s*=\s*["']https?:\/\//i.test(html)) {
    errors.push(`${label}: remote http/https asset reference is forbidden (must use local files)`);
  }
  if (!html.includes('renderAt') && !html.includes('initAnimation')) {
    errors.push(`${label}: entry HTML must use initAnimation or define window.renderAt`);
  }
}

async function main() {
  const { sectionId } = parseArgs(process.argv.slice(2));
  const errors = [];
  const warnings = [];

  // 1. 检查固定板块顺序
  const actualOrder = SECTIONS.map((s) => s.id);
  if (JSON.stringify(actualOrder) !== JSON.stringify(EXPECTED_ORDER)) {
    errors.push(`Section order mismatch: expected [${EXPECTED_ORDER.join(', ')}], got [${actualOrder.join(', ')}]`);
  }

  // 2. 校验共享教学案例调度数据
  const demo = createDemoSchedule();
  const demoResult = validateSchedule(demo.tasks, { stages: demo.stages });
  if (!demoResult.ok) {
    for (const msg of demoResult.errors) {
      errors.push(`Shared demo schedule error: ${msg}`);
    }
  }

  // 3. 对目标板块执行静态声明检查 + PptxGenJS dry-run（无需预渲染 MP4）
  const targets = getSections(sectionId);
  const pptx = new PptxGenJS();
  pptx.layout = TOKENS.slide.layout;
  registerSlideMasters(pptx);

  // dry-run 屏蔽磁盘媒体校验，仅验证 ID、布局、资产路径与动画声明匹配
  const baseComponents = createComponents({ pptx, staticMode: true });
  const dryComponents = {
    ...baseComponents,
    video(slide, media, opts) {
      if (!media || !media.id) {
        throw new Error('components.video() received invalid media descriptor');
      }
      return { x: opts?.x || 0, y: opts?.y || 0, w: opts?.w || 1, h: opts?.h || 1, mode: 'dry-run' };
    }
  };

  const slideIds = new Set();
  let totalSeconds = 0;
  let totalSlides = 0;

  for (const section of targets) {
    if (!section.title || !section.speaker || typeof section.targetSeconds !== 'number') {
      errors.push(`[${section.id}] Missing required metadata (title, speaker, targetSeconds)`);
    }

    const animIds = new Set();
    const animMap = new Map();
    for (const anim of section.animations || []) {
      try {
        validateAnimationSpec(section.id, anim);
        if (animIds.has(anim.id)) {
          errors.push(`[${section.id}] Duplicate animation id "${anim.id}"`);
        } else {
          animIds.add(anim.id);
          animMap.set(anim.id, getMediaDescriptor(section.id, anim));
        }
        const entryPath = path.resolve(REPO_ROOT, 'src', 'sections', section.id, anim.entry);
        await checkHtmlNoRemoteDeps(entryPath, `[${section.id}/${anim.id}]`, errors);
      } catch (err) {
        errors.push(err.message);
      }
    }

    const sectionDir = path.join(REPO_ROOT, 'src', 'sections', section.id);
    let secSlides = 0;
    let secSeconds = 0;

    const dryCtx = {
      pptx,
      theme: TOKENS,
      zones: LAYOUT_ZONES,
      components: dryComponents,
      staticMode: true,
      section: {
        id: section.id,
        title: section.title,
        speaker: section.speaker,
        targetSeconds: section.targetSeconds
      },
      addSlide({ id, layout = 'content', title = '', titleRuns = null, subtitle = '', badge = '', source = '', seconds = 0 } = {}) {
        if (!id || typeof id !== 'string') {
          errors.push(`[${section.id}] Slide missing string id`);
          return pptx.addSlide({ masterName: resolveMasterName(layout) });
        }
        if (!id.startsWith(`${section.id}-`)) {
          errors.push(`[${section.id}] Slide id "${id}" must start with "${section.id}-"`);
        }
        if (slideIds.has(id)) {
          errors.push(`[${section.id}] Duplicate slide id "${id}"`);
        } else {
          slideIds.add(id);
        }
        if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds < 0) {
          errors.push(`[${section.id}/${id}] Invalid seconds value: ${seconds}`);
        } else {
          secSeconds += seconds;
        }
        secSlides += 1;

        const slide = pptx.addSlide({ masterName: resolveMasterName(layout) });
        if (layout !== 'cover' && layout !== 'divider' && (title || (Array.isArray(titleRuns) && titleRuns.length > 0))) {
          dryComponents.header(slide, { title, titleRuns, subtitle, badge });
        }
        if (layout !== 'cover' && layout !== 'divider') {
          dryComponents.footer(slide, { source, pageNumber: '01' });
        }
        return slide;
      },
      asset(relativePath) {
        const resolved = path.resolve(sectionDir, relativePath);
        if (!resolved.startsWith(sectionDir) || !fsSync.existsSync(resolved)) {
          throw new Error(`[${section.id}] Missing asset: ${relativePath}`);
        }
        return resolved;
      },
      media(animationId) {
        if (!animMap.has(animationId)) {
          throw new Error(`[${section.id}] Undeclared animation id "${animationId}"`);
        }
        return animMap.get(animationId);
      }
    };

    try {
      await section.build(dryCtx);
    } catch (err) {
      errors.push(`[${section.id}] build() threw error: ${err.message}`);
    }

    totalSlides += secSlides;
    totalSeconds += secSeconds;

    if (secSlides > 0 && Math.abs(secSeconds - section.targetSeconds) > 20) {
      warnings.push(
        `[${section.id}] Slide time budget (${secSeconds}s) differs from targetSeconds (${section.targetSeconds}s)`
      );
    }
  }

  if (totalSeconds > 420) {
    errors.push(`Total presentation budget ${totalSeconds}s exceeds 7-minute (420s) hard limit`);
  }

  console.log(`Checked ${targets.length} section(s): ${totalSlides} slide(s), budget=${totalSeconds}s`);
  for (const w of warnings) {
    console.warn(`[WARN] ${w}`);
  }
  if (errors.length > 0) {
    console.error('\n[CHECK FAILED]');
    for (const e of errors) {
      console.error(`  - ${e}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log('Check passed with 0 errors.');
}

main().catch((err) => {
  console.error(`[CHECK ERROR] ${err.message}`);
  process.exitCode = 1;
});
