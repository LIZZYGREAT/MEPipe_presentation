import { toPptHex } from '../../theme/tokens.mjs';

const SEC_BADGE = '04  实验验证与总结';

/**
 * 板块 04：实验验证与总结（汇报者 B，4 页静态页共 62s，不依赖视频）
 * EV-01 显存优化的实际意义 (15s)
 * EV-02 权重梯度调度的实际效果 (13s)
 * EV-03 整体训练效率与成本 (16s)
 * EV-04 操作系统视角与论文总结 (18s)
 */
function addEvaluationSlides(ctx) {
  addMemorySignificanceSlide(ctx);
  addWeightAblationSlide(ctx);
  addEfficiencyAndCostSlide(ctx);
  addOsSummarySlide(ctx);
}

// ============================================================================
// EV-01：显存优化的实际意义（15s，静态页，§7.4, Fig. 10, Table 8）
// ============================================================================
function addMemorySignificanceSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'evaluation-memory-budget',
    layout: 'content',
    badge: SEC_BADGE,
    title: '显存优化的实际意义：免去重计算与额外通信',
    subtitle: 'Llama 34B  ·  64 张 RTX 4090 (24 GB / 卡)  ·  PP = 16',
    source: '§7.4 · Fig. 10 · Table 8',
    seconds: 15
  });

  // 上方：单卡 24 GB 显存预算静态条
  s.addText('单张 RTX 4090（24 GB）在该配置下的显存预算示意', {
    x: 0.78, y: 1.46, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const barY = 1.9;
  const barH = 0.72;
  const totalW = 11.77;
  const otherW = totalW * (19 / 24);
  const actW = totalW - otherW;

  s.addShape(pptx.ShapeType.rect, {
    x: 0.78, y: barY, w: otherW, h: barH,
    fill: { color: '#E2E8F0' }, line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  s.addText('静态显存与其他占用：约 19 GB（模型参数、梯度、混合精度优化器等）', {
    x: 0.9, y: barY, w: otherW - 0.2, h: barH, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addShape(pptx.ShapeType.rect, {
    x: 0.78 + otherW, y: barY, w: actW, h: barH,
    fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  s.addText('激活预算\n约 5 GB', {
    x: 0.78 + otherW, y: barY, w: actW, h: barH, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 15.5, bold: true, color: 'FFFFFF', margin: 0
  });

  s.addText('注：约 5 GB 是论文在 Llama 34B、PP=16 实验中报告的剩余激活预算。', {
    x: 0.78, y: 2.72, w: 11.77, h: 0.3,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 中部：DAPPLE vs MEPipe 两列对比
  components.callout(s, {
    x: 0.78, y: 3.22, w: 5.7, h: 2.28,
    bodyX: 0.9, bodyW: 5.402, bodyH: 1.274,
    title: '基线 DAPPLE：CP = 2 + 激活重计算',
    accent: theme.colors.highlight,
    fill: '#FEF6F5',
    body: [
      components.sans('• 在 5 GB 激活预算内，必须采用上下文并行（CP=2）并丢弃部分激活值、反向时重算。\n', { fontSize: 16, color: theme.colors.ink }),
      components.sans('• 代价：引入额外的层内 K/V 通信以及大量激活重计算开销（其余基线 VPP、ZB、ZBV 在本配置下 OOM）。', { fontSize: 15.5, color: theme.colors.inkMuted })
    ]
  });

  components.callout(s, {
    x: 6.85, y: 3.22, w: 5.7, h: 2.28,
    titleY: 3.34, titleH: 0.48,
    title: 'MEPipe：SPP = 16，无需激活重计算',
    accent: theme.colors.positive,
    fill: '#F3FAF1',
    body: [
      components.sans('• 将样本切分为 16 个 Slice，并按剩余预算选择满足显存限制的 SVPP 调度变体。', { fontSize: 16, color: theme.colors.inkDark, breakLine: true }),
      components.sans('• 收益：在不开启激活重计算、不引入 CP 跨卡通信的前提下完成训练，相对 DAPPLE 获得 ', { fontSize: 16, color: theme.colors.inkDark }),
      components.sans('1.22×', { bold: true, fontSize: 18, color: theme.colors.positive }),
      components.sans(' 迭代加速。', { fontSize: 16, color: theme.colors.inkDark })
    ]
  });

  // 底部明确结论
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.78, w: 11.77, h: 0.88,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('结论：通过减小并控制驻留激活数据，MEPipe 能在显存紧张的配置下避免激活重计算和额外的层内通信。', {
    x: 1.0, y: 5.84, w: 11.35, h: 0.76, valign: 'middle', align: 'center',
    fontFace: fontSans, fontSize: 18.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【5:23–5:38｜B 接棒 A】第一组实验验证 SVPP 显存优化的实际意义。在 64 张 24 GB 的 RTX 4090 上训练 Llama 34B（PP=16），静态显存等固定占用已经很大，论文报告每卡留给激活值的空间只剩约 5 GB。基线 DAPPLE 必须开启 CP=2 和激活重计算才能跑通，带来额外的层内通信和重算开销；而 MEPipe 把序列切成 16 片并选择满足预算的 SVPP 调度，免去了重计算，在该实验中相对 DAPPLE 获得 1.22 倍加速。（备注：同实验全局批大小 128，其余基线 VPP、ZB、ZBV 均发生 OOM，详见 Table 8 与 Fig. 10。）'
  );
}

// ============================================================================
// EV-02：权重梯度调度的实际效果（13s，静态实测 trace 对照，§7.5, Figs. 11–12）
// ============================================================================
function addWeightAblationSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'evaluation-weight-ablation',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: '细粒度权重梯度调度的消融效果（实测 Trace 对照）',
    subtitle: 'Llama 13B  ·  64 张 RTX 4090  ·  全局批大小 64  ·  PP = 8, SPP = 4（关闭 vs 开启细粒度 W 调度）',
    source: '§7.5 · Figs. 11–12',
    seconds: 13
  });

  // 真实矢量提取的高清实测时间轴对照图（1800x760 -> 11.77 x 4.97 in）
  s.addImage({
    path: ctx.asset('assets/fig11-12-trace.png'),
    x: 0.78,
    y: 1.38,
    w: 11.2,
    h: 4.73
  });

  // 底部简洁结论栏 + 唯一主数字 +9.4%
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.18, w: 11.77, h: 0.68,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('在相同模型和并行配置下，细粒度权重梯度调度使中部气泡减少，并使部分阶段更早进入梯度同步。', {
    x: 1.0, y: 6.24, w: 9.0, h: 0.56, valign: 'middle',
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addText('+9.4% 性能提升', {
    x: 10.05, y: 6.22, w: 2.32, h: 0.6, align: 'right', valign: 'middle',
    fontFace: fontSerif, fontSize: 22, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });

  s.addNotes(
    '【5:38–5:51｜B】第二组实验只开关细粒度权重梯度调度，对照原论文 Figure 11 和 12 的真实 8 阶段执行轨迹（Llama 13B，全局批大小 64，PP=8，SPP=4）。上方关闭调度时，每次反向后紧接着算 W，中部出现不少白色空闲气泡；下方开启后，绿色 W-GEMM 填入中部和尾部空窗，部分阶段更早进入梯度同步，整轮训练性能提升 9.4%。'
  );
}

// ============================================================================
// EV-03：整体训练效率与采购成本对照（16s，静态页，§7.2, §7.6, Fig. 8, Table 9）
// ============================================================================
function addEfficiencyAndCostSlide(ctx) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const s = ctx.addSlide({
    id: 'evaluation-efficiency-cost',
    layout: 'comparison',
    badge: SEC_BADGE,
    title: '端到端训练效率与硬件采购成本对比',
    source: '§7.2 & §7.6 · Fig. 8 · Table 9',
    seconds: 16
  });

  // 左半：端到端加速比（Fig. 8，Llama 13B, 64× RTX 4090）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.24, w: 5.75, h: 5.44,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('端到端迭代加速（64 张 RTX 4090 · Llama 13B）', {
    x: 0.993, y: 1.4, w: 5.537, h: 0.36,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addText('相对各批大小下最快基线（DAPPLE）的迭代加速比', {
    x: 1.02, y: 1.76, w: 5.3, h: 0.28,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 核心大数强调：最高 1.68×
  s.addText('最高 1.68×', {
    x: 1.02, y: 2.12, w: 2.8, h: 0.66,
    fontFace: fontSerif, fontSize: 34, bold: true, color: toPptHex(theme.colors.accent), valign: 'middle', margin: 0
  });
  s.addText('相对论文基线的迭代加速', {
    x: 3.72, y: 2.26, w: 2.6, h: 0.42,
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkMuted), valign: 'middle', margin: 0
  });

  // 简洁 3 行条形对照（不堆砌多余百分比）
  const speedups = [
    { gbs: 'GBS = 32', val: 1.68, note: '小批量微批少，切片优势最大', highlight: true },
    { gbs: 'GBS = 64', val: 1.49, note: '中等批量', highlight: false },
    { gbs: 'GBS = 128', val: 1.36, note: '较大批量', highlight: false }
  ];
  const barX = 2.38;
  const maxW = 2.95;
  speedups.forEach((sp, i) => {
    const ry = 3.04 + i * 0.84;
    s.addText(sp.gbs, { x: 1.02, y: ry, w: 1.26, h: 0.44, valign: 'middle', fontFace: fontSans, fontSize: 15.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
    s.addShape(pptx.ShapeType.rect, { x: barX, y: ry + 0.06, w: maxW * (sp.val / 1.8), h: 0.34, fill: { color: toPptHex(sp.highlight ? theme.colors.accent : theme.colors.forward) }, line: { type: 'none' } });
    s.addText(`${sp.val.toFixed(2)}×`, { x: barX + maxW * (sp.val / 1.8) + 0.12, y: ry, w: 0.9, h: 0.44, valign: 'middle', fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(sp.highlight ? theme.colors.accent : theme.colors.inkDark), margin: 0 });
    if (sp.highlight) {
      s.addText(sp.note, { x: barX, y: ry + 0.42, w: 3.8, h: 0.24, fontFace: fontSans, fontSize: 12.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
    }
  });

  s.addText('注：小批量用于模拟更大规模集群的每卡工作量，实际测试规模均为 64 张卡（不代表千卡实测）；全文统一采用 Fig. 8 与摘要的 1.68×。', {
    x: 1.02, y: 5.76, w: 5.26, h: 0.78,
    fontFace: fontSans, fontSize: 13, color: toPptHex(theme.colors.inkMuted), lineSpacingMultiple: 1.3, margin: 0
  });

  // 右半：采购成本对照（呼应 BG-02 开场，Table 9，Llama 13B, GBS=128）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.8, y: 1.24, w: 5.75, h: 5.44,
    fill: { color: '#F3F7FC' }, line: { color: toPptHex(theme.colors.accent), width: 1.4 }, rectRadius: 0.08
  });
  s.addText('硬件采购成本对照（呼应开场 · Llama 13B, GBS=128）', {
    x: 7.04, y: 1.4, w: 5.3, h: 0.36,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });
  s.addText('32 张 A100 与 64 张 RTX 4090 的每轮迭代时间均约 6 秒', {
    x: 7.04, y: 1.78, w: 5.3, h: 0.3,
    fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 两行清晰对比
  const clusters = [
    { name: '32 张 A100 集群', time: '每轮约 6 秒', costLabel: '基准采购价（100%）', costFrac: 1.0, fill: theme.colors.inkMuted, textCol: theme.colors.inkMuted },
    { name: '64 张 RTX 4090 集群', time: '每轮约 6 秒', costLabel: '约为前者四成', costFrac: 0.4, fill: theme.colors.positive, textCol: theme.colors.positive }
  ];
  clusters.forEach((cl, i) => {
    const cy = 2.38 + i * 1.54;
    s.addShape(pptx.ShapeType.roundRect, {
      x: 7.04, y: cy, w: 5.27, h: 1.32,
      fill: { color: '#FFFFFF' }, line: { color: toPptHex(i === 1 ? theme.colors.positive : theme.colors.border), width: i === 1 ? 1.5 : 1.0 }, rectRadius: 0.06
    });
    s.addText(cl.name, { x: 7.24, y: cy + 0.14, w: 2.8, h: 0.36, fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
    s.addText(cl.time, { x: 10.1, y: cy + 0.14, w: 2.0, h: 0.36, align: 'right', fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.accent), margin: 0 });
    const barX = i === 0 ? 7.065 : 7.24;
    const barY = i === 0 ? cy + 0.66 : cy + 0.68;
    const lblX = i === 0 ? 10.24 : barX + 3.15 * cl.costFrac + 0.14;
    const lblY = i === 0 ? cy + 0.62 : cy + 0.64;
    const lblW = i === 0 ? 2.342 : 2.1;
    s.addShape(pptx.ShapeType.rect, { x: barX, y: barY, w: 3.15 * cl.costFrac, h: 0.34, fill: { color: toPptHex(cl.fill) }, line: { type: 'none' } });
    s.addText(cl.costLabel, { x: lblX, y: lblY, w: lblW, h: 0.42, valign: 'middle', fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(cl.textCol), margin: 0 });
  });

  s.addText(
    '核心结论：在相近的迭代时间下，64 卡 RTX 4090 集群的整机采购价仅为 32 卡 A100 集群的约四成（此为论文时期采购成本口径，不含电费与运维等全生命周期 TCO）。',
    {
      x: 7.04, y: 5.56, w: 5.27, h: 0.96,
      fontFace: fontSans, fontSize: 14.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.32, margin: 0
    }
  );

  s.addNotes(
    '【5:51–6:07｜B】再看整体端到端效果。左侧在 64 张 RTX 4090 上训练 Llama 13B，MEPipe 相比论文基线最高获得 1.68 倍加速；小批量时每条流水线的微批数量较少，序列切片增加了可调度任务单元，因此优势最明显。右侧直接回应开场：同样跑 Llama 13B、全局批大小 128，32 张 A100 和 64 张 RTX 4090 每轮都约 6 秒，但后者的整机采购价仅为前者的约四成。（备注记录：Fig. 8、摘要和结论报告最高 1.68×，正文 §7.2 有一处 1.86× 不一致，本汇报统一采用 1.68×；Table 9 详细数据为 32 张 A100 耗时 6.131 s、采购价 $600,000，64 张 4090 耗时 5.852 s、采购价 $240,000，且不包含电费与故障运维等 TCO；小批量 32/64 用于模拟更大集群的每卡工作量。）'
  );
}

// ============================================================================
// EV-04：操作系统视角与论文总结（18s，正式结束页，不加“谢谢观看”）
// ============================================================================
function addOsSummarySlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'evaluation-os-summary',
    layout: 'content',
    badge: SEC_BADGE,
    title: '两级调度回顾与操作系统视角总结',
    source: '§3–6 · §7.3 · §9',
    seconds: 18
  });

  // 顶部：MEPipe 两级调度结构回顾图
  s.addText('MEPipe 的两级调度协同架构', {
    x: 0.78, y: 1.2, w: 6.0, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  components.diagramBox(s, {
    x: 0.78, y: 1.6, w: 4.55, h: 1.04,
    textX: 0.85, textW: 4.47,
    title: '上层：SVPP 静态切片级调度',
    subtitle: '编排 F / B 任务执行顺序，控制同时驻留的激活块数量',
    fill: theme.colors.forwardRamp[0], border: theme.colors.forward, borderWidth: 1.4, titleSize: 16, subtitleSize: 13.5
  });
  components.diagramBox(s, {
    x: 5.72, y: 1.6, w: 4.55, h: 1.04,
    title: '下层：细粒度 W-GEMM 本地队列',
    subtitle: '拆分反向权重梯度，利用通信等待窗口动态执行',
    fill: '#E8F3E5', border: theme.colors.weightGrad, borderWidth: 1.4, titleColor: theme.colors.positive, titleSize: 16, subtitleSize: 13.5
  });
  components.arrow(s, { x1: 5.36, y1: 2.12, x2: 5.69, y2: 2.12, color: theme.colors.inkDark, width: 1.8 });

  components.diagramBox(s, {
    x: 10.56, y: 1.6, w: 1.99, h: 1.04,
    textW: 1.843,
    title: '共同约束',
    subtitle: '计算依赖 +显存预算',
    fill: theme.colors.activationSoft, border: theme.colors.activation, borderWidth: 1.4, titleSize: 15.5, subtitleSize: 13
  });
  components.arrow(s, { x1: 10.53, y1: 2.12, x2: 10.3, y2: 2.12, color: theme.colors.activation, width: 1.6 });

  // 中部：三组 OS 课程知识对应表
  s.addText('与操作系统课程核心思想的对应关系', {
    x: 0.78, y: 2.86, w: 6.0, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  components.table(s, {
    x: 0.78,
    y: 3.26,
    w: 12.287,
    colW: [4.437, 7.85],
    rowH: 0.56,
    fontSize: 17,
    headers: ['操作系统课程知识', 'MEPipe 论文中的实际体现'],
    rows: [
      [
        { text: '任务调度、依赖与就绪队列', options: { bold: true, color: toPptHex(theme.colors.accent) } },
        '在计算依赖约束下调整 F/B 顺序；在本地就绪队列中动态调度 W-GEMM'
      ],
      [
        { text: '内存管理、空间与时间权衡', options: { bold: true, color: toPptHex(theme.colors.activation) } },
        '精确管理激活与梯度的生命周期；依据剩余显存预算选择低气泡调度变体'
      ],
      [
        { text: 'I/O 等待与资源利用率', options: { bold: true, color: toPptHex(theme.colors.positive) } },
        '当 GPU 等待跨阶段通信数据时，利用空闲计算窗口提升有效算力利用率'
      ]
    ]
  });

  // 底部：适用边界与局限性（§7.3, §9）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.03, w: 11.77, h: 0.98,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('适用边界与现实挑战（§7.3, §9）：', { bold: true, fontSize: 15.5, color: theme.colors.inkDark }),
      components.sans('过细切片会降低 GEMM/FlashAttention 等算子效率；VPP 会增加跨卡通信次数；延迟 W 会增加数据驻留显存；大规模消费级 GPU 集群还面临功耗、FP16 数值稳定性与硬件可靠性问题。', { fontSize: 15, color: theme.colors.ink })
    ],
    { x: 0.99, y: 6.11, w: 11.35, h: 0.82, valign: 'middle', lineSpacingMultiple: 1.32, isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【6:07–6:25｜B 结束总结】最后从操作系统视角回顾整篇论文：上层 SVPP 调整 F/B 顺序控制激活驻留，下层细粒度 GEMM 本地队列利用通信等待间隙。这篇论文没有改变模型要完成的训练计算，而是通过分析任务依赖、管理中间数据的生命周期、调整执行顺序，使显存和通信条件较差的 GPU 也能高效工作——这与操作系统中有限资源下的任务调度、内存生命周期管理以及利用 I/O 等待提高资源利用率的思想是一致的。当然这一设计也有清晰边界：切片过细会影响算子效率，VPP 增加通信，延迟 W 增加显存驻留，消费级集群还面临功耗与可靠性挑战。我们的汇报到此结束，欢迎老师和同学提问。'
  );
}

export default {
  id: 'evaluation',
  title: '实验验证与总结',
  speaker: 'B',
  targetSeconds: 62,
  animations: [],
  async build(ctx) {
    addEvaluationSlides(ctx);
  }
};
