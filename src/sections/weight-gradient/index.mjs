import { toPptHex } from '../../theme/tokens.mjs';
import { createLocalWeightGradientScene } from '../../shared/example.mjs';
import { validateSceneSchedule } from '../../shared/pipeline.mjs';

const SEC_BADGE = '03  细粒度权重梯度调度';

/**
 * 板块 03：细粒度权重梯度调度（汇报者 A，5 页共 90s，1 段局部动态队列动画）
 * WG-01 静态流水线调度的剩余空闲时间 (18s)
 * WG-02 反向传播的两类梯度 (22s)
 * WG-03 细粒度 GEMM 与本地任务队列 (20s)
 * WG-04a 动态调度过程：局部时间窗口动画 (18s)
 * WG-04b 延迟计算的显存代价与系统执行流程 (12s)
 */
function addWeightGradientSlides(ctx) {
  const localScene = createLocalWeightGradientScene();
  const check = validateSceneSchedule(localScene.config, localScene.tasks, localScene.scope);
  if (!check.ok) throw new Error(`weight-gradient local scene invalid: ${check.errors.join('; ')}`);

  addResidualBubblesSlide(ctx);
  addTwoGradientsSlide(ctx);
  addGemmQueueSlide(ctx);
  addDynamicScheduleAnimationSlide(ctx);
  addMemoryCostAndSystemSlide(ctx);
}

