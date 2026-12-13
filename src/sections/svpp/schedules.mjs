import { validateSchedule } from '../../shared/pipeline.mjs';

/**
 * SVPP 板块结构化调度与显存状态数据（浏览器与 Node 双端通用，零外部副作用）
 * 全部任务序列严格对照 EuroSys '25 MEPipe 原论文 §4, Fig. 4, Fig. 5, Fig. 6 逐格核验。
 */

export const SVPP_FIG4A_META = Object.freeze({
  p: 4,
  n: 4,
  s: 2,
  v: 1,
  f: 5,
  slots: 22,
  unitLabel: 'A/8',
  peakUnits: 5,
  peakFormula: '5A / 8',
  baselinePeakUnits: 8,
  baselinePeakFormula: '1.0 A (8A / 8)',
  source: 'MEPipe, Fig. 4(a), §4.1'
});

export const SVPP_FIG5_META = Object.freeze({
  p: 4,
  v: 2,
  s: 2,
  n: 2,
  minF: 4,
  unitLabel: 'A/16',
  maxSlots: 32,
  source: 'MEPipe, Fig. 5 & Fig. 6, §4.2–4.3'
});

function assertValid(name, tasks, stages = 4) {
  const res = validateSchedule(tasks, { stages });
  if (!res.ok) {
    throw new Error(`[svpp/${name}] Invalid schedule: ${res.errors.join('; ')}`);
  }
  return Object.freeze(tasks.map((t) => Object.freeze({ ...t, dependsOn: Object.freeze([...t.dependsOn]) })));
}

/**
 * 构造原论文 Figure 4(a) 完整调度（p=4, n=4, s=2, v=1，共 22 个逻辑时间步，32 个任务块）
 * Stage 0 在首个反向 B(m0, s1) @ t=8 前共执行 f=5 个前向，峰值激活显存 = 5A/8。
 */
export function buildFig4aSchedule() {
  const fStartStage0 = [
    [0, 1],
    [3, 5],
    [7, 9],
    [11, 13]
  ];
  const bStartStage3 = [
    [7, 5],
    [11, 9],
    [15, 13],
    [18, 17]
  ];

  const tasks = [];

  for (let m = 0; m < 4; m++) {
    for (let sl = 0; sl < 2; sl++) {
      for (let st = 0; st < 4; st++) {
        const deps = [];
        if (st > 0) deps.push(`m${m}-s${sl}-c${st - 1}-f`);
        if (sl > 0) deps.push(`m${m}-s${sl - 1}-c${st}-f`);
        tasks.push({
          id: `m${m}-s${sl}-c${st}-f`,
          kind: 'F',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: fStartStage0[m][sl] + st,
          duration: 1,
          dependsOn: deps
        });
      }
    }
  }

  for (let m = 0; m < 4; m++) {
    for (const sl of [1, 0]) {
      for (let st = 3; st >= 0; st--) {
        const deps = [`m${m}-s${sl}-c${st}-f`];
        if (st === 3 && sl === 1) deps.push(`m${m}-s1-c3-f`);
        if (st < 3) deps.push(`m${m}-s${sl}-c${st + 1}-b`);
        if (sl === 0) deps.push(`m${m}-s1-c${st}-b`);
        tasks.push({
          id: `m${m}-s${sl}-c${st}-b`,
          kind: 'B',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: bStartStage3[m][sl] + (3 - st),
          duration: 1,
          dependsOn: [...new Set(deps)]
        });
      }
    }
  }

  const arrows = Object.freeze([
    // m0 前向双重依赖：同 Stage 跨 Slice (KV) + 跨 Stage 同 Slice
    { from: 'm0-s0-c0-f', to: 'm0-s1-c0-f', type: 'kv' },
    { from: 'm0-s0-c0-f', to: 'm0-s0-c1-f', type: 'stage' },
    { from: 'm0-s1-c0-f', to: 'm0-s1-c1-f', type: 'stage' },
    { from: 'm0-s0-c1-f', to: 'm0-s1-c1-f', type: 'kv' },
    { from: 'm0-s1-c1-f', to: 'm0-s1-c2-f', type: 'stage' },
    { from: 'm0-s1-c2-f', to: 'm0-s1-c3-f', type: 'stage' },
    // m0 首个反向启动与逆向回传至 Stage 0
    { from: 'm0-s1-c3-f', to: 'm0-s1-c3-b', type: 'turnaround' },
    { from: 'm0-s1-c3-b', to: 'm0-s1-c2-b', type: 'bwd' },
    { from: 'm0-s1-c2-b', to: 'm0-s1-c1-b', type: 'bwd' },
    { from: 'm0-s1-c1-b', to: 'm0-s1-c0-b', type: 'bwd' },
    // 尾部 m3 反向跨 Stage 与跨 Slice 依赖
    { from: 'm3-s1-c3-b', to: 'm3-s0-c3-b', type: 'kv-bwd' },
    { from: 'm3-s1-c2-b', to: 'm3-s1-c1-b', type: 'bwd' },
    { from: 'm3-s1-c1-b', to: 'm3-s1-c0-b', type: 'bwd' }
  ]);

  return Object.freeze({
    meta: SVPP_FIG4A_META,
    stages: 4,
    slots: 22,
    tasks: assertValid('fig4a', tasks, 4),
    arrows
  });
}

