import { toPptHex, getTaskColor, getContrastInk } from '../../theme/tokens.mjs';

/**
 * SVPP 核心调度板块页面生成（成员 D，汇报者 A，8 页共 130s）
 * 排印规范：正文、标题、图表与动画全用无衬线黑体（Noto Sans SC），
 * 仅章节过渡大标题与末页独立承接设问整块使用宋体（Noto Serif SC），绝不同句混排。
 */
export async function addSvppSlides(ctx) {
  addDividerSlide(ctx);
  addDependenciesSlide(ctx);
  addOrderContrastSlide(ctx);
  addCoreScheduleSlide(ctx);
  addVppAndTheorySlide(ctx);
  addMemoryVariantsSlide(ctx);
  addScheduleGenerationSlide(ctx);
  addImbalanceTransitionSlide(ctx);
}

// ============================================================================
// P1：章节过渡页（2s）
// ============================================================================
function addDividerSlide(ctx) {
  const slide = ctx.addSlide({
    id: 'svpp-divider',
    layout: 'divider',
    seconds: 2
  });
  ctx.components.sectionDivider(slide, {
    number: '02',
    title: 'SVPP 切片级调度',
    subtitle: '序列切片双重依赖  ·  同任务换序削峰  ·  显存受限变体权衡'
  });
  slide.addNotes(
    '【1:20–1:22 章节过渡】下面进入汇报最核心的第二部分：Sequence Virtual Pipeline Parallelism（SVPP）切片级流水线调度。'
  );
}

// ============================================================================
// P2：因果注意力切片双重依赖与反向逆序动画（20s，Fig. 3 & Fig. 4a）
// ============================================================================
function addDependenciesSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-dependencies',
    layout: 'diagram',
    titleRuns: [
      sans('序列切分带来', { color: theme.colors.inkDark, bold: true }),
      sans('前向双重依赖', { color: theme.colors.accent, bold: true }),
      sans('与', { color: theme.colors.inkDark, bold: true }),
      sans('反向跨切片逆序约束', { color: theme.colors.highlight, bold: true })
    ],
    source: 'Fig. 3 & Fig. 4 · §4.1',
    seconds: 20
  });

  const media = ctx.media('svpp-causal-deps');
  components.video(slide, media, {
    x: 0.78,
    y: 1.24,
    w: 11.77,
    h: 5.58,
    border: false
  });

  slide.addNotes(
    '【1:22–1:42 切片依赖机制（点击播放 svpp-causal-deps，9.0s）】回应背景页最后的问题：把样本切成 Slice 0 与 Slice 1 后，调度受哪三条硬约束限制？看单样本 m0 演示：第一阶段 F→F，Slice 0 在 Stage 0 算完即传向 Stage 1，同时沉积 K₀,V₀ 供同级 Slice 1 拼接；第二阶段 F→B，必须等 m0 两个切片都在末级 Stage 3 完成前向（t=5）才可启动首个反向；第三阶段 B→B，不仅跨 Stage 逆向回传，同级内也必须先算 B(s1) 回传 ∂K₀,∂V₀ 后再算 B(s0) 并释放激活。'
  );
}

// ============================================================================
// P3：同任务只换顺序：TeraPipe vs SVPP 正面对比（20s，Fig. 3 vs Fig. 4a）
// ============================================================================
function addOrderContrastSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-order-contrast',
    layout: 'diagram',
    titleRuns: [
      sans('同任务只换顺序：提前首次反向 ', { color: theme.colors.inkDark, bold: true }),
      sans('6 步', { color: theme.colors.positive, bold: true }),
      sans('，白省 ', { color: theme.colors.inkDark, bold: true }),
      sans('37.5%', { color: theme.colors.activation, bold: true }),
      sans(' 激活显存', { color: theme.colors.inkDark, bold: true })
    ],
    source: 'Fig. 3 vs Fig. 4(a) · §4.1',
    seconds: 20
  });

  const media = ctx.media('svpp-order-contrast');
  components.video(slide, media, {
    x: 0.78,
    y: 1.24,
    w: 11.77,
    h: 5.58,
    border: false
  });

  slide.addNotes(
    '【1:42–2:02 同任务换序削峰对比（点击播放 svpp-order-contrast，10.0s）】把论文 Fig. 3 的 TeraPipe 策略平移到完全相同的教学配置 p=4, n=4, s=2，与 SVPP 在同一时间标尺 t=0..22 上正面对比。两侧任务完全一样（64 个切片任务、22 步总长、每级 6 格气泡），但上方 TeraPipe 先把 8 个前向全塞满，Stage 0 首次反向拖到 t=14，峰值触顶 1.0 A；下方 SVPP 仅靠在前向间留出单格限流空位，让 m0 提前走完末级折返，Stage 0 首次反向提前 6 步到 t=8，此后退一进一，峰值锁在 5A/8，零额外开销白省 37.5% 激活显存。'
  );
}

