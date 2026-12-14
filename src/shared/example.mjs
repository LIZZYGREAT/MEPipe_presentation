/**
 * 全队共用的教学案例参数、符号表与基础演示调度数据
 * 浏览器与 Node 环境均可直接导入，禁止引入 Node 内置模块。
 */

export const TEACHING_CASE = Object.freeze({
  p: 4,
  n: 4,
  s: 2,
  v: 1,
  fFirstBackwardStage0: 5,
  taskMemoryFormula: 'A / (p · v · s) = A / 8',
  peakMemoryFormula: 'f · A / (p · v · s) = 5A / 8',
  source: 'MEPipe, Fig. 4(a), §4.1'
});

export const FIG5_CASE = Object.freeze({
  p: 4,
  v: 2,
  s: 2,
  n: 2,
  variants: Object.freeze(['A/2', '5A/16', 'A/4']),
  source: 'MEPipe, Fig. 5, §4.2'
});

export const SYMBOLS = Object.freeze({
  p: '物理流水线阶段数 (Pipeline stages)',
  n: '微批次数量 (Micro-batches)',
  s: '序列切片数 (Sequence slices)',
  v: '每阶段虚拟模型块数 (Virtual chunks per stage)',
  f: 'Stage 0 首次反向前执行的前向任务数',
  A: '单个完整样本通过整个模型所需的激活值总量',
  F: '前向传播任务 (Forward)',
  B: '反向传播任务 (Backward；引入 W 后专指激活梯度计算)',
  W: '细粒度权重梯度任务 (Weight Gradient GEMM)'
});

/**
 * 供模板验证与基础讲解使用的 4-Stage 切片流水线示意调度（p=4, s=2, v=1）
 * 严格满足：
 * 1) 同一 Stage 内任意两任务时间不重叠；
 * 2) 跨 Stage 同切片前向依赖 + 同 Stage 因果注意力 Slice 0 -> Slice 1 依赖；
 * 3) 反向从 Stage 3 向 Stage 0 逆向回传，且晚于全部同 micro-batch 前向完成。
 */