/**
 * 根据 VPP=2 (p=4, v=2, s=2, n=2) 各轮前反向在首尾 Stage 的起始步构造完整验证任务表
 */
function buildVpp2ScheduleFromStarts(name, fStage0Starts, bStage3Starts) {
  const tasks = [];

  for (let m = 0; m < 2; m++) {
    for (let r = 0; r < 2; r++) {
      for (let sl = 0; sl < 2; sl++) {
        const baseStart = fStage0Starts[m][r][sl];
        for (let st = 0; st < 4; st++) {
          const chunk = r * 4 + st;
          const deps = [];
          if (st > 0) deps.push(`m${m}-r${r}-s${sl}-st${st - 1}-f`);
          if (r > 0 && st === 0) deps.push(`m${m}-r${r - 1}-s${sl}-st3-f`);
          if (sl > 0) deps.push(`m${m}-r${r}-s${sl - 1}-st${st}-f`);
          tasks.push({
            id: `m${m}-r${r}-s${sl}-st${st}-f`,
            kind: 'F',
            stage: st,
            microBatch: m,
            slice: sl,
            round: r,
            chunk,
            start: baseStart + st,
            duration: 1,
            dependsOn: deps
          });
        }
      }
    }
  }

  for (let m = 0; m < 2; m++) {
    for (let r = 1; r >= 0; r--) {
      for (const sl of [1, 0]) {
        const baseStart = bStage3Starts[m][r][sl];
        for (let st = 3; st >= 0; st--) {
          const chunk = r * 4 + st;
          const deps = [`m${m}-r${r}-s${sl}-st${st}-f`];
          if (r === 1 && st === 3 && sl === 1) deps.push(`m${m}-r1-s1-st3-f`);
          if (r === 0 && st === 3) deps.push(`m${m}-r1-s${sl}-st0-b`);
          if (st < 3) deps.push(`m${m}-r${r}-s${sl}-st${st + 1}-b`);
          if (sl === 0) deps.push(`m${m}-r${r}-s1-st${st}-b`);
          tasks.push({
            id: `m${m}-r${r}-s${sl}-st${st}-b`,
            kind: 'B',
            stage: st,
            microBatch: m,
            slice: sl,
            round: r,
            chunk,
            start: baseStart + (3 - st),
            duration: 1,
            dependsOn: [...new Set(deps)]
          });
        }
      }
    }
  }

  return assertValid(name, tasks, 4);
}