// ============================================================================
// P4：SVPP 核心调度与 Stage 0 激活显存稳态锯齿动画（30s，Fig. 4a）
// ============================================================================
function addCoreScheduleSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-core-schedule',
    layout: 'diagram',
    titleRuns: [
      sans('切片级交错前反向：物理槽位与 ', { color: theme.colors.inkDark, bold: true }),
      sans('5A / 8 ↔ 4A / 8', { color: theme.colors.activation, bold: true }),
      sans(' 稳态锯齿', { color: theme.colors.inkDark, bold: true })
    ],
    source: 'Fig. 4(a) · §4.1',
    seconds: 30
  });

  const media = ctx.media('svpp-fig4a-memory');
  components.video(slide, media, {
    x: 0.78,
    y: 1.24,
    w: 11.77,
    h: 5.58,
    border: false
  });

  slide.addNotes(
    '【2:02–2:32 稳态锯齿细看（点击播放 svpp-fig4a-memory，13.5s）】进一步细看 Stage 0 的 8 格物理激活槽位与实时锯齿曲线：前向暖机期在预留气泡中穿插执行 f=5 个切片前向（m0 两个、m1 两个、m2 的 Slice 0），显存停在 5A/8；从 t=8 起进入稳态交错，每完成一个反向释放 1 格 A/8，紧接的空位才放入下一个前向，曲线呈现平整的 5A/8 ↔ 4A/8 锯齿，全程远离上方 1.0 A 基线红线。'
  );
}

