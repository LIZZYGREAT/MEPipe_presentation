import { toPptHex, getTaskColor, getContrastInk } from '../../theme/tokens.mjs';
import { buildFig5And6Schedules } from './schedules.mjs';

/**
 * SVPP 核心调度板块页面生成（成员 D，汇报者 A，6 页共 130s）
 * 排印规范：正文、标题、图表与动画全用无衬线黑体（Noto Sans SC），
 * 仅章节过渡大标题与末页独立承接设问整块使用宋体（Noto Serif SC），绝不同句混排。
 */
export async function addSvppSlides(ctx) {
  addDividerSlide(ctx);
  addDependenciesSlide(ctx);
  addCoreScheduleSlide(ctx);
  addVppAndTheorySlide(ctx);
  addMemoryVariantsSlide(ctx);
  addGenerationAndTransitionSlide(ctx);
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
    subtitle: '序列切片双重依赖  ·  前反向交错释放激活  ·  显存受限变体权衡'
  });
  slide.addNotes(
    '【1:20–1:22 章节过渡】下面进入汇报最核心的第二部分：Sequence Virtual Pipeline Parallelism（SVPP）切片级流水线调度。'
  );
}

// ============================================================================
// P2：因果注意力切片与前反向依赖约束（24s）
// ============================================================================
function addDependenciesSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-dependencies',
    layout: 'split',
    titleRuns: [
      sans('序列切分带来', { color: theme.colors.inkDark, bold: true }),
      sans('前向双重依赖', { color: theme.colors.accent, bold: true }),
      sans('与', { color: theme.colors.inkDark, bold: true }),
      sans('反向跨切片约束', { color: theme.colors.highlight, bold: true })
    ],
    source: 'Fig. 3 & Fig. 4 · §4.1',
    seconds: 24
  });

  drawCausalSliceDiagram(ctx, slide);
  drawDependencyRulesPanel(ctx, slide);

  slide.addNotes(
    '【1:22–1:46 切片依赖机制】回应上一页的问题：为什么样本切成 Slice 0 和 Slice 1 后不能随意乱序？看左图，Decoder 因果注意力中，前面的 Slice 0 不依赖后面，算完立即送往下一 Stage；但后面的 Slice 1 在算 Attention 时必须读取同 Stage 前序 Slice 0 缓存的 Key 和 Value。这带来右侧三条硬调度约束：第一，前向既有跨 Stage 传递依赖，又有同 Stage 跨 Slice 的 K/V 依赖；第二，必须等该样本所有切片走完最后 Stage 前向，才能启动反向；第三，反向在同 Stage 内必须先算 Slice 1 再算 Slice 0，把 K/V 梯度传回给前序切片。'
  );
}