/**
 * 构造原论文 Figure 5(a)(b)(c) 与 Figure 6 的四组精确调度（p=4, v=2, s=2, n=2）
 * - variantA: Fig. 5(a), f=8, 峰值 1/2 A (8 × A/16), 总长 25 步
 * - variantB: Fig. 5(b), f=5, 峰值 5/16 A (5 × A/16), 总长 30 步
 * - variantC: Fig. 5(c), f=4=v·s, 峰值 1/4 A (4 × A/16), 总长 32 步
 * - fig6Optimized: Fig. 6, f=8 尾部反向依赖重排优化版, 峰值 1/2 A, 总长缩至 22 步
 */
export function buildFig5And6Schedules() {
  const variantA = Object.freeze({
    id: 'fig5a',
    title: '(a) 吞吐优先变体',
    f: 8,
    slots: 25,
    peakUnits: 8,
    peakLabel: '1/2 A',
    peakSubLabel: '8 × A/16',
    bubbleNote: '首次反向前排满 8 个前向',
    tasks: buildVpp2ScheduleFromStarts(
      'fig5a',
      [
        [[0, 1], [4, 5]],
        [[2, 3], [7, 9]]
      ],
      [
        [[15, 13], [11, 9]],
        [[21, 20], [17, 16]]
      ]
    )
  });

  const variantB = Object.freeze({
    id: 'fig5b',
    title: '(b) 显存折中变体',
    f: 5,
    slots: 30,
    peakUnits: 5,
    peakLabel: '5/16 A',
    peakSubLabel: '5 × A/16',
    bubbleNote: '推迟 3 个前向至反向间隙',
    tasks: buildVpp2ScheduleFromStarts(
      'fig5b',
      [
        [[0, 1], [4, 5]],
        [[2, 13], [15, 17]]
      ],
      [
        [[15, 13], [11, 9]],
        [[26, 25], [22, 21]]
      ]
    )
  });

  const variantC = Object.freeze({
    id: 'fig5c',
    title: '(c) 极限省显存变体',
    f: 4,
    slots: 32,
    peakUnits: 4,
    peakLabel: '1/4 A',
    peakSubLabel: '4 × A/16 (f = v·s)',
    bubbleNote: '激活显存再降 50%，气泡率增 50%',
    tasks: buildVpp2ScheduleFromStarts(
      'fig5c',
      [
        [[0, 1], [4, 5]],
        [[13, 15], [17, 19]]
      ],
      [
        [[15, 13], [11, 9]],
        [[28, 27], [24, 23]]
      ]
    )
  });

  const fig6Optimized = Object.freeze({
    id: 'fig6',
    title: 'Fig. 6 尾部反向重排优化',
    f: 8,
    slots: 22,
    peakUnits: 8,
    peakLabel: '1/2 A',
    peakSubLabel: '消除尾部 3 步气泡 (25 → 22 步)',
    tasks: buildVpp2ScheduleFromStarts(
      'fig6',
      [
        [[0, 1], [4, 5]],
        [[2, 3], [7, 9]]
      ],
      [
        [[16, 15], [11, 9]],
        [[18, 17], [14, 13]]
      ]
    )
  });

  return Object.freeze({
    meta: SVPP_FIG5_META,
    variantA,
    variantB,
    variantC,
    fig6Optimized
  });
}

/**
 * 计算指定 Stage 在任意逻辑时刻的精确激活值驻留块数与历史峰值
 */
export function sampleStageActivation(tasks, logicalTime, stage = 0) {
  let active = 0;
  let produced = 0;

  for (const t of tasks) {
    if (t.stage !== stage) continue;
    if (t.kind === 'F' && logicalTime >= t.start + t.duration * 0.45) {
      active += 1;
      produced += 1;
    } else if (t.kind === 'B' && logicalTime >= t.start + t.duration * 0.85) {
      active -= 1;
    }
  }

  return {
    active: Math.max(0, active),
    produced
  };
}

export const SVPP_TERAPIPE_META = Object.freeze({
  p: 4,
  n: 4,
  s: 2,
  v: 1,
  f: 8,
  slots: 22,
  firstBwdStage0: 14,
  unitLabel: 'A/8',
  peakUnits: 8,
  peakFormula: '1.0 A (8A / 8)',
  source: 'MEPipe, Fig. 3 TeraPipe 策略平移至同配置 (p=4, n=4, s=2)'
});