// ============================================================================
// WG-01：静态流水线调度的剩余空闲时间（18s，§5, Fig. 7）
// ============================================================================
function addResidualBubblesSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'weight-gradient-bubbles',
    layout: 'content',
    badge: SEC_BADGE,
    title: '静态流水线调度中的两类剩余空闲时间',
    source: '§5 · Fig. 7（示意）',
    seconds: 18
  });

  // 上图：切片计算量不同（因果注意力导致的耗时不均衡）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.24, w: 11.77, h: 2.18,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('来源一：不同切片的注意力计算量不均衡（同等 Token 数不等于等长耗时）', {
    x: 1.02, y: 1.38, w: 11.2, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // Slice 0 较短条 + 空闲等待
  s.addText('Slice 0', { x: 1.02, y: 1.9, w: 1.12, h: 0.5, valign: 'middle', fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 2.22, y: 1.9, w: 5.9, h: 0.5, fill: { color: toPptHex(theme.colors.forwardRamp[1]) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 } });
  s.addText('Query 仅与本切片 Key (K₀) 计算注意力', { x: 2.22, y: 1.9, w: 5.9, h: 0.5, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 8.16, y: 1.9, w: 4.1, h: 0.5, fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.highlight), width: 1.4, dashType: 'dash' } });
  s.addText('等待间隙（慢切片与跨阶段同步）', { x: 8.16, y: 1.9, w: 4.1, h: 0.5, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });

  // Slice 1 较长条
  s.addText('Slice 1', { x: 1.02, y: 2.6, w: 1.12, h: 0.5, valign: 'middle', fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 2.22, y: 2.6, w: 10.04, h: 0.5, fill: { color: toPptHex(theme.colors.forwardRamp[3]) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 } });
  s.addText('Query 需同时与 K₀、K₁ 计算注意力 → 后序切片计算量更大，耗时更长', { x: 2.22, y: 2.6, w: 10.04, h: 0.5, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: 'FFFFFF', margin: 0 });

  // 下图：四个 Stage 的反向尾部空闲时间轴（简化示意）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 3.64, w: 11.77, h: 2.34,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('来源二：流水线尾部空闲窗口（反向从最后阶段向前推进，后序 GPU 较早完工）', {
    x: 1.02, y: 3.78, w: 11.2, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const gx = 2.22;
  const gw = 10.04;
  const rowH = 0.36;
  const gy = 4.24;
  const endFracs = [0.96, 0.78, 0.60, 0.42]; // Stage 0 最后完成，Stage 3 最早完成
  for (let st = 0; st < 4; st++) {
    const ry = gy + st * (rowH + 0.06);
    s.addText(`Stage ${st}`, { x: 1.02, y: ry, w: 1.1, h: rowH, valign: 'middle', fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
    const busyW = gw * endFracs[st];
    s.addShape(pptx.ShapeType.rect, { x: gx, y: ry, w: busyW, h: rowH, fill: { color: toPptHex(theme.colors.backwardRamp[2]) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.9 } });
    s.addText(st === 0 ? '最后完成反向传播' : '前序/尾部反向传播', { x: gx + 0.12, y: ry, w: busyW - 0.2, h: rowH, valign: 'middle', fontFace: fontSans, fontSize: 13, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
    if (st > 0) {
      const idleW = gw - busyW - 0.04;
      s.addShape(pptx.ShapeType.rect, { x: gx + busyW + 0.04, y: ry, w: idleW, h: rowH, fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.accent), width: 1.1, dashType: 'dash' } });
      s.addText(st === 3 ? '大段可利用的尾部空闲窗口' : '尾部空闲窗口', {
        x: gx + busyW + 0.04, y: ry, w: idleW, h: rowH, align: 'center', valign: 'middle',
        fontFace: fontSans, fontSize: 13, bold: true, color: toPptHex(theme.colors.accent), margin: 0
      });
    }
  }

  // 底部过渡设问（整块宋体）
  s.addText('反向传播中，是否存在不必立刻执行、却能放到这些空闲时间中的计算？', {
    x: 0.78, y: 6.2, w: 11.77, h: 0.54, align: 'center', valign: 'middle',
    fontFace: fontSerif, fontSize: 23.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【3:53–4:11｜A】静态 SVPP 控制了激活显存，但真实运行中仍有两类空闲时间：第一，不同切片的计算量并不相等——因果注意力中，Slice 0 只和自己的 Key 算注意力，而 Slice 1 还要和前面 Slice 0 的 Key 算注意力，因此相同 Token 数并不对应相同耗时；第二，在流水线尾部，反向传播从 Stage 3 向前推进，后面的 GPU 较早完工，在等前面的 Stage 0 算完时留下大段空闲。于是自然引出一个问题：反向传播中，有没有不必立刻做、却能放到这些空闲窗口里完成的计算？'
  );
}

// ============================================================================
// WG-02：反向传播的两类梯度（22s，§5，分叉数据流架构图）
// ============================================================================
function addTwoGradientsSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'weight-gradient-two-grads',
    layout: 'content',
    badge: SEC_BADGE,
    title: '反向传播的两类梯度：输入梯度与权重梯度',
    source: '§5',
    seconds: 22
  });

  // 顶部衔接 BG-03 的线性层符号条
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.22, w: 11.77, h: 0.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.06
  });
  s.addText('承接线性层前向：  Y = X W     |     上游回传输出梯度：  G = ∂L / ∂Y     （X 为前向保存的输入，W 为层权重参数）', {
    x: 0.98, y: 1.26, w: 11.37, h: 0.54, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 主图：清晰的分叉数据流架构图（非三张孤立卡片）
  // 左侧三个输入对象
  components.diagramBox(s, {
    x: 0.78, y: 2.22, w: 2.1, h: 0.86,
    title: '层参数 W', subtitle: '本地常驻权重',
    fill: theme.colors.accentSoft, border: theme.colors.accent, titleSize: 16.5, subtitleSize: 13
  });
  components.diagramBox(s, {
    x: 0.78, y: 3.36, w: 2.1, h: 0.86,
    title: '输出梯度 G', subtitle: '来自后一层反向',
    fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 16.5, subtitleSize: 13
  });
  components.diagramBox(s, {
    x: 0.78, y: 4.5, w: 2.1, h: 0.86,
    title: '前向输入 X', subtitle: '显存保留的激活',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 16.5, subtitleSize: 13
  });

  // 上分支（橙色）：输入梯度 ∂L/∂X = G Wᵀ -> 传给前一层
  components.diagramBox(s, {
    x: 3.86, y: 2.32, w: 3.86, h: 1.24,
    title: '输入（激活）梯度：  ∂L / ∂X = G Wᵀ',
    subtitle: '使用 G 和 W 计算 · 处于流水线关键依赖链',
    fill: theme.colors.backwardRamp[1], border: theme.colors.backward, borderWidth: 1.8, titleSize: 17.5, subtitleSize: 13.5
  });
  components.diagramBox(s, {
    x: 8.62, y: 2.42, w: 3.93, h: 1.04,
    title: '立即传回前一层 / 上一 Stage',
    subtitle: '必须优先完成，否则前一阶段无法启动反向',
    fill: '#FFF7ED', border: theme.colors.backward, titleColor: theme.colors.highlight, titleSize: 16.5, subtitleSize: 13.5
  });

  // 下分支（绿色）：权重梯度 ∇_W L = Xᵀ G -> 累积至本轮参数更新
  components.diagramBox(s, {
    x: 3.86, y: 4.02, w: 3.86, h: 1.24,
    title: '权重梯度：  ∇_W L = Xᵀ G',
    subtitle: '使用 X 和 G 计算 · 不阻塞前一层继续反向',
    fill: '#E8F3E5', border: theme.colors.weightGrad, borderWidth: 1.8, titleColor: theme.colors.positive, titleSize: 17.5, subtitleSize: 13.5
  });
  components.diagramBox(s, {
    x: 8.62, y: 4.12, w: 3.93, h: 1.04,
    title: '累积到本轮参数梯度',
    subtitle: '可延迟至空闲窗口执行，迭代末同步后更新参数',
    fill: '#F3FAF1', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 16.5, subtitleSize: 13.5
  });

  // 连接箭头
  components.arrow(s, { x1: 2.92, y1: 2.65, x2: 3.82, y2: 2.75, color: theme.colors.accent, width: 1.8 });
  components.arrow(s, { x1: 2.92, y1: 3.65, x2: 3.82, y2: 3.15, color: theme.colors.backward, width: 1.8 });
  components.arrow(s, { x1: 2.92, y1: 3.92, x2: 3.82, y2: 4.42, color: theme.colors.backward, width: 1.8 });
  components.arrow(s, { x1: 2.92, y1: 4.93, x2: 3.82, y2: 4.82, color: theme.colors.activation, width: 1.8 });
  components.arrow(s, { x1: 7.76, y1: 2.94, x2: 8.58, y2: 2.94, color: theme.colors.backward, width: 2.2 });
  components.arrow(s, { x1: 7.76, y1: 4.64, x2: 8.58, y2: 4.64, color: theme.colors.weightGrad, width: 2.2 });

  // 底部机制说明与贡献归属（明确区分 Zero Bubble 与 MEPipe）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.66, w: 11.77, h: 1.38,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('依赖结论：', { bold: true, fontSize: 16, color: theme.colors.inkDark }),
      components.sans('两类梯度在各自输入就绪时不存在直接相互依赖；输入梯度用于推动前一层反向传播，权重梯度用于本轮参数更新。\n', { fontSize: 15.5, color: theme.colors.ink }),
      components.sans('贡献区分：', { bold: true, fontSize: 16, color: theme.colors.accent }),
      components.sans('B/W 分离思路来自 Zero Bubble Pipeline；MEPipe 进一步将权重梯度拆为独立 GEMM 并动态调度（时间轴中用 W 表示权重梯度任务）。', { fontSize: 15, color: theme.colors.inkMuted })
    ],
    { x: 0.98, y: 5.74, w: 11.37, h: 1.2, lineSpacingMultiple: 1.34, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【4:11–4:33｜A】回到前面线性层 Y=XW 的例子，收到上游输出梯度 G 后，反向传播其实包含两类运算：上方橙色分支用 G 和权重 W 计算输入梯度 G Wᵀ，它必须立刻传给前一层才能推动流水线继续反向；下方绿色分支用前向保存的输入 X 和 G 计算权重梯度 Xᵀ G，只用于本轮参数更新，并不是前一层继续反向所需的结果。在各自输入就绪时，两者没有直接相互依赖。需要准确说明：B/W 分离最早来自 Zero Bubble Pipeline，MEPipe 的贡献是把 W 进一步拆成独立 GEMM 任务并动态调度。'
  );
}