// ============================================================================
// P5：叠加 VPP 模型分块与理论复杂度/实测降幅对比（16s，Fig. 4b, Table 3, Fig. 1）
// ============================================================================
function addVppAndTheorySlide(ctx) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;

  const slide = ctx.addSlide({
    id: 'svpp-vpp-comparison',
    layout: 'split',
    titleRuns: [
      sans('叠加 VPP 细化模型块，峰值激活逼近 ', { color: theme.colors.inkDark, bold: true }),
      sans('A / min(s, p)', { color: theme.colors.positive, bold: true })
    ],
    source: 'Fig. 1, Fig. 4(b) & Table 3 · §4.1, §4.4',
    seconds: 16
  });

  // 左栏：Fig. 4(b) VPP=2 分块示意 + 通用显存公式
  slide.addText('引入虚拟流水线 VPP（Fig. 4b：v = 2）', {
    x: 0.78,
    y: 1.44,
    w: 5.45,
    h: 0.4,
    fontFace: fontSans,
    fontSize: 21,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  for (let st = 0; st < 4; st++) {
    const sx = 0.78 + st * 1.36;
    slide.addText(`Stage ${st}`, {
      x: sx,
      y: 1.96,
      w: 1.24,
      h: 0.32,
      align: 'center',
      fontFace: fontSans,
      fontSize: 15.5,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: sx,
      y: 2.34,
      w: 1.24,
      h: 0.48,
      fill: { color: toPptHex(theme.colors.forwardRamp[1]) },
      line: { color: toPptHex(theme.colors.gridLine), width: 1 }
    });
    slide.addText(`Chunk ${st}`, {
      x: sx,
      y: 2.34,
      w: 1.24,
      h: 0.48,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 14.5,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: sx,
      y: 2.9,
      w: 1.24,
      h: 0.48,
      fill: { color: toPptHex(theme.colors.forwardRamp[3]) },
      line: { color: toPptHex(theme.colors.gridLine), width: 1 }
    });
    slide.addText(`Chunk ${st + 4}`, {
      x: sx,
      y: 2.9,
      w: 1.24,
      h: 0.48,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 14.5,
      bold: true,
      color: 'FFFFFF',
      isTextBox: true,
      margin: 0
    });
  }

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.78,
    y: 3.56,
    w: 5.36,
    h: 1.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) },
    line: { type: 'none' },
    rectRadius: 0.08
  });
  slide.addText('单块粒度减半：M_task = A / (p·v·s)', {
    x: 1.02,
    y: 3.7,
    w: 4.9,
    h: 0.36,
    fontFace: fontSans,
    fontSize: 19,
    bold: true,
    color: toPptHex(theme.colors.accent),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addText(
    [
      sans('• Fig. 4(b)：f=9，峰值 ', { fontSize: 16.5, color: theme.colors.ink }),
      sans('9A/16', { bold: true, color: theme.colors.activation, fontSize: 17.5 }),
      sans('，首尾气泡减半\n', { fontSize: 16.5, color: theme.colors.ink }),
      sans('• 代价：v > 1 增加跨级通信次数', {
        color: theme.colors.inkMuted,
        fontSize: 16
      })
    ],
    {
      x: 1.02,
      y: 4.16,
      w: 4.92,
      h: 0.92,
      lineSpacingMultiple: 1.36,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.78,
    y: 5.38,
    w: 5.36,
    h: 1.22,
    fill: { color: toPptHex(theme.colors.activationSoft) },
    line: { color: toPptHex(theme.colors.activation), width: 1.0 },
    rectRadius: 0.08
  });
  slide.addText('Fig. 1 实测（Llama 13B, PP=8, VP=2, n=8）', {
    x: 1.02,
    y: 5.5,
    w: 4.92,
    h: 0.34,
    fontFace: fontSans,
    fontSize: 16,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });
  slide.addText(
    [
      sans('SPP=4 激活降 ', { fontSize: 17.5, color: theme.colors.ink }),
      sans('>70%', { fontSize: 21, bold: true, color: theme.colors.activation }),
      sans('   ·   SPP=8 降 ', { fontSize: 17.5, color: theme.colors.ink }),
      sans('>80%', { fontSize: 21, bold: true, color: theme.colors.positive })
    ],
    {
      x: 1.02,
      y: 5.92,
      w: 4.92,
      h: 0.5,
      valign: 'middle',
      isTextBox: true,
      margin: 0
    }
  );

  // 右栏：Table 3 理论气泡率与峰值激活显存对比
  slide.addText('主流调度理论对比（Table 3，n ≥ p）', {
    x: 6.42,
    y: 1.44,
    w: 6.13,
    h: 0.4,
    fontFace: fontSans,
    fontSize: 21,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  components.table(slide, {
    x: 6.42,
    y: 2.0,
    w: 6.13,
    colW: [1.85, 2.38, 1.9],
    rowH: 0.64,
    fontSize: 16,
    headers: ['调度方法', '气泡率', '峰值激活'],
    rows: [
      [
        'DAPPLE',
        '(p−1) / (n+p−1)',
        { text: '1.0 A', options: { bold: true, color: toPptHex(theme.colors.highlight) } }
      ],
      [
        'VPP / Hanayo',
        '(p−1) / (nv+p−1)',
        { text: '≈ 1.0 A', options: { bold: true, color: toPptHex(theme.colors.highlight) } }
      ],
      [
        'TeraPipe',
        '(p−1) / (ns+p−1)',
        { text: '(n / p) · A', options: { bold: true, color: toPptHex(theme.colors.highlight) } }
      ],
      [
        {
          text: 'SVPP (本文)',
          options: {
            bold: true,
            color: toPptHex(theme.colors.accent),
            fill: { color: toPptHex(theme.colors.surfaceMuted) }
          }
        },
        {
          text: '(p−1) / (nsv+p−1)',
          options: {
            bold: true,
            color: toPptHex(theme.colors.positive),
            fill: { color: toPptHex(theme.colors.surfaceMuted) }
          }
        },
        {
          text: '≈ A / min(s, p)',
          options: {
            bold: true,
            color: toPptHex(theme.colors.activation),
            fill: { color: toPptHex(theme.colors.surfaceMuted) }
          }
        }
      ]
    ]
  });

  slide.addText(
    [
      sans('融合 VPP 与 SPP：分母放大为 ', { color: theme.colors.ink, fontSize: 18 }),
      sans('n·s·v', { color: theme.colors.positive, bold: true, fontSize: 19 }),
      sans(' 压低气泡率\n', { color: theme.colors.ink, fontSize: 18 }),
      sans('峰值激活降至 ', { color: theme.colors.inkMuted, fontSize: 18 }),
      sans('A / min(s, p)', { color: theme.colors.activation, bold: true, fontSize: 19 }),
      sans('，不随微批数 n 膨胀', { color: theme.colors.inkMuted, fontSize: 18 })
    ],
    {
      x: 6.42,
      y: 5.56,
      w: 6.13,
      h: 0.96,
      lineSpacingMultiple: 1.4,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );

  slide.addNotes(
    '【2:32–2:48 VPP 融合与理论对比】在序列切分基础上，SVPP 还可叠加虚拟流水线 VPP：如左图 v=2 将模型切为 8 个 Chunk，单前向激活进一步降到 A/16，Fig. 4(b) 峰值降为 9A/16 且首尾气泡减半。看右侧 Table 3：常规集群 n≥p 时，1F1B 与 Hanayo 峰值都是 1A，TeraPipe 随微批数 n/p 线性增长；而 SVPP 气泡率分母达到 n·s·v，激活显存稳定在 A/min(s,p) 附近。Fig. 1 实测 Llama 13B 在切 4 片和 8 片时，激活显存分别下降超过 70% 和 80%。'
  );
}

// ============================================================================
// P6：显存受限下的变体权衡与选择模型（22s，Fig. 5 & §4.5）
// ============================================================================
function addMemoryVariantsSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-memory-variants',
    layout: 'diagram',
    titleRuns: [
      sans('显存受限时推迟前向：调节 ', { color: theme.colors.inkDark, bold: true }),
      sans('f', { color: theme.colors.accent, bold: true }),
      sans(' 在显存上限与气泡率间权衡', { color: theme.colors.inkDark, bold: true })
    ],
    source: 'Fig. 5 · §4.2 & §4.5',
    seconds: 22
  });

  const media = ctx.media('svpp-variants-tradeoff');
  components.video(slide, media, {
    x: 0.78,
    y: 1.24,
    w: 11.77,
    h: 5.58,
    border: false
  });

  slide.addNotes(
    '【2:48–3:10 显存受限变体选择（点击播放 svpp-variants-tradeoff，10.8s）】如果显卡剩余显存连默认峰值都放不下怎么办？注意右上角参数切换为论文 Figure 5 配置：p=4, v=2, s=2, n=2，单块激活 A/16，理论最小暖机前向数 f_min = v×s = 4。看三行同步演化：变体 (a) f=8 最快（25步），占 1/2 A；显存收紧时，变体 (b) 把 m1 的 3 个前向推迟到反向释放之后，峰值压到 5/16 A；极限变体 (c) 令 f=4，峰值再降 50% 到 1/4 A，代价是气泡率增 50%。实际训练通过底部显存模型扣除参数、梯度、优化器与临时空间后反推最大可行 f。'
  );
}

// ============================================================================
// P7：调度生成三步法与 Fig. 6 尾部反向重排动画（12s，§4.3, Fig. 5a & Fig. 6）
// ============================================================================
function addScheduleGenerationSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-schedule-generation',
    layout: 'diagram',
    titleRuns: [
      sans('§4.3 调度生成三步法与 ', { color: theme.colors.inkDark, bold: true }),
      sans('Fig. 6 尾部反向重排', { color: theme.colors.positive, bold: true }),
      sans('（25 → 22 步）', { color: theme.colors.accent, bold: true })
    ],
    source: 'Fig. 5(a) & Fig. 6 · §4.3',
    seconds: 12
  });

  const media = ctx.media('svpp-generation-reordering');
  components.video(slide, media, {
    x: 0.78,
    y: 1.24,
    w: 11.77,
    h: 5.58,
    border: false
  });

  slide.addNotes(
    '【3:10–3:22 调度生成与尾部重排（点击播放 svpp-generation-reordering，10.5s）】最后看调度表如何一步步自动构造：第一步先排 m0 并在相邻切片反向间留出单格显存限流槽；第二步按预算 f=8 将 m1 前向先填入间隙再接反向，形成 Fig. 5(a) 的 25 步调度；第三步按 §4.3 下游子节点依赖数优先重排尾部反向，在不改变峰值 1/2 A 的前提下把 m1 第二轮反向前移，闭合 Stage 3 尾部 3 格气泡，总步数压缩至 22 步。'
  );
}