export function createDemoSchedule() {
  const tasks = [
    // micro-batch 0 前向（m0: 浅蓝）
    { id: 'm0-s0-c0-f', kind: 'F', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 0, duration: 1, dependsOn: [] },
    { id: 'm0-s1-c0-f', kind: 'F', stage: 0, microBatch: 0, slice: 1, chunk: 0, start: 1, duration: 1, dependsOn: ['m0-s0-c0-f'] },
    { id: 'm0-s0-c1-f', kind: 'F', stage: 1, microBatch: 0, slice: 0, chunk: 1, start: 1, duration: 1, dependsOn: ['m0-s0-c0-f'] },
    { id: 'm0-s1-c1-f', kind: 'F', stage: 1, microBatch: 0, slice: 1, chunk: 1, start: 2, duration: 1, dependsOn: ['m0-s1-c0-f', 'm0-s0-c1-f'] },
    { id: 'm0-s0-c2-f', kind: 'F', stage: 2, microBatch: 0, slice: 0, chunk: 2, start: 2, duration: 1, dependsOn: ['m0-s0-c1-f'] },
    { id: 'm0-s1-c2-f', kind: 'F', stage: 2, microBatch: 0, slice: 1, chunk: 2, start: 3, duration: 1, dependsOn: ['m0-s1-c1-f', 'm0-s0-c2-f'] },
    { id: 'm0-s0-c3-f', kind: 'F', stage: 3, microBatch: 0, slice: 0, chunk: 3, start: 3, duration: 1, dependsOn: ['m0-s0-c2-f'] },
    { id: 'm0-s1-c3-f', kind: 'F', stage: 3, microBatch: 0, slice: 1, chunk: 3, start: 4, duration: 1, dependsOn: ['m0-s1-c2-f', 'm0-s0-c3-f'] },

    // micro-batch 1 前向（m1: 次浅蓝）
    { id: 'm1-s0-c0-f', kind: 'F', stage: 0, microBatch: 1, slice: 0, chunk: 0, start: 2, duration: 1, dependsOn: [] },
    { id: 'm1-s1-c0-f', kind: 'F', stage: 0, microBatch: 1, slice: 1, chunk: 0, start: 3, duration: 1, dependsOn: ['m1-s0-c0-f'] },
    { id: 'm1-s0-c1-f', kind: 'F', stage: 1, microBatch: 1, slice: 0, chunk: 1, start: 3, duration: 1, dependsOn: ['m1-s0-c0-f'] },
    { id: 'm1-s1-c1-f', kind: 'F', stage: 1, microBatch: 1, slice: 1, chunk: 1, start: 4, duration: 1, dependsOn: ['m1-s1-c0-f', 'm1-s0-c1-f'] },
    { id: 'm1-s0-c2-f', kind: 'F', stage: 2, microBatch: 1, slice: 0, chunk: 2, start: 4, duration: 1, dependsOn: ['m1-s0-c1-f'] },
    { id: 'm1-s1-c2-f', kind: 'F', stage: 2, microBatch: 1, slice: 1, chunk: 2, start: 5, duration: 1, dependsOn: ['m1-s1-c1-f', 'm1-s0-c2-f'] },
    { id: 'm1-s0-c3-f', kind: 'F', stage: 3, microBatch: 1, slice: 0, chunk: 3, start: 5, duration: 1, dependsOn: ['m1-s0-c2-f'] },
    { id: 'm1-s1-c3-f', kind: 'F', stage: 3, microBatch: 1, slice: 1, chunk: 3, start: 6, duration: 1, dependsOn: ['m1-s1-c2-f', 'm1-s0-c3-f'] },

    // micro-batch 0 反向（m0: 浅橙；从 Stage 3 回传至 Stage 0，先 Slice 1 后 Slice 0）
    { id: 'm0-s1-c3-b', kind: 'B', stage: 3, microBatch: 0, slice: 1, chunk: 3, start: 7, duration: 1, dependsOn: ['m0-s1-c3-f'] },
    { id: 'm0-s0-c3-b', kind: 'B', stage: 3, microBatch: 0, slice: 0, chunk: 3, start: 8, duration: 1, dependsOn: ['m0-s1-c3-b'] },
    { id: 'm0-s1-c2-b', kind: 'B', stage: 2, microBatch: 0, slice: 1, chunk: 2, start: 8, duration: 1, dependsOn: ['m0-s1-c3-b'] },
    { id: 'm0-s0-c2-b', kind: 'B', stage: 2, microBatch: 0, slice: 0, chunk: 2, start: 9, duration: 1, dependsOn: ['m0-s0-c3-b', 'm0-s1-c2-b'] },
    { id: 'm0-s1-c1-b', kind: 'B', stage: 1, microBatch: 0, slice: 1, chunk: 1, start: 9, duration: 1, dependsOn: ['m0-s1-c2-b'] },
    { id: 'm0-s0-c1-b', kind: 'B', stage: 1, microBatch: 0, slice: 0, chunk: 1, start: 10, duration: 1, dependsOn: ['m0-s0-c2-b', 'm0-s1-c1-b'] },
    { id: 'm0-s1-c0-b', kind: 'B', stage: 0, microBatch: 0, slice: 1, chunk: 0, start: 10, duration: 1, dependsOn: ['m0-s1-c1-b'] },
    { id: 'm0-s0-c0-b', kind: 'B', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 11, duration: 1, dependsOn: ['m0-s0-c1-b', 'm0-s1-c0-b'] },

    // micro-batch 1 反向（m1: 次浅橙）
    { id: 'm1-s1-c3-b', kind: 'B', stage: 3, microBatch: 1, slice: 1, chunk: 3, start: 9, duration: 1, dependsOn: ['m1-s1-c3-f'] },
    { id: 'm1-s0-c3-b', kind: 'B', stage: 3, microBatch: 1, slice: 0, chunk: 3, start: 10, duration: 1, dependsOn: ['m1-s1-c3-b'] },
    { id: 'm1-s1-c2-b', kind: 'B', stage: 2, microBatch: 1, slice: 1, chunk: 2, start: 10, duration: 1, dependsOn: ['m1-s1-c3-b'] },
    { id: 'm1-s0-c2-b', kind: 'B', stage: 2, microBatch: 1, slice: 0, chunk: 2, start: 11, duration: 1, dependsOn: ['m1-s0-c3-b', 'm1-s1-c2-b'] },
    { id: 'm1-s1-c1-b', kind: 'B', stage: 1, microBatch: 1, slice: 1, chunk: 1, start: 11, duration: 1, dependsOn: ['m1-s1-c2-b'] },
    { id: 'm1-s0-c1-b', kind: 'B', stage: 1, microBatch: 1, slice: 0, chunk: 1, start: 12, duration: 1, dependsOn: ['m1-s0-c2-b', 'm1-s1-c1-b'] },
    { id: 'm1-s1-c0-b', kind: 'B', stage: 0, microBatch: 1, slice: 1, chunk: 0, start: 12, duration: 1, dependsOn: ['m1-s1-c1-b'] },
    { id: 'm1-s0-c0-b', kind: 'B', stage: 0, microBatch: 1, slice: 0, chunk: 0, start: 13, duration: 1, dependsOn: ['m1-s0-c1-b', 'm1-s1-c0-b'] },

    // 细粒度权重梯度任务 W（紧接对应 B 完成后入队，并延迟填入各 Stage 空闲/尾部槽位，参考 Fig. 7）
    { id: 'm0-s1-c3-w', kind: 'W', stage: 3, microBatch: 0, slice: 1, chunk: 3, start: 11, duration: 0.5, dependsOn: ['m0-s1-c3-b'] },
    { id: 'm0-s0-c3-w', kind: 'W', stage: 3, microBatch: 0, slice: 0, chunk: 3, start: 11.5, duration: 0.5, dependsOn: ['m0-s0-c3-b'] },
    { id: 'm1-s1-c3-w', kind: 'W', stage: 3, microBatch: 1, slice: 1, chunk: 3, start: 12, duration: 0.5, dependsOn: ['m1-s1-c3-b'] },
    { id: 'm1-s0-c3-w', kind: 'W', stage: 3, microBatch: 1, slice: 0, chunk: 3, start: 12.5, duration: 0.5, dependsOn: ['m1-s0-c3-b'] },

    { id: 'm0-s1-c2-w', kind: 'W', stage: 2, microBatch: 0, slice: 1, chunk: 2, start: 12, duration: 0.5, dependsOn: ['m0-s1-c2-b'] },
    { id: 'm0-s0-c2-w', kind: 'W', stage: 2, microBatch: 0, slice: 0, chunk: 2, start: 12.5, duration: 0.5, dependsOn: ['m0-s0-c2-b'] },
    { id: 'm1-s1-c2-w', kind: 'W', stage: 2, microBatch: 1, slice: 1, chunk: 2, start: 13, duration: 0.5, dependsOn: ['m1-s1-c2-b'] },
    { id: 'm1-s0-c2-w', kind: 'W', stage: 2, microBatch: 1, slice: 0, chunk: 2, start: 13.5, duration: 0.5, dependsOn: ['m1-s0-c2-b'] },

    { id: 'm0-s1-c1-w', kind: 'W', stage: 1, microBatch: 0, slice: 1, chunk: 1, start: 13, duration: 0.5, dependsOn: ['m0-s1-c1-b'] },
    { id: 'm0-s0-c1-w', kind: 'W', stage: 1, microBatch: 0, slice: 0, chunk: 1, start: 13.5, duration: 0.5, dependsOn: ['m0-s0-c1-b'] }
  ];

  // 代表性依赖边（参考 Fig. 4 的虚线箭头表达跨 Stage 与跨 Slice 依赖）
  const arrows = [
    { from: 'm0-s0-c0-f', to: 'm0-s1-c0-f' },
    { from: 'm0-s0-c0-f', to: 'm0-s0-c1-f' },
    { from: 'm0-s0-c1-f', to: 'm0-s1-c1-f' },
    { from: 'm0-s0-c1-f', to: 'm0-s0-c2-f' },
    { from: 'm0-s0-c2-f', to: 'm0-s1-c2-f' },
    { from: 'm0-s0-c2-f', to: 'm0-s0-c3-f' },
    { from: 'm0-s0-c3-f', to: 'm0-s1-c3-f' },
    { from: 'm1-s1-c3-b', to: 'm1-s1-c2-b' },
    { from: 'm1-s1-c2-b', to: 'm1-s1-c1-b' },
    { from: 'm1-s1-c1-b', to: 'm1-s1-c0-b' },
    { from: 'm1-s1-c0-b', to: 'm1-s0-c0-b' }
  ];

  // Fig. 7 风格 W-GEMM 队列状态变化：B 完成后拆分出的 W 任务入队，填入空闲槽位时出队
  const queue = {
    capacity: 8,
    label: 'W-GEMM Queue',
    events: [
      { time: 8.0, action: 'enqueue' },
      { time: 9.0, action: 'enqueue' },
      { time: 9.0, action: 'enqueue' },
      { time: 10.0, action: 'enqueue' },
      { time: 10.0, action: 'enqueue' },
      { time: 10.0, action: 'enqueue' },
      { time: 11.0, action: 'enqueue' },
      { time: 11.0, action: 'enqueue' },
      { time: 11.0, action: 'dequeue' },
      { time: 11.5, action: 'dequeue' },
      { time: 12.0, action: 'enqueue' },
      { time: 12.0, action: 'enqueue' },
      { time: 12.0, action: 'dequeue' },
      { time: 12.0, action: 'dequeue' },
      { time: 12.5, action: 'dequeue' },
      { time: 12.5, action: 'dequeue' },
      { time: 13.0, action: 'dequeue' },
      { time: 13.0, action: 'dequeue' },
      { time: 13.5, action: 'dequeue' },
      { time: 13.5, action: 'dequeue' }
    ]
  };

  return {
    stages: 4,
    slots: 14,
    tasks,
    arrows,
    queue
  };
}

