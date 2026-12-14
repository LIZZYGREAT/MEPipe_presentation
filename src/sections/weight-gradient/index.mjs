import { toPptHex } from '../../theme/tokens.mjs';
import { createLocalWeightGradientScene } from '../../shared/example.mjs';
import { validateSceneSchedule } from '../../shared/pipeline.mjs';

const SEC_BADGE = '03  细粒度权重梯度调度';

/**
 * 板块 03：细粒度权重梯度调度（汇报者 A，6 页共 83s，1 段局部动态队列动画）
 * WG-01 静态流水线调度的剩余空闲时间 (12s)
 * WG-02 反向传播的两类梯度 (19s)
 * WG-03 细粒度 GEMM 与本地任务队列 (15s)
 * WG-04 动态调度过程：局部时间窗口动画 (19s)
 * WG-05 延迟权重梯度的显存代价 (10s)
 * WG-06 MEPipe 系统实现流程 (8s)
 */
function addWeightGradientSlides(ctx) {
  const localScene = createLocalWeightGradientScene();
  const check = validateSceneSchedule(localScene.config, localScene.tasks, localScene.scope);
  if (!check.ok) throw new Error(`weight-gradient local scene invalid: ${check.errors.join('; ')}`);

  addResidualBubblesSlide(ctx);
  addTwoGradientsSlide(ctx);
  addGemmQueueSlide(ctx);
  addDynamicScheduleAnimationSlide(ctx);
  addMemoryCostSlide(ctx);
  addSystemFlowSlide(ctx);
}

