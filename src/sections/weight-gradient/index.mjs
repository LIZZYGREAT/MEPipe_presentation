import { toPptHex } from '../../theme/tokens.mjs';
import { validateSchedule } from '../../shared/pipeline.mjs';
import { createDemoSchedule } from '../../shared/example.mjs';

function addWeightGradientSlides(ctx) {
  const { pptx, theme, components } = ctx;
  const { sans, serif } = components;
  const schedule = createDemoSchedule();
  const check = validateSchedule(schedule.tasks, { stages: schedule.stages });
  if (!check.ok) throw new Error(`weight-gradient schedule invalid: ${check.errors.join('; ')}`);

  const divider = ctx.addSlide({ id: 'weight-gradient-divider', layout: 'divider', seconds: 2 });
  components.sectionDivider(divider, {
    number: '03',
    title: '细粒度权重梯度调度',
    subtitle: '反向传播拆分  ·  W-GEMM 队列  ·  空闲时段填充'
  });
  divider.addNotes('48:00–48:02 进入第三部分。前面 SVPP 解决了激活值峰值，但非均匀的注意力计算仍会留下气泡；本节说明 MEPipe 如何把权重梯度拆成可延迟的细粒度任务。');

  const concept = ctx.addSlide({
    id: 'weight-gradient-concept',
    layout: 'content',
    title: '为什么要把权重梯度拆成独立的 W 任务？',
    subtitle: '同一反向传播中，两类梯度的依赖和紧迫性不同',
    source: 'MEPipe §5 · Fig. 7',
    seconds: 24
  });
  components.callout(concept, {
    x: 0.78, y: 1.55, w: 3.65, h: 2.15,
    title: '输入梯度  ∂L/∂X',
    accent: theme.colors.backward,
    body: [
      sans('公式：G·Wᵀ', { bold: true, fontSize: 22 }),
      sans('决定前一阶段能否继续反向传播，属于关键路径；必须优先完成。', { breakLine: true, fontSize: 18 })
    ]
  });
  components.callout(concept, {
    x: 4.84, y: 1.55, w: 3.65, h: 2.15,
    title: '权重梯度  W',
    accent: theme.colors.weightGrad,
    body: [
      sans('公式：Xᵀ·G', { bold: true, fontSize: 22 }),
      sans('不直接阻塞下一阶段反向；拆成 GEMM 后，可推迟到空闲槽位执行。', { breakLine: true, fontSize: 18 })
    ]
  });
  components.callout(concept, {
    x: 8.90, y: 1.55, w: 3.65, h: 2.15,
    title: '调度规则',
    accent: theme.colors.accent,
    body: [
      sans('Profiler → SVPP Scheduler → Execution Engine', { bold: true, fontSize: 17 }),
      sans('只在输入就绪、显存允许且 GPU 有空闲时，将 W 从队列取出。', { breakLine: true, fontSize: 18 })
    ]
  });
  concept.addShape(pptx.ShapeType.line, { x: 1.18, y: 4.32, w: 10.85, h: 0, line: { color: toPptHex(theme.colors.border), width: 1.1, endArrowType: 'triangle' } });
  concept.addText('B 完成', { x: 1.10, y: 4.46, w: 1.3, h: 0.32, fontFace: theme.fonts.sans, fontSize: 18, bold: true, color: toPptHex(theme.colors.backward), align: 'center', margin: 0 });
  concept.addText('拆分为 W-GEMM', { x: 3.05, y: 4.46, w: 2.2, h: 0.32, fontFace: theme.fonts.sans, fontSize: 18, bold: true, color: toPptHex(theme.colors.weightGrad), align: 'center', margin: 0 });
  concept.addText('检查依赖 / 显存', { x: 6.05, y: 4.46, w: 2.2, h: 0.32, fontFace: theme.fonts.sans, fontSize: 18, bold: true, color: toPptHex(theme.colors.accent), align: 'center', margin: 0 });
  concept.addText('填充气泡并更新权重', { x: 9.10, y: 4.46, w: 2.65, h: 0.32, fontFace: theme.fonts.sans, fontSize: 18, bold: true, color: toPptHex(theme.colors.positive), align: 'center', margin: 0 });
  concept.addText('核心收益：关键路径上的输入梯度不被 W 阻塞，W 任务则利用原本的空闲时间完成。', { x: 1.05, y: 5.42, w: 11.2, h: 0.62, fontFace: theme.fonts.serif, fontSize: 25, bold: true, color: toPptHex(theme.colors.inkDark), align: 'center', valign: 'middle', margin: 0 });
  concept.addNotes('48:02–48:26 先区分两种梯度。线性层 Y=XW 的输入梯度 G·Wᵀ 会影响前一阶段继续反向，权重梯度 Xᵀ·G 只服务本轮参数更新。因此 MEPipe 将后者拆成 W-GEMM，进入队列后延迟执行；调度器只会在依赖就绪和显存许可时填充空闲槽位。');

  const animationSlide = ctx.addSlide({
    id: 'weight-gradient-animation',
    layout: 'diagram',
    titleRuns: [
      sans('W-GEMM 从“气泡”进入', { color: theme.colors.inkDark, bold: true }),
      sans('可利用的计算窗口', { color: theme.colors.weightGrad, bold: true })
    ],
    source: 'MEPipe · Fig. 7',
    seconds: 45
  });
  const media = ctx.media('weight-gradient-schedule');
  components.video(animationSlide, media, { x: 0.78, y: 1.20, w: 11.77, h: 5.08, border: false });
  animationSlide.addNotes('48:26–49:11 播放动画。观察三件事：第一，橙色 B 任务完成后才产生对应的绿色 W；第二，W 进入队列但不抢占尚未完成的输入梯度；第三，Stage 出现空闲时，队列中的 W 被取出执行，尾部气泡因此缩短。底部紫色条表示激活值，仍由 B 的完成释放。');

  const summary = ctx.addSlide({
    id: 'weight-gradient-summary',
    layout: 'split',
    title: '从固定时隙到依赖感知的动态调度',
    subtitle: 'E 模块结论',
    source: 'MEPipe §5–§6',
    seconds: 14
  });
  summary.addText('三条实现约束', { x: 0.78, y: 1.42, w: 4.7, h: 0.42, fontFace: theme.fonts.sans, fontSize: 24, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  components.bulletList(summary, [
    { lead: '依赖优先', text: '输入梯度先于权重梯度，保证反向传播链不断。', accent: theme.colors.backward },
    { lead: '队列解耦', text: 'W 以独立 GEMM 入队，按照就绪条件动态取出。', accent: theme.colors.weightGrad },
    { lead: '显存约束', text: '延迟任务不能无限堆积，必须同时检查激活值生命周期。', accent: theme.colors.activation }
  ], { x: 0.78, y: 1.96, w: 5.25, h: 3.8, fontSize: 19, spaceAfter: 18 });
  summary.addShape(pptx.ShapeType.line, { x: 6.45, y: 1.48, w: 0, h: 4.55, line: { color: toPptHex(theme.colors.borderSubtle), width: 1 } });
  summary.addText('一句话带走', { x: 7.03, y: 1.55, w: 4.7, h: 0.42, fontFace: theme.fonts.sans, fontSize: 24, bold: true, color: toPptHex(theme.colors.accent), margin: 0 });
  summary.addText('把“必须马上做的梯度”和“可以稍后做的梯度”分开，MEPipe 才能把流水线气泡转化为有效计算。', { x: 7.03, y: 2.25, w: 5.0, h: 1.55, fontFace: theme.fonts.serif, fontSize: 29, bold: true, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0 });
  summary.addText('下一部分：实验结果验证这些调度选择是否真的提升端到端训练效率。', { x: 7.03, y: 4.72, w: 5.0, h: 0.65, fontFace: theme.fonts.sans, fontSize: 19, color: toPptHex(theme.colors.inkMuted), margin: 0 });
  summary.addNotes('49:11–49:25 总结。细粒度拆分不是把所有任务都延迟，而是用依赖、队列和显存三重约束判断何时可以填充气泡。下面交给 F 展示端到端实验结果。');
}

export default {
  id: 'weight-gradient',
  title: '细粒度权重梯度计算',
  speaker: 'E',
  targetSeconds: 85,
  animations: [{ id: 'weight-gradient-schedule', entry: 'animations/weight-gradient-schedule.html', width: 1600, height: 820, fps: 30, durationSeconds: 14, coverSeconds: 0, staticSeconds: 7.5 }],
  async build(ctx) { addWeightGradientSlides(ctx); }
};