/**
 * 背景对比场景 A：统一教学配置下的 1F1B (p=4, n=4, s=1, v=1)
 * Stage 0 首次反向前执行 4 个完整微批前向，激活峰值 = 4 块（每块 A/4，总计 1.0 A）。
 */
export function createBg1F1BSchedule() {
  const tasks = [
    // Stage 0
    { id: 'b1-m0-s0-c0-f', kind: 'F', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 0, duration: 1, dependsOn: [] },
    { id: 'b1-m1-s0-c0-f', kind: 'F', stage: 0, microBatch: 1, slice: 0, chunk: 0, start: 1, duration: 1, dependsOn: [] },
    { id: 'b1-m2-s0-c0-f', kind: 'F', stage: 0, microBatch: 2, slice: 0, chunk: 0, start: 2, duration: 1, dependsOn: [] },
    { id: 'b1-m3-s0-c0-f', kind: 'F', stage: 0, microBatch: 3, slice: 0, chunk: 0, start: 3, duration: 1, dependsOn: [] },
    { id: 'b1-m0-s0-c0-b', kind: 'B', stage: 0, microBatch: 0, slice: 0, chunk: 0, start: 7, duration: 1, dependsOn: ['b1-m0-s0-c0-f', 'b1-m0-s0-c1-b'] },
    { id: 'b1-m1-s0-c0-b', kind: 'B', stage: 0, microBatch: 1, slice: 0, chunk: 0, start: 9, duration: 1, dependsOn: ['b1-m1-s0-c0-f', 'b1-m1-s0-c1-b'] },
    { id: 'b1-m2-s0-c0-b', kind: 'B', stage: 0, microBatch: 2, slice: 0, chunk: 0, start: 11, duration: 1, dependsOn: ['b1-m2-s0-c0-f', 'b1-m2-s0-c1-b'] },
    { id: 'b1-m3-s0-c0-b', kind: 'B', stage: 0, microBatch: 3, slice: 0, chunk: 0, start: 13, duration: 1, dependsOn: ['b1-m3-s0-c0-f', 'b1-m3-s0-c1-b'] },

    // Stage 1
    { id: 'b1-m0-s0-c1-f', kind: 'F', stage: 1, microBatch: 0, slice: 0, chunk: 1, start: 1, duration: 1, dependsOn: ['b1-m0-s0-c0-f'] },
    { id: 'b1-m1-s0-c1-f', kind: 'F', stage: 1, microBatch: 1, slice: 0, chunk: 1, start: 2, duration: 1, dependsOn: ['b1-m1-s0-c0-f'] },
    { id: 'b1-m2-s0-c1-f', kind: 'F', stage: 1, microBatch: 2, slice: 0, chunk: 1, start: 3, duration: 1, dependsOn: ['b1-m2-s0-c0-f'] },
    { id: 'b1-m0-s0-c1-b', kind: 'B', stage: 1, microBatch: 0, slice: 0, chunk: 1, start: 6, duration: 1, dependsOn: ['b1-m0-s0-c1-f', 'b1-m0-s0-c2-b'] },
    { id: 'b1-m3-s0-c1-f', kind: 'F', stage: 1, microBatch: 3, slice: 0, chunk: 1, start: 7, duration: 1, dependsOn: ['b1-m3-s0-c0-f'] },
    { id: 'b1-m1-s0-c1-b', kind: 'B', stage: 1, microBatch: 1, slice: 0, chunk: 1, start: 8, duration: 1, dependsOn: ['b1-m1-s0-c1-f', 'b1-m1-s0-c2-b'] },
    { id: 'b1-m2-s0-c1-b', kind: 'B', stage: 1, microBatch: 2, slice: 0, chunk: 1, start: 10, duration: 1, dependsOn: ['b1-m2-s0-c1-f', 'b1-m2-s0-c2-b'] },
    { id: 'b1-m3-s0-c1-b', kind: 'B', stage: 1, microBatch: 3, slice: 0, chunk: 1, start: 12, duration: 1, dependsOn: ['b1-m3-s0-c1-f', 'b1-m3-s0-c2-b'] },

    // Stage 2
    { id: 'b1-m0-s0-c2-f', kind: 'F', stage: 2, microBatch: 0, slice: 0, chunk: 2, start: 2, duration: 1, dependsOn: ['b1-m0-s0-c1-f'] },
    { id: 'b1-m1-s0-c2-f', kind: 'F', stage: 2, microBatch: 1, slice: 0, chunk: 2, start: 3, duration: 1, dependsOn: ['b1-m1-s0-c1-f'] },
    { id: 'b1-m0-s0-c2-b', kind: 'B', stage: 2, microBatch: 0, slice: 0, chunk: 2, start: 5, duration: 1, dependsOn: ['b1-m0-s0-c2-f', 'b1-m0-s0-c3-b'] },
    { id: 'b1-m2-s0-c2-f', kind: 'F', stage: 2, microBatch: 2, slice: 0, chunk: 2, start: 6, duration: 1, dependsOn: ['b1-m2-s0-c1-f'] },
    { id: 'b1-m1-s0-c2-b', kind: 'B', stage: 2, microBatch: 1, slice: 0, chunk: 2, start: 7, duration: 1, dependsOn: ['b1-m1-s0-c2-f', 'b1-m1-s0-c3-b'] },
    { id: 'b1-m3-s0-c2-f', kind: 'F', stage: 2, microBatch: 3, slice: 0, chunk: 2, start: 8, duration: 1, dependsOn: ['b1-m3-s0-c1-f'] },
    { id: 'b1-m2-s0-c2-b', kind: 'B', stage: 2, microBatch: 2, slice: 0, chunk: 2, start: 9, duration: 1, dependsOn: ['b1-m2-s0-c2-f', 'b1-m2-s0-c3-b'] },
    { id: 'b1-m3-s0-c2-b', kind: 'B', stage: 2, microBatch: 3, slice: 0, chunk: 2, start: 11, duration: 1, dependsOn: ['b1-m3-s0-c2-f', 'b1-m3-s0-c3-b'] },

    // Stage 3
    { id: 'b1-m0-s0-c3-f', kind: 'F', stage: 3, microBatch: 0, slice: 0, chunk: 3, start: 3, duration: 1, dependsOn: ['b1-m0-s0-c2-f'] },
    { id: 'b1-m0-s0-c3-b', kind: 'B', stage: 3, microBatch: 0, slice: 0, chunk: 3, start: 4, duration: 1, dependsOn: ['b1-m0-s0-c3-f'] },
    { id: 'b1-m1-s0-c3-f', kind: 'F', stage: 3, microBatch: 1, slice: 0, chunk: 3, start: 5, duration: 1, dependsOn: ['b1-m1-s0-c2-f'] },
    { id: 'b1-m1-s0-c3-b', kind: 'B', stage: 3, microBatch: 1, slice: 0, chunk: 3, start: 6, duration: 1, dependsOn: ['b1-m1-s0-c3-f'] },
    { id: 'b1-m2-s0-c3-f', kind: 'F', stage: 3, microBatch: 2, slice: 0, chunk: 3, start: 7, duration: 1, dependsOn: ['b1-m2-s0-c2-f'] },
    { id: 'b1-m2-s0-c3-b', kind: 'B', stage: 3, microBatch: 2, slice: 0, chunk: 3, start: 8, duration: 1, dependsOn: ['b1-m2-s0-c3-f'] },
    { id: 'b1-m3-s0-c3-f', kind: 'F', stage: 3, microBatch: 3, slice: 0, chunk: 3, start: 9, duration: 1, dependsOn: ['b1-m3-s0-c2-f'] },
    { id: 'b1-m3-s0-c3-b', kind: 'B', stage: 3, microBatch: 3, slice: 0, chunk: 3, start: 10, duration: 1, dependsOn: ['b1-m3-s0-c3-f'] }
  ];

  return {
    config: { p: 4, n: 4, s: 1, v: 1, splitWeightGrad: false },
    scope: { mode: 'complete_iteration' },
    slots: 14,
    tasks
  };
}

