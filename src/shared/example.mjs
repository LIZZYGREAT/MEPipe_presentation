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