// ============================================================================
// WG-03：细粒度 GEMM 与本地任务队列（20s，§5, Fig. 7，架构流程图）
// ============================================================================
function addGemmQueueSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'weight-gradient-gemm-queue',
    layout: 'content',
    badge: SEC_BADGE,
    title: '细粒度 GEMM 拆分与 Worker 本地任务队列',
    source: '§5 · Fig. 7',
    seconds: 20
  });

  // 架构流程图：Transformer Block 反向 -> 关键路径 + 独立 W-GEMM -> 本 GPU 待执行队列 -> 空闲窗口执行 -> 累积梯度
  s.addText('单个 Transformer Block 的权重梯度拆分与本地队列调度流程（概念示意）', {
    x: 0.78, y: 1.22, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 1. 左侧：反向计算过程（含多个权重矩阵）
  components.diagramBox(s, {
    x: 0.78, y: 1.82, w: 2.24, h: 3.16,
    title: '反向计算过程 B',
    subtitle: 'Transformer Block 含\nQ/K/V 投影、输出投影\n与 FFN 多个权重矩阵',
    fill: theme.colors.backwardRamp[0], border: theme.colors.backward, borderWidth: 1.6, titleSize: 16.5, subtitleSize: 13
  });

  // 2a. 上方关键路径：计算并传递输入梯度
  components.diagramBox(s, {
    x: 3.66, y: 1.76, w: 8.89, h: 0.72,
    title: '关键路径：优先计算并向上一 Stage 传递输入梯度（∂L / ∂X）',
    fill: '#FFF7ED', border: theme.colors.backward, titleColor: theme.colors.highlight, titleSize: 15.5
  });
  components.arrow(s, { x1: 3.04, y1: 2.12, x2: 3.62, y2: 2.12, color: theme.colors.backward, width: 2.0 });

  // 2b. 中左：拆分为独立 GEMM 任务
  const gemms = [
    { y: 2.74, title: 'GEMM 1：dW_Q / K / V', sub: '投影层权重梯度' },
    { y: 3.54, title: 'GEMM 2：dW_Out', sub: '输出投影权重梯度' },
    { y: 4.34, title: 'GEMM 3：dW_FFN', sub: '前馈层权重梯度' }
  ];
  gemms.forEach((gm, idx) => {
    components.diagramBox(s, {
      x: 3.66, y: gm.y, w: 2.38, h: 0.64,
      title: gm.title, subtitle: gm.sub,
      fill: '#E8F3E5', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 13.5, subtitleSize: 11.5
    });
    components.arrow(s, { x1: 3.04, y1: gm.y + 0.32, x2: 3.62, y2: gm.y + 0.32, color: theme.colors.weightGrad, width: 1.6 });
    const ax1 = idx === 2 ? 6.06 : 6.08;
    const ay1 = idx === 0 ? 3.012 : idx === 2 ? 4.706 : gm.y + 0.32;
    const ax2 = idx === 2 ? 6.60 : 6.62;
    const ay2 = idx === 0 ? 3.812 : idx === 2 ? 3.906 : 3.86;
    components.arrow(s, { x1: ax1, y1: ay1, x2: ax2, y2: ay2, color: theme.colors.weightGrad, width: 1.6 });
  });

  // 3. 中右：本 GPU 本地待执行队列
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.66, y: 2.74, w: 2.46, h: 2.24,
    fill: { color: '#F3FAF1' }, line: { color: theme.colors.positive, width: 1.8 }, rectRadius: 0.08
  });
  s.addText('本 GPU 本地\n待执行队列', {
    x: 6.76, y: 2.86, w: 2.26, h: 0.62, align: 'center',
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });
  ['W₁', 'W₂', 'W₃'].forEach((w, idx) => {
    s.addShape(pptx.ShapeType.roundRect, {
      x: 6.86 + idx * 0.72, y: 3.62, w: 0.62, h: 0.56,
      fill: { color: toPptHex(theme.colors.weightGrad) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }, rectRadius: 0.05
    });
    s.addText(w, { x: 6.86 + idx * 0.72, y: 3.62, w: 0.62, h: 0.56, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: 'FFFFFF', margin: 0 });
  });
  s.addText('任务留在同一 Worker\n绝不跨 GPU 迁移', {
    x: 6.76, y: 4.32, w: 2.26, h: 0.54, align: 'center',
    fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 4. 最右：空闲窗口出队执行 -> 累积权重梯度
  components.arrow(s, { x1: 9.16, y1: 3.86, x2: 9.66, y2: 3.36, color: theme.colors.accent, width: 2.0 });
  components.diagramBox(s, {
    x: 9.7, y: 2.74, w: 2.85, h: 1.0,
    title: '在等待通信的空闲窗口执行',
    subtitle: '按小粒度逐个取出就绪 GEMM',
    fill: theme.colors.accentSoft, border: theme.colors.accent, titleSize: 15, subtitleSize: 12.5
  });
  components.arrow(s, { x1: 11.12, y1: 3.76, x2: 11.12, y2: 4.14, color: theme.colors.positive, width: 1.8 });
  components.diagramBox(s, {
    x: 9.7, y: 4.18, w: 2.85, h: 0.8,
    title: '累积本地权重梯度',
    subtitle: '本轮同步完成后再更新参数',
    fill: '#EEF6EB', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 15, subtitleSize: 12.5
  });

  // 底部解释与边界说明
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.26, w: 11.77, h: 1.48,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.08
  });
  s.addText(
    [
      components.sans('核心作用：', { bold: true, fontSize: 16.5, color: theme.colors.accent }),
      components.sans('GEMM（通用矩阵乘法）是权重梯度的主要运算。将完整 W 拆成更小的独立 GEMM 后，系统可在等待通信时完成其中一部分，不需要等到整块 W 都能塞进空闲窗口。\n', { fontSize: 16, color: theme.colors.inkDark }),
      components.sans('准确边界：', { bold: true, fontSize: 15.5, color: theme.colors.inkMuted }),
      components.sans('该机制不消除计算量、不把梯度任务迁往其他 GPU，只是调整本地执行时机；入队可在反向过程中随梯度就绪逐步发生（实际实现中部分线性算子可能融合，上图为独立 GEMM 的概念示意）。', { fontSize: 14.5, color: theme.colors.inkMuted })
    ],
    { x: 1.0, y: 5.36, w: 11.35, h: 1.28, lineSpacingMultiple: 1.32, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【4:33–4:53｜A】GEMM 就是通用矩阵乘法。一个 Transformer Block 里包含 Q/K/V 投影、输出投影和 FFN 等多个权重矩阵，不同权重矩阵的梯度计算彼此没有直接依赖。当对应的输出梯度就绪后，这些独立 GEMM 任务就会进入同一张 GPU 自己的本地待执行队列——注意不是把任务搬到别的 GPU，也不减少总计算量。拆小的好处在于：GPU 在等待跨阶段通信的短小空隙里，就能取出其中一两个 GEMM 先算完，而不必等出现一整块大空窗才能执行完整的 W。'
  );
}