/**
 * 背景对比场景 B：统一教学配置下的 TeraPipe 序列切分 (p=4, n=4, s=2, v=1)
 * 单切片时长 0.5（与 1F1B 同标尺），单切片激活 A/8；因先完成全部前向，Stage 0 峰值 = 8 块（1.0 A）。
 */
export function createBgTeraPipeSchedule() {
  const tasks = [];
  for (let st = 0; st < 4; st++) {
    for (let m = 0; m < 4; m++) {
      for (let sl = 0; sl < 2; sl++) {
        const deps = [];
        if (st > 0) deps.push(`tp-m${m}-s${sl}-c${st - 1}-f`);
        if (sl > 0) deps.push(`tp-m${m}-s${sl - 1}-c${st}-f`);
        tasks.push({
          id: `tp-m${m}-s${sl}-c${st}-f`,
          kind: 'F',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: (2 * m + sl + st) * 0.5,
          duration: 0.5,
          dependsOn: deps
        });
      }
    }
  }
  for (let st = 3; st >= 0; st--) {
    const baseHalf = 11 + (3 - st);
    let k = 0;
    for (let m = 3; m >= 0; m--) {
      for (const sl of [1, 0]) {
        const deps = [`tp-m${m}-s${sl}-c${st}-f`];
        if (st === 3 && sl === 1) deps.push(`tp-m${m}-s1-c3-f`);
        if (st < 3) deps.push(`tp-m${m}-s${sl}-c${st + 1}-b`);
        if (sl === 0) deps.push(`tp-m${m}-s1-c${st}-b`);
        tasks.push({
          id: `tp-m${m}-s${sl}-c${st}-b`,
          kind: 'B',
          stage: st,
          microBatch: m,
          slice: sl,
          chunk: st,
          start: (baseHalf + k) * 0.5,
          duration: 0.5,
          dependsOn: [...new Set(deps)]
        });
        k += 1;
      }
    }
  }

  return {
    config: { p: 4, n: 4, s: 2, v: 1, splitWeightGrad: false },
    scope: { mode: 'complete_iteration' },
    slots: 14,
    tasks
  };
}