// ============================================================================
// WG-01：静态流水线调度的剩余空闲时间（12s，§5, Fig. 7）
// ============================================================================
function addResidualBubblesSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'weight-gradient-bubbles',
    layout: 'content',
    badge: SEC_BADGE,
    title: '静态流水线调度中的两类剩余空闲时间',
    source: '§5 · Fig. 7（示意）',
    seconds: 12
  });

  // 上图：复用 SV-01 两切片 K/V 对比（仅注意力部分随历史长度增长）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.22, w: 11.77, h: 2.24,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('来源一：不同切片的因果注意力计算量不均衡（承接 SV-01 两切片 K/V 范围）', {
    x: 1.02, y: 1.34, w: 11.2, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // Slice 0 较短条 + 空闲等待
  s.addText('Slice 0', { x: 1.02, y: 1.82, w: 1.12, h: 0.48, valign: 'middle', fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 2.22, y: 1.82, w: 5.8, h: 0.48, fill: { color: toPptHex(theme.colors.forwardRamp[1]) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 } });
  s.addText(components.math('注意力范围：Q_{0} K_{0}^{T}（仅访问本切片历史）', { fontSize: 15, bold: true, color: theme.colors.inkDark }), { x: 2.22, y: 1.82, w: 5.8, h: 0.48, align: 'center', valign: 'middle', margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 8.06, y: 1.82, w: 4.2, h: 0.48, fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.highlight), width: 1.4, dashType: 'dash' } });
  s.addText('等待间隙（慢切片与跨阶段同步）', { x: 8.06, y: 1.82, w: 4.2, h: 0.48, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });

  // Slice 1 较长条
  s.addText('Slice 1', { x: 1.02, y: 2.46, w: 1.12, h: 0.48, valign: 'middle', fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 2.22, y: 2.46, w: 10.04, h: 0.48, fill: { color: toPptHex(theme.colors.forwardRamp[3]) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 } });
  s.addText(components.math('注意力范围：Q_{1} [K_{0} ; K_{1}]^{T}（额外计算前序 K/V 相关性，耗时更长）', { fontSize: 15, bold: true, color: '#FFFFFF' }), { x: 2.22, y: 2.46, w: 10.04, h: 0.48, align: 'center', valign: 'middle', margin: 0 });

  s.addText('说明：投影与 FFN 随单切片 Token 数线性计算，但注意力得分随已累积序列长度增长，导致不同切片总耗时并不相等。', {
    x: 1.02, y: 3.06, w: 11.24, h: 0.28,
    fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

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
  const endFracs = [0.96, 0.78, 0.60, 0.42];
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

  // 底部过渡句（整块宋体）
  s.addText('要利用这些空闲窗口，需要找到不阻塞流水线关键依赖、且输入已经就绪的计算任务。', {
    x: 0.78, y: 6.18, w: 11.77, h: 0.56, align: 'center', valign: 'middle',
    fontFace: fontSerif, fontSize: 21.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【4:04–4:16｜A】静态 SVPP 控制了激活显存，但真实执行中仍有两类空闲时间：一是因果注意力中，Slice 1 要和前面历史 K₀、K₁ 一起算相关性，注意力计算量大于 Slice 0，不同切片耗时并不相等；二是流水线尾段后序 Stage 较早完成反向，留下大段等待窗口。要利用这些空闲，我们需要找到既不阻塞关键依赖、输入又已就绪的计算任务。'
  );
}

// ============================================================================
// WG-02：反向传播的两类梯度（19s，§5，分叉数据流架构图）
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
    seconds: 19
  });

  // 顶部衔接 BG-03 的线性层符号条（统一改为“后一层反传的输出梯度 G”）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.22, w: 11.77, h: 0.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.06
  });
  s.addText('承接 BG-03 线性层：  Y = X W     |     后一层反传的输出梯度：  G = ∂L / ∂Y     （X 为前向保存的输入，W 为层权重参数）', {
    x: 0.94, y: 1.26, w: 11.45, h: 0.54, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 左侧三个输入对象（参数 W 用中性深色，明确区分于绿色 W-GEMM 任务）
  components.diagramBox(s, {
    x: 0.78, y: 2.18, w: 2.2, h: 0.88,
    title: '层参数 W', subtitle: '本地常驻权重（参数）',
    fill: '#334155', border: '#1E293B', titleColor: '#FFFFFF', subtitleColor: '#E2E8F0', titleSize: 16.5, subtitleSize: 12.5
  });
  components.diagramBox(s, {
    x: 0.78, y: 3.34, w: 2.2, h: 0.88,
    title: '输出梯度 G', subtitle: '来自后一层反传',
    fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 16.5, subtitleSize: 13
  });
  components.diagramBox(s, {
    x: 0.78, y: 4.5, w: 2.2, h: 0.88,
    title: '前向输入 X', subtitle: '显存保留的激活',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 16.5, subtitleSize: 13
  });

  // 上分支（橙色）：输入梯度 dX = G Wᵀ -> 传给前一层
  components.diagramBox(s, {
    x: 3.88, y: 2.3, w: 3.84, h: 1.24,
    title: '输入（激活）梯度：  dX = GW^{T}',
    subtitle: '使用 G 和参数 W · 处于流水线关键依赖链',
    fill: theme.colors.backwardRamp[1], border: theme.colors.backward, borderWidth: 1.8, titleSize: 17.5, subtitleSize: 13.5
  });
  components.diagramBox(s, {
    x: 8.62, y: 2.4, w: 3.93, h: 1.04,
    title: '立即传回前一层 / 上一 Stage',
    subtitle: '必须优先完成，否则前一阶段无法启动反向',
    fill: '#FFF7ED', border: theme.colors.backward, titleColor: theme.colors.highlight, titleSize: 16.5, subtitleSize: 13.5
  });

  // 下分支（绿色）：权重梯度 dW = Xᵀ G -> 累积至本轮参数更新
  components.diagramBox(s, {
    x: 3.88, y: 4.02, w: 3.84, h: 1.24,
    title: '权重梯度任务：  dW = X^{T}G',
    subtitle: '使用 X 和 G（简称 W-GEMM）· 不阻塞前层反向',
    fill: '#E8F3E5', border: theme.colors.weightGrad, borderWidth: 1.8, titleColor: theme.colors.positive, titleSize: 17.5, subtitleSize: 13.5
  });
  components.diagramBox(s, {
    x: 8.62, y: 4.12, w: 3.93, h: 1.04,
    title: '累积到本轮参数梯度',
    subtitle: '可延迟至空闲窗口执行，迭代末同步后更新参数',
    fill: '#F3FAF1', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 16.5, subtitleSize: 13.5
  });

  // 连接箭头
  components.arrow(s, { x1: 3.02, y1: 2.62, x2: 3.84, y2: 2.74, color: '#334155', width: 1.8 });
  components.arrow(s, { x1: 3.02, y1: 3.64, x2: 3.84, y2: 3.14, color: theme.colors.backward, width: 1.8 });
  components.arrow(s, { x1: 3.02, y1: 3.92, x2: 3.84, y2: 4.44, color: theme.colors.backward, width: 1.8 });
  components.arrow(s, { x1: 3.02, y1: 4.94, x2: 3.84, y2: 4.82, color: theme.colors.activation, width: 1.8 });
  components.arrow(s, { x1: 7.76, y1: 2.92, x2: 8.58, y2: 2.92, color: theme.colors.backward, width: 2.2 });
  components.arrow(s, { x1: 7.76, y1: 4.64, x2: 8.58, y2: 4.64, color: theme.colors.weightGrad, width: 2.2 });

  // 底部机制说明与贡献归属（保留增高汇总框，清晰区分参数 W 与任务 W-GEMM、Zero Bubble 与 MEPipe）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.64, w: 11.77, h: 1.38,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('依赖结论：', { bold: true, fontSize: 16, color: theme.colors.inkDark }),
      components.sans('两类梯度在各自输入就绪时无直接相互依赖；输入梯度驱动前一层反向，权重梯度用于本轮参数更新（注意：深色 W 指模型参数，绿色 W-GEMM 指权重梯度计算任务）。\n', { fontSize: 15, color: theme.colors.ink }),
      components.sans('贡献区分：', { bold: true, fontSize: 16, color: theme.colors.accent }),
      components.sans('B/W 分离思路来自 Zero Bubble Pipeline；MEPipe 将可延迟的权重梯度进一步细化为独立 GEMM 任务并动态调度。', { fontSize: 15, color: theme.colors.inkMuted })
    ],
    { x: 0.98, y: 5.72, w: 11.37, h: 1.22, lineSpacingMultiple: 1.32, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【4:16–4:35｜A】回到前面线性层 Y=XW 的例子，收到后一层反传的输出梯度 G 后，反向传播分为两类运算：上方橙色分支用 G 和本地参数 W 计算输入梯度 dX = GWᵀ，它必须立刻回传给前一层，否则上一阶段无法启动反向；下方绿色分支用前向保存的输入 X 和 G 计算权重梯度 dW = XᵀG，只用于本轮参数更新，不阻塞前一层反向。这里区分一下：深色 W 是常驻权重参数，后面时间轴里的绿色 W 指权重梯度计算任务。B/W 分离来自 Zero Bubble Pipeline，MEPipe 进一步把权重梯度细化为独立 GEMM 动态调度。'
  );
}