function drawCausalSliceDiagram(ctx, slide) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;

  slide.addText('因果注意力切片依赖（单样本 s = 2）', {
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

  // 顶部样本切分示意条
  slide.addText('样本 m0', {
    x: 0.78,
    y: 2.02,
    w: 1.15,
    h: 0.52,
    fontFace: fontSans,
    fontSize: 18,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  const s0Fill = toPptHex(theme.colors.forwardRamp[1]);
  const s1Fill = toPptHex(theme.colors.forwardRamp[3]);
  slide.addShape(pptx.ShapeType.rect, {
    x: 1.98,
    y: 2.02,
    w: 1.95,
    h: 0.52,
    fill: { color: s0Fill },
    line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  slide.addText('Slice 0（前段 Token）', {
    x: 1.98,
    y: 2.02,
    w: 1.95,
    h: 0.52,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 15.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 3.98,
    y: 2.02,
    w: 1.95,
    h: 0.52,
    fill: { color: s1Fill },
    line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
  });
  slide.addText('Slice 1（后段 Token）', {
    x: 3.98,
    y: 2.02,
    w: 1.95,
    h: 0.52,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 15.5,
    bold: true,
    color: 'FFFFFF',
    isTextBox: true,
    margin: 0
  });

  // Stage 0 / Stage 1 双列因果 K/V 网格
  const stages = [
    { label: 'Stage 0 · 前段层', x: 1.55 },
    { label: 'Stage 1 · 后段层', x: 4.02 }
  ];
  const boxW = 1.96;
  const row0Y = 3.22;
  const row1Y = 4.46;

  slide.addText('Slice 0', {
    x: 0.78,
    y: row0Y,
    w: 0.72,
    h: 0.68,
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addText('Slice 1', {
    x: 0.78,
    y: row1Y,
    w: 0.72,
    h: 0.68,
    fontFace: fontSans,
    fontSize: 16.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });

  stages.forEach((st) => {
    slide.addText(st.label, {
      x: st.x,
      y: 2.78,
      w: boxW,
      h: 0.36,
      align: 'center',
      fontFace: fontSans,
      fontSize: 16.5,
      bold: true,
      color: toPptHex(theme.colors.accent),
      isTextBox: true,
      margin: 0
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: st.x,
      y: row0Y,
      w: boxW,
      h: 0.68,
      fill: { color: s0Fill },
      line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
    });
    slide.addText('F(Slice 0) 缓存 K₀,V₀', {
      x: st.x,
      y: row0Y,
      w: boxW,
      h: 0.68,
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
      x: st.x,
      y: row1Y,
      w: boxW,
      h: 0.68,
      fill: { color: s1Fill },
      line: { color: toPptHex(theme.colors.gridLine), width: 1.1 }
    });
    slide.addText('F(Slice 1) 拼接 K₀,V₀', {
      x: st.x,
      y: row1Y,
      w: boxW,
      h: 0.68,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 14.5,
      bold: true,
      color: 'FFFFFF',
      isTextBox: true,
      margin: 0
    });

    // 同 Stage 内 Slice 0 -> Slice 1 纵向 K/V 依赖箭头
    slide.addShape(pptx.ShapeType.line, {
      x: st.x + boxW / 2,
      y: row0Y + 0.7,
      w: 0,
      h: row1Y - row0Y - 0.74,
      line: {
        color: toPptHex(theme.colors.highlight),
        width: 1.8,
        dashType: 'dash',
        endArrowType: 'triangle'
      }
    });
    slide.addText('读取 K₀,V₀', {
      x: st.x + boxW / 2 + 0.08,
      y: row0Y + 0.82,
      w: 1.05,
      h: 0.3,
      fontFace: fontSans,
      fontSize: 13.5,
      bold: true,
      color: toPptHex(theme.colors.highlight),
      isTextBox: true,
      margin: 0
    });
  });

  // 跨 Stage 水平传递箭头
  [row0Y + 0.34, row1Y + 0.34].forEach((ay) => {
    slide.addShape(pptx.ShapeType.line, {
      x: 1.55 + boxW + 0.05,
      y: ay,
      w: 4.02 - (1.55 + boxW) - 0.1,
      h: 0,
      line: {
        color: toPptHex(theme.colors.accent),
        width: 1.8,
        endArrowType: 'triangle'
      }
    });
  });

  slide.addText(
    [
      sans('Slice 0 无需等待 Slice 1', { color: theme.colors.positive, bold: true, fontSize: 19 }),
      sans('，算完即传下一级\n', { color: theme.colors.ink, fontSize: 18.5 }),
      sans('Slice 1 注意力依赖同 Stage 前序全部 K/V', { color: theme.colors.inkMuted, fontSize: 18 })
    ],
    {
      x: 0.78,
      y: 5.56,
      w: 5.45,
      h: 0.96,
      lineSpacingMultiple: 1.42,
      valign: 'top',
      isTextBox: true,
      margin: 0
    }
  );
}

function drawDependencyRulesPanel(ctx, slide) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;

  slide.addText('切片级调度的三项依赖法则', {
    x: 6.46,
    y: 1.44,
    w: 6.08,
    h: 0.4,
    fontFace: fontSans,
    fontSize: 21,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  const rules = [
    {
      badge: 'F → F',
      badgeFill: theme.colors.forward,
      badgeInk: '#FFFFFF',
      title: '1. 前向双重依赖',
      desc: '同切片需等待上一 Stage 输出；后序切片还需等待同 Stage 前序切片生成 K/V。'
    },
    {
      badge: 'F → B',
      badgeFill: theme.colors.activation,
      badgeInk: '#FFFFFF',
      title: '2. 反向启动门槛',
      desc: '同一 micro-batch 的全部 Slice 在末级 Stage 完成前向后，才能启动该样本反向。'
    },
    {
      badge: 'B → B',
      badgeFill: theme.colors.backward,
      badgeInk: theme.colors.inkDark,
      title: '3. 反向逆序与 K/V 梯度回传',
      desc: '不仅从末级向 Stage 0 回传，同 Stage 内也必须先完成 Slice 1 反向，再算 Slice 0 反向。'
    }
  ];

  rules.forEach((r, idx) => {
    const cy = 2.04 + idx * 1.56;
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 6.46,
      y: cy,
      w: 6.08,
      h: 1.34,
      fill: { color: toPptHex(theme.colors.surfaceMuted) },
      line: { type: 'none' },
      rectRadius: 0.08
    });

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 6.68,
      y: cy + 0.24,
      w: 0.96,
      h: 0.44,
      fill: { color: toPptHex(r.badgeFill) },
      line: { color: toPptHex(theme.colors.gridLine), width: 0.8 },
      rectRadius: 0.06
    });
    slide.addText(r.badge, {
      x: 6.68,
      y: cy + 0.24,
      w: 0.96,
      h: 0.44,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 15,
      bold: true,
      color: toPptHex(r.badgeInk),
      isTextBox: true,
      margin: 0
    });

    slide.addText(r.title, {
      x: 7.82,
      y: cy + 0.2,
      w: 4.5,
      h: 0.44,
      fontFace: fontSans,
      fontSize: 20,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    slide.addText(r.desc, {
      x: 6.68,
      y: cy + 0.72,
      w: 5.66,
      h: 0.54,
      fontFace: fontSans,
      fontSize: 16.5,
      color: toPptHex(theme.colors.ink),
      valign: 'top',
      isTextBox: true,
      margin: 0
    });
  });
}

// ============================================================================
// P3：SVPP 核心调度与 Stage 0 激活显存变化动画（46s，Fig. 4a）
// ============================================================================
function addCoreScheduleSlide(ctx) {
  const { components, theme } = ctx;
  const { sans } = components;
  const slide = ctx.addSlide({
    id: 'svpp-core-schedule',
    layout: 'diagram',
    titleRuns: [
      sans('切片级交错前反向：提前首次反向，锁定峰值 ', { color: theme.colors.inkDark, bold: true }),
      sans('5A / 8', { color: theme.colors.activation, bold: true })
    ],
    source: 'Fig. 4(a) · §4.1',
    seconds: 46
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
    '【1:46–2:32 核心动画（点击播放 svpp-fig4a-memory，13.5s）】来看统一案例 p=4, n=4, s=2, v=1 的完整执行过程，单次前向激活值缩小为 A/8。注意看 Stage 0 与左下方显存槽：m0 的两个切片在 t=5 就走完 Stage 3 并立即启动反向，到 t=8 传回 Stage 0！在这之前，Stage 0 只利用预留气泡穿插执行了 f=5 个前向任务（m0 两个、m1 两个、m2 的 Slice 0），峰值停在 5A/8。从 t=8 起，每做一个反向释放 1 格 A/8，紧接的预留气泡才放入下一个前向，右侧曲线呈现平整的 5A/8 ↔ 4A/8 稳态锯齿，全程永不触及 1F1B 和 TeraPipe 的 1.0A 上限，零额外通信就省下 37.5% 激活显存。'
  );
}

// ============================================================================
// P4：叠加 VPP 模型分块与理论复杂度/实测降幅对比（20s，Fig. 4b, Table 3, Fig. 1）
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
    seconds: 20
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

  // 绘制 4 个物理 Stage 持有 2 轮共 8 个虚拟模型块 (Chunk 0..7)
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

  // 公式与权衡卡片（单行标题 + 双行精简说明，严格防溢出）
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

  // Fig. 1 实测降幅双指标条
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

  // 右栏：Table 3 理论气泡率与峰值激活显存对比（n >= p 常规集群口径）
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
    '【2:32–2:52 VPP 融合与理论对比】在序列切分基础上，SVPP 还可叠加虚拟流水线 VPP：如左图 v=2 将模型切为 8 个 Chunk，单前向激活进一步降到 A/16，Fig. 4(b) 峰值降为 9A/16 且首尾气泡减半（当然 v 增大也会增加阶段间通信）。看右侧 Table 3：常规集群 n≥p 时，1F1B 与 Hanayo 峰值都是 1A，TeraPipe 随微批数 n/p 线性增长；而 SVPP 气泡率分母达到 n·s·v，激活显存稳定在 A/min(s,p) 附近。Fig. 1 实测 Llama 13B 在切 4 片和 8 片时，激活显存分别下降超过 70% 和 80%。'
  );
}

// ============================================================================
// P5：显存受限下的变体权衡与选择模型（24s，Fig. 5 & §4.5）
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
    seconds: 24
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
    '【2:52–3:16 显存受限变体选择（点击播放 svpp-variants-tradeoff，10.8s）】如果显卡剩余显存连默认峰值都放不下怎么办？注意右上角参数已切换为论文 Figure 5 的配置：p=4, v=2, s=2, n=2，单块激活 A/16。理论上首个样本有 s 个切片、跑 v 轮，因此首次反向前至少要做 f_min = v×s = 4 个前向。看三行同步演化：变体 (a) f=8 最快（25步），占 1/2 A；当显存收紧时，变体 (b) 把 m1 的 3 个前向推迟到反向释放之后，峰值压到 5/16 A；极限变体 (c) 令 f=4，峰值再降 50% 到 1/4 A，代价是气泡率增加 50%。实际训练通过底部显存模型扣除参数、梯度、优化器与临时空间后，算出最大可行 f，自动选出满足显存约束且气泡最少的变体。'
  );
}

// ============================================================================
// P6：调度生成三步法、尾部重排及切片不均衡过渡（14s，Fig. 6 & §4.3–5）
// ============================================================================
function addGenerationAndTransitionSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const { sans } = components;
  const fontSans = theme.fonts.sans;
  const fontSerif = theme.fonts.serif;

  const slide = ctx.addSlide({
    id: 'svpp-generation-transition',
    layout: 'split',
    titleRuns: [
      sans('调度生成与尾部重排，以及遗留的', { color: theme.colors.inkDark, bold: true }),
      sans('切片计算不均衡', { color: theme.colors.highlight, bold: true })
    ],
    source: 'Fig. 6 · §4.3–4.4 & §5',
    seconds: 14
  });

  // 左栏：§4.3 三步生成 + Fig. 6 Stage 3 尾部反向重排对比条
  slide.addText('调度生成三步法与尾部重排（§4.3, Fig. 6）', {
    x: 0.78,
    y: 1.4,
    w: 5.8,
    h: 0.38,
    fontFace: fontSans,
    fontSize: 20.5,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  const steps = [
    { num: '1', title: '排首样本留空位', text: '给定 (p,v,s,n,f)，排 m0 前反向，相邻切片反向间留单格气泡' },
    { num: '2', title: '按 f 填后续微批', text: '前 f−vs 个前向填入前向间隙，其余依次接在反向后锁死显存' },
    { num: '3', title: '重排尾部反向消气泡', text: 'v > 1 时按子节点依赖数优先调度末段反向，不改峰值显存' }
  ];

  steps.forEach((st, idx) => {
    const sy = 1.9 + idx * 0.78;
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.78,
      y: sy,
      w: 0.42,
      h: 0.42,
      fill: { color: toPptHex(theme.colors.accent) },
      line: { type: 'none' },
      rectRadius: 0.06
    });
    slide.addText(st.num, {
      x: 0.78,
      y: sy,
      w: 0.42,
      h: 0.42,
      align: 'center',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: 16,
      bold: true,
      color: 'FFFFFF',
      isTextBox: true,
      margin: 0
    });
    slide.addText(
      [
        sans(`${st.title}：`, { bold: true, color: theme.colors.inkDark, fontSize: 17 }),
        sans(st.text, { color: theme.colors.ink, fontSize: 16 })
      ],
      {
        x: 1.32,
        y: sy - 0.04,
        w: 5.26,
        h: 0.62,
        valign: 'middle',
        isTextBox: true,
        margin: 0
      }
    );
  });

  drawFig6TailComparison(ctx, slide);

  // 右栏：静态调度的遗留问题——因果注意力导致不同 Slice 计算量不均衡
  slide.addText('遗留问题：不同 Slice 计算量并不相等', {
    x: 6.86,
    y: 1.4,
    w: 5.68,
    h: 0.38,
    fontFace: fontSans,
    fontSize: 20.5,
    bold: true,
    color: toPptHex(theme.colors.highlight),
    isTextBox: true,
    margin: 0
  });

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 6.86,
    y: 1.92,
    w: 5.68,
    h: 4.02,
    fill: { color: toPptHex(theme.colors.surfaceMuted) },
    line: { type: 'none' },
    rectRadius: 0.08
  });

  slide.addText('Decoder 注意力工作量随切片位置递增', {
    x: 7.12,
    y: 2.12,
    w: 5.16,
    h: 0.36,
    fontFace: fontSans,
    fontSize: 18,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  // Slice 0 vs Slice 1 耗时条对比（对应论文 §5 Fig. 7 75% vs 100% 示意）
  slide.addText('Slice 0', {
    x: 7.12,
    y: 2.68,
    w: 0.95,
    h: 0.48,
    fontFace: fontSans,
    fontSize: 17,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.12,
    y: 2.68,
    w: 2.7,
    h: 0.48,
    fill: { color: toPptHex(theme.colors.forwardRamp[1]) },
    line: { color: toPptHex(theme.colors.gridLine), width: 1 }
  });
  slide.addText('仅算自身 K₀,V₀（耗时较短）', {
    x: 8.12,
    y: 2.68,
    w: 2.7,
    h: 0.48,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 14,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 10.82,
    y: 2.68,
    w: 1.38,
    h: 0.48,
    fill: { color: 'FFFFFF' },
    line: { color: toPptHex(theme.colors.highlight), width: 1.2, dashType: 'dash' }
  });
  slide.addText('空闲等待', {
    x: 10.82,
    y: 2.68,
    w: 1.38,
    h: 0.48,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 14,
    bold: true,
    color: toPptHex(theme.colors.highlight),
    isTextBox: true,
    margin: 0
  });

  slide.addText('Slice 1', {
    x: 7.12,
    y: 3.36,
    w: 0.95,
    h: 0.48,
    fontFace: fontSans,
    fontSize: 17,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    valign: 'middle',
    isTextBox: true,
    margin: 0
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.12,
    y: 3.36,
    w: 4.08,
    h: 0.48,
    fill: { color: toPptHex(theme.colors.forwardRamp[3]) },
    line: { color: toPptHex(theme.colors.gridLine), width: 1 }
  });
  slide.addText('需计算 K₀..K₁ 全部注意力（耗时更长）', {
    x: 8.12,
    y: 3.36,
    w: 4.08,
    h: 0.48,
    align: 'center',
    valign: 'middle',
    fontFace: fontSans,
    fontSize: 14,
    bold: true,
    color: 'FFFFFF',
    isTextBox: true,
    margin: 0
  });

  components.bulletList(
    slide,
    [
      {
        lead: '中部不均衡气泡：',
        accent: theme.colors.highlight,
        text: '静态时间槽按均匀耗时排布，快切片需等待慢切片传输。'
      },
      {
        lead: '尾部排空气泡：',
        accent: theme.colors.accent,
        text: '迭代收尾阶段后序 Stage 提前做完反向，出现大段空闲。'
      }
    ],
    {
      x: 7.12,
      y: 4.12,
      w: 5.18,
      h: 1.65,
      fontSize: 17,
      spaceAfter: 10
    }
  );

  // 底部独立整句宋体设问：与背景末页完全对称，自然衔接 E 的细粒度权重梯度计算
  slide.addText('能否拆分反向中的权重梯度计算，动态填补不均衡与尾部气泡？', {
    x: 0.78,
    y: 6.28,
    w: 11.77,
    h: 0.52,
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
    '【3:16–3:30 调度生成与衔接过渡】简要总结 SVPP 调度生成：确定 (p,v,s,n,f) 后先排首样本并留单格空位，再填后续微批，最后对 v>1 的尾部反向按子节点依赖数重排，像左下角 Fig. 6 那样直接消掉 Stage 3 尾部 3 个气泡且不增加峰值显存。至此，静态 SVPP 解决了激活显存墙；但看右侧，因果注意力使后序 Slice 要处理更多 K/V、计算更慢，实际运行仍会产生中部不均衡气泡和尾部空闲。能否把反向中的权重梯度拆出来动态填补这些气泡？下面进入第二项核心创新。'
  );
}

function drawFig6TailComparison(ctx, slide) {
  const { pptx, theme } = ctx;
  const fontSans = theme.fonts.sans;
  const { variantA, fig6Optimized } = buildFig5And6Schedules();

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.78,
    y: 4.28,
    w: 5.76,
    h: 1.66,
    fill: { color: toPptHex(theme.colors.surfaceMuted) },
    line: { type: 'none' },
    rectRadius: 0.08
  });

  slide.addText('Stage 3 尾部反向重排效果（t = 9..21，峰值同为 1/2 A）', {
    x: 0.96,
    y: 4.38,
    w: 5.4,
    h: 0.32,
    fontFace: fontSans,
    fontSize: 15,
    bold: true,
    color: toPptHex(theme.colors.inkDark),
    isTextBox: true,
    margin: 0
  });

  const rows = [
    { label: '重排前 Fig.5a', tasks: variantA.tasks, y: 4.8, note: '25 步' },
    { label: '重排后 Fig.6', tasks: fig6Optimized.tasks, y: 5.32, note: '22 步' }
  ];

  const startSlot = 9;
  const slotCount = 13; // t = 9..21
  const cellW = 0.275;
  const cellH = 0.38;
  const gridX = 2.28;

  rows.forEach((r) => {
    slide.addText(r.label, {
      x: 0.94,
      y: r.y,
      w: 1.28,
      h: cellH,
      fontFace: fontSans,
      fontSize: 13.5,
      bold: true,
      color: toPptHex(theme.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    const st3Map = new Map();
    for (const t of r.tasks) {
      if (t.stage === 3 && t.start >= startSlot && t.start < startSlot + slotCount) {
        st3Map.set(t.start, t);
      }
    }

    for (let i = 0; i < slotCount; i++) {
      const slot = startSlot + i;
      const cx = gridX + i * cellW;
      const task = st3Map.get(slot);
      const fill = task
        ? getTaskColor(task.kind, task.microBatch === 0 ? 0 : 2, { useRamp: true })
        : '#FFFFFF';

      slide.addShape(pptx.ShapeType.rect, {
        x: cx,
        y: r.y,
        w: cellW,
        h: cellH,
        fill: { color: toPptHex(fill) },
        line: { color: toPptHex(theme.colors.gridLine), width: 0.75 }
      });

      if (task) {
        slide.addText(String(task.slice), {
          x: cx,
          y: r.y,
          w: cellW,
          h: cellH,
          align: 'center',
          valign: 'middle',
          fontFace: fontSans,
          fontSize: 12,
          bold: true,
          color: toPptHex(getContrastInk(fill)),
          isTextBox: true,
          margin: 0
        });
      }
    }

    slide.addText(r.note, {
      x: gridX + slotCount * cellW + 0.08,
      y: r.y,
      w: 0.56,
      h: cellH,
      fontFace: fontSans,
      fontSize: 13.5,
      bold: true,
      color: toPptHex(r.note === '22 步' ? theme.colors.positive : theme.colors.highlight),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });
  });
}
