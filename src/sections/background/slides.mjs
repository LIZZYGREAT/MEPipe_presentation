import { toPptHex } from '../../theme/tokens.mjs';

/**
 * 板块 01：研究背景与已有方法（汇报者 B，7 页共 118s）
 * BG-01 封面及论文定位 (7s)
 * BG-02 消费级 GPU 的硬件约束 (15s)
 * BG-03 一轮训练与激活值生命周期 (19s)
 * BG-04 GPU 显存构成与影响因素 (22s，新增独立机制页)
 * BG-05 TP、CP、PP 的划分及通信 (17s，前移至流水线并发之前)
 * BG-06 流水线并发与激活值累积 (16s，后移)
 * BG-07 1F1B 与 TeraPipe 的不足 (22s)
 */
export async function addBackgroundSlides(ctx) {
  addCoverSlide(ctx);
  addHardwareSlide(ctx);
  addTrainingLifecycleSlide(ctx);
  addMemoryModelSlide(ctx);
  addParallelismSlide(ctx);
  addActivationLifecycleSlide(ctx);
  addExistingSchedulesSlide(ctx);
}

const SEC_BADGE = '01  研究背景与已有方法';

// ============================================================================
// BG-01：封面及论文定位（7s）
// ============================================================================
function addCoverSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'background-cover',
    layout: 'cover',
    seconds: 7
  });

  s.addText('EuroSys 2025  ·  清华大学 & 智谱 AI  ·  操作系统课程论文汇报', {
    x: 0.92, y: 0.92, w: 11.4, h: 0.36,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.accent), isTextBox: true, margin: 0
  });

  s.addText('MEPipe：面向低成本 GPU 的\n显存高效流水线调度', {
    x: 0.92, y: 1.46, w: 11.5, h: 1.85,
    fontFace: fontSerif, fontSize: 42, bold: true, color: toPptHex(theme.colors.inkDark),
    lineSpacingMultiple: 1.24, valign: 'middle', isTextBox: true, margin: 0
  });

  s.addText('大模型训练中的任务调度与资源管理', {
    x: 0.92, y: 3.4, w: 10.5, h: 0.42,
    fontFace: fontSans, fontSize: 22, bold: true, color: toPptHex(theme.colors.ink), isTextBox: true, margin: 0
  });

  s.addText('MEPipe: Democratizing LLM Training with Memory-Efficient Slice-Level Pipeline Scheduling on Cost-Effective Accelerators', {
    x: 0.92, y: 3.88, w: 11.4, h: 0.32,
    fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.inkMuted), isTextBox: true, margin: 0
  });

  const roadmap = [
    { num: '01', name: '背景与已有方法', sub: '硬件瓶颈 · 显存构成 · 并行策略' },
    { num: '02', name: 'SVPP 切片调度', sub: 'Attention 依赖 · 交错削峰 · 预算' },
    { num: '03', name: '细粒度权重梯度', sub: 'B/W 分离 · GEMM 队列 · 显存代价' },
    { num: '04', name: '实验验证与总结', sub: '消融与加速 · 成本 · OS 视角' }
  ];
  roadmap.forEach((item, idx) => {
    const rx = 0.92 + idx * 2.93;
    const ry = 4.46;
    const rw = idx === 1 ? 2.79 : 2.75;
    const subX = idx === 1 ? rx + 0.053 : rx + 0.14;
    const subW = idx === 0 ? 2.557 : idx === 1 ? 2.79 : rw - 0.28;
    s.addShape(pptx.ShapeType.roundRect, {
      x: rx, y: ry, w: rw, h: 0.98,
      fill: { color: toPptHex(theme.colors.surfaceMuted) },
      line: { color: toPptHex(theme.colors.borderSubtle), width: 0.9 },
      rectRadius: 0.06
    });
    s.addText(`${item.num}  ${item.name}`, {
      x: rx + 0.14, y: ry + 0.14, w: 2.47, h: 0.34,
      fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.accent), isTextBox: true, margin: 0
    });
    s.addText(item.sub, {
      x: subX, y: ry + 0.52, w: subW, h: 0.34,
      fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.inkMuted), isTextBox: true, margin: 0
    });
  });

  s.addText('第 67 组', {
    x: 0.92, y: 5.74, w: 1.6, h: 0.42,
    fontFace: fontSans, fontSize: 19, bold: true, color: toPptHex(theme.colors.accent), valign: 'middle', isTextBox: true, margin: 0
  });

  for (let i = 0; i < 6; i++) {
    const mx = 2.55 + i * 1.66;
    s.addText(`成员 ${i + 1}`, {
      x: mx, y: 5.74, w: 1.48, h: 0.38,
      fontFace: fontSans, fontSize: 16, color: toPptHex(theme.colors.inkMuted), align: 'center', valign: 'middle', isTextBox: true, margin: 0
    });
    s.addShape(pptx.ShapeType.line, {
      x: mx, y: 6.16, w: 1.48, h: 0,
      line: { color: toPptHex(theme.colors.border), width: 0.85 }
    });
  }

  s.addNotes(
    '【0:00–0:07｜B 开场】大家好，我们是第 67 组。今天汇报 EuroSys 2025 论文 MEPipe，它研究如何在显存较小、通信带宽较低的消费级 GPU 上高效训练大模型，核心在于组织计算任务、管理中间数据生命周期和利用 GPU 空闲时间。'
  );
}