/**
 * 构造同配置 (p=4, n=4, s=2, v=1) 下的 TeraPipe 序列切分基线调度：
 * - 前向：st=0..3, m=0..3, sl=0..1, start = 2*m + sl + st
 * - 反向：按微批倒序 m=3..0、切片倒序 sl=1..0 依次执行
 *   firstBwd(st) = 8 + st + 2*(3 - st) = 14 - st
 */
export function buildTeraPipeBaselineSchedule() {
  const tasks = [];

  for (let st = 0; st < 4; st++) {
    for (let m = 0; m < 4; m++) {
      for (let sl = 0; sl < 2; sl++) {
        const deps = [];
        if (st > 0) deps.push(`m${m}-s${sl}-c${st - 1}-f`);
        if (sl > 0) deps.push(`m${m}-s${sl - 1}-c${st}-f`);
        tasks.push({
          id: `m${m}-s${sl}-c${st}-f`,
          kind: 'F',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: 2 * m + sl + st,
          duration: 1,
          dependsOn: deps
        });
      }
    }
  }

  for (let st = 3; st >= 0; st--) {
    const firstBwd = 14 - st;
    let k = 0;
    for (let m = 3; m >= 0; m--) {
      for (const sl of [1, 0]) {
        const deps = [`m${m}-s${sl}-c${st}-f`];
        if (st === 3 && sl === 1) deps.push(`m${m}-s1-c3-f`);
        if (st < 3) deps.push(`m${m}-s${sl}-c${st + 1}-b`);
        if (sl === 0) deps.push(`m${m}-s1-c${st}-b`);
        tasks.push({
          id: `m${m}-s${sl}-c${st}-b`,
          kind: 'B',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: firstBwd + k,
          duration: 1,
          dependsOn: [...new Set(deps)]
        });
        k += 1;
      }
    }
  }

  return Object.freeze({
    meta: SVPP_TERAPIPE_META,
    stages: 4,
    slots: 22,
    tasks: assertValid('terapipe-baseline', tasks, 4)
  });
}

/**
 * 构造单样本 m0 (s=2, p=4) 的因果注意力依赖演示调度（提取自 Fig. 4a 首样本）
 */
export function buildCausalDepsSchedule() {
  const tasks = [];

  for (let sl = 0; sl < 2; sl++) {
    for (let st = 0; st < 4; st++) {
      const deps = [];
      if (st > 0) deps.push(`m0-s${sl}-c${st - 1}-f`);
      if (sl > 0) deps.push(`m0-s${sl - 1}-c${st}-f`);
      tasks.push({
        id: `m0-s${sl}-c${st}-f`,
        kind: 'F',
        stage: st,
        microBatch: 0,
        slice: sl,
        chunk: st,
        start: sl + st,
        duration: 1,
        dependsOn: deps
      });
    }
  }

  const bStartStage3 = [7, 5]; // s0@7, s1@5
  for (const sl of [1, 0]) {
    for (let st = 3; st >= 0; st--) {
      const deps = [`m0-s${sl}-c${st}-f`];
      if (st === 3 && sl === 1) deps.push('m0-s1-c3-f');
      if (st < 3) deps.push(`m0-s${sl}-c${st + 1}-b`);
      if (sl === 0) deps.push(`m0-s1-c${st}-b`);
      tasks.push({
        id: `m0-s${sl}-c${st}-b`,
        kind: 'B',
        stage: st,
        microBatch: 0,
        slice: sl,
        chunk: st,
        start: bStartStage3[sl] + (3 - st),
        duration: 1,
        dependsOn: [...new Set(deps)]
      });
    }
  }

  return Object.freeze({
    stages: 4,
    slots: 11,
    tasks: assertValid('causal-deps-m0', tasks, 4)
  });
}