// ============================================================================
// WG-04a：动态调度过程——2-Stage 局部时间窗口动画（18s，§5, Fig. 7）
// ============================================================================
function addDynamicScheduleAnimationSlide(ctx) {
  const { components } = ctx;

  const s = ctx.addSlide({
    id: 'weight-gradient-animation',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: '细粒度权重梯度的动态调度过程（局部示意）',
    source: '§5 · Fig. 7（2-Stage 局部教学示意）',
    seconds: 18
  });

  const media = ctx.media('weight-gradient-schedule');
  components.video(s, media, {
    x: 0.78,
    y: 1.16,
    w: 11.77,
    h: 5.59,
    border: false
  });

  s.addNotes(
    '【4:53–5:11｜A（点击播放 weight-gradient-schedule，11.5s）】我们用 Stage 1 和 Stage 2 的局部时间窗口演示五个状态：第一，Stage 2 执行 B 时，W1、W2、W3 输入逐步就绪并进入 Stage 2 的本地队列；第二，B 一完成立刻把输入梯度传给 Stage 1，但右侧紫框显示，未完成 W 所需的 X 和 G 仍必须保留在显存中；第三，等待 Stage 1 数据期间，Stage 2 依次取出 W1、W2 执行，算完一个才释放对应 X 和 G；第四，新 F 就绪时，在 W2 完成的 GEMM 边界切回 F，不抢占正在运行的矩阵乘法 kernel，W3 继续排队；第五，尾段排空剩余 W3–W5、清空队列后，才能执行梯度同步与参数更新。'
  );
}