// ============================================================================
// BG-02：消费级 GPU 的硬件约束（15s，§1, Table 9）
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
    seconds: 15
  });

  s.addText(
    '消费级 GPU 的理论计算能力并不弱，但显存容量和 GPU 间互联带宽有限。要充分利用这些算力，需要同时降低训练的显存占用和跨卡通信开销。',
    {
      x: 0.78, y: 1.24, w: 11.945, h: 0.82,
      fontFace: fontSans, fontSize: 19.5, color: toPptHex(theme.colors.ink),
      lineSpacingMultiple: 1.32, valign: 'top', isTextBox: true, margin: 0
    }
  );

  // 清晰统一的表头栏：指标 | A100 | RTX 4090 | 说明（消除旧版“算力项/瓶颈项”歧义）
  const hdrY = 2.18;
  s.addShape(pptx.ShapeType.rect, {
    x: 0.78, y: hdrY, w: 11.77, h: 0.44,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }
  });
  const cols = [
    { x: 0.92, w: 2.5, text: '指标', align: 'left' },
    { x: 3.55, w: 2.75, text: 'NVIDIA A100（上条）', align: 'left' },
    { x: 6.45, w: 3.8, text: 'RTX 4090（下条对比）', align: 'left' },
    { x: 10.45, w: 1.98, text: '说明', align: 'right' }
  ];
  cols.forEach((c) => {
    s.addText(c.text, {
      x: c.x, y: hdrY, w: c.w, h: 0.44, align: c.align, valign: 'middle',
      fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
    });
  });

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
  const maxBarW = 5.25;
  metrics.forEach((m, idx) => {
    const ry = 2.78 + idx * 1.12;
    if (idx > 0) {
      s.addShape(pptx.ShapeType.line, {
        x: 0.78, y: ry - 0.12, w: 11.77, h: 0,
        line: { color: toPptHex(theme.colors.borderSubtle), width: 0.9 }
      });
    }

    s.addText(m.name, {
      x: 0.92, y: ry + 0.1, w: 2.5, h: 0.62,
      fontFace: fontSans, fontSize: 18.5, bold: true, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0
    });

    // A100 条
    s.addShape(pptx.ShapeType.rect, {
      x: barStartX, y: ry + 0.05, w: maxBarW * m.a100Frac, h: 0.28,
      fill: { color: toPptHex(theme.colors.inkMuted) }, line: { type: 'none' }
    });
    s.addText(m.a100Text, {
      x: barStartX + maxBarW * m.a100Frac + 0.14, y: ry + 0.02, w: 2.25, h: 0.34,
      fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.inkMuted), valign: 'middle', margin: 0
    });

    // RTX 4090 条
    const rtxW = Math.max(0.28, maxBarW * m.rtxFrac);
    s.addShape(pptx.ShapeType.rect, {
      x: barStartX, y: ry + 0.44, w: rtxW, h: 0.32,
      fill: { color: toPptHex(m.rtxColor) }, line: { type: 'none' }
    });
    s.addText(m.rtxText, {
      x: barStartX + rtxW + 0.14, y: ry + 0.42, w: 2.35, h: 0.36,
      fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(m.rtxColor), valign: 'middle', margin: 0
    });

    s.addText(m.tag, {
      x: 10.45, y: ry + 0.14, w: 1.98, h: 0.52, align: 'right', valign: 'middle',
      fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(m.tagColor), margin: 0
    });
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.18, w: 11.77, h: 0.58,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('成本动机：论文时期 8 卡 RTX 4090 服务器采购价约为 8 卡 A100 服务器的五分之一，但必须突破显存与互联瓶颈才能发挥算力。', {
    x: 1.0, y: 6.24, w: 11.35, h: 0.46,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0
  });

  s.addNotes(
    '【0:07–0:22｜B】看消费级 RTX 4090 与数据中心 A100 的对比：两者理论 FP16 算力相近，但 4090 显存较小、卡间互联带宽低了近一个数量级。论文时期一台 8 卡 4090 服务器采购价约是 A100 的五分之一，要发挥这个成本优势，系统必须同时降低显存和通信需求。（备注：理论算力不等于实际训练速度，论文实验用 FP32 累加保持收敛一致，使单张 4090 实际有效算力约为 A100 的一半。）'
  );
}