// ============================================================================
// WG-03：细粒度 GEMM 与本地任务队列（15s，§5, Fig. 7，对齐 SV-01 架构）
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
    seconds: 15
  });

  s.addText('对齐 SV-01 的 Transformer Block：已就绪的权重梯度拆为独立 GEMM 进入本 GPU 队列', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 1. 左侧：简化 Transformer Block（与 SV-01 一致：Q/K/V 投影、输出投影、FFN）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.72, w: 2.52, h: 3.44,
    fill: { color: toPptHex(theme.colors.backwardRamp[0]) }, line: { color: toPptHex(theme.colors.backward), width: 1.5 }, rectRadius: 0.08
  });
  s.addText('单层 Block 反向 B', {
    x: 0.88, y: 1.82, w: 2.32, h: 0.34, align: 'center',
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  const subBlocks = [
    { y: 2.28, label: 'Q / K / V 投影', sub: '含 W_{Q}, W_{K}, W_{V}' },
    { y: 3.16, label: 'Attention 输出投影', sub: '含 W_{O}（经注意力反向）' },
    { y: 4.04, label: 'FFN 线性层', sub: '含多组前馈权重矩阵' }
  ];
  subBlocks.forEach((sb) => {
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.94, y: sb.y, w: 2.2, h: 0.72,
      fill: { color: '#FFFFFF' }, line: { color: '#334155', width: 1.1 }, rectRadius: 0.05
    });
    s.addText(sb.label, {
      x: 0.98, y: sb.y + 0.06, w: 2.12, h: 0.32, align: 'center',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
    });
    s.addText(components.math(sb.sub, { fontSize: 11.5, color: theme.colors.inkMuted }), {
      x: 0.98, y: sb.y + 0.38, w: 2.12, h: 0.26, align: 'center', margin: 0
    });
  });

  // 2a. 上方关键路径：计算并传递输入梯度
  components.diagramBox(s, {
    x: 3.84, y: 1.72, w: 8.71, h: 0.68,
    title: '关键路径：优先完成输入梯度（dX）并回传上一 Stage',
    fill: '#FFF7ED', border: theme.colors.backward, titleColor: theme.colors.highlight, titleSize: 15.5
  });
  components.arrow(s, { x1: 3.32, y1: 2.06, x2: 3.8, y2: 2.06, color: theme.colors.backward, width: 2.0 });

  // 2b. 中左：具体示例 GEMM 任务（对应各自梯度就绪后生成）
  const gemms = [
    { y: 2.62, title: '示例 GEMM：dW_{Q} = X_{i}^{T} dQ_{i}', sub: '待 Attention 反向输出 dQ_{i} 就绪' },
    { y: 3.48, title: '示例 GEMM：dW_{O} = O_{i}^{T} dY_{i}', sub: '由本层输出梯度 dY_{i} 与 O_{i} 构成' },
    { y: 4.34, title: '示例 GEMM：dW_{FFN,up} …', sub: '及 QKV / FFN 其余矩阵乘法任务' }
  ];
  gemms.forEach((gm, idx) => {
    components.diagramBox(s, {
      x: 3.84, y: gm.y, w: 2.66, h: 0.68,
      title: gm.title, subtitle: gm.sub,
      fill: '#E8F3E5', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 13, subtitleSize: 11
    });
    components.arrow(s, { x1: 3.32, y1: gm.y + 0.34, x2: 3.8, y2: gm.y + 0.34, color: theme.colors.weightGrad, width: 1.6 });
    const ay1 = idx === 0 ? 2.96 : idx === 2 ? 4.68 : 3.82;
    const ay2 = idx === 0 ? 3.74 : idx === 2 ? 3.9 : 3.82;
    components.arrow(s, { x1: 6.52, y1: ay1, x2: 6.96, y2: ay2, color: theme.colors.weightGrad, width: 1.6 });
  });

  // 3. 中右：本 GPU 本地待执行队列（正向简洁文案）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 7.0, y: 2.62, w: 2.38, h: 2.4,
    fill: { color: '#F3FAF1' }, line: { color: theme.colors.positive, width: 1.8 }, rectRadius: 0.08
  });
  s.addText('本 GPU 本地\nW-GEMM 队列', {
    x: 7.08, y: 2.74, w: 2.22, h: 0.62, align: 'center',
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });
  ['W_{1}', 'W_{2}', 'W_{3}'].forEach((w, idx) => {
    s.addShape(pptx.ShapeType.roundRect, {
      x: 7.16 + idx * 0.7, y: 3.54, w: 0.62, h: 0.56,
      fill: { color: toPptHex(theme.colors.weightGrad) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }, rectRadius: 0.05
    });
    s.addText(components.math(w, { fontSize: 14, bold: true, color: '#FFFFFF' }), { x: 7.16 + idx * 0.7, y: 3.54, w: 0.62, h: 0.56, align: 'center', valign: 'middle', margin: 0 });
  });
  s.addText('在本 Worker 本地排队\n按需逐个出队执行', {
    x: 7.08, y: 4.28, w: 2.22, h: 0.54, align: 'center',
    fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 4. 最右：空闲窗口出队执行 -> 累积梯度
  components.arrow(s, { x1: 9.42, y1: 3.82, x2: 9.86, y2: 3.24, color: theme.colors.accent, width: 2.0 });
  components.diagramBox(s, {
    x: 9.9, y: 2.62, w: 2.65, h: 1.06,
    title: '等待通信时出队执行',
    subtitle: '小粒度矩阵乘法更易\n填入短小空闲窗口',
    fill: theme.colors.accentSoft, border: theme.colors.accent, titleSize: 15, subtitleSize: 12.5
  });
  components.arrow(s, { x1: 11.22, y1: 3.72, x2: 11.22, y2: 4.14, color: theme.colors.positive, width: 1.8 });
  components.diagramBox(s, {
    x: 9.9, y: 4.18, w: 2.65, h: 0.84,
    title: '累积本地权重梯度',
    subtitle: '本轮同步完成后更新参数',
    fill: '#EEF6EB', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 15, subtitleSize: 12.5
  });

  // 底部正向简洁核心结论
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.36, w: 11.77, h: 1.38,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.08
  });
  s.addText(
    [
      components.sans('核心机制：', { bold: true, fontSize: 16.5, color: theme.colors.accent }),
      components.sans('GPU 等待下一份通信数据时，可以完成本地队列中的部分矩阵乘法（GEMM）；任务粒度越细，越容易利用短小的空闲窗口。', { fontSize: 16, color: theme.colors.inkDark, breakLine: true }),
      components.sans('实现说明：', { bold: true, fontSize: 15, color: theme.colors.inkMuted }),
      ...components.math('各任务需等待对应梯度就绪后入队（如 dW_{Q} 需 Attention 反向产出 dQ_{i}，早期 K/V 还需累加后序切片贡献；实际实现中 QKV 或 FFN 可能融合为单个或多个 GEMM）。', { fontSize: 14, color: theme.colors.inkMuted })
    ],
    { x: 1.0, y: 5.44, w: 11.35, h: 1.22, lineSpacingMultiple: 1.32, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【4:35–4:50｜A】对应前面看过的 Transformer Block，一层里有 Q/K/V 投影、输出投影和 FFN 等多个矩阵。反向过程中，只要某个矩阵的输入梯度就绪——比如拿到 dQᵢ 就能构造 dW_Q = Xᵢᵀ dQᵢ，拿到 dYᵢ 就能构造 dW_O = Oᵢᵀ dYᵢ——对应的独立 GEMM 任务就会进入本 GPU 的本地队列。GPU 等待下一份跨阶段通信数据时，可以取出其中一部分先算完；任务粒度越细，越容易利用短小的空闲窗口。'
  );
}