// ============================================================================
// WG-04b：延迟计算的显存代价与系统执行流程（12s，§5–6, Fig. 7a/b）
// ============================================================================
function addMemoryCostAndSystemSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'weight-gradient-memory-cost',
    layout: 'content',
    badge: SEC_BADGE,
    title: '延迟计算的显存代价与 MEPipe 系统执行流程',
    source: '§5–6 · Fig. 7(a)(b)',
    seconds: 12
  });

  // 上半：Stage 0 vs 后续 Stage 的显存代价对照
  components.callout(s, {
    x: 0.78, y: 1.26, w: 5.72, h: 2.02,
    title: '显存紧张阶段',
    accent: theme.colors.highlight,
    fill: '#FEF6F5',
    body: [
      components.sans('Stage 0 保存的前向激活已接近显存预算上限。\n', { bold: true, fontSize: 16, color: theme.colors.inkDark }),
      components.sans('因此 B 完成后往往', { fontSize: 15.5, color: theme.colors.ink }),
      components.sans('立即执行 W', { bold: true, fontSize: 15.5, color: theme.colors.highlight }),
      components.sans('，尽快释放对应的激活 X 和梯度 G，避免突破显存限制。', { fontSize: 15.5, color: theme.colors.ink })
    ]
  });

  components.callout(s, {
    x: 6.83, y: 1.26, w: 5.72, h: 2.02,
    bodyH: 1.006,
    title: '显存余量较大阶段',
    accent: theme.colors.positive,
    fill: '#F3FAF1',
    body: [
      components.sans('后续 Stage 驻留的前向激活较少，显存余量更大。\n', { bold: true, fontSize: 16, color: theme.colors.inkDark }),
      components.sans('因此可以', { fontSize: 15.5, color: theme.colors.ink }),
      components.sans('推迟更多 W', { bold: true, fontSize: 15.5, color: theme.colors.positive }),
      components.sans(' 到中部空窗和流水线尾部执行；若 Stage 0 也有更多显存，同样可进一步提前 F/B。', { fontSize: 15.5, color: theme.colors.ink })
    ]
  });

  // 中部：MEPipe 系统三组件架构流水线 (§6)
  s.addText('MEPipe 系统实现架构（§6，基于 Megatron-LM）：静态规划与动态执行协同', {
    x: 0.78, y: 3.56, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const sysNodes = [
    { x: 0.78, w: 3.55, title: '1. Profiler', sub: '实测各阶段 F/B 计算耗时\n与激活显存占用', fill: theme.colors.bgSoft, border: theme.colors.forward },
    { x: 4.89, w: 3.55, title: '2. SVPP Scheduler', sub: '结合并行策略与显存预算\n生成静态 F/B 调度表', fill: theme.colors.accentSoft, border: theme.colors.accent },
    { x: 9.0, w: 3.55, title: '3. Execution Engine', sub: '按调度执行 F/B，并利用空闲窗口\n动态出队本地 W-GEMM', fill: '#EEF6EB', border: theme.colors.weightGrad }
  ];
  sysNodes.forEach((nd, i) => {
    components.diagramBox(s, {
      x: nd.x, y: 4.02, w: nd.w, h: 1.24,
      title: nd.title, subtitle: nd.sub,
      fill: nd.fill, border: nd.border, borderWidth: 1.4, titleSize: 17, subtitleSize: 13.5
    });
    if (i < 2) {
      components.arrow(s, { x1: nd.x + nd.w + 0.06, y1: 4.64, x2: sysNodes[i + 1].x - 0.06, y2: 4.64, color: theme.colors.inkDark, width: 2.0 });
    }
  });

  // 底部明确机制结论（删除空泛装饰标签）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.58, w: 11.77, h: 1.12,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.06
  });
  s.addText(
    '机制结论：MEPipe 利用本地 GEMM 队列，将部分不阻塞反向传播的计算移到通信等待窗口，减少 GPU 空闲；推迟权重梯度会延长相关激活与梯度的保存时间，因此能延迟多少任务由显存预算决定。',
    {
      x: 1.02, y: 5.68, w: 11.3, h: 0.92, valign: 'middle',
      fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), lineSpacingMultiple: 1.35, margin: 0
    }
  );

  s.addNotes(
    '【5:11–5:23｜A 收束并交接 B】需要特别注意延迟 W 的显存代价：推迟权重梯度会延长对应激活和梯度的驻留时间。所以显存最紧张的 Stage 0 通常在 B 之后立即算 W，而显存余量大的后续 Stage 可以延迟更多 W 填补空窗。在系统实现上，MEPipe 由 Profiler、SVPP Scheduler 和 Execution Engine 三部分串联完成。这两项机制在理论上分别降低了激活显存和流水线空闲时间，下面请队友看看它们在真实 GPU 集群上的效果。'
  );
}

export default {
  id: 'weight-gradient',
  title: '细粒度权重梯度调度',
  speaker: 'A',
  targetSeconds: 90,
  animations: [
    {
      id: 'weight-gradient-schedule',
      entry: 'animations/weight-gradient-schedule.html',
      width: 1600,
      height: 760,
      fps: 30,
      durationSeconds: 11.5,
      coverSeconds: 2.3,
      staticSeconds: 11.1
    }
  ],
  async build(ctx) {
    addWeightGradientSlides(ctx);
  }
};
