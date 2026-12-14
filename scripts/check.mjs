import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';
import { TOKENS } from '../src/theme/tokens.mjs';
import { LAYOUT_ZONES, registerSlideMasters, resolveMasterName } from '../src/theme/masters.mjs';
import { createComponents } from '../src/theme/components.mjs';
import { getSections, SECTIONS } from '../src/sections.mjs';
import {
  createDemoSchedule,
  createBg1F1BSchedule,
  createBgTeraPipeSchedule,
  createLocalWeightGradientScene
} from '../src/shared/example.mjs';
import { validateSchedule, validateSceneSchedule } from '../src/shared/pipeline.mjs';
import { buildFig4aSchedule, buildTeraPipeBaselineSchedule, buildFig5And6Schedules } from '../src/sections/svpp/schedules.mjs';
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

  // 2. 校验共享教学案例、全部正式动画场景及正反例语义测试（修订方案 §9.2）
  const demo = createDemoSchedule();
  const demoResult = validateSchedule(demo.tasks, { stages: demo.stages });
  if (!demoResult.ok) {
    for (const msg of demoResult.errors) {
      errors.push(`Shared demo schedule error: ${msg}`);
    }
  }

  // 2a. 正式动画场景语义校验
  const bg1f1b = createBg1F1BSchedule();
  const bg1f1bRes = validateSceneSchedule(bg1f1b.config, bg1f1b.tasks, bg1f1b.scope);
  if (!bg1f1bRes.ok) errors.push(`Scene [bg-1f1b] invalid: ${bg1f1bRes.errors.join('; ')}`);

  const bgTp = createBgTeraPipeSchedule();
  const bgTpRes = validateSceneSchedule(bgTp.config, bgTp.tasks, bgTp.scope);
  if (!bgTpRes.ok) errors.push(`Scene [bg-terapipe] invalid: ${bgTpRes.errors.join('; ')}`);

  const svppFig4a = buildFig4aSchedule();
  const fig4aRes = validateSceneSchedule({ p: 4, n: 4, s: 2, v: 1 }, svppFig4a.tasks, { mode: 'complete_iteration' });
  if (!fig4aRes.ok) errors.push(`Scene [svpp-fig4a] invalid: ${fig4aRes.errors.join('; ')}`);
  if (fig4aRes.ok && fig4aRes.peakByStage[0] !== 5) {
    errors.push(`Scene [svpp-fig4a] expected Stage 0 peak=5 blocks, got ${fig4aRes.peakByStage[0]}`);
  }

  const svppTp = buildTeraPipeBaselineSchedule();
  const svppTpRes = validateSceneSchedule({ p: 4, n: 4, s: 2, v: 1 }, svppTp.tasks, { mode: 'complete_iteration' });
  if (!svppTpRes.ok) errors.push(`Scene [svpp-terapipe] invalid: ${svppTpRes.errors.join('; ')}`);
  if (svppTpRes.ok && svppTpRes.peakByStage[0] !== 8) {
    errors.push(`Scene [svpp-terapipe] expected Stage 0 peak=8 blocks, got ${svppTpRes.peakByStage[0]}`);
  }

  const fig56 = buildFig5And6Schedules();
  for (const variant of [fig56.variantA, fig56.variantB, fig56.variantC, fig56.fig6Optimized]) {
    const vRes = validateSceneSchedule({ p: 4, n: 2, s: 2, v: 2 }, variant.tasks, { mode: 'complete_iteration' });
    if (!vRes.ok) errors.push(`Scene [svpp-${variant.id}] invalid: ${vRes.errors.join('; ')}`);
  }

  const wgLocal = createLocalWeightGradientScene();
  const wgLocalRes = validateSceneSchedule(wgLocal.config, wgLocal.tasks, wgLocal.scope);
  if (!wgLocalRes.ok) errors.push(`Scene [wg-local] invalid: ${wgLocalRes.errors.join('; ')}`);

  // 2b. 反例回归测试：验证校验器能准确拒绝 6 类非法调度（修订方案 §9.2）
  const expectReject = (name, res) => {
    if (res.ok) errors.push(`Negative test [${name}] unexpectedly PASSED (validator failed to reject invalid schedule)`);
  };
  // 反例 1: 缺失一个 Slice 的 B
  expectReject(
    'missing-slice-B',
    validateSceneSchedule(
      { p: 4, n: 4, s: 2, v: 1 },
      svppFig4a.tasks.filter((t) => t.id !== 'm0-s0-c0-b'),
      { mode: 'complete_iteration' }
    )
  );
  // 反例 2: 同 Stage 反向次序颠倒（s0 B 早于 s1 B）
  expectReject(
    'reversed-slice-B-order',
    validateSceneSchedule(
      { p: 4, n: 4, s: 2, v: 1 },
      svppFig4a.tasks.map((t) => {
        if (t.id === 'm0-s0-c3-b') return { ...t, start: 5, dependsOn: ['m0-s0-c3-f'] };
        if (t.id === 'm0-s1-c3-b') return { ...t, start: 7, dependsOn: ['m0-s1-c3-f'] };
        return t;
      }),
      { mode: 'complete_iteration' }
    )
  );
  // 反例 3: VPP 回环依赖遗漏（C4 前向早于 C3 前向完成）
  expectReject(
    'vpp-wraparound-violation',
    validateSceneSchedule(
      { p: 4, n: 2, s: 2, v: 2 },
      fig56.variantA.tasks.map((t) =>
        t.id === 'm0-r1-s0-st0-f' ? { ...t, start: 2, dependsOn: [] } : t
      ),
      { mode: 'complete_iteration' }
    )
  );
  // 反例 4: W 在输入就绪前执行
  expectReject(
    'w-before-input-ready',
    validateSceneSchedule(
      wgLocal.config,
      wgLocal.tasks.map((t) => (t.id === 'st2-w1' ? { ...t, start: 0.4, dependsOn: [] } : t)),
      wgLocal.scope
    )
  );
  // 反例 5: 跨 Worker 错误出队 W
  expectReject(
    'w-cross-worker-dequeue',
    validateSceneSchedule(
      wgLocal.config,
      wgLocal.tasks.map((t) => (t.id === 'st2-w1' ? { ...t, stage: 0, start: 6.0 } : t)),
      wgLocal.scope
    )
  );
  // 反例 6: W 尚未完成而提前释放 X/G
  expectReject(
    'premature-release-before-w',
    validateSceneSchedule(
      { p: 1, n: 1, s: 1, v: 1, splitWeightGrad: true },
      [
        { id: 'f0', kind: 'F', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 0, duration: 1, dependsOn: [] },
        { id: 'b0', kind: 'B', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 1, duration: 1, dependsOn: ['f0'], forceReleaseActivation: true },
        { id: 'w0', kind: 'W', stage: 0, microBatch: 0, slice: 0, chunk: 0, ownerBId: 'b0', readyAt: 2, start: 2.5, duration: 0.5, dependsOn: ['b0'] }
      ],
      { mode: 'complete_iteration' }
    )
  );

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
      addSlide({ id, layout = 'content', title = '', titleRuns = null, subtitle = '', badge = '', source = '', seconds = 0, titleX, titleY } = {}) {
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
          dryComponents.header(slide, { title, titleRuns, subtitle, badge, titleX, titleY });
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