// ============================================================================
// WG-04：动态调度过程——2-Stage 局部时间窗口动画（19s，§5, Fig. 7）
// ============================================================================
function addDynamicScheduleAnimationSlide(ctx) {
  const { components } = ctx;

  const s = ctx.addSlide({
    id: 'weight-gradient-animation',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: '细粒度权重梯度的动态调度过程',
    source: '§5 · Fig. 7（2-Stage 局部教学示意）',
    seconds: 19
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
    '【4:50–5:09｜A（点击播放 weight-gradient-schedule，11.5s）】我们用 Stage 1 和 Stage 2 的局部窗口演示五个状态：第一，Stage 2 执行 B 时，W1–W3 输入就绪后陆续进入本地队列；第二，B 完成后立刻把输入梯度传给 Stage 1，同时右侧紫色槽位标明未完成 W 所需的 X 和 G 仍须保留在显存中；第三，等待跨阶段数据期间，Stage 2 依次取出 W1、W2 执行并释放对应数据；第四，新 F 就绪时，在 W2 完成的 GEMM 边界切回 F，不抢占正在运行的 kernel，W3 继续排队；第五，尾段排空剩余 W3–W5 并完成梯度同步。（注：右侧按独立槽位教学示意，若多任务共享张量则须最后一个消费者完成后释放。）'
  );
}

// ============================================================================
// WG-05：延迟权重梯度的显存代价（10s，§5, Fig. 7a/b，原 17 拆页）
// ============================================================================
function addMemoryCostSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'weight-gradient-memory-cost',
    layout: 'content',
    badge: SEC_BADGE,
    title: '延迟权重梯度会延长激活数据的驻留时间',
    source: '§5 · Fig. 7(a)(b)',
    seconds: 10
  });

  // 左侧主图：简洁的生命周期对照图（立即计算 W vs 延迟计算 W）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.24, w: 7.46, h: 4.58,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('激活 X 与输出梯度 G 的驻留时长对照（总计算量相同）', {
    x: 1.0, y: 1.38, w: 7.0, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 场景 A：立即计算 W（显存紧张时）
  s.addText('立即计算 W（显存紧张时）', {
    x: 1.0, y: 1.84, w: 4.0, h: 0.3,
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });
  const lx = 2.02;
  const yA = 2.22;
  // 任务块 F -> B -> W -> 下一任务
  const tasksA = [
    { x: lx, w: 1.15, label: 'F', fill: theme.colors.forward, color: 'FFFFFF' },
    { x: lx + 1.55, w: 1.15, label: 'B', fill: theme.colors.backward, color: 'FFFFFF' },
    { x: lx + 2.74, w: 1.05, label: 'W', fill: theme.colors.weightGrad, color: 'FFFFFF' },
    { x: lx + 4.1, w: 1.6, label: '下一任务', fill: '#FFFFFF', color: theme.colors.inkMuted, dash: true }
  ];
  tasksA.forEach((t) => {
    s.addShape(pptx.ShapeType.rect, {
      x: t.x, y: yA, w: t.w, h: 0.42,
      fill: { color: toPptHex(t.fill) },
      line: { color: toPptHex(t.dash ? theme.colors.border : theme.colors.gridLine), width: 1.0, dashType: t.dash ? 'dash' : 'solid' }
    });
    s.addText(t.label, { x: t.x, y: yA, w: t.w, h: 0.42, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(t.color), margin: 0 });
  });
  // 保存 X 条 (F..W 结束)
  s.addText('保存 X', { x: 1.0, y: yA + 0.52, w: 0.94, h: 0.28, valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: lx, y: yA + 0.54, w: 3.79, h: 0.24, fill: { color: toPptHex(theme.colors.activationSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.2 } });
  s.addText('释放', { x: lx + 3.86, y: yA + 0.51, w: 0.6, h: 0.3, valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  // 保留 G 条 (B..W 结束)
  s.addText('保留 G', { x: 1.0, y: yA + 0.86, w: 0.94, h: 0.28, valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: lx + 1.55, y: yA + 0.88, w: 2.24, h: 0.24, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.activation), width: 1.0 } });
  s.addText('释放', { x: lx + 3.86, y: yA + 0.85, w: 0.6, h: 0.3, valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });

  // 分隔细线
  s.addShape(pptx.ShapeType.line, { x: 1.0, y: 3.54, w: 7.0, h: 0, line: { color: toPptHex(theme.colors.border), width: 1.0, dashType: 'dash' } });

  // 场景 B：延迟计算 W（显存余量较大时）
  s.addText('延迟计算 W（显存余量较大时）', {
    x: 1.0, y: 3.68, w: 4.5, h: 0.3,
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });
  const yB = 4.06;
  const tasksB = [
    { x: lx, w: 1.05, label: 'F', fill: theme.colors.forward, color: 'FFFFFF' },
    { x: lx + 1.4, w: 1.05, label: 'B', fill: theme.colors.backward, color: 'FFFFFF' },
    { x: lx + 2.52, w: 2.1, label: '其他 F/B 或等待', fill: '#FFFFFF', color: theme.colors.inkMuted, dash: true },
    { x: lx + 4.68, w: 1.02, label: 'W', fill: theme.colors.weightGrad, color: 'FFFFFF' }
  ];
  tasksB.forEach((t) => {
    s.addShape(pptx.ShapeType.rect, {
      x: t.x, y: yB, w: t.w, h: 0.42,
      fill: { color: toPptHex(t.fill) },
      line: { color: toPptHex(t.dash ? theme.colors.border : theme.colors.gridLine), width: 1.0, dashType: t.dash ? 'dash' : 'solid' }
    });
    s.addText(t.label, { x: t.x, y: yB, w: t.w, h: 0.42, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(t.color), margin: 0 });
  });
  // 保存 X 条拉长至尾部 W 结束
  s.addText('保存 X', { x: 1.0, y: yB + 0.52, w: 0.94, h: 0.28, valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: lx, y: yB + 0.54, w: 5.7, h: 0.24, fill: { color: toPptHex(theme.colors.activationSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.2 } });
  s.addText('释放', { x: lx + 5.76, y: yB + 0.51, w: 0.55, h: 0.3, valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  // 保留 G 条拉长至尾部 W 结束
  s.addText('保留 G', { x: 1.0, y: yB + 0.86, w: 0.94, h: 0.28, valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: lx + 1.4, y: yB + 0.88, w: 4.3, h: 0.24, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.activation), width: 1.0 } });
  s.addText('释放', { x: lx + 5.76, y: yB + 0.85, w: 0.55, h: 0.3, valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });

  // 关键标注：B 结束即可先发送输入梯度
  s.addText('↑ B 结束即可先发送输入梯度 dX（不等待 W）', {
    x: lx + 1.4, y: yB + 1.22, w: 4.6, h: 0.28,
    fontFace: fontSans, fontSize: 13, bold: true, color: toPptHex(theme.colors.backward), margin: 0
  });

  // 右侧：不同 Stage 的显存预算差异（Fig. 7a/b 情境）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.46, y: 1.24, w: 4.09, h: 4.58,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.border), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('不同 Stage 的可延迟空间', {
    x: 8.68, y: 1.38, w: 3.65, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // Stage 0 显存条（激活占用接近上限）
  s.addText('Stage 0（激活驻留较多）', { x: 8.68, y: 1.88, w: 3.65, h: 0.3, fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 8.68, y: 2.24, w: 3.65, h: 0.42, fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 } });
  s.addShape(pptx.ShapeType.rect, { x: 8.68, y: 2.24, w: 3.15, h: 0.42, fill: { color: toPptHex(theme.colors.activation) }, line: { type: 'none' } });
  s.addText('已用激活预算（接近上限）', { x: 8.72, y: 2.24, w: 3.05, h: 0.42, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: 'FFFFFF', margin: 0 });
  s.addText('更倾向立即计算 W，尽快释放 X、G（若余量充足也可适当延迟，Fig. 7b）', {
    x: 8.68, y: 2.74, w: 3.65, h: 0.62, fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.25, margin: 0
  });

  // 后续 Stage 显存条（余量较大）
  s.addText('后续 Stage（激活驻留较少）', { x: 8.68, y: 3.58, w: 3.65, h: 0.3, fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 8.68, y: 3.94, w: 3.65, h: 0.42, fill: { color: '#F3FAF1' }, line: { color: toPptHex(theme.colors.positive), width: 1.1 } });
  s.addShape(pptx.ShapeType.rect, { x: 8.68, y: 3.94, w: 1.65, h: 0.42, fill: { color: toPptHex(theme.colors.activation) }, line: { type: 'none' } });
  s.addText('已用激活', { x: 8.68, y: 3.94, w: 1.65, h: 0.42, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: 'FFFFFF', margin: 0 });
  s.addText('可容纳延迟 W', { x: 10.35, y: 3.94, w: 1.95, h: 0.42, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  s.addText('显存余量较大，可将更多 W 延迟到通信等待窗口与流水线尾部执行（Fig. 7a）', {
    x: 8.68, y: 4.44, w: 3.65, h: 0.68, fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.25, margin: 0
  });

  // 底部释放条件唯一核心句
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.02, w: 11.77, h: 0.76,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { color: toPptHex(theme.colors.activation), width: 1.2 }, rectRadius: 0.06
  });
  s.addText('释放条件：所有使用该数据的任务均已完成（延迟不减少总计算量，可延迟任务数由各 GPU 剩余显存预算决定）', {
    x: 1.0, y: 6.08, w: 11.35, h: 0.64, valign: 'middle', align: 'center',
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addNotes(
    '【5:09–5:19｜A】延迟权重梯度也有代价：虽然 B 结束就能先发出输入梯度，但它所需要的 X 和 G 必须保存到所有消费者任务完成后才能释放。所以像 Stage 0 这种激活接近上限的阶段更倾向立即算 W，而显存余量大的后续 Stage 可以延迟更多 W。'
  );
}

// ============================================================================
// WG-06：MEPipe 系统实现流程（8s，§6，原 17 拆页，极简端到端流程图）
// ============================================================================
function addSystemFlowSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'weight-gradient-system',
    layout: 'content',
    badge: SEC_BADGE,
    title: 'MEPipe 系统实现流程',
    source: '§6（基于 PyTorch 与 Megatron-LM）',
    seconds: 8
  });

  // 上层框：训练前调度准备（离线/启动阶段，非每次 GEMM 重新调用）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.38, w: 11.77, h: 1.98,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.forward), width: 1.3 }, rectRadius: 0.08
  });
  s.addText('阶段一：训练调度准备（启动前规划，生成静态执行表）', {
    x: 1.02, y: 1.5, w: 8.5, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  const prepNodes = [
    { x: 1.02, w: 3.3, title: '输入配置与硬件约束', sub: '模型结构、并行策略\nGPU 显存与带宽参数', fill: '#FFFFFF', border: '#334155' },
    { x: 4.98, w: 3.3, title: 'Profiler', sub: '实测各阶段计算耗时\n与激活显存占用', fill: theme.colors.forwardRamp[0], border: theme.colors.forward },
    { x: 8.94, w: 3.36, title: 'SVPP Scheduler', sub: '在显存预算约束下\n选择并生成静态 F/B 调度表', fill: theme.colors.accentSoft, border: theme.colors.accent }
  ];
  prepNodes.forEach((nd, i) => {
    components.diagramBox(s, {
      x: nd.x, y: 1.98, w: nd.w, h: 1.18,
      title: nd.title, subtitle: nd.sub,
      fill: nd.fill, border: nd.border, borderWidth: 1.4, titleSize: 16.5, subtitleSize: 13
    });
    if (i < 2) {
      components.arrow(s, { x1: nd.x + nd.w + 0.06, y1: 2.57, x2: prepNodes[i + 1].x - 0.06, y2: 2.57, color: theme.colors.accent, width: 2.2 });
    }
  });

  // 连接两阶段的垂直向下箭头
  components.arrow(s, { x1: 10.62, y1: 3.18, x2: 10.62, y2: 3.82, color: theme.colors.inkDark, width: 2.2 });
  s.addText('下发静态 F/B 调度表', {
    x: 8.1, y: 3.4, w: 2.4, h: 0.3, align: 'right',
    fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 下层框：运行时执行（基于 PyTorch 与 Megatron-LM）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 3.84, w: 11.77, h: 2.02,
    fill: { color: '#F3FAF1' }, line: { color: toPptHex(theme.colors.weightGrad), width: 1.3 }, rectRadius: 0.08
  });
  s.addText('阶段二：运行时执行引擎（基于 PyTorch 与 Megatron-LM，§6）', {
    x: 1.02, y: 3.96, w: 9.0, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });

  const runNodes = [
    { x: 1.02, w: 2.62, title: 'Execution Engine', sub: '按静态调度表执行\n各阶段 F / B 任务', fill: '#FFFFFF', border: theme.colors.forward },
    { x: 4.02, w: 2.86, title: '本地 W-GEMM 队列', sub: '通信等待空窗内\n动态出队执行就绪 W', fill: '#E8F3E5', border: theme.colors.weightGrad, titleColor: theme.colors.positive },
    { x: 7.26, w: 2.56, title: '梯度计算与同步', sub: '排空本地队列并\n完成本轮梯度同步', fill: '#FFFFFF', border: theme.colors.activation },
    { x: 10.2, w: 2.1, title: '参数更新', sub: 'Optimizer 更新\n进入下一迭代', fill: '#334155', border: '#1E293B', titleColor: '#FFFFFF', subtitleColor: '#E2E8F0' }
  ];
  runNodes.forEach((nd, i) => {
    components.diagramBox(s, {
      x: nd.x, y: 4.44, w: nd.w, h: 1.22,
      title: nd.title, subtitle: nd.sub,
      fill: nd.fill, border: nd.border, borderWidth: 1.4,
      titleColor: nd.titleColor, subtitleColor: nd.subtitleColor,
      titleSize: 15.5, subtitleSize: 12.5
    });
    if (i < runNodes.length - 1) {
      components.arrow(s, { x1: nd.x + nd.w + 0.04, y1: 5.05, x2: runNodes[i + 1].x - 0.04, y2: 5.05, color: theme.colors.positive, width: 2.0 });
    }
  });

  // 底部单句总结
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.08, w: 11.77, h: 0.7,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('整体流程：训练前测量耗时与显存并规划 F/B 调度表；运行时通过本地 GEMM 队列填充空闲窗口，完成同步后更新参数。', {
    x: 1.0, y: 6.13, w: 11.35, h: 0.6, valign: 'middle', align: 'center',
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addNotes(
    '【5:19–5:27｜A 收束并交接 B】整体上，MEPipe 在训练前先测量计算耗时和显存、规划静态 F/B 调度表；运行时执行引擎按表推进，并用本地 GEMM 队列填充空闲窗口，同步后更新参数。下面请队友看看这两项机制在真实 GPU 集群上的实验效果。'
  );
}

export default {
  id: 'weight-gradient',
  title: '细粒度权重梯度调度',
  speaker: 'A',
  targetSeconds: 83,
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