// ============================================================================
// P8：静态调度的遗留问题与承接设问（8s，§4.4 & §5）
// ============================================================================
function addImbalanceTransitionSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const slide = ctx.addSlide({
    id: 'svpp-imbalance-transition',
    layout: 'content',
    titleRuns: [
      sans('静态调度的遗留瓶颈：', { color: theme.colors.inkDark, bold: true }),
      sans('切片计算不均衡与尾部气泡', { color: theme.colors.highlight, bold: true })
    ],
    source: '§4.4 & §5 (呼应 Fig. 7)',
    seconds: 8
  });

  // 主视觉卡片：Slice 0 vs Slice 1 非均匀计算量对比（呼应 E 板块 Fig. 7）
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.78,
    y: 1.48,
    w: 11.77,
    h: 2.38,
    fill: { color: toPptHex(theme.colors.surfaceMuted) },
    line: { color: toPptHex(theme.colors.border), width: 1.0 },
    rectRadius: 0.08
  });

  slide.addText('因果注意力导致后序切片计算量递增（呼应 Fig. 7 非均匀耗时）', {
    x: 1.08,
    y: 1.66,
    w: 11.1,
    h: 0.38,
    fontFace: fontSans,
    fontSize: 20,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  // Slice 0 条
  slide.addText('Slice 0', {
    x: 1.08,
    y: 2.24,
    w: 1.2,
    h: 0.54,
    fontFace: fontSans,
    fontSize: 18.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 2.36,
    y: 2.24,
    w: 6.1,
    h: 0.54,
    fill: { color: toPptHex(theme.colors.forwardRamp[1]) },
    line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  slide.addText('仅计算自身 K₀, V₀ 注意力（耗时约 75%）', {
    x: 2.36,
    y: 2.24,
    w: 6.1,
    h: 0.54,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.46,
    y: 2.24,
    w: 3.74,
    h: 0.54,
    fill: { color: 'FFFFFF' },
    line: { color: toPptHex(theme.colors.highlight), width: 1.4, dashType: 'dash' }
  });
  slide.addText('空闲等待慢切片与级间传输', {
    x: 8.46,
    y: 2.24,
    w: 3.74,
    h: 0.54,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 16,
    bold: true,
    color: toPptHex(theme.colors.highlight),
    isTextBox: true,
    margin: 0
  });

  // Slice 1 条
  slide.addText('Slice 1', {
    x: 1.08,
    y: 2.98,
    w: 1.2,
    h: 0.54,
    fontFace: fontSans,
    fontSize: 18.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 2.36,
    y: 2.98,
    w: 9.84,
    h: 0.54,
    fill: { color: toPptHex(theme.colors.forwardRamp[3]) },
    line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  slide.addText('需计算 K₀..K₁ 全部前序注意力（计算量更大，耗时 100%）', {
    x: 2.36,
    y: 2.98,
    w: 9.84,
    h: 0.54,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: 'FFFFFF',
    isTextBox: true,
    margin: 0
  });

  // 两个并列遗留气泡卡片
  const issues = [
    {
      x: 0.78,
      title: '1. 中部不均衡气泡',
      color: theme.colors.highlight,
      desc: '静态调度假设所有时间槽等长，但 Slice 1 比 Slice 0 计算更慢，导致快切片被迫等待。'
    },
    {
      x: 6.82,
      title: '2. 尾部排空气泡',
      color: theme.colors.accent,
      desc: '迭代收尾阶段后序 Stage 提前完成反向计算，在等待前序 Stage 结束前产生大段空闲。'
    }
  ];

  issues.forEach((it) => {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: it.x,
      y: 4.12,
      w: 5.73,
      h: 1.72,
      fill: { color: toPptHex(theme.colors.surfaceMuted) },
      line: { type: 'none' },
      rectRadius: 0.08
    });
    slide.addText(it.title, {
      x: it.x + 0.28,
      y: 4.28,
      w: 5.18,
      h: 0.38,
      fontFace: fontSans,
      fontSize: 19.5,
      bold: true,
      color: toPptHex(it.color),
      isTextBox: true,
      margin: 0
    });
    slide.addText(it.desc, {
      x: it.x + 0.28,
      y: 4.74,
      w: 5.18,
      h: 0.92,
      fontFace: fontSans,
      fontSize: 17,
      color: toPptHex(theme.colors.ink),
      lineSpacingMultiple: 1.35,
      valign: 'top',
      isTextBox: true,
      margin: 0
    });
  });

  // 底部独立整句宋体设问：与背景末页完全对称，自然衔接 E 的细粒度权重梯度计算
  slide.addText('能否拆分反向中的权重梯度计算，动态填补不均衡与尾部气泡？', {
    x: 0.78,
    y: 6.18,
    w: 11.77,
    h: 0.56,
    align: 'center',
    valign: 'middle',
    fontFace: fontSerif,
    fontSize: 25.5,
    bold: true,
    color: toPptHex(theme.colors.accent),
    isTextBox: true,
    margin: 0
  });

  slide.addNotes(
    '【3:22–3:30 遗留问题与衔接过渡】至此，静态 SVPP 已经解决了激活显存墙；但看图中的因果注意力差异，Slice 1 要处理前序全部 K/V，计算耗时明显大于 Slice 0，静态等长调度仍会产生中部不均衡气泡与尾部排空气泡。能否把反向中的权重梯度计算拆出来，动态填补这些气泡？下面进入第二项核心创新。'
  );
}
