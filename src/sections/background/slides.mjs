import { toPptHex } from '../../theme/tokens.mjs';

/**
 * 板块 01：研究背景与已有方法（汇报者 B，6 页共 108s）
 * BG-01 封面及论文定位 (8s)
 * BG-02 研究背景与硬件限制 (18s)
 * BG-03 一轮大模型训练中的数据 (22s)
 * BG-04 激活值的生命周期与流水线气泡 (18s)
 * BG-05 TP、CP、PP 的划分与通信 (18s)
 * BG-06 1F1B 与 TeraPipe 的调度方式 (24s)
 */
export async function addBackgroundSlides(ctx) {
  addCoverSlide(ctx);
  addHardwareSlide(ctx);
  addTrainingDataSlide(ctx);
  addActivationLifecycleSlide(ctx);
  addParallelismSlide(ctx);
  addExistingSchedulesSlide(ctx);
}

const SEC_BADGE = '01  研究背景与已有方法';

// ============================================================================
// BG-01：封面及论文定位（8s，集成汇报主线概览，不单设空白目录页）
// ============================================================================
function addCoverSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'background-cover',
    layout: 'cover',
    seconds: 8
  });

  s.addText('EuroSys 2025  ·  清华大学 & 智谱 AI  ·  操作系统课程论文汇报', {
    x: 0.92,
    y: 0.92,
    w: 11.4,
    h: 0.36,
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: toPptHex(theme.colors.accent),
    isTextBox: true,
    margin: 0
  });

  // 主标题整块使用宋体
  s.addText('MEPipe：面向低成本 GPU 的\n显存高效流水线调度', {
    x: 0.92,
    y: 1.46,
    w: 11.5,
    h: 1.85,
    fontFace: fontSerif,
    fontSize: 42,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    lineSpacingMultiple: 1.24,
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  s.addText('大模型训练中的任务调度与资源管理', {
    x: 0.92,
    y: 3.4,
    w: 10.5,
    h: 0.42,
    fontFace: fontSans,
    fontSize: 22,
    bold: true,
    color: toPptHex(theme.colors.ink),
    isTextBox: true,
    margin: 0
  });

  s.addText('MEPipe: Democratizing LLM Training with Memory-Efficient Slice-Level Pipeline Scheduling on Cost-Effective Accelerators', {
    x: 0.92,
    y: 3.88,
    w: 11.4,
    h: 0.32,
    fontFace: fontSans,
    fontSize: 13,
    color: toPptHex(theme.colors.inkMuted),
    isTextBox: true,
    margin: 0
  });

  // 汇报主线 4 板块概览条（融入封面，替代独立目录与空白章节页）
  const roadmap = [
    { num: '01', name: '背景与已有方法', sub: '硬件瓶颈 · 激活值 · 并行策略' },
    { num: '02', name: 'SVPP 切片调度', sub: '因果依赖 · 交错削峰 · 显存预算' },
    { num: '03', name: '细粒度权重梯度', sub: 'B/W 分离 · GEMM 本地队列' },
    { num: '04', name: '实验验证与总结', sub: '消融与加速 · 成本 · OS 视角' }
  ];
  roadmap.forEach((item, idx) => {
    const rx = 0.92 + idx * 2.93;
    const ry = 4.46;
    const rw = idx === 1 ? 2.79 : 2.75;
    const subX = idx === 1 ? rx + 0.053 : rx + 0.14;
    const subW = idx === 0 ? 2.557 : idx === 1 ? 2.79 : rw - 0.28;
    s.addShape(pptx.ShapeType.roundRect, {
      x: rx,
      y: ry,
      w: rw,
      h: 0.98,
      fill: { color: toPptHex(theme.colors.surfaceMuted) },
      line: { color: toPptHex(theme.colors.borderSubtle), width: 0.9 },
      rectRadius: 0.06
    });
    s.addText(`${item.num}  ${item.name}`, {
      x: rx + 0.14,
      y: ry + 0.14,
      w: 2.47,
      h: 0.34,
      fontFace: fontSans,
      fontSize: 15.5,
      bold: true,
      color: toPptHex(theme.colors.accent),
      isTextBox: true,
      margin: 0
    });
    s.addText(item.sub, {
      x: subX,
      y: ry + 0.52,
      w: subW,
      h: 0.34,
      fontFace: fontSans,
      fontSize: 13,
      color: toPptHex(theme.colors.inkMuted),
      isTextBox: true,
      margin: 0
    });
  });

  // 组别与 6 位成员信息
  s.addText('第 67 组', {
    x: 0.92,
    y: 5.74,
    w: 1.6,
    h: 0.42,
    fontFace: fontSans,
    fontSize: 19,
    bold: true,
    color: toPptHex(theme.colors.accent),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  for (let i = 0; i < 6; i++) {
    const mx = 2.55 + i * 1.66;
    s.addText(`成员 ${i + 1}`, {
      x: mx,
      y: 5.74,
      w: 1.48,
      h: 0.38,
      fontFace: fontSans,
      fontSize: 16,
      color: toPptHex(theme.colors.inkMuted),
      align: 'center',
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });
    s.addShape(pptx.ShapeType.line, {
      x: mx,
      y: 6.16,
      w: 1.48,
      h: 0,
      line: { color: toPptHex(theme.colors.border), width: 0.85 }
    });
  }

  s.addNotes(
    '【0:00–0:08｜B 开场】大家好，我们是第 67 组。这篇论文研究的是如何在显存较小、通信带宽较低的消费级 GPU 上高效训练大模型。今天我们沿着下方四步，重点介绍它怎样组织计算任务、管理中间数据和利用 GPU 的空闲时间。'
  );
}

// ============================================================================
// BG-02：研究背景与硬件限制（18s，§1, Table 9）
// ============================================================================
function addHardwareSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-hardware',
    layout: 'content',
    badge: SEC_BADGE,
    title: '研究背景：低成本 GPU 受限于显存与通信带宽',
    titleX: 0.735,
    titleY: 0.58,
    source: '§1 · Table 9',
    seconds: 18
  });

  s.addText(
    '消费级 GPU 的理论计算能力并不弱，但显存容量和 GPU 间通信带宽有限。要充分利用这些算力，需要同时降低训练的显存需求和通信开销。',
    {
      x: 0.78,
      y: 1.24,
      w: 11.945,
      h: 0.86,
      fontFace: fontSans,
      fontSize: 20,
      color: toPptHex(theme.colors.ink),
      lineSpacingMultiple: 1.32,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );

  // 图例：A100 vs RTX 4090
  const legendY = 2.18;
  s.addShape(pptx.ShapeType.rect, { x: 0.78, y: legendY, w: 0.28, h: 0.22, fill: { color: toPptHex(theme.colors.inkMuted) }, line: { type: 'none' } });
  s.addText('NVIDIA A100（数据中心卡）', { x: 1.14, y: legendY - 0.04, w: 3.1, h: 0.3, fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 4.5, y: legendY, w: 0.28, h: 0.22, fill: { color: toPptHex(theme.colors.accent) }, line: { type: 'none' } });
  s.addText('RTX 4090（算力项）', { x: 4.86, y: legendY - 0.04, w: 2.3, h: 0.3, fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.accent), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 7.4, y: legendY, w: 0.28, h: 0.22, fill: { color: toPptHex(theme.colors.highlight) }, line: { type: 'none' } });
  s.addText('RTX 4090（瓶颈项）', { x: 7.76, y: legendY - 0.04, w: 2.6, h: 0.3, fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });

  // 三行成对横条对比（A100 vs RTX 4090）
  const metrics = [
    {
      name: '理论 FP16 算力',
      a100Text: '312 TFLOPS',
      rtxText: '330 TFLOPS',
      a100Frac: 312 / 330,
      rtxFrac: 1.0,
      rtxColor: theme.colors.accent,
      tag: '理论算力相近',
      tagColor: theme.colors.positive
    },
    {
      name: '单卡显存容量',
      a100Text: '80 GB',
      rtxText: '24 GB',
      a100Frac: 1.0,
      rtxFrac: 24 / 80,
      rtxColor: theme.colors.highlight,
      tag: '显存容量受限',
      tagColor: theme.colors.highlight
    },
    {
      name: '双向节点内互联带宽',
      a100Text: '600 GB/s (NVLink)',
      rtxText: '64 GB/s (PCIe 4.0)',
      a100Frac: 1.0,
      rtxFrac: 64 / 600,
      rtxColor: theme.colors.highlight,
      tag: '跨卡通信受限',
      tagColor: theme.colors.highlight
    }
  ];

  const barStartX = 3.55;
  const maxBarW = 5.45;
  metrics.forEach((m, idx) => {
    const ry = 2.72 + idx * 1.18;
    s.addShape(pptx.ShapeType.line, {
      x: 0.78,
      y: ry - 0.14,
      w: 11.77,
      h: 0,
      line: { color: toPptHex(theme.colors.borderSubtle), width: 0.9 }
    });

    s.addText(m.name, {
      x: 0.78,
      y: ry + 0.12,
      w: 2.6,
      h: 0.62,
      fontFace: fontSans,
      fontSize: 19,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    // A100 条
    s.addShape(pptx.ShapeType.rect, {
      x: barStartX,
      y: ry + 0.06,
      w: maxBarW * m.a100Frac,
      h: 0.3,
      fill: { color: toPptHex(theme.colors.inkMuted) },
      line: { type: 'none' }
    });
    s.addText(m.a100Text, {
      x: barStartX + maxBarW * m.a100Frac + 0.14,
      y: ry + 0.04,
      w: 2.25,
      h: 0.34,
      fontFace: fontSans,
      fontSize: 16,
      color: toPptHex(theme.colors.inkMuted),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    // RTX 4090 条
    const rtxW = Math.max(0.28, maxBarW * m.rtxFrac);
    s.addShape(pptx.ShapeType.rect, {
      x: barStartX,
      y: ry + 0.46,
      w: rtxW,
      h: 0.34,
      fill: { color: toPptHex(m.rtxColor) },
      line: { type: 'none' }
    });
    s.addText(m.rtxText, {
      x: barStartX + rtxW + 0.14,
      y: ry + 0.44,
      w: 2.35,
      h: 0.36,
      fontFace: fontSans,
      fontSize: 17.5,
      bold: true,
      color: toPptHex(m.rtxColor),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    // 右侧定性结论标签
    s.addText(m.tag, {
      x: 10.65,
      y: ry + 0.18,
      w: 1.9,
      h: 0.5,
      align: 'right',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 18,
      bold: true,
      color: toPptHex(m.tagColor),
      isTextBox: true,
      margin: 0
    });
  });

  // 底部简洁采购成本说明
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78,
    y: 6.18,
    w: 11.77,
    h: 0.58,
    fill: { color: toPptHex(theme.colors.surfaceMuted) },
    line: { type: 'none' },
    rectRadius: 0.06
  });
  s.addText('成本动机：论文时期 8 卡 RTX 4090 服务器采购价约为 8 卡 A100 服务器的五分之一，但必须突破显存与带宽瓶颈才能释放算力价值。', {
    x: 1.0,
    y: 6.24,
    w: 11.35,
    h: 0.46,
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  s.addNotes(
    '【0:08–0:26｜B】先看硬件限制。对比数据中心 A100 和消费级 RTX 4090：理论 FP16 算力相近（312 对 330 TFLOPS），但 4090 单卡显存只有 24 GB，双向节点内互联带宽只有 64 GB/s。论文时期一台 8 卡 4090 服务器采购价约为 A100 的五分之一。要在它上面训练大模型，系统必须同时省显存、省跨卡通信。（补充备注：理论算力不等于实际 GEMM 性能，论文实验使用 FP32 累加保持收敛一致性，使单张 4090 实际有效算力约为 A100 的一半。）'
  );
}

// ============================================================================
// BG-03：一轮大模型训练中的计算与显存构成（22s，新增前置知识，§1, §4.5）
// ============================================================================
function addTrainingDataSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-training-data',
    layout: 'split',
    badge: SEC_BADGE,
    title: '一轮大模型训练中的计算与显存构成',
    source: '§1 · §4.5（前置知识示意）',
    seconds: 22
  });

  // 左半：简化网络训练数据流架构图（含前向、反向、优化器更新 + 单层放大）
  s.addText('简化网络的一次训练迭代', {
    x: 0.78,
    y: 1.088,
    w: 6.8,
    h: 0.34,
    fontFace: fontSans,
    fontSize: 18,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    margin: 0
  });

  // 节点：输入 -> L0 -> L1 -> L2 -> Loss
  components.diagramBox(s, {
    x: 0.78, y: 1.72, w: 0.96, h: 0.72,
    title: '样本 X', fill: theme.colors.surfaceMuted, border: theme.colors.border, titleSize: 15
  });
  const layerXs = [2.08, 3.56, 5.04];
  layerXs.forEach((lx, i) => {
    components.diagramBox(s, {
      x: lx, y: 1.72, w: 1.12, h: 0.72,
      title: `Layer ${i}`, subtitle: `参数 W${i}`,
      fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 15.5, subtitleSize: 12.5
    });
  });
  components.diagramBox(s, {
    x: 6.52, y: 1.72, w: 0.96, h: 0.72,
    title: 'Loss', fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 15.5
  });

  // 前向蓝色箭头
  components.arrow(s, { x1: 1.76, y1: 2.08, x2: 2.05, y2: 2.08, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 3.22, y1: 2.08, x2: 3.53, y2: 2.08, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 4.70, y1: 2.08, x2: 5.01, y2: 2.08, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 6.18, y1: 2.08, x2: 6.49, y2: 2.08, color: theme.colors.forward, width: 1.8 });
  s.addText('前向传播 F（逐层输出并保存激活值）', {
    x: 2.08, y: 1.48, w: 4.2, h: 0.22, align: 'center',
    fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0
  });

  // 反向橙色箭头（在 Layer 下方返回）
  components.arrow(s, { x1: 7.0, y1: 2.48, x2: 7.0, y2: 2.86, color: theme.colors.backward, width: 1.7, endArrow: null });
  components.arrow(s, { x1: 7.0, y1: 2.86, x2: 2.64, y2: 2.86, color: theme.colors.backward, width: 1.8 });
  layerXs.forEach((lx) => {
    components.arrow(s, { x1: lx + 0.56, y1: 2.86, x2: lx + 0.56, y2: 2.48, color: theme.colors.backward, width: 1.5 });
  });
  s.addText('反向传播 B（梯度回传，计算各层参数梯度）', {
    x: 0.95, y: 2.96, w: 4.5, h: 0.24, align: 'center',
    fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0
  });

  // 优化器节点与参数更新箭头
  components.diagramBox(s, {
    x: 2.329, y: 3.32, w: 4.06, h: 0.56,
    textX: 2.44, textW: 3.74,
    title: '优化器（Adam）汇总梯度 → 更新参数 W',
    fill: '#EEF6EB', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 14.5
  });
  components.arrow(s, { x1: 4.829, y1: 2.86, x2: 4.829, y2: 3.30, color: theme.colors.weightGrad, width: 1.5, dash: 'dash' });

  // 左下：单层放大图（Y = XW）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 4.16, w: 6.7, h: 2.54,
    fill: { color: toPptHex(theme.colors.bgSoft) },
    line: { color: toPptHex(theme.colors.border), width: 1.1 },
    rectRadius: 0.08
  });
  s.addText('单层内部放大（以线性层 Y = X W 为例）', {
    x: 1.0, y: 4.28, w: 5.5, h: 0.34,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  components.diagramBox(s, {
    x: 1.02, y: 4.78, w: 1.56, h: 0.86,
    title: '输入激活 X', subtitle: '前向保存（紫色）',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleColor: theme.colors.inkDark, titleSize: 15, subtitleSize: 12
  });
  components.diagramBox(s, {
    x: 3.12, y: 4.78, w: 1.72, h: 0.86,
    title: 'Y = X W', subtitle: '持有参数 W',
    fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 16.5, subtitleSize: 12.5
  });
  components.diagramBox(s, {
    x: 5.38, y: 4.78, w: 1.84, h: 0.86,
    title: '回传梯度 G', subtitle: '反向计算输入',
    fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 15, subtitleSize: 12
  });
  components.arrow(s, { x1: 2.60, y1: 5.21, x2: 3.09, y2: 5.21, color: theme.colors.activation, width: 1.6 });
  components.arrow(s, { x1: 5.36, y1: 5.21, x2: 4.87, y2: 5.21, color: theme.colors.backward, width: 1.6 });

  s.addText('为什么激活值不能算完就丢？反向计算权重梯度仍需要前向的输入 X，因此 X 通常需一直保留到相关反向计算完成（除非采用重计算）。', {
    x: 0.83, y: 5.7, w: 6.7, h: 0.94,
    fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.3, margin: 0
  });

  // 右半：三个核心步骤 + 定性显存构成图
  s.addText('训练迭代的三个阶段', {
    x: 7.82, y: 1.24, w: 4.7, h: 0.34,
    fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  components.bulletList(
    s,
    [
      { lead: '前向传播：', text: '使用当前模型参数计算预测结果与损失。', accent: theme.colors.forward },
      { lead: '反向传播：', text: '利用前向中间结果计算梯度。', accent: theme.colors.backward },
      { lead: '参数更新：', text: '利用梯度和优化器状态调整模型参数。', accent: theme.colors.positive }
    ],
    { x: 7.82, y: 1.68, w: 4.952, h: 1.85, fontSize: 17.5, spaceAfter: 10 }
  );

  s.addText('单卡 GPU 显存的主要构成', {
    x: 7.82, y: 4.16, w: 4.72, h: 0.34,
    fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 定性显存堆叠条（不使用无原文依据的精确占比）
  const memItems = [
    { label: '参数 + 梯度 + 优化器状态（静态显存）', note: '随模型规模与并行切分确定，跨迭代驻留', fill: '#E2E8F0', border: theme.colors.inkMuted, textCol: theme.colors.inkDark },
    { label: '算子临时空间（临时显存）', note: '算子执行结束即可释放或复用', fill: '#F8FAFC', border: theme.colors.border, textCol: theme.colors.inkMuted },
    { label: '前向激活值（动态显存 · 核心优化对象）', note: '受任务执行顺序与同时驻留数量直接影响', fill: theme.colors.activationSoft, border: theme.colors.activation, textCol: theme.colors.inkDark }
  ];
  memItems.forEach((mi, idx) => {
    const my = 4.62 + idx * 0.72;
    s.addShape(pptx.ShapeType.roundRect, {
      x: 7.82, y: my, w: 4.73, h: 0.62,
      fill: { color: toPptHex(mi.fill) },
      line: { color: toPptHex(mi.border), width: idx === 2 ? 1.5 : 1.0 },
      rectRadius: 0.05
    });
    s.addText(mi.label, {
      x: 7.98, y: my + 0.05, w: 4.42, h: 0.28,
      fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(mi.textCol), margin: 0
    });
    s.addText(mi.note, {
      x: 7.98, y: my + 0.33, w: 4.42, h: 0.24,
      fontFace: fontSans, fontSize: 12.5, color: toPptHex(theme.colors.inkMuted), margin: 0
    });
  });

  s.addNotes(
    '【0:26–0:48｜B】在进入分布式调度前，先看一轮训练中 GPU 里保存着什么数据。前向传播用当前参数计算损失，反向传播逐层回传梯度，最后由优化器更新参数。看左下角线性层 Y=XW 的放大图：反向计算权重梯度时仍需要前向的输入 X，因此不能在前向结束时直接丢掉它，通常必须保留到对应反向计算完成，除非付出额外算力做重计算。右侧列出显存构成：参数、梯度和优化器状态属于静态显存；而紫色的激活值不仅取决于模型规模，还直接受任务执行顺序的影响。'
  );
}

// ============================================================================
// BG-04：激活值的生命周期与流水线气泡（18s，§2.1, Fig. 2）
// ============================================================================
function addActivationLifecycleSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-activation-lifecycle',
    layout: 'content',
    badge: SEC_BADGE,
    title: '流水线并行中的激活值生命周期与气泡',
    source: '§2.1 · Fig. 2（教学示意）',
    seconds: 18
  });

  // 上半图：单样本 4-Stage PP 驻留示意图（唯一一张生命周期图，不重复绘制）
  s.addText('（1）单样本流水线：每个 Stage 在 F 与 B 之间必须保留激活值，且大量时段空闲（Bubble）', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const gx = 2.02;
  const gw = 7.4;
  const slots1 = 8;
  const sw1 = gw / slots1;
  const rh1 = 0.48;
  const gy1 = 1.62;

  for (let st = 0; st < 4; st++) {
    const ry = gy1 + st * rh1;
    s.addText(`Stage ${st} (L${st * 2}–${st * 2 + 1})`, {
      x: st === 1 ? 0.602 : 0.711, y: ry, w: st === 1 ? 1.338 : 1.229, h: rh1, align: 'right', valign: 'middle',
      fontFace: fontSans, fontSize: 13.5, bold: st === 0, color: toPptHex(st === 0 ? theme.colors.accent : theme.colors.inkDark), margin: 0
    });
    for (let t = 0; t < slots1; t++) {
      s.addShape(pptx.ShapeType.rect, {
        x: gx + t * sw1, y: ry, w: sw1, h: rh1,
        fill: { color: 'FFFFFF' }, line: { color: toPptHex(theme.colors.borderSubtle), width: 0.7 }
      });
    }
    // 激活值紫色驻留条（从 F 结束到 B 开始）
    const fSlot = st;
    const bSlot = 7 - st;
    if (bSlot > fSlot + 1) {
      const barX = gx + (fSlot + 1) * sw1;
      const barW = (bSlot - fSlot - 1) * sw1;
      s.addShape(pptx.ShapeType.rect, {
        x: barX + 0.04, y: ry + 0.14, w: barW - 0.08, h: 0.2,
        fill: { color: toPptHex(st === 0 ? theme.colors.activation : '#C9BEEB') },
        line: { type: 'none' }
      });
      if (st === 0) {
        s.addText('激活值持续驻留（Stage 0 最长）', {
          x: barX + 0.04, y: ry + 0.12, w: barW - 0.08, h: 0.24, align: 'center', valign: 'middle',
          fontFace: fontSans, fontSize: 12, bold: true, color: 'FFFFFF', margin: 0
        });
      }
    }
    // F 块
    s.addShape(pptx.ShapeType.rect, {
      x: gx + fSlot * sw1, y: ry, w: sw1, h: rh1,
      fill: { color: toPptHex(theme.colors.forward) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText('F0', { x: gx + fSlot * sw1, y: ry, w: sw1, h: rh1, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: 'FFFFFF', margin: 0 });
    // B 块
    s.addShape(pptx.ShapeType.rect, {
      x: gx + bSlot * sw1, y: ry, w: sw1, h: rh1,
      fill: { color: toPptHex(theme.colors.backward) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText('B0', { x: gx + bSlot * sw1, y: ry, w: sw1, h: rh1, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  }

  // 右侧术语定义框
  components.callout(s, {
    x: 9.64, y: 1.58, w: 3.162, h: 2.15,
    titleX: 9.9, titleY: 1.73, titleW: 2.39,
    bodyX: 9.9, bodyY: 2.13, bodyW: 2.832, bodyH: 1.51,
    title: '关键概念',
    accent: theme.colors.accent,
    body: [
      components.sans('• Bubble（气泡）：', { bold: true, fontSize: 14.5, color: theme.colors.inkDark }),
      components.sans('GPU 无可执行流水线任务的空闲时段。', { fontSize: 14, color: theme.colors.ink, breakLine: true }),
      components.sans('• Micro-batch：', { bold: true, fontSize: 14.5, color: theme.colors.inkDark }),
      components.sans('训练批次的子集；教学案例中每微批含 1 个样本。', { fontSize: 14, color: theme.colors.ink })
    ]
  });

  // 下半图：加入第 2 个微批 m1，展示重叠执行与激活值同时驻留
  s.addText('（2）引入多个 Micro-batch 重叠执行：Stage 0 处理 m1 时，m0 已在 Stage 1 计算', {
    x: 0.78, y: 3.74, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const gy2 = 4.16;
  const slots2 = 10;
  const sw2 = gw / slots2;
  const rh2 = 0.44;
  const multiTasks = [
    // m0 forward & backward
    { st: 0, t: 0, kind: 'F', m: 0 }, { st: 1, t: 1, kind: 'F', m: 0 }, { st: 2, t: 2, kind: 'F', m: 0 }, { st: 3, t: 3, kind: 'F', m: 0 },
    { st: 3, t: 5, kind: 'B', m: 0 }, { st: 2, t: 6, kind: 'B', m: 0 }, { st: 1, t: 7, kind: 'B', m: 0 }, { st: 0, t: 8, kind: 'B', m: 0 },
    // m1 forward & backward
    { st: 0, t: 1, kind: 'F', m: 1 }, { st: 1, t: 2, kind: 'F', m: 1 }, { st: 2, t: 3, kind: 'F', m: 1 }, { st: 3, t: 4, kind: 'F', m: 1 },
    { st: 3, t: 6, kind: 'B', m: 1 }, { st: 2, t: 7, kind: 'B', m: 1 }, { st: 1, t: 8, kind: 'B', m: 1 }, { st: 0, t: 9, kind: 'B', m: 1 }
  ];

  for (let st = 0; st < 4; st++) {
    const ry = gy2 + st * rh2;
    s.addText(`Stage ${st}`, {
      x: 0.78, y: ry, w: 1.16, h: rh2, align: 'right', valign: 'middle',
      fontFace: fontSans, fontSize: 14, bold: st === 0, color: toPptHex(st === 0 ? theme.colors.accent : theme.colors.inkDark), margin: 0
    });
    for (let t = 0; t < slots2; t++) {
      s.addShape(pptx.ShapeType.rect, {
        x: gx + t * sw2, y: ry, w: sw2, h: rh2,
        fill: { color: 'FFFFFF' }, line: { color: toPptHex(theme.colors.borderSubtle), width: 0.7 }
      });
    }
  }
  // Stage 0 同时驻留标注条
  s.addShape(pptx.ShapeType.rect, {
    x: gx + 2 * sw2 + 0.04, y: gy2 + 0.08, w: 6 * sw2 - 0.08, h: rh2 - 0.16,
    fill: { color: toPptHex(theme.colors.activation) }, line: { type: 'none' }
  });
  s.addText('同时驻留 m0 + m1 两份激活值', {
    x: gx + 2 * sw2 + 0.04, y: gy2 + 0.08, w: 6 * sw2 - 0.08, h: rh2 - 0.16, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 13, bold: true, color: 'FFFFFF', margin: 0
  });

  for (const tk of multiTasks) {
    const fill = tk.kind === 'F' ? theme.colors.forwardRamp[tk.m === 0 ? 1 : 3] : theme.colors.backwardRamp[tk.m === 0 ? 1 : 3];
    const ink = tk.m === 0 ? theme.colors.inkDark : '#FFFFFF';
    s.addShape(pptx.ShapeType.rect, {
      x: gx + tk.t * sw2, y: gy2 + tk.st * rh2, w: sw2, h: rh2,
      fill: { color: toPptHex(fill) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.9 }
    });
    s.addText(`${tk.kind}${tk.m}`, {
      x: gx + tk.t * sw2, y: gy2 + tk.st * rh2, w: sw2, h: rh2, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(ink), margin: 0
    });
  }

  // 右下：时间-空间权衡提示
  components.callout(s, {
    x: 9.64, y: 4.16, w: 3.162, h: 1.76,
    titleX: 9.768, titleY: 4.271, titleW: 2.653,
    bodyX: 9.697, bodyY: 4.72, bodyW: 3.034, bodyH: 0.92,
    title: 'OS 视角：资源权衡',
    accent: theme.colors.activation,
    fill: theme.colors.activationSoft,
    body: [
      components.sans('增加并发微批可以填充气泡、提高利用率，但也会使多个前向任务的激活值生命周期重叠，推高峰值显存。', { fontSize: 14.5, color: theme.colors.inkDark })
    ]
  });

  // 底部结论句
  s.addText('核心结论：多个微批重叠执行可以提高 GPU 利用率，但也会使多个前向任务的激活值同时驻留。', {
    x: 0.78, y: 6.24, w: 11.77, h: 0.44, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 19, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【0:48–1:06｜B】当模型按层分到 4 张 GPU（Stage 0 到 3）形成流水线并行时，看上方单样本示意：Stage 0 最早执行前向 F0，但必须等到反向 B0 从 Stage 3 传回后才能释放激活值，中间紫色条就是激活值的驻留周期，空白格则是没有可执行流水线任务的 Bubble（气泡）。为了减少空闲，下方加入第二个微批 m1：m0 进入 Stage 1 时，Stage 0 就开始算 m1。这样提高了利用率，却也导致 Stage 0 同时驻留多份激活值——这本质上是操作系统里的资源生命周期与调度问题。'
  );
}

// ============================================================================
// BG-05：TP、CP、PP 的划分与通信（18s，§2.1–2.2, Table 2，三幅架构小图 + 精简表）
// ============================================================================
function addParallelismSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-parallelism',
    layout: 'content',
    badge: SEC_BADGE,
    title: 'TP、CP、PP 的划分对象与跨卡通信特征',
    source: '§2.1–2.2 · Table 2',
    seconds: 18
  });

  // 三列架构示意（同一模型、同一序列）
  const cols = [
    { x: 0.78, title: 'TP 张量并行', tag: '层内频繁集合通信', tagColor: theme.colors.highlight, highlight: false },
    { x: 4.82, title: 'CP 上下文并行', tag: '每 Attention 层交换 K/V', tagColor: theme.colors.highlight, highlight: false },
    { x: 8.86, title: 'PP 流水线并行', tag: '仅阶段边界点对点传输', tagColor: theme.colors.positive, highlight: true }
  ];
  const colW = 3.7;
  const boxY = 1.24;
  const boxH = 2.68;

  cols.forEach((c, idx) => {
    s.addShape(pptx.ShapeType.roundRect, {
      x: c.x, y: boxY, w: colW, h: boxH,
      fill: { color: toPptHex(c.highlight ? '#F3F7FC' : theme.colors.bgSoft) },
      line: { color: toPptHex(c.highlight ? theme.colors.accent : theme.colors.border), width: c.highlight ? 1.8 : 1.0 },
      rectRadius: 0.08
    });
    s.addText(c.title, {
      x: idx === 1 ? 4.87 : c.x + 0.16, y: boxY + 0.1, w: idx === 1 ? 1.61 : 2.0, h: 0.34,
      fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
    });
    s.addText(c.tag, {
      x: idx === 1 ? 6.478 : c.x + 1.55, y: boxY + 0.12, w: 2.02, h: 0.3, align: 'right',
      fontFace: fontSans, fontSize: 13, bold: true, color: toPptHex(c.tagColor), margin: 0
    });
  });

  // Col 1: TP 示意图（单层矩阵拆到 GPU 0 / GPU 1，层内 AllReduce）
  const tpX = cols[0].x;
  components.diagramBox(s, { x: tpX + 0.18, y: 1.78, w: 1.48, h: 0.72, title: 'GPU 0', subtitle: 'Layer 0 权重 W₀', fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: tpX + 2.04, y: 1.78, w: 1.48, h: 0.72, title: 'GPU 1', subtitle: 'Layer 0 权重 W₁', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: tpX + 1.68, y1: 2.14, x2: tpX + 2.02, y2: 2.14, color: theme.colors.highlight, width: 1.8, beginArrow: 'triangle', endArrow: 'triangle' });
  s.addText('AllReduce', { x: tpX + 1.38, y: 2.54, w: 0.94, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });
  components.diagramBox(s, { x: tpX + 0.18, y: 2.86, w: 1.48, h: 0.72, title: 'GPU 0', subtitle: 'Layer 1 权重 W₀', fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: tpX + 2.04, y: 2.86, w: 1.48, h: 0.72, title: 'GPU 1', subtitle: 'Layer 1 权重 W₁', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: tpX + 1.68, y1: 3.22, x2: tpX + 2.02, y2: 3.22, color: theme.colors.highlight, width: 1.8, beginArrow: 'triangle', endArrow: 'triangle' });

  // Col 2: CP 示意图（相同层参数，前后 Token 段分到两卡，跨卡传 K/V）
  const cpX = cols[1].x;
  components.diagramBox(s, { x: cpX + 0.18, y: 1.78, w: 1.48, h: 0.72, title: 'GPU 0 (L0)', subtitle: '前半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 2.04, y: 1.78, w: 1.48, h: 0.72, title: 'GPU 1 (L0)', subtitle: '后半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: cpX + 1.68, y1: 2.14, x2: cpX + 2.02, y2: 2.14, color: theme.colors.highlight, width: 1.8, dash: 'dash' });
  s.addText('跨卡 K/V', { x: cpX + 1.42, y: 2.54, w: 0.88, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });
  components.diagramBox(s, { x: cpX + 0.18, y: 2.86, w: 1.48, h: 0.72, title: 'GPU 0 (L1)', subtitle: '前半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 2.04, y: 2.86, w: 1.48, h: 0.72, title: 'GPU 1 (L1)', subtitle: '后半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: cpX + 1.68, y1: 3.22, x2: cpX + 2.02, y2: 3.22, color: theme.colors.highlight, width: 1.8, dash: 'dash' });

  // Col 3: PP 示意图（模型按层串联，仅边界传激活/梯度）
  const ppX = cols[2].x;
  components.diagramBox(s, { x: ppX + 0.22, y: 1.88, w: 1.38, h: 1.56, title: 'GPU 0', subtitle: 'Layer 0–1\n本地计算', fill: theme.colors.forwardRamp[1], border: theme.colors.accent, titleSize: 15, subtitleSize: 12.5 });
  components.diagramBox(s, { x: ppX + 2.12, y: 1.88, w: 1.38, h: 1.56, title: 'GPU 1', subtitle: 'Layer 2–3\n本地计算', fill: theme.colors.forwardRamp[2], border: theme.colors.accent, titleSize: 15, subtitleSize: 12.5 });
  components.arrow(s, { x1: ppX + 1.64, y1: 2.38, x2: ppX + 2.08, y2: 2.38, color: theme.colors.forward, width: 2.0 });
  components.arrow(s, { x1: ppX + 2.08, y1: 2.94, x2: ppX + 1.64, y2: 2.94, color: theme.colors.backward, width: 2.0 });
  s.addText('激活值', { x: ppX + 1.52, y: 2.08, w: 0.68, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('梯度', { x: ppX + 1.52, y: 3.04, w: 0.68, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });

  // 下方精简 3 行对照表
  components.table(s, {
    x: 0.78,
    y: 4.14,
    w: 11.77,
    colW: [1.65, 4.72, 5.4],
    rowH: 0.5,
    fontSize: 16.5,
    headers: ['方法', '划分对象', 'GPU 间传递什么'],
    rows: [
      ['TP', '单层中的参数和矩阵运算', '层内部分计算结果，通常需要频繁集合通信'],
      ['CP', '同一样本的 Token 序列（各卡保留相同层参数）', 'Attention 查阅前文所需的 K/V 与相关梯度'],
      [
        { text: 'PP', options: { bold: true, color: toPptHex(theme.colors.accent), fill: { color: toPptHex(theme.colors.surfaceMuted) } } },
        { text: '模型的连续网络层', options: { bold: true, color: toPptHex(theme.colors.inkDark), fill: { color: toPptHex(theme.colors.surfaceMuted) } } },
        { text: '仅在阶段边界传递激活值和梯度（通信开销低）', options: { bold: true, color: toPptHex(theme.colors.positive), fill: { color: toPptHex(theme.colors.surfaceMuted) } } }
      ]
    ]
  });

  s.addText(
    '结论：PP 主要在流水线阶段边界传递数据，避免 TP、CP 频繁的层内跨卡通信，因此更适合本文的低带宽集群；PP 按层分摊激活，但未切分单样本序列。',
    {
      x: 0.76, y: 6.64, w: 11.77, h: 0.5,
      fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.accent), valign: 'middle', margin: 0
    }
  );

  s.addNotes(
    '【1:06–1:24｜B】为什么 MEPipe 以流水线并行 PP 为基础？看上方同一模型的三种切分：TP 把单层矩阵拆到多张卡，每层内部都要做集合通信；CP 把同一样本的 Token 序列分到多张卡，每个 Attention 层都要跨卡交换查阅前文所需的 K/V（下一板块会具体展开）和相关梯度；而 PP 把模型按连续层串联，只在阶段边界点对点传激活值和梯度，因此更适合低带宽的 4090 集群。需要注意的是，PP 分摊了不同层的激活，但没有切分单样本序列，而且实际系统会配合 DP 和 ZeRO 分摊数据与优化器状态。'
  );
}

// ============================================================================
// BG-06：1F1B 与 TeraPipe 的调度方式与不足（24s，§2.1, Fig. 2–3）
// ============================================================================
function addExistingSchedulesSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'background-schedules',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: '1F1B 与 TeraPipe 的激活显存瓶颈',
    source: '§2.1 · Fig. 2–3（简化示意：统一 p=4, n=4）',
    seconds: 24
  });

  const media = ctx.media('bg-existing-schedules');
  components.video(s, media, {
    x: 0.78,
    y: 1.16,
    w: 11.77,
    h: 4.56,
    border: false
  });

  // 动画下方两句清晰的文字机制说明（静态版也能完全独立理解）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.76, w: 5.74, h: 0.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.05
  });
  s.addText('1F1B：预热后交替执行 F/B 并及时释放，但单任务为完整微批，Stage 0 仍需等待首个 B 返回前保存 4 个完整微批。', {
    x: 0.92, y: 5.8, w: 5.46, h: 0.54,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.81, y: 5.76, w: 5.74, h: 0.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.05
  });
  s.addText('TeraPipe：沿 Token 序列切为 2 个 Slice 缩小任务粒度，但先完成全部前向才反向，Stage 0 仍积压全部 8 个切片。', {
    x: 6.95, y: 5.8, w: 5.46, h: 0.54,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0
  });

  // 底部整句宋体过渡设问
  s.addText('能否将 1F1B 的前反向交错与 TeraPipe 的序列切片结合，提前释放激活值？', {
    x: 0.78, y: 6.46, w: 11.77, h: 0.44, align: 'center', valign: 'middle',
    fontFace: fontSerif, fontSize: 22, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【1:24–1:48｜B 讲解并交接 A（点击播放 bg-existing-schedules，9.0s）】看两种已有调度在统一简化配置（4 阶段、4 微批）下的表现。上方 1F1B 预热后交替执行前反向，但单块是完整微批，Stage 0 在首个反向回来前仍要保存 4 个完整微批的激活值；下方 TeraPipe 把样本沿 Token 序列切成 2 个 Slice，单个切片更小、可以更早传到下一阶段，但它先跑完所有前向再反向，结果仍保存了全部 8 个切片的激活值。一种方法交错执行前后向，但任务仍然较大；另一种把任务切小，却依然积累了全部前向结果。MEPipe 的第一项优化，就是将这两种思路结合起来。下面请队友介绍 SVPP。'
  );
}
