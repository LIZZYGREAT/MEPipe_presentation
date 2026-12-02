import { toPptHex } from '../../theme/tokens.mjs';

/**
 * 问题背景与已有方法（成员 C，汇报者 B，7 页极简大字版，总预算 80s）
 * 页面序列：封面、目录、章节过渡、硬件瓶颈、并行策略、激活值时间线、已有调度动画与设问。
 * 字体规范：严禁同段/同句黑宋混排；常规内容全用无衬线黑体，仅在封面主标题、章节过渡大标题与核心设问整块克制使用宋体。
 */
export async function addBackgroundSlides(ctx) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  // =========================================================================
  // P1：封面页（5s）— 论文出处 + 全宋体主标题 + 第 67 组与 6 个姓名空位
  // =========================================================================
  const s1 = ctx.addSlide({
    id: 'background-cover',
    layout: 'cover',
    seconds: 5
  });

  s1.addText('EuroSys 2025  ·  清华大学 & 智谱 AI', {
    x: 1.05,
    y: 1.25,
    w: 11.2,
    h: 0.42,
    fontFace: fontSans,
    fontSize: 19,
    bold: true,
    color: toPptHex(theme.colors.inkMuted),
    isTextBox: true,
    margin: 0
  });

  // 论文主标题整块统一使用宋体（绝不穿插黑体）
  s1.addText('MEPipe：面向低成本加速器的\n低显存切片级流水线大模型训练', {
    x: 1.05,
    y: 1.9,
    w: 11.3,
    h: 2.15,
    fontFace: fontSerif,
    fontSize: 46,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    lineSpacingMultiple: 1.24,
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  // 组名与 6 个成员姓名填写空位（纯黑体，2 行 × 3 列整齐留白）
  s1.addText('第 67 组', {
    x: 1.05,
    y: 4.55,
    w: 3.0,
    h: 0.48,
    fontFace: fontSans,
    fontSize: 23,
    bold: true,
    color: toPptHex(theme.colors.accent),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  const memberCols = 3;
  const slotW = 2.65;
  const slotGapX = 0.65;
  for (let i = 0; i < 6; i++) {
    const col = i % memberCols;
    const row = Math.floor(i / memberCols);
    const mx = 1.05 + col * (slotW + slotGapX);
    const my = 5.26 + row * 0.78;

    s1.addText(`成员 ${i + 1}`, {
      x: mx,
      y: my,
      w: slotW,
      h: 0.44,
      fontFace: fontSans,
      fontSize: 20,
      color: toPptHex(theme.colors.inkMuted),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });
    s1.addShape(pptx.ShapeType.line, {
      x: mx,
      y: my + 0.48,
      w: slotW,
      h: 0,
      line: { color: toPptHex(theme.colors.border), width: 0.9 }
    });
  }

  s1.addNotes(
    '【0:00–0:05 开场】大家好，我们是第 67 组，今天汇报 EuroSys 2025 论文 MEPipe，探讨如何在低成本加速器上实现低显存、高效率的大模型训练。'
  );

  // =========================================================================
  // P2：目录页（4s）— 严格对应 docs/plan.md 四大板块，纯黑体大字
  // =========================================================================
  const s2 = ctx.addSlide({
    id: 'background-toc',
    layout: 'content',
    title: '目录',
    seconds: 4
  });

  const tocItems = [
    { num: '01', name: '问题背景与已有方法', desc: '硬件双瓶颈 · 激活值驻留 · 已有调度困境' },
    { num: '02', name: 'SVPP 核心调度', desc: '序列切片交错调度 · 显存约束与变体选择' },
    { num: '03', name: '细粒度权重梯度计算', desc: '独立 GEMM 拆分 · 动态队列填充空闲气泡' },
    { num: '04', name: '实验结果分析与总结', desc: '显存降低 · 最高 1.68× 加速 · 2.5× 性价比' }
  ];

  tocItems.forEach((item, idx) => {
    const ry = 1.62 + idx * 1.24;
    if (idx > 0) {
      s2.addShape(pptx.ShapeType.line, {
        x: 0.78,
        y: ry - 0.14,
        w: 11.77,
        h: 0,
        line: { color: toPptHex(theme.colors.borderSubtle), width: 0.85 }
      });
    }

    s2.addText(item.num, {
      x: 0.78,
      y: ry,
      w: 1.15,
      h: 0.88,
      fontFace: fontSans,
      fontSize: 34,
      bold: true,
      color: toPptHex(theme.colors.accent),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    s2.addText(item.name, {
      x: 2.08,
      y: ry,
      w: 4.5,
      h: 0.88,
      fontFace: fontSans,
      fontSize: 27,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    s2.addText(item.desc, {
      x: 6.75,
      y: ry,
      w: 5.8,
      h: 0.88,
      align: 'right',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 19,
      color: toPptHex(theme.colors.inkMuted),
      isTextBox: true,
      margin: 0
    });
  });

  s2.addNotes(
    '【0:05–0:09 目录】汇报分为四个部分：先看低成本 GPU 的硬件瓶颈与已有调度的不足，再深入 SVPP 与细粒度权重梯度两项核心机制，最后用实验结果验证收益。'
  );

  // =========================================================================
  // P3：第一部分章节过渡页（2s）— 调用公共 sectionDivider 组件
  // =========================================================================
  const s3 = ctx.addSlide({
    id: 'background-divider',
    layout: 'divider',
    seconds: 2
  });

  components.sectionDivider(s3, {
    number: '01',
    title: '问题背景与已有方法',
    subtitle: '硬件约束  ·  流水线并行  ·  已有调度瓶颈'
  });

  s3.addNotes('【0:09–0:11 过渡】首先进入第一部分：问题背景与已有方法。');

  // =========================================================================
  // P4：研究动机——RTX 4090 的高性价比与两道硬件墙（17s，全页纯黑体）
  // =========================================================================
  const s4 = ctx.addSlide({
    id: 'background-hardware',
    layout: 'comparison',
    titleRuns: [
      sans('RTX 4090 算力追平 A100，但受困于', { color: theme.colors.inkDark, bold: true }),
      sans('显存与带宽', { color: theme.colors.highlight, bold: true })
    ],
    source: 'Table 9 · §1',
    seconds: 17
  });

  // 左：NVIDIA A100 实物图
  s4.addImage({
    path: ctx.asset('assets/nvidia-a100.png'),
    x: 1.25,
    y: 1.32,
    w: 4.5,
    h: 2.1
  });
  s4.addText(
    [
      sans('NVIDIA A100', { color: theme.colors.inkDark, bold: true, fontSize: 24 }),
      sans('   $150k / 8卡服务器', { color: theme.colors.inkMuted, fontSize: 19 })
    ],
    {
      x: 0.95,
      y: 3.5,
      w: 5.1,
      h: 0.44,
      align: 'center',
      valign: 'middle',
      isTextBox: true,
      margin: 0
    }
  );

  // 右：NVIDIA RTX 4090 实物图
  s4.addImage({
    path: ctx.asset('assets/rtx-4090.png'),
    x: 7.48,
    y: 1.32,
    w: 4.5,
    h: 2.1
  });
  s4.addText(
    [
      sans('RTX 4090   ', { color: theme.colors.inkDark, bold: true, fontSize: 24 }),
      sans('1/5 成本', { color: theme.colors.positive, bold: true, fontSize: 24 }),
      sans(' ($30k / 8卡)', { color: theme.colors.inkMuted, fontSize: 19 })
    ],
    {
      x: 7.1,
      y: 3.5,
      w: 5.25,
      h: 0.44,
      align: 'center',
      valign: 'middle',
      isTextBox: true,
      margin: 0
    }
  );

  // 下半部：3 行超大字号指标对撞（全纯黑体，靠字号与颜色区分）
  const hwRows = [
    {
      metric: 'FP16 算力',
      a100: '312 TFLOPS',
      rtx: '330 TFLOPS',
      rtxSize: 28,
      rtxColor: theme.colors.inkDark,
      note: '算力持平',
      noteColor: theme.colors.positive
    },
    {
      metric: '单卡显存',
      a100: '80 GB',
      rtx: '24 GB',
      rtxSize: 32,
      rtxColor: theme.colors.highlight,
      note: '仅 30% · 显存墙',
      noteColor: theme.colors.highlight
    },
    {
      metric: '卡间带宽',
      a100: '600 GB/s',
      rtx: '64 GB/s',
      rtxSize: 32,
      rtxColor: theme.colors.highlight,
      note: '差近 10 倍 · 通信墙',
      noteColor: theme.colors.highlight
    }
  ];

  hwRows.forEach((row, idx) => {
    const ry = 4.24 + idx * 0.84;
    s4.addShape(pptx.ShapeType.line, {
      x: 0.95,
      y: ry,
      w: 11.43,
      h: 0,
      line: { color: toPptHex(theme.colors.borderSubtle), width: 0.85 }
    });

    s4.addText(row.metric, {
      x: 0.95,
      y: ry + 0.14,
      w: 2.1,
      h: 0.56,
      fontFace: fontSans,
      fontSize: 22,
      color: toPptHex(theme.colors.inkMuted),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    s4.addText(row.a100, {
      x: 3.1,
      y: ry + 0.12,
      w: 2.75,
      h: 0.6,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 26,
      color: toPptHex(theme.colors.inkMuted),
      isTextBox: true,
      margin: 0
    });

    s4.addText(row.rtx, {
      x: 6.55,
      y: ry + 0.08,
      w: 2.8,
      h: 0.66,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: row.rtxSize,
      bold: true,
      color: toPptHex(row.rtxColor),
      isTextBox: true,
      margin: 0
    });

    s4.addText(row.note, {
      x: 9.4,
      y: ry + 0.14,
      w: 2.98,
      h: 0.56,
      align: 'right',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 22,
      bold: true,
      color: toPptHex(row.noteColor),
      isTextBox: true,
      margin: 0
    });
  });

  s4.addNotes(
    '【0:11–0:28 研究动机】按论文采购口径，8 卡 RTX 4090 服务器价格仅为 A100 的五分之一，FP16 算力相当；但显存只有 24GB，PCIe 带宽只有 64GB/s、差了近十倍。因此并行方案必须同时省通信、省显存。'
  );

  // =========================================================================
  // P5：并行策略与激活值驻留（11s）
  // =========================================================================
  const s5 = ctx.addSlide({
    id: 'background-pp-memory',
    layout: 'split',
    titleRuns: [
      sans('低带宽只能选', { color: theme.colors.inkDark, bold: true }),
      sans('流水线并行', { color: theme.colors.accent, bold: true }),
      sans('，但', { color: theme.colors.inkDark, bold: true }),
      sans('激活值必须驻留', { color: theme.colors.activation, bold: true })
    ],
    source: 'Table 2 · §2.1–2.2',
    seconds: 11
  });

  // 左栏：极简大字并行策略表（Table 2 核心提炼，全纯黑体）
  s5.addText('并行策略通信与显存切分', {
    x: 0.78,
    y: 1.48,
    w: 5.1,
    h: 0.42,
    fontFace: fontSans,
    fontSize: 22,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  components.table(s5, {
    x: 0.78,
    y: 2.08,
    w: 5.15,
    colW: [1.75, 1.35, 1.02, 1.03],
    rowH: 0.82,
    fontSize: 20,
    headers: ['策略', '通信量', '切参数', '切激活'],
    rows: [
      [
        'TP 张量',
        { text: '+++++', options: { fontFace: fontSans, bold: true, color: toPptHex(theme.colors.highlight) } },
        '✓',
        '✓'
      ],
      [
        'CP 上下文',
        { text: '++++', options: { fontFace: fontSans, bold: true, color: toPptHex(theme.colors.highlight) } },
        '✗',
        '✓'
      ],
      [
        {
          text: 'PP 流水线',
          options: { fontFace: fontSans, bold: true, color: toPptHex(theme.colors.accent), fill: { color: toPptHex(theme.colors.surfaceMuted) } }
        },
        {
          text: '+',
          options: { fontFace: fontSans, bold: true, fontSize: 24, color: toPptHex(theme.colors.positive), fill: { color: toPptHex(theme.colors.surfaceMuted) } }
        },
        { text: '✓', options: { fill: { color: toPptHex(theme.colors.surfaceMuted) } } },
        {
          text: '✗',
          options: { fontFace: fontSans, bold: true, fontSize: 22, color: toPptHex(theme.colors.highlight), fill: { color: toPptHex(theme.colors.surfaceMuted) } }
        }
      ]
    ]
  });

  s5.addText(
    [
      sans('TP / CP 每层高频同步，受阻于低带宽\n', { color: theme.colors.inkMuted, fontSize: 19.5 }),
      sans('PP 仅在阶段边界传输', { color: theme.colors.accent, bold: true, fontSize: 21 }),
      sans('，但不切激活值', { color: theme.colors.ink, fontSize: 20.5 })
    ],
    {
      x: 0.78,
      y: 5.56,
      w: 5.4,
      h: 0.96,
      lineSpacingMultiple: 1.38,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );

  addPipelineLifecycle(ctx, s5);

  s5.addNotes(
    '【0:28–0:39 为什么选 PP】看左侧 Table 2：TP 和 CP 每层都要跨卡同步，PP 只在阶段边界交换数据。沿着右图看，前向逐级推进，反向再从最后一个阶段逐级传回。'
  );

  // =========================================================================
  // P6：在原表格区域展开激活值时间线（8s）
  // =========================================================================
  const s6 = ctx.addSlide({
    id: 'background-activation-timeline',
    layout: 'split',
    title: 'Stage 0 最早产生激活值，最晚释放',
    source: '§2.1–2.2（单样本示意）',
    seconds: 8
  });
  addActivationTimeline(ctx, s6);
  addPipelineLifecycle(ctx, s6);
  s6.addNotes(
    '【0:39–0:47 激活值驻留】紫线从本阶段前向产生激活值开始，直到本阶段反向用完才结束。Stage 0 最早做前向，最后做反向。横轴只表示执行顺序，下一页看多个微批的调度怎样影响累积驻留。'
  );

  // =========================================================================
  // P7：已有调度的死结与破局设问（33s，内嵌纯黑体动画 + 底部整句纯宋体设问）
  // =========================================================================
  const s7 = ctx.addSlide({
    id: 'background-schedules',
    layout: 'diagram',
    titleRuns: [
      sans('微批交错', { color: theme.colors.inkDark, bold: true }),
      sans('粒度太粗', { color: theme.colors.highlight, bold: true }),
      sans('，序列切分又', { color: theme.colors.inkDark, bold: true }),
      sans('积压全部样本', { color: theme.colors.highlight, bold: true })
    ],
    source: 'Fig. 2–3 · §2.1 & §3',
    seconds: 33
  });

  const media = ctx.media('bg-existing-schedules');
  components.video(s7, media, {
    x: 0.78,
    y: 1.18,
    w: 11.77,
    h: 5.0,
    border: false
  });

  // 底部独立成行的核心设问：整句统一使用宋体（不加黑体前缀）
  s7.addText('能否在细粒度 Slice 上交错前反向，让首次反向更早启动？', {
    x: 0.78,
    y: 6.32,
    w: 11.77,
    h: 0.52,
    align: 'center',
    valign: 'middle',
    fontFace: fontSerif,
    fontSize: 26,
    bold: true,
    color: toPptHex(theme.colors.accent),
    isTextBox: true,
    margin: 0
  });

  s7.addNotes(
    '【0:47–1:20 已有调度不足与交接（点击播放动画）】为减少气泡，1F1B 交错前反向，但单块微批太大，Stage 0 在首次反向前仍要攒满 p 个完整微批（1.0A）；TeraPipe 把样本切成细粒度 Slice 0 和 1，单块减半，但它先完成全部前向才反向，反而积压了全部 8 个切片（4/3 A）。那么，能否在细粒度 Slice 上交错前反向，让首次反向更早启动？下面请队友介绍核心算法 SVPP。'
  );
}

function addActivationTimeline(ctx, slide) {
  const { pptx, theme } = ctx;
  const textStyle = {
    fontFace: theme.fonts.sans,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  };
  const muted = toPptHex(theme.colors.inkMuted);
  const activation = toPptHex(theme.colors.activation);
  const guide = toPptHex(theme.colors.borderSubtle);
  const firstEventX = 1.99;
  const eventStep = 0.49;
  const axisY = 2.65;
  const lastRowY = 4.9;
  const marker = 0.15;
  const events = ['F0', 'F1', 'F2', 'F3', 'B3', 'B2', 'B1', 'B0'];

  slide.addText('各 Stage 的激活值驻留时间', {
    ...textStyle, x: 0.78, y: 1.48, w: 5.15, h: 0.42, fontSize: 22, bold: true
  });
  slide.addText('时间', {
    ...textStyle, x: 5.37, y: 2.02, w: 0.54, h: 0.28, fontSize: 14.5, color: muted, align: 'right'
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 1.81, y: axisY, w: 4.1, h: 0,
    line: { color: muted, width: 1.15, endArrowType: 'triangle' }
  });

  events.forEach((event, index) => {
    const x = firstEventX + index * eventStep;
    slide.addText(event, {
      ...textStyle, x: x - 0.21, y: 2.29, w: 0.42, h: 0.28,
      fontSize: 14.5, align: 'center', bold: true
    });
    slide.addShape(pptx.ShapeType.line, {
      x, y: axisY + 0.04, w: 0, h: lastRowY + 0.19 - axisY,
      line: { color: guide, width: 0.8, dashType: 'dash' }
    });
  });

  for (let stage = 0; stage < 4; stage++) {
    const y = lastRowY - (3 - stage) * 0.59;
    const start = firstEventX + stage * eventStep;
    const end = firstEventX + (events.length - 1 - stage) * eventStep;
    slide.addText(`Stage ${stage}`, {
      ...textStyle, x: 0.78, y: y - 0.16, w: 0.99, h: 0.32,
      fontSize: 16, valign: 'middle', bold: stage === 0
    });
    slide.addShape(pptx.ShapeType.line, {
      x: start, y, w: end - start, h: 0,
      line: { color: activation, width: stage === 0 ? 5 : 3 }
    });
    for (const [x, fill] of [[start, activation], [end, 'FFFFFF']]) {
      slide.addShape(pptx.ShapeType.ellipse, {
        x: x - marker / 2, y: y - marker / 2, w: marker, h: marker,
        fill: { color: fill }, line: { color: activation, width: 1.25 }
      });
    }
  }

  slide.addText('实心点：前向产生　空心点：反向用完后释放', {
    ...textStyle, x: 0.78, y: 5.56, w: 5.15, h: 0.34, fontSize: 16, color: muted
  });
  slide.addText('紫线表示激活值保留在显存中', {
    ...textStyle, x: 0.78, y: 6.02, w: 5.15, h: 0.38, fontSize: 19.5, bold: true
  });
}

function addPipelineLifecycle(ctx, slide) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;

  // 右栏：Stage 0..3 前向/反向回路与激活值驻留生命周期图（全纯黑体）
  slide.addText('单样本在流水线中的激活值生命周期', {
    x: 6.42,
    y: 1.48,
    w: 6.1,
    h: 0.42,
    fontFace: fontSans,
    fontSize: 22,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  const stStartX = 6.42;
  const stW = 1.28;
  const stGap = 0.34;

  for (let i = 0; i < 4; i++) {
    const sx = stStartX + i * (stW + stGap);

    slide.addText(`Stage ${i}`, {
      x: sx,
      y: 2.08,
      w: stW,
      h: 0.36,
      align: 'center',
      fontFace: fontSans,
      fontSize: 18,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: sx,
      y: 2.52,
      w: stW,
      h: 0.62,
      fill: { color: toPptHex(theme.colors.forward) },
      line: { color: toPptHex(theme.colors.gridLine), width: 1 }
    });
    slide.addText('前向 F', {
      x: sx,
      y: 2.52,
      w: stW,
      h: 0.62,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 18,
      bold: true,
      color: 'FFFFFF',
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.line, {
      x: sx + stW / 2,
      y: 3.16,
      w: 0,
      h: 1.32,
      line: { color: toPptHex(theme.colors.activation), width: 1.4, dashType: 'dash' }
    });

    const isStage0 = i === 0;
    slide.addShape(pptx.ShapeType.roundRect, {
      x: sx + 0.06,
      y: 3.54,
      w: stW - 0.12,
      h: 0.54,
      fill: { color: toPptHex(isStage0 ? theme.colors.activation : theme.colors.activationSoft) },
      line: { color: toPptHex(theme.colors.activation), width: 1.1 },
      rectRadius: 0.08
    });
    slide.addText(isStage0 ? '驻留最久' : '驻留激活', {
      x: sx + 0.06,
      y: 3.54,
      w: stW - 0.12,
      h: 0.54,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 15.5,
      bold: true,
      color: isStage0 ? 'FFFFFF' : toPptHex(theme.colors.inkDark),
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: sx,
      y: 4.5,
      w: stW,
      h: 0.62,
      fill: { color: toPptHex(theme.colors.backward) },
      line: { color: toPptHex(theme.colors.gridLine), width: 1 }
    });
    slide.addText('反向 B', {
      x: sx,
      y: 4.5,
      w: stW,
      h: 0.62,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 18,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      isTextBox: true,
      margin: 0
    });

    if (i < 3) {
      const ax = sx + stW + 0.04;
      const aw = stGap - 0.08;
      slide.addShape(pptx.ShapeType.line, {
        x: ax,
        y: 2.83,
        w: aw,
        h: 0,
        line: { color: toPptHex(theme.colors.gridLine), width: 1.6, endArrowType: 'triangle' }
      });
      slide.addShape(pptx.ShapeType.line, {
        x: ax,
        y: 4.81,
        w: aw,
        h: 0,
        line: { color: toPptHex(theme.colors.gridLine), width: 1.6, beginArrowType: 'triangle' }
      });
    }
  }

  const loopX = stStartX + 3 * (stW + stGap) + stW + 0.14;
  slide.addShape(pptx.ShapeType.line, {
    x: loopX - 0.14,
    y: 2.83,
    w: 0.14,
    h: 0,
    line: { color: toPptHex(theme.colors.gridLine), width: 1.5 }
  });
  slide.addShape(pptx.ShapeType.line, {
    x: loopX,
    y: 2.83,
    w: 0,
    h: 1.98,
    line: { color: toPptHex(theme.colors.gridLine), width: 1.5 }
  });
  slide.addShape(pptx.ShapeType.line, {
    x: loopX - 0.14,
    y: 4.81,
    w: 0.14,
    h: 0,
    line: { color: toPptHex(theme.colors.gridLine), width: 1.5, beginArrowType: 'triangle' }
  });

  slide.addText(
    [
      sans('前向产生的激活值必须全程保留\n', { color: theme.colors.inkMuted, fontSize: 19.5 }),
      sans('直至反向传回才能释放', { color: theme.colors.activation, bold: true, fontSize: 21 }),
      sans(' · Stage 0 最久', { color: theme.colors.ink, fontSize: 20.5 })
    ],
    {
      x: 6.42,
      y: 5.56,
      w: 6.12,
      h: 0.96,
      lineSpacingMultiple: 1.38,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );
}