/**
 * 权重梯度局部教学场景（WG-04，明确标注为 2 个 Stage 的局部窗口示意）：
 * - stage 0 代表 Stage 1，stage 1 代表 Stage 2
 * - 完整演示：B 执行中 W-GEMM 逐步入本地队列 → B 完成立刻发送输入梯度而保留 W 所需 X/G
 *   → 等待跨阶段数据时出队执行部分 W 并释放对应 X/G → 新 F/B 到来在 GEMM 完成边界切换（不抢占运行中 kernel）
 *   → 尾部排空剩余 W 后执行梯度同步
 */
export function createLocalWeightGradientScene() {
  const tasks = [
    // Stage 2 (stage=1) 执行 B(m0·s1)，拆出 3 个独立 W-GEMM 进入 Stage 2 本地队列
    {
      id: 'st2-b-m0-s1',
      kind: 'B',
      stage: 1,
      microBatch: 0,
      slice: 1,
      chunk: 1,
      start: 0.2,
      duration: 1.6,
      label: 'B(m0·s1)',
      dependsOn: ['ext-f-m0-s1']
    },
    // B(m0·s1) 完成后立刻把激活梯度传给 Stage 1 (stage=0)，不等待 Stage 2 的 W
    {
      id: 'st1-b-m0-s1',
      kind: 'B',
      stage: 0,
      microBatch: 0,
      slice: 1,
      chunk: 0,
      start: 2.0,
      duration: 1.8,
      label: 'B(m0·s1)',
      dependsOn: ['st2-b-m0-s1']
    },
    // Stage 1 紧接着执行新微批前向 F(m2·s0) 并传向 Stage 2
    {
      id: 'st1-f-m2-s0',
      kind: 'F',
      stage: 0,
      microBatch: 2,
      slice: 0,
      chunk: 0,
      start: 3.9,
      duration: 0.9,
      label: 'F(m2·s0)',
      dependsOn: []
    },
    // Stage 2 利用等待 Stage 1 的空窗，从本地队列先后取出 W1、W2 执行
    {
      id: 'st2-w1',
      kind: 'W',
      stage: 1,
      microBatch: 0,
      slice: 1,
      chunk: 1,
      ownerBId: 'st2-b-m0-s1',
      readyAt: 0.7,
      start: 2.1,
      duration: 1.0,
      label: 'W1 FFN',
      shortLabel: 'W1',
      dependsOn: ['st2-b-m0-s1'],
      producesData: [{ id: 'xg-w1', stage: 1, label: 'X,G(W1)', kind: 'wg-retained', consumers: ['st2-w1'] }],
      requiresData: ['xg-w1'],
      releasesData: ['xg-w1']
    },
    {
      id: 'st2-w2',
      kind: 'W',
      stage: 1,
      microBatch: 0,
      slice: 1,
      chunk: 1,
      ownerBId: 'st2-b-m0-s1',
      readyAt: 1.3,
      start: 3.2,
      duration: 1.0,
      label: 'W2 Out',
      shortLabel: 'W2',
      dependsOn: ['st2-b-m0-s1'],
      producesData: [{ id: 'xg-w2', stage: 1, label: 'X,G(W2)', kind: 'wg-retained', consumers: ['st2-w2'] }],
      requiresData: ['xg-w2'],
      releasesData: ['xg-w2']
    },
    // W3 在 B 完成时就绪入队，等待至尾部窗口执行（期间 X,G(W3) 保持驻留）
    {
      id: 'st2-w3',
      kind: 'W',
      stage: 1,
      microBatch: 0,
      slice: 1,
      chunk: 1,
      ownerBId: 'st2-b-m0-s1',
      readyAt: 1.8,
      start: 8.1,
      duration: 0.85,
      label: 'W3 QKV',
      shortLabel: 'W3',
      dependsOn: ['st2-b-m0-s1'],
      producesData: [{ id: 'xg-w3', stage: 1, label: 'X,G(W3)', kind: 'wg-retained', consumers: ['st2-w3'] }],
      requiresData: ['xg-w3'],
      releasesData: ['xg-w3']
    },
    // 新 F(m2·s0) 就绪，在 W2 完成边界切换执行 F，不抢占运行中的 GEMM
    {
      id: 'st2-f-m2-s0',
      kind: 'F',
      stage: 1,
      microBatch: 2,
      slice: 0,
      chunk: 1,
      start: 4.9,
      duration: 1.0,
      label: 'F(m2·s0)',
      dependsOn: ['st1-f-m2-s0']
    },
    // Stage 2 执行 B(m0·s0)，产生 W4、W5 入本地队列，并立刻把梯度传给 Stage 1
    {
      id: 'st2-b-m0-s0',
      kind: 'B',
      stage: 1,
      microBatch: 0,
      slice: 0,
      chunk: 1,
      start: 6.1,
      duration: 1.6,
      label: 'B(m0·s0)',
      dependsOn: ['st2-b-m0-s1']
    },
    {
      id: 'st1-b-m0-s0',
      kind: 'B',
      stage: 0,
      microBatch: 0,
      slice: 0,
      chunk: 0,
      start: 7.9,
      duration: 1.8,
      label: 'B(m0·s0)',
      dependsOn: ['st2-b-m0-s0', 'st1-b-m0-s1']
    },
    {
      id: 'st2-w4',
      kind: 'W',
      stage: 1,
      microBatch: 0,
      slice: 0,
      chunk: 1,
      ownerBId: 'st2-b-m0-s0',
      readyAt: 7.0,
      start: 9.05,
      duration: 0.75,
      label: 'W4 FFN',
      shortLabel: 'W4',
      dependsOn: ['st2-b-m0-s0'],
      producesData: [{ id: 'xg-w4', stage: 1, label: 'X,G(W4)', kind: 'wg-retained', consumers: ['st2-w4'] }],
      requiresData: ['xg-w4'],
      releasesData: ['xg-w4']
    },
    {
      id: 'st2-w5',
      kind: 'W',
      stage: 1,
      microBatch: 0,
      slice: 0,
      chunk: 1,
      ownerBId: 'st2-b-m0-s0',
      readyAt: 7.7,
      start: 9.9,
      duration: 0.75,
      label: 'W5 QKV',
      shortLabel: 'W5',
      dependsOn: ['st2-b-m0-s0'],
      producesData: [{ id: 'xg-w5', stage: 1, label: 'X,G(W5)', kind: 'wg-retained', consumers: ['st2-w5'] }],
      requiresData: ['xg-w5'],
      releasesData: ['xg-w5']
    },
    // Stage 2 全部本地 W 清空后进入梯度同步（随后才允许参数更新）
    {
      id: 'st2-sync',
      kind: 'SYNC',
      stage: 1,
      start: 10.75,
      duration: 0.75,
      label: '梯度同步',
      dependsOn: ['st2-w1', 'st2-w2', 'st2-w3', 'st2-w4', 'st2-w5']
    }
  ];

  return {
    config: { p: 2, n: 3, s: 2, v: 1, splitWeightGrad: true, requireAllMicroBatchForwardBeforeBackward: false },
    scope: {
      mode: 'local_window',
      externalReadyTasks: ['ext-f-m0-s1'],
      externalLiveData: [
        { id: 'ext-act-m0-s1', stage: 1, label: 'Act(m0·s1)', kind: 'activation', consumers: ['st2-b-m0-s1'] },
        { id: 'ext-act-m0-s0', stage: 1, label: 'Act(m0·s0)', kind: 'activation', consumers: ['st2-b-m0-s0'] }
      ]
    },
    stageNames: ['Stage 1', 'Stage 2'],
    slots: 11.6,
    tasks
  };
}