// ============================================================================
// BG-03：一轮训练与激活值生命周期（19s，原第 3 页拆页重绘，§1）
// ============================================================================
function addTrainingLifecycleSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-training-data',
    layout: 'content',
    badge: SEC_BADGE,
    title: '大模型训练中的计算与数据生命周期',
    source: '§1（前置知识示意）',
    seconds: 19
  });

  // 上半部：三层简化网络的一次训练（层内静态参数 W0/W1/W2 + 紫色保存激活 + 前向蓝/反向橙 + 优化器更新）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.18, w: 11.77, h: 2.62,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });

  s.addText('前向传播（蓝：隐藏状态）→ 反向传播（橙：隐藏状态梯度）→ 优化器依据累计梯度更新参数', {
    x: 1.02, y: 1.28, w: 11.2, h: 0.3,
    fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 节点：输入 X -> Layer 0 -> Layer 1 -> Layer 2 -> Loss
  components.diagramBox(s, {
    x: 1.02, y: 1.72, w: 1.28, h: 0.86,
    title: '输入样本 X', fill: '#FFFFFF', border: theme.colors.border, titleSize: 15
  });

  const layerXs = [2.82, 5.12, 7.42];
  const lw = 1.76;
  const lh = 0.86;
  layerXs.forEach((lx, i) => {
    // Layer 外框
    s.addShape(pptx.ShapeType.roundRect, {
      x: lx, y: 1.72, w: lw, h: lh,
      fill: { color: toPptHex(theme.colors.forwardRamp[0]) },
      line: { color: toPptHex(theme.colors.forward), width: 1.4 },
      rectRadius: 0.06
    });
    s.addText(`Layer ${i}`, {
      x: lx + 0.08, y: 1.76, w: 0.9, h: 0.36,
      fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), valign: 'middle', margin: 0
    });
    // 层内常驻参数小框（中性深色，不随任务移动）
    components.diagramBox(s, {
      x: lx + 1.02, y: 1.82, w: 0.62, h: 0.34,
      title: `W_{${i}}`, fill: '#334155', border: '#1E293B', titleColor: '#FFFFFF', titleSize: 13, radius: 0.04
    });
    // 紫色保存激活小框
    components.diagramBox(s, {
      x: lx + 0.12, y: 2.22, w: 1.52, h: 0.28,
      title: '保存前向激活', fill: theme.colors.activationSoft, border: theme.colors.activation, titleColor: theme.colors.inkDark, titleSize: 11.5, radius: 0.04
    });
  });

  components.diagramBox(s, {
    x: 9.72, y: 1.72, w: 1.12, h: 0.86,
    title: 'Loss', fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 16
  });

  // 前向蓝色实线箭头
  components.arrow(s, { x1: 2.34, y1: 2.15, x2: 2.78, y2: 2.15, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 4.62, y1: 2.15, x2: 5.08, y2: 2.15, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 6.92, y1: 2.15, x2: 7.38, y2: 2.15, color: theme.colors.forward, width: 1.8 });
  components.arrow(s, { x1: 9.22, y1: 2.15, x2: 9.68, y2: 2.15, color: theme.colors.forward, width: 1.8 });

  // 反向橙色回传总线（从 Loss 回传至各 Layer）
  const bwdBusY = 2.94;
  components.arrow(s, { x1: 10.28, y1: 2.6, x2: 10.28, y2: bwdBusY, color: theme.colors.backward, width: 1.8, endArrow: null });
  components.arrow(s, { x1: 10.28, y1: bwdBusY, x2: 3.7, y2: bwdBusY, color: theme.colors.backward, width: 1.8 });
  layerXs.forEach((lx) => {
    components.arrow(s, { x1: lx + lw / 2, y1: bwdBusY, x2: lx + lw / 2, y2: 2.62, color: theme.colors.backward, width: 1.6 });
  });
  s.addText(components.math('反向传播（计算各层参数梯度 dW_{0}, dW_{1}, dW_{2}）', { fontSize: 13, bold: true, color: theme.colors.backward }), {
    x: 4.3, y: 2.98, w: 4.8, h: 0.24, align: 'center', margin: 0
  });

  // 优化器节点（从累计参数梯度指向更新参数，而非生成梯度）
  components.diagramBox(s, {
    x: 11.06, y: 1.72, w: 1.3, h: 1.88,
    title: 'Optimizer', subtitle: '依据累计梯度\n更新权重 W',
    fill: '#EEF6EB', border: theme.colors.weightGrad, titleColor: theme.colors.positive, titleSize: 14.5, subtitleSize: 12
  });
  components.arrow(s, { x1: 9.15, y1: 3.38, x2: 11.02, y2: 3.38, color: theme.colors.weightGrad, width: 1.6 });
  s.addText('汇总各层参数梯度 dW', {
    x: 7.32, y: 3.24, w: 1.78, h: 0.28, align: 'right', valign: 'middle',
    fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });
  s.addText(components.math('参数 W_{0}/W_{1}/W_{2} 留在各层原处，不随任务搬运', { fontSize: 13, color: theme.colors.inkMuted }), {
    x: 1.02, y: 3.34, w: 4.8, h: 0.3, margin: 0
  });

  // 下半左：单个线性层最小数学示例（仅保留 Y=XW, G=∂L/∂Y, ∂L/∂W=XᵀG）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 4.02, w: 5.75, h: 2.3961,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.border), width: 1.1 }, rectRadius: 0.08
  });
  s.addText('为什么激活值不能算完前向就释放？（线性层示例）', {
    x: 1.0, y: 4.14, w: 5.3, h: 0.34,
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addShape(pptx.ShapeType.roundRect, {
    x: 1.0, y: 4.5, w: 5.3, h: 0.56,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.05
  });
  s.addText(components.math('Y = XW      |      G = ∂L/∂Y      |      ∂L/∂W = X^{T}G', { fontSize: 16.5, bold: true, color: theme.colors.accent }), {
    x: 1.06, y: 4.52, w: 5.18, h: 0.52, align: 'center', valign: 'middle', margin: 0
  });
  s.addText(
    '• X 是该线性层的前向输入，W 是层权重，G 是后一层反传的输出梯度。\n• 计算权重梯度仍需要此前的输入 X，因此不采用重计算时必须持续保存 X。',
    {
      x: 1.0, y: 5.2, w: 5.3, h: 1.12,
      fontFace: fontSans, fontSize: 14, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.32, margin: 0
    }
  );

  // 下半右：单层输入 X 的生命周期时间轴
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.78, y: 4.02, w: 5.77, h: 2.38,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.activation), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('保存激活 X 的生命周期（时间 ───→）', {
    x: 7.0, y: 4.14, w: 5.3, h: 0.34,
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 时间线基线与任务块 F / B(含 dW)
  components.arrow(s, { x1: 7.05, y1: 4.78, x2: 12.25, y2: 4.78, color: theme.colors.inkMuted, width: 1.3 });
  components.diagramBox(s, {
    x: 7.32, y: 4.56, w: 0.96, h: 0.44,
    title: 'F', fill: theme.colors.forward, border: theme.colors.gridLine, titleColor: '#FFFFFF', titleSize: 15, radius: 0.04
  });
  components.diagramBox(s, {
    x: 10.22, y: 4.56, w: 1.48, h: 0.44,
    title: 'B（含 dW）', fill: theme.colors.backward, border: theme.colors.gridLine, titleColor: theme.colors.inkDark, titleSize: 14, radius: 0.04
  });

  // 紫色生命周期驻留区间
  s.addShape(pptx.ShapeType.rect, {
    x: 7.8, y: 5.24, w: 3.45, h: 0.32,
    fill: { color: toPptHex(theme.colors.activation) }, line: { type: 'none' }
  });
  s.addText('保存 X 并等待反向使用', {
    x: 7.8, y: 5.24, w: 3.45, h: 0.32, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 13.5, bold: true, color: 'FFFFFF', margin: 0
  });
  s.addText('取得并保存', { x: 7.1, y: 5.62, w: 1.35, h: 0.28, align: 'center', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0 });
  s.addText('最后使用后可释放', { x: 10.65, y: 5.62, w: 1.65, h: 0.28, align: 'center', fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });

  // 底部精炼正文总结
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.8146, y: 6.68, w: 11.77, h: 0.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('前向传播计算预测结果并保留反向所需的中间数据；反向传播计算梯度，优化器据此更新模型参数。激活值需保留到相关反向计算结束，而非前向结束即释放。', {
    x: 0.88, y: 6.74, w: 11.37, h: 0.54, valign: 'middle',
    fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addNotes(
    '【0:22–0:41｜B】训练先前向计算损失，再反向计算梯度并由优化器更新参数。看下方线性层示例 Y=XW：计算权重梯度 XᵀG 仍然需要此前的输入 X，因此前向结束后不能立即丢掉相关激活值，必须一直保存到包含 dW 的反向计算用完才能释放（不采用重计算时）。这些数据的保存时长，正是后面调度优化的关键对象。'
  );
}

// ============================================================================
// BG-04：GPU 显存构成与影响因素（22s，新增独立机制页，§1, §4.1, §4.5）
// ============================================================================
function addMemoryModelSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-memory-model',
    layout: 'split',
    badge: SEC_BADGE,
    title: '训练显存的构成与主要影响因素',
    source: '§1 · §4.1 · §4.5（容量构成示意，非实测比例）',
    seconds: 22
  });

  // 左半（图 A）：纵向分层单卡显存容量示意图 + 右侧引线对应影响因素
  s.addText('单张 GPU 显存容量构成与决定因素', {
    x: 0.78, y: 1.2, w: 7.45, h: 0.34,
    fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const stackX = 0.78;
  const stackW = 2.65;
  const rows = [
    { y: 1.64, h: 0.62, label: '模型参数 W', fill: '#334155', textCol: '#FFFFFF', border: '#1E293B', factor: '模型规模、本卡负责的层数、数据精度' },
    { y: 2.30, h: 0.62, label: '参数梯度 dW', fill: '#475569', textCol: '#FFFFFF', border: '#334155', factor: '本卡参数规模、梯度精度及分片策略' },
    { y: 2.96, h: 0.68, label: '优化器状态', fill: '#64748B', textCol: '#FFFFFF', border: '#475569', factor: '优化器类型（Adam 矩状态）、精度、DP/ZeRO 分片' },
    { y: 3.74, h: 0.56, label: '算子临时空间', fill: '#E2E8F0', textCol: theme.colors.inkDark, border: theme.colors.border, factor: '算子实现、输入形状与临时工作区' },
    { y: 4.38, h: 1.02, label: '已保存的激活值\n▣  ▣  ▣  ▣', fill: theme.colors.activation, textCol: '#FFFFFF', border: theme.colors.gridLine, factor: '① 层数、Token 数、隐藏维度、微批大小\n② 同时驻留的任务数量（调度顺序决定）' },
    { y: 5.48, h: 0.44, label: '剩余可用空间', fill: '#FFFFFF', textCol: theme.colors.inkMuted, border: theme.colors.border, dash: 'dash', factor: '显存容量上限减去当前总占用' }
  ];

  rows.forEach((r, idx) => {
    s.addShape(pptx.ShapeType.rect, {
      x: stackX, y: r.y, w: stackW, h: r.h,
      fill: { color: toPptHex(r.fill) },
      line: { color: toPptHex(r.border), width: idx === 4 ? 1.5 : 1.0, ...(r.dash ? { dashType: r.dash } : {}) }
    });
    s.addText(r.label, {
      x: stackX + 0.08, y: r.y, w: stackW - 0.16, h: r.h, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: idx === 4 ? 14.5 : 14.5, bold: true, color: toPptHex(r.textCol), margin: 0
    });
    // 引线 + 影响因素说明
    const midY = r.y + r.h / 2;
    components.arrow(s, { x1: stackX + stackW + 0.06, y1: midY, x2: 3.82, y2: midY, color: idx === 4 ? theme.colors.activation : theme.colors.inkMuted, width: 1.2, endArrow: null });
    s.addText(r.factor, {
      x: 3.9, y: r.y - 0.02, w: 4.18, h: r.h + 0.04, valign: 'middle',
      fontFace: fontSans, fontSize: idx === 4 ? 14.5 : 13.5, bold: idx === 4, color: toPptHex(idx === 4 ? theme.colors.activation : theme.colors.ink), lineSpacingMultiple: 1.25, margin: 0
    });
  });

  // 静态显存分组括号标注
  s.addShape(pptx.ShapeType.line, { x: 3.47, y: 1.68, w: 0.02, h: 4.16, flipH: true, line: { color: toPptHex(theme.colors.accent), width: 1.6 } });
  s.addText('静态/长期占用口径（含混合精度主权重/缓冲）', {
    x: 0.78, y: 6.02, w: 7.3, h: 0.28,
    fontFace: fontSans, fontSize: 12.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.34, w: 7.3, h: 0.52,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.05
  });
  s.addText('已用显存 ≈ 静态占用（参数+梯度+优化器）+ 临时空间 + 激活数据  ≤  显存容量', {
    x: 0.78, y: 6.36, w: 7.18, h: 0.48, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 右半（图 B）：决定激活显存的两个核心因素（MEPipe 优化抓手）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.32, y: 1.22, w: 4.3914, h: 5.64,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.3 }, rectRadius: 0.08
  });
  s.addText('决定激活显存峰值的两个因素', {
    x: 8.52, y: 1.36, w: 3.84, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  // 因素 1：单任务激活大小
  s.addText('① 单个任务产生多少激活数据', {
    x: 8.52, y: 1.82, w: 3.84, h: 0.3,
    fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addText('完整微批', { x: 8.52, y: 2.2, w: 0.96, h: 0.38, valign: 'middle', fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 9.52, y: 2.22, w: 2.74, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.9 } });
  s.addText('1 个完整任务激活块', { x: 9.52, y: 2.22, w: 2.74, h: 0.34, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: 'FFFFFF', margin: 0 });

  s.addText('序列切片', { x: 8.52, y: 2.68, w: 0.96, h: 0.38, valign: 'middle', fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 9.52, y: 2.7, w: 1.3, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.9 } });
  s.addText('Slice 0', { x: 9.52, y: 2.7, w: 1.3, h: 0.34, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: 'FFFFFF', margin: 0 });
  s.addShape(pptx.ShapeType.rect, { x: 10.96, y: 2.7, w: 1.3, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.9 } });
  s.addText('Slice 1', { x: 10.96, y: 2.7, w: 1.3, h: 0.34, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 12.5, bold: true, color: 'FFFFFF', margin: 0 });
  s.addText('切片缩小单任务粒度（两片合计仍约原微批总量）', {
    x: 8.52, y: 3.12, w: 3.84, h: 0.32,
    fontFace: fontSans, fontSize: 12.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 因素 2：同时未释放的任务数
  s.addText('② 同时有多少任务尚未释放', {
    x: 8.52, y: 3.64, w: 3.84, h: 0.3,
    fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addText('较多驻留', { x: 8.52, y: 4.02, w: 0.96, h: 0.38, valign: 'middle', fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.highlight), margin: 0 });
  for (let i = 0; i < 6; i++) {
    s.addShape(pptx.ShapeType.rect, { x: 9.52 + i * 0.46, y: 4.04, w: 0.4, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.8 } });
  }
  s.addText('较少驻留', { x: 8.52, y: 4.5, w: 0.96, h: 0.38, valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  for (let i = 0; i < 3; i++) {
    s.addShape(pptx.ShapeType.rect, { x: 9.52 + i * 0.46, y: 4.52, w: 0.4, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.8 } });
  }
  s.addText('调度顺序决定峰值时刻未释放的任务数量', {
    x: 8.52, y: 4.94, w: 3.84, h: 0.32,
    fontFace: fontSans, fontSize: 12.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 底部乘积关系总结框
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.37, y: 5.4307, w: 4.27, h: 1.345,
    fill: { color: toPptHex(theme.colors.activationSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.0 }, rectRadius: 0.06
  });
  s.addText('激活显存 ≈ 单任务激活大小 × 同时驻留任务数', {
    x: 8.37, y: 5.5, w: 4.23, h: 0.44, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });
  s.addText('切分任务可减小前者，调整执行顺序可控制后者——这正是 MEPipe 降低峰值显存的两个方向。', {
    x: 8.4497, y: 5.96, w: 4.1033, h: 0.62, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkDark), lineSpacingMultiple: 1.28, margin: 0
  });

  s.addNotes(
    '【0:41–1:03｜B】这张图拆解单卡显存的构成与决定因素。左侧从上到下分别是参数、参数梯度、优化器状态、算子临时空间和已保存的激活值；前三类在论文显存模型中按静态/长期占用预算处理，主要由模型规模、精度和并行分片决定（备注：论文 §4.5 半精度+Adam+ZeRO 简化静态模型为 4m/p + 8m/(dp)，框架还可能保留 FP32 主权重）。右侧聚焦激活显存：它同时取决于单个任务的激活大小以及峰值时刻尚未释放的任务数量——切分任务能减小前者，调整执行顺序能控制后者。（注意：图示为容量构成示意，并非真实比例或物理地址分布。）'
  );
}

// ============================================================================
// BG-05：TP、CP、PP 的划分及通信（17s，前移至流水线并发之前，§2.1–2.2, Table 2）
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
    seconds: 17
  });

  const cols = [
    {
      x: 0.78, title: 'TP 张量并行', tag: '层内频繁集合通信', tagColor: theme.colors.highlight, highlight: false,
      splitDesc: '划分对象：单层中的参数和矩阵运算',
      commDesc: '跨卡传递：层内部分计算结果（如集合通信）'
    },
    {
      x: 4.82, title: 'CP 上下文并行', tag: '每 Attention 层交换 K/V', tagColor: theme.colors.highlight, highlight: false,
      splitDesc: '划分对象：同一样本的 Token 序列（同层参数复制）',
      commDesc: '跨卡传递：Attention 所需 K/V 与相关梯度'
    },
    {
      x: 8.86, title: 'PP 流水线并行', tag: '仅阶段边界点对点传输', tagColor: theme.colors.positive, highlight: true,
      splitDesc: '划分对象：模型的连续网络层（每卡负责一个 Stage）',
      commDesc: '跨卡传递：仅阶段边界的隐藏状态与隐藏状态梯度'
    }
  ];
  const colW = 3.7;
  const boxY = 1.24;
  const boxH = 4.54;

  cols.forEach((c, idx) => {
    s.addShape(pptx.ShapeType.roundRect, {
      x: idx === 2 ? 8.87 : c.x, y: boxY, w: colW, h: boxH,
      fill: { color: toPptHex(c.highlight ? '#F3F7FC' : theme.colors.bgSoft) },
      line: { color: toPptHex(c.highlight ? theme.colors.accent : theme.colors.border), width: c.highlight ? 1.8 : 1.0 },
      rectRadius: 0.08
    });
    s.addText(c.title, {
      x: idx === 1 ? 4.87 : c.x + 0.16, y: boxY + 0.12, w: idx === 1 ? 1.61 : 2.0, h: 0.34,
      fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
    });
    s.addText(c.tag, {
      x: idx === 1 ? 6.478 : c.x + 1.55, y: boxY + 0.14, w: 2.02, h: 0.3, align: 'right',
      fontFace: fontSans, fontSize: 13, bold: true, color: toPptHex(c.tagColor), margin: 0
    });

    // 卡片下方直接给出精简“划分什么 / 传递什么”，不再画重复大表
    s.addShape(pptx.ShapeType.line, {
      x: c.x + 0.18, y: 4.18, w: colW - 0.36, h: 0,
      line: { color: toPptHex(theme.colors.borderSubtle), width: 0.9 }
    });
    s.addText(`${c.splitDesc}\n${c.commDesc}`, {
      x: idx === 1 ? 4.87 : c.x + 0.18, y: 4.3, w: idx === 1 ? 3.5662 : colW - 0.36, h: 1.32,
      fontFace: fontSans, fontSize: 14.5, color: toPptHex(theme.colors.inkDark), lineSpacingMultiple: 1.42, valign: 'top', margin: 0
    });
  });

  // Col 1: TP（标为“示例集合通信”）
  const tpX = cols[0].x;
  components.diagramBox(s, { x: tpX + 0.18, y: 1.84, w: 1.46, h: 0.74, title: 'GPU 0', subtitle: 'Layer 0 权重 W_{0}', fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: tpX + 2.06, y: 1.84, w: 1.46, h: 0.74, title: 'GPU 1', subtitle: 'Layer 0 权重 W_{1}', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: tpX + 1.66, y1: 2.21, x2: tpX + 2.04, y2: 2.21, color: theme.colors.highlight, width: 1.8, beginArrow: 'triangle', endArrow: 'triangle' });
  s.addText('示例集合通信', { x: tpX + 1.24, y: 2.66, w: 1.22, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });
  components.diagramBox(s, { x: tpX + 0.18, y: 3.04, w: 1.46, h: 0.74, title: 'GPU 0', subtitle: 'Layer 1 权重 W_{0}', fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: tpX + 2.06, y: 3.04, w: 1.46, h: 0.74, title: 'GPU 1', subtitle: 'Layer 1 权重 W_{1}', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: tpX + 1.66, y1: 3.41, x2: tpX + 2.04, y2: 3.41, color: theme.colors.highlight, width: 1.8, beginArrow: 'triangle', endArrow: 'triangle' });

  // Col 2: CP（用紫色 K/V 小框表示跨卡交换数据）
  const cpX = cols[1].x;
  components.diagramBox(s, { x: cpX + 0.18, y: 1.84, w: 1.44, h: 0.74, title: 'GPU 0 (L0)', subtitle: '前半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 13.5, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 2.08, y: 1.84, w: 1.44, h: 0.74, title: 'GPU 1 (L0)', subtitle: '后半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 13.5, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 1.65, y: 2.03, w: 0.4, h: 0.34, title: 'K/V', fill: theme.colors.activation, border: theme.colors.gridLine, titleColor: '#FFFFFF', titleSize: 10.5, radius: 0.04 });
  s.addText('每层跨卡交换 K/V 与梯度', { x: cpX + 0.75, y: 2.66, w: 2.2, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });
  components.diagramBox(s, { x: cpX + 0.18, y: 3.04, w: 1.44, h: 0.74, title: 'GPU 0 (L1)', subtitle: '前半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 13.5, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 2.08, y: 3.04, w: 1.44, h: 0.74, title: 'GPU 1 (L1)', subtitle: '后半 Token 段', fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 13.5, subtitleSize: 11.5 });
  components.diagramBox(s, { x: cpX + 1.65, y: 3.23, w: 0.4, h: 0.34, title: 'K/V', fill: theme.colors.activation, border: theme.colors.gridLine, titleColor: '#FFFFFF', titleSize: 10.5, radius: 0.04 });

  // Col 3: PP（两条箭头清晰标明“隐藏状态”与“隐藏状态梯度”）
  const ppX = cols[2].x;
  components.diagramBox(s, { x: ppX + 0.18, y: 1.98, w: 1.24, h: 1.72, title: 'GPU 0', subtitle: 'Stage 0\nLayer 0–1', fill: theme.colors.forwardRamp[1], border: theme.colors.accent, titleSize: 14.5, subtitleSize: 12 });
  components.diagramBox(s, { x: 11.2123, y: 1.98, w: 1.24, h: 1.72, textX: ppX + 2.28 + 0.08, textW: 1.24 - 0.16, title: 'GPU 1', subtitle: 'Stage 1\nLayer 2–3', fill: theme.colors.forwardRamp[2], border: theme.colors.accent, titleColor: '#FFFFFF', subtitleColor: '#E2E8F0', titleSize: 14.5, subtitleSize: 12 });
  components.arrow(s, { x1: ppX + 1.46, y1: 2.52, x2: ppX + 2.24, y2: 2.52, color: theme.colors.forward, width: 2.0 });
  components.arrow(s, { x1: ppX + 2.24, y1: 3.18, x2: ppX + 1.46, y2: 3.18, color: theme.colors.backward, width: 2.0 });
  s.addText('隐藏状态', { x: ppX + 1.42, y: 2.22, w: 0.86, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('隐藏状态梯度', { x: 10.2638, y: 3.28, w: 0.98, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });

  // 底部简洁结论 + 实际组合 DP/ZeRO 提示
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.98, w: 11.77, h: 1.08,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('结论：', { bold: true, fontSize: 16.5, color: theme.colors.accent }),
      components.sans('PP 将连续网络层分配给不同 GPU（Stage），仅在阶段边界传递隐藏状态与梯度，避免 TP/CP 频繁的层内跨卡通信，更适合低带宽集群。\n', { fontSize: 16, color: theme.colors.inkDark }),
      components.sans('注：实际多卡集群常同时组合数据并行（DP）与 ZeRO 分摊样本与优化器状态；此处聚焦模型并行路径的通信差异。', { fontSize: 13.5, color: theme.colors.inkMuted })
    ],
    { x: 0.98, y: 6.04, w: 11.37, h: 0.98, lineSpacingMultiple: 1.3, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【1:03–1:20｜B】单卡放不下大模型就需要多卡并行。看三种模型并行切分：TP 切分单层矩阵，层内需要频繁集合通信；CP 把同一样本的 Token 序列分到不同卡，每个 Attention 层都要跨卡交换 K/V 和梯度（K/V 来源下一章展开）；PP 把连续网络层按 Stage 分到不同 GPU，只在阶段边界点对点传递隐藏状态与隐藏状态梯度，更适合低带宽的 4090 集群。实际训练还会组合 DP 和 ZeRO 分摊样本和优化器状态。'
  );
}

// ============================================================================
// BG-06：流水线并发与激活值累积（16s，后移至 BG-05 之后，§2.1, Fig. 2）
// ============================================================================
function addActivationLifecycleSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'background-activation-lifecycle',
    layout: 'content',
    badge: SEC_BADGE,
    title: '流水线并行中的并发执行与激活值累积',
    source: '§2.1 · Fig. 2（教学示意）',
    seconds: 16
  });

  // 上半图：单微批（标出 F 完成、对应 B 完成，明确紫条表示未释放而非持续计算）
  s.addText('（1）单微批执行：大量时段因依赖空闲（Bubble），Stage 0 激活数据须保留到最后才释放', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const gx = 2.02;
  const gw = 7.4;
  const slots1 = 8;
  const sw1 = gw / slots1;
  const rh1 = 0.48;
  const gy1 = 1.64;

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
    const fSlot = st;
    const bSlot = 7 - st;
    if (bSlot > fSlot + 1) {
      const barX = gx + (fSlot + 1) * sw1;
      const barW = (bSlot - fSlot - 1) * sw1;
      s.addShape(pptx.ShapeType.rect, {
        x: barX + 0.04, y: ry + 0.14, w: barW - 0.08, h: 0.2,
        fill: { color: toPptHex(st === 0 ? theme.colors.activation : '#C9BEEB') }, line: { type: 'none' }
      });
      if (st === 0) {
        s.addText('激活尚未释放（非 GPU 持续计算）', {
          x: barX + 0.04, y: ry + 0.12, w: barW - 0.08, h: 0.24, align: 'center', valign: 'middle',
          fontFace: fontSans, fontSize: 12, bold: true, color: 'FFFFFF', margin: 0
        });
      }
    }
    s.addShape(pptx.ShapeType.rect, {
      x: gx + fSlot * sw1, y: ry, w: sw1, h: rh1,
      fill: { color: toPptHex(theme.colors.forward) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText('F0', { x: gx + fSlot * sw1, y: ry, w: sw1, h: rh1, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: 'FFFFFF', margin: 0 });
    s.addShape(pptx.ShapeType.rect, {
      x: gx + bSlot * sw1, y: ry, w: sw1, h: rh1,
      fill: { color: toPptHex(theme.colors.backward) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText('B0', { x: gx + bSlot * sw1, y: ry, w: sw1, h: rh1, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  }
  // 标注 F 完成与 B 完成关键节点
  s.addText('↑ F0 完成保留', { x: gx + 0.65, y: 3.58, w: 1.3, h: 0.22, fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('↑ B0 完成释放', { x: gx + 6.22, y: 3.58, w: 1.3, h: 0.22, fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });

  // 右侧唯一术语说明框（删除重复相近结论框）
  components.callout(s, {
    x: 9.64, y: 1.64, w: 2.91, h: 4.38,
    titleX: 9.84, titleY: 1.78, titleW: 2.52,
    bodyX: 9.84, bodyY: 2.28, bodyW: 2.52, bodyH: 3.58,
    title: '核心概念与权衡',
    accent: theme.colors.accent,
    body: [
      components.sans('• 气泡（Bubble）：', { bold: true, fontSize: 14.5, color: theme.colors.inkDark }),
      components.sans('GPU 因任务依赖等原因无可执行流水线计算而空闲。', { fontSize: 14, color: theme.colors.ink, breakLine: true }),
      components.sans('• Micro-batch：', { bold: true, fontSize: 14.5, color: theme.colors.inkDark }),
      components.sans('训练批次的子集；教学案例中每微批含 1 个样本。', { fontSize: 14, color: theme.colors.ink, breakLine: true }),
      components.sans('• 紫色条含义：', { bold: true, fontSize: 14.5, color: theme.colors.activation }),
      components.sans('仅表示对应激活数据尚未释放，不表示 GPU 在此期间持续运算。', { fontSize: 14, color: theme.colors.ink })
    ]
  });

  // 下半图：两微批重叠执行（清晰标出两份数据同时重叠）
  s.addText('（2）多微批并发执行：减少气泡、提高利用率，但 Stage 0 同时重叠驻留多份激活', {
    x: 0.78, y: 3.86, w: 8.65, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const gy2 = 4.26;
  const slots2 = 10;
  const sw2 = gw / slots2;
  const rh2 = 0.44;
  const multiTasks = [
    { st: 0, t: 0, kind: 'F', m: 0 }, { st: 1, t: 1, kind: 'F', m: 0 }, { st: 2, t: 2, kind: 'F', m: 0 }, { st: 3, t: 3, kind: 'F', m: 0 },
    { st: 3, t: 5, kind: 'B', m: 0 }, { st: 2, t: 6, kind: 'B', m: 0 }, { st: 1, t: 7, kind: 'B', m: 0 }, { st: 0, t: 8, kind: 'B', m: 0 },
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
  s.addShape(pptx.ShapeType.rect, {
    x: gx + 2 * sw2 + 0.04, y: gy2 + 0.08, w: 6 * sw2 - 0.08, h: rh2 - 0.16,
    fill: { color: toPptHex(theme.colors.activation) }, line: { type: 'none' }
  });
  s.addText('两份激活重叠驻留（m0 + m1）', {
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

  s.addText('核心矛盾：并发微批填充气泡、提高利用率，但也使多个前向任务的激活值同时驻留显存。', {
    x: 0.78, y: 6.26, w: 11.77, h: 0.44, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 18.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【1:20–1:36｜B】现在看 PP 在多张 GPU 上执行时的资源问题。上方单微批示意中，Stage 0 在 F0 完成后就必须保存激活，直到反向 B0 传回才能释放——紫条表示数据尚未释放，而不是 GPU 一直在算，中间大片空白是因依赖造成的气泡。下方加入第二个微批并发执行，利用率提高了，但 Stage 0 同时重叠驻留了两份激活。'
  );
}

// ============================================================================
// BG-07：1F1B 与 TeraPipe 的不足（22s，§2.1, Fig. 2–3）
// ============================================================================
function addExistingSchedulesSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'background-schedules',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: '1F1B 与 TeraPipe 的不足',
    source: '§2.1 · Fig. 2–3（统一教学示意：p=4, n=4，每微批 1 样本）',
    seconds: 22
  });

  const media = ctx.media('bg-existing-schedules');
  components.video(s, media, {
    x: 0.78, y: 1.16, w: 11.77, h: 4.56, border: false
  });

  // 精简对比结论（按 v2 方案：突出等总量面积可比性与核心不足）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.78, w: 11.77, h: 0.56,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.05
  });
  s.addText('1F1B 的任务仍较大（4 个完整微批）；TeraPipe 沿序列切为 2 片缩小了任务，却保留了所有前向结果（全部 8 片，总驻留仍约 4 个微批）。', {
    x: 0.96, y: 5.8, w: 11.4, h: 0.52, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addText('能否将 1F1B 的前反向交错与 TeraPipe 的序列切片结合，提前释放激活值？', {
    x: 0.78, y: 6.44, w: 11.77, h: 0.44, align: 'center', valign: 'middle',
    fontFace: fontSerif, fontSize: 22, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【1:36–1:58｜B 讲解并交接 A（点击播放 bg-existing-schedules，9.0s）】看统一教学配置（4 阶段、4 微批）下两种已有调度，右侧紫色条按等总量长度绘制（2 个切片合计约 1 个完整微批）：1F1B 虽交错前反向，但单任务仍是完整微批，Stage 0 首次反向前需保存 4 个完整微批；TeraPipe 沿序列切为 2 片缩小了任务粒度，但先跑完所有前向才反向，结果保留了全部 8 个切片。一种任务仍较大，另一种保留了全部前向结果。MEPipe 的第一项优化正是结合两者，下面请队友从 Attention 计算出发介绍 SVPP。'
  );
}
