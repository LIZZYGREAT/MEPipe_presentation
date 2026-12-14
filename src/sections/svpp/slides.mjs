import { toPptHex } from '../../theme/tokens.mjs';

/**
 * 板块 02：SVPP 切片级流水线调度（汇报者 A，6 页共 125s）
 * SV-01 序列切片与模型层之间的关系 (24s)
 * SV-02 切片任务的依赖关系 (18s)
 * SV-03 SVPP 的核心执行规则 (24s)
 * SV-04 SVPP 调度动画与激活值变化 (25s)
 * SV-05 VPP：进一步划分模型块 (18s)
 * SV-06 显存预算与调度变体 (16s)
 */
export async function addSvppSlides(ctx) {
  addSliceLayerArchSlide(ctx);
  addSliceDepsSlide(ctx);
  addCoreRulesSlide(ctx);
  addScheduleAnimationSlide(ctx);
  addVppChunksSlide(ctx);
  addMemoryBudgetSlide(ctx);
}

const SEC_BADGE = '02  SVPP 切片级调度';

// ============================================================================
// SV-01：序列切片与模型层之间的关系（24s，§4.1, Fig. 3 下半部分）
// ============================================================================
function addSliceLayerArchSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-slice-layer-arch',
    layout: 'split',
    badge: SEC_BADGE,
    title: '序列切片与模型层之间的计算结构',
    source: '§4.1 · Fig. 3',
    seconds: 24
  });

  // 左侧架构图：Sample Token 序列切分为 Slice 0 / Slice 1 -> Stage 0 (L0, L1) -> Stage 1 (L2, L3)
  s.addText('同一样本切为 2 个 Slice，依次经过各 Stage 的模型层', {
    x: 0.78, y: 1.22, w: 7.45, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // Token 序列输入框
  components.diagramBox(s, {
    x: 0.78, y: 1.98, w: 1.18, h: 0.88,
    title: 'Slice 0', subtitle: 'Token 0–1',
    fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14.5, subtitleSize: 11.5
  });
  components.diagramBox(s, {
    x: 0.78, y: 3.68, w: 1.18, h: 0.88,
    title: 'Slice 1', subtitle: 'Token 2–3',
    fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14.5, subtitleSize: 11.5
  });

  // Stage 0 / GPU 0 容器
  s.addShape(pptx.ShapeType.roundRect, {
    x: 2.24, y: 1.64, w: 2.86, h: 3.3,
    fill: { color: toPptHex(theme.colors.bgSoft) },
    line: { color: toPptHex(theme.colors.accent), width: 1.4 },
    rectRadius: 0.08
  });
  s.addText('Stage 0 / GPU 0', {
    x: 2.34, y: 1.7, w: 2.66, h: 0.28, align: 'center',
    fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  // Stage 1 / GPU 1 容器
  s.addShape(pptx.ShapeType.roundRect, {
    x: 5.44, y: 1.64, w: 2.86, h: 3.3,
    fill: { color: toPptHex(theme.colors.bgSoft) },
    line: { color: toPptHex(theme.colors.accent), width: 1.4 },
    rectRadius: 0.08
  });
  s.addText('Stage 1 / GPU 1', {
    x: 5.54, y: 1.7, w: 2.66, h: 0.28, align: 'center',
    fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  // 4 个 Layer 列 (L0, L1 in Stage 0; L2, L3 in Stage 1)
  const layerCols = [
    { x: 2.40, name: 'Layer 0' },
    { x: 3.82, name: 'Layer 1' },
    { x: 5.60, name: 'Layer 2' },
    { x: 7.02, name: 'Layer 3' }
  ];
  const nodeW = 1.12;
  const nodeH = 0.8;
  const yS0 = 2.08;
  const yS1 = 3.74;

  layerCols.forEach((col, i) => {
    components.diagramBox(s, {
      x: col.x, y: yS0, w: nodeW, h: nodeH,
      title: col.name, subtitle: 'Slice 0',
      fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 13.5, subtitleSize: 11.5
    });
    components.diagramBox(s, {
      x: col.x, y: yS1, w: nodeW, h: nodeH,
      title: col.name, subtitle: 'Slice 1',
      fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 13.5, subtitleSize: 11.5
    });
    // 同层 Slice 0 -> Slice 1 本地 K/V 虚线箭头
    components.arrow(s, {
      x1: col.x + nodeW / 2, y1: yS0 + nodeH + 0.03,
      x2: col.x + nodeW / 2, y2: yS1 - 0.03,
      color: theme.colors.activation, width: 1.6, dash: 'dash'
    });
    s.addText(`本层 K₀,V₀`, {
      x: i === 2 ? 5.605 : i === 3 ? 7.0 : col.x - 0.04, y: 3.12, w: nodeW + 0.08, h: 0.28, align: 'center',
      fontFace: fontSans, fontSize: 11, bold: true, color: toPptHex(theme.colors.activation), margin: 0
    });

    // 水平实线箭头：层间 / Stage 边界隐藏状态
    if (i < layerCols.length - 1) {
      const nextX = layerCols[i + 1].x;
      const isStageEdge = i === 1;
      components.arrow(s, {
        x1: col.x + nodeW + 0.02, y1: yS0 + nodeH / 2,
        x2: nextX - 0.02, y2: yS0 + nodeH / 2,
        color: isStageEdge ? theme.colors.inkDark : theme.colors.forward, width: isStageEdge ? 2.0 : 1.5
      });
      components.arrow(s, {
        x1: col.x + nodeW + 0.02, y1: yS1 + nodeH / 2,
        x2: nextX - 0.02, y2: yS1 + nodeH / 2,
        color: isStageEdge ? theme.colors.inkDark : theme.colors.forward, width: isStageEdge ? 2.0 : 1.5
      });
    }
  });

  // 输入到 Layer 0 的箭头
  components.arrow(s, { x1: 1.98, y1: 2.46, x2: 2.38, y2: 2.46, color: theme.colors.forward, width: 1.6 });
  components.arrow(s, { x1: 1.98, y1: 4.14, x2: 2.38, y2: 4.14, color: theme.colors.forward, width: 1.6 });

  s.addText('实线：隐藏状态（Stage 边界跨卡传递）    \n虚线：本层历史 K₀, V₀（留在同 GPU 本地，不跨层也不跨卡）', {
    x: 0.58, y: 5.145, w: 7.56, h: 0.486,
    fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.ink), margin: 0
  });

  // 左下：三个核心对象的精确区分
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.6, y: 5.923, w: 7.52, h: 1.357,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('区分三个概念：', { bold: true, fontSize: 15, color: theme.colors.accent }),
      components.sans('Layer 是真实模型层；Stage 是单张 GPU 负责的一段连续层；Slice 切分的是输入 Token 序列，不是模型参数。\n', { fontSize: 14.5, color: theme.colors.ink }),
      components.sans('与 CP 的区别：', { bold: true, fontSize: 15, color: theme.colors.positive }),
      components.sans('SPP 中每层的历史 K/V 保留在负责该层的 GPU 本地，避免 CP 跨卡交换 K/V。', { fontSize: 14.5, color: theme.colors.ink })
    ],
    { x: 0.705, y: 6.056, w: 7.355, h: 1.04, lineSpacingMultiple: 1.32, valign: 'middle', isTextBox: true, margin: 0 }
  );

  // 右侧：单个 Attention Layer 因果掩码放大示意图
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.58, y: 1.24, w: 3.97, h: 5.48,
    fill: { color: toPptHex(theme.colors.bgSoft) },
    line: { color: toPptHex(theme.colors.border), width: 1.1 },
    rectRadius: 0.08
  });
  s.addText('单层 Attention 放大（因果注意力）', {
    x: 8.78, y: 1.38, w: 3.77, h: 0.34,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });
  s.addText('输入 Xᵢ 经线性映射得到 Qᵢ, Kᵢ, Vᵢ：\nQ 查询相关性 · K 提供索引 · V 加权聚合', {
    x: 8.78, y: 1.78, w: 3.58, h: 0.56,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), lineSpacingMultiple: 1.25, margin: 0
  });

  // 4x4 因果注意力掩码矩阵
  const mx = 9.38;
  const my = 2.74;
  const cell = 0.56;
  const colLabels = ['k₀', 'k₁', 'k₂', 'k₃'];
  const rowLabels = ['q₀', 'q₁', 'q₂', 'q₃'];
  s.addText('Slice 0', { x: mx, y: 2.38, w: cell * 2, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('Slice 1', { x: mx + cell * 2, y: 2.38, w: cell * 2, h: 0.24, align: 'center', fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0 });

  for (let c = 0; c < 4; c++) {
    s.addText(colLabels[c], { x: mx + c * cell, y: my - 0.22, w: cell, h: 0.2, align: 'center', fontFace: fontSans, fontSize: 12, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0 });
  }
  for (let r = 0; r < 4; r++) {
    s.addText(rowLabels[r], { x: mx - 0.42, y: my + r * cell, w: 0.36, h: cell, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 12, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0 });
    for (let c = 0; c < 4; c++) {
      const visible = c <= r;
      let fill = '#F1F5F9';
      if (visible) {
        fill = r < 2 ? theme.colors.forwardRamp[1] : (c < 2 ? theme.colors.activationSoft : theme.colors.forwardRamp[2]);
      }
      s.addShape(pptx.ShapeType.rect, {
        x: mx + c * cell, y: my + r * cell, w: cell, h: cell,
        fill: { color: toPptHex(fill) },
        line: { color: toPptHex(theme.colors.border), width: 0.8 }
      });
      s.addText(visible ? '✓' : '—', {
        x: mx + c * cell, y: my + r * cell, w: cell, h: cell, align: 'center', valign: 'middle',
        fontFace: fontSans, fontSize: 14, bold: visible, color: toPptHex(visible ? theme.colors.inkDark : theme.colors.inkFaint), margin: 0
      });
    }
  }
  // 突出紫色虚线框标出 Slice 1 对 Slice 0 的 K0,V0 依赖区
  s.addShape(pptx.ShapeType.rect, {
    x: mx, y: my + 2 * cell, w: 2 * cell, h: 2 * cell,
    fill: { type: 'none' }, line: { color: toPptHex(theme.colors.activation), width: 2.0, dashType: 'dash' }
  });

  s.addText(
    '• Slice 0 只关注自身 K₀, V₀，算完即传给下一层。\n• Slice 1 拼接本层 [K₀; K₁] 与 [V₀; V₁]，并在切片内部保留因果掩码。',
    {
      x: 8.78, y: 5.2, w: 3.58, h: 1.32,
      fontFace: fontSans, fontSize: 14, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.35, valign: 'top', margin: 0
    }
  );

  s.addNotes(
    '【1:48–2:12｜A 接棒 B】要看懂 SVPP 怎么排任务，先看序列切片和模型层的真实结构。左侧把一个样本切成 Slice 0 和 Slice 1，依次经过 Stage 0 的 Layer 0、1 和 Stage 1 的 Layer 2、3。注意区分三个对象：Layer 是真实模型层，Stage 是 GPU 负责的连续阶段，Slice 切的是输入 Token 序列而不是参数。看右侧单层因果注意力放大：每个 Token 只能看到自己和前文，所以 Slice 0 只需自己的 K₀、V₀，而 Slice 1 需要拼接本层的 K₀、V₀ 和自己的 K₁、V₁。最关键的是：实线箭头跨层传的是隐藏状态；虚线箭头用的每层历史 K/V 留在负责该层的 GPU 本地，不跨层传，也不像 CP 那样跨卡通信。'
  );
}

// ============================================================================
// SV-02：切片任务的依赖关系（18s，§4.1, Fig. 3, Fig. 4a）
// ============================================================================
function addSliceDepsSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-slice-deps',
    layout: 'split',
    badge: SEC_BADGE,
    title: 'Stage 粒度的切片任务依赖关系',
    source: '§4.1 · Fig. 3 & Fig. 4(a)',
    seconds: 18
  });

  // 左侧：单微批 m0、2 切片、4 Stage 的前向与反向依赖有向图
  s.addText('单微批 m0（2 个 Slice × 4 个 Stage）的前向与反向依赖图', {
    x: 0.78, y: 1.22, w: 7.35, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const stageXs = [1.56, 3.12, 4.68, 6.24];
  const bw = 1.06;
  const bh = 0.56;

  // Stage 列标头
  stageXs.forEach((sx, i) => {
    s.addText(`Stage ${i}`, {
      x: sx, y: 1.62, w: bw, h: 0.28, align: 'center',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
    });
  });

  // 前向网格 (y=1.96 for s0, y=2.94 for s1)
  const fy0 = 1.96;
  const fy1 = 2.94;
  s.addText('Slice 0', { x: 0.78, y: fy0, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('Slice 1', { x: 0.78, y: fy1, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });

  stageXs.forEach((sx, i) => {
    components.diagramBox(s, { x: sx, y: fy0, w: bw, h: bh, title: `F(s0, St${i})`, fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 13 });
    components.diagramBox(s, { x: sx, y: fy1, w: bw, h: bh, title: `F(s1, St${i})`, fill: theme.colors.forwardRamp[2], border: theme.colors.gridLine, titleColor: '#FFFFFF', titleSize: 13 });
    // 同 Stage 虚线 K/V 依赖 s0 -> s1
    components.arrow(s, { x1: sx + bw / 2, y1: fy0 + bh + 0.02, x2: sx + bw / 2, y2: fy1 - 0.02, color: theme.colors.activation, width: 1.6, dash: 'dash' });
    if (i < 3) {
      components.arrow(s, { x1: sx + bw + 0.03, y1: fy0 + bh / 2, x2: stageXs[i + 1] - 0.03, y2: fy0 + bh / 2, color: theme.colors.forward, width: 1.7 });
      components.arrow(s, { x1: sx + bw + 0.03, y1: fy1 + bh / 2, x2: stageXs[i + 1] - 0.03, y2: fy1 + bh / 2, color: theme.colors.forward, width: 1.7 });
    }
  });

  // F -> B 折返条件箭头
  const turnX = stageXs[3] + bw / 2;
  components.arrow(s, { x1: turnX, y1: 3.58, x2: turnX, y2: 4.58, color: theme.colors.highlight, width: 2.2 });
  s.addShape(pptx.ShapeType.roundRect, {
    x: 3.806, y: 3.82, w: 4.384, h: 0.44,
    fill: { color: '#FDF2F2' }, line: { color: toPptHex(theme.colors.highlight), width: 1.0 }, rectRadius: 0.05
  });
  s.addText('本文调度条件：m0 全部切片前向完成 → 启动反向', {
    x: 3.836, y: 3.84, w: 4.324, h: 0.4, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });

  // 反向网格 (y=4.58 for s1 先反向, y=5.56 for s0 后反向)
  const by1 = 4.58;
  const by0 = 5.56;
  s.addText('Slice 1', { x: 0.78, y: by1, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });
  s.addText('Slice 0', { x: 0.78, y: by0, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });

  stageXs.forEach((sx, i) => {
    components.diagramBox(s, { x: sx, y: by1, w: bw, h: bh, title: `B(s1, St${i})`, fill: theme.colors.backwardRamp[2], border: theme.colors.gridLine, titleColor: theme.colors.inkDark, titleSize: 13 });
    components.diagramBox(s, { x: sx, y: by0, w: bw, h: bh, title: `B(s0, St${i})`, fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 13 });
    // 同 Stage 虚线 K/V 梯度贡献 s1 -> s0
    components.arrow(s, { x1: sx + bw / 2, y1: by1 + bh + 0.02, x2: sx + bw / 2, y2: by0 - 0.02, color: theme.colors.activation, width: 1.6, dash: 'dash' });
    if (i > 0) {
      components.arrow(s, { x1: sx - 0.03, y1: by1 + bh / 2, x2: stageXs[i - 1] + bw + 0.03, y2: by1 + bh / 2, color: theme.colors.backward, width: 1.7 });
      components.arrow(s, { x1: sx - 0.03, y1: by0 + bh / 2, x2: stageXs[i - 1] + bw + 0.03, y2: by0 + bh / 2, color: theme.colors.backward, width: 1.7 });
    }
  });

  s.addText('实线：跨 Stage 隐藏状态 / 梯度依赖      虚线：同 Stage 内切片 K/V 与 K/V 梯度贡献依赖', {
    x: 0.65, y: 6.32, w: 7.41, h: 0.34,
    fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 右侧：三条清晰依赖规则
  const rules = [
    {
      y: 1.56,
      title: '1. 前向依赖（F → F）',
      accent: theme.colors.forward,
      text: '同一 Slice 必须先取得上一 Stage 的输出；后序 Slice 还需要本阶段前序 Slice 产生的本层 K/V。'
    },
    {
      y: 3.3,
      title: '2. 反向启动条件（F → B）',
      accent: theme.colors.highlight,
      text: '论文采用的调度在同一微批所有切片完成前向后，即可启动该微批反向，无需等待其他微批全部完成前向。'
    },
    {
      y: 5.04,
      title: '3. 反向依赖（B → B）',
      accent: theme.colors.backward,
      text: '同一 Slice 的梯度沿 Stage 逆向传播；同阶段内后序 Slice 的反向为前序 Slice 提供 K/V 梯度贡献，因此需先完成。'
    }
  ];
  rules.forEach((r) => {
    components.callout(s, {
      x: 8.32, y: r.y, w: 4.23, h: 1.54,
      title: r.title,
      accent: r.accent,
      body: [components.sans(r.text, { fontSize: 15.5, color: theme.colors.ink })]
    });
  });

  s.addNotes(
    '【2:12–2:30｜A】从具体层抽象到 Stage 粒度的调度任务，切片并不是彼此独立的任务，它们受三条依赖约束：第一，前向任务既依赖上一 Stage 的输出（实线），也依赖同 Stage 前序切片的 K/V（虚线）；第二，本文采用的调度在同一个微批的所有切片完成前向后，就可以启动该微批的反向，而不必像 TeraPipe 那样等所有微批都算完前向；第三，反向不仅沿 Stage 逆向传回隐藏状态梯度，同 Stage 内还必须先算 Slice 1 的反向，把对 Slice 0 的 K/V 梯度贡献累加过来，再算 Slice 0 的反向。'
  );
}

// ============================================================================
// SV-03：SVPP 的核心执行规则（24s，§4.1–4.3，新增文字主线 + 前后对照流程图）
// ============================================================================
function addCoreRulesSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-core-rules',
    layout: 'split',
    badge: SEC_BADGE,
    title: 'SVPP 的核心执行规则：交错前反向控制驻留激活',
    source: '§4.1–4.3',
    seconds: 24
  });

  // 左侧：三步核心规则（直接使用修订方案清晰陈述）
  s.addText('SVPP 静态调度表的三条组织原则', {
    x: 0.78, y: 1.24, w: 5.5, h: 0.36,
    fontFace: fontSans, fontSize: 19, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const steps = [
    { num: '步骤 1', accent: theme.colors.forward, text: '先安排首个微批各切片的前向与反向，使其尽早具备反向条件。' },
    { num: '步骤 2', accent: theme.colors.accent, text: '在不突破显存预算的情况下，利用可用位置安排后续微批的前向任务。' },
    { num: '步骤 3', accent: theme.colors.positive, text: '当激活数据达到预算上限，推迟新的前向；在反向释放激活数据后继续安排前向任务。' }
  ];

  steps.forEach((st, i) => {
    const sy = 1.78 + i * 1.28;
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.78, y: sy, w: 5.45, h: 1.08,
      fill: { color: toPptHex(theme.colors.bgSoft) },
      line: { color: toPptHex(theme.colors.border), width: 1.0 },
      rectRadius: 0.06
    });
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.94, y: sy + 0.16, w: 0.96, h: 0.36,
      fill: { color: toPptHex(st.accent) }, line: { type: 'none' }, rectRadius: 0.05
    });
    s.addText(st.num, {
      x: 0.94, y: sy + 0.16, w: 0.96, h: 0.36, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: 'FFFFFF', margin: 0
    });
    s.addText(st.text, {
      x: 2.04, y: sy + 0.1, w: 4.05, h: 0.88, valign: 'middle',
      fontFace: fontSans, fontSize: 16.5, color: toPptHex(theme.colors.inkDark), lineSpacingMultiple: 1.28, margin: 0
    });
  });

  // 关键澄清说明（避免误解为运行时抢占）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.69, y: 5.72, w: 5.5, h: 0.98,
    fill: { color: toPptHex(theme.colors.accentSoft) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('实现性质：以上规则在离线阶段生成合法的静态 F/B 调度表，而不是运行时随意抢占或“显存满了再临时等待”。', {
    x: 0.78, y: 5.82, w: 5.25, h: 0.78, valign: 'middle',
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.accent), lineSpacingMultiple: 1.3, margin: 0
  });

  // 右侧：TeraPipe vs SVPP Stage 0 执行顺序与驻留块数对照流程图
  s.addText('Stage 0 执行顺序与激活块变化对照（p=4, n=4, s=2）', {
    x: 6.56, y: 1.14, w: 6.057, h: 0.46,
    fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 上方：TeraPipe 顺序
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.56, y: 1.78, w: 5.99, h: 2.26,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.border), width: 1.1 }, rectRadius: 0.08
  });
  s.addText('TeraPipe 策略：所有前向排在反向之前', {
    x: 6.76, y: 1.9, w: 5.5, h: 0.32,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });

  components.diagramBox(s, { x: 6.76, y: 2.34, w: 2.52, h: 0.62, title: '连续 8 个前向 F', subtitle: '全部 4 个微批的切片', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 9.64, y: 2.34, w: 0.92, h: 0.62, title: '等待', fill: '#FFFFFF', border: theme.colors.border, titleColor: theme.colors.inkMuted, titleSize: 13.5, dash: 'dash' });
  components.diagramBox(s, { x: 10.88, y: 2.34, w: 1.48, h: 0.62, title: '连续 8 个 B', subtitle: '开始释放', fill: theme.colors.backwardRamp[1], border: theme.colors.backward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: 9.3, y1: 2.65, x2: 9.62, y2: 2.65, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 10.58, y1: 2.65, x2: 10.86, y2: 2.65, color: theme.colors.inkDark, width: 1.5 });

  // 8 块满紫条
  s.addText('激活驻留：', { x: 6.76, y: 3.22, w: 1.12, h: 0.44, valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  for (let i = 0; i < 8; i++) {
    s.addShape(pptx.ShapeType.rect, {
      x: 7.9 + i * 0.42, y: 3.26, w: 0.36, h: 0.36,
      fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.8 }
    });
  }
  s.addText('峰值 8 块', { x: 11.32, y: 3.22, w: 1.1, h: 0.44, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });

  // 下方：SVPP 重排
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.56, y: 4.3, w: 5.99, h: 2.4,
    fill: { color: '#F6FAF7' }, line: { color: toPptHex(theme.colors.positive), width: 1.4 }, rectRadius: 0.08
  });
  s.addText('SVPP 重排：将部分前向移至反向释放之后', {
    x: 6.76, y: 4.42, w: 5.5, h: 0.32,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });

  components.diagramBox(s, { x: 6.76, y: 4.86, w: 1.55, h: 0.64, title: '前 5 个 F', subtitle: '达预算上限', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 8.62, y: 4.86, w: 1.18, h: 0.64, title: '提前 B', subtitle: '释放 1 块', fill: theme.colors.backwardRamp[2], border: theme.colors.backward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 10.1, y: 4.86, w: 1.05, h: 0.64, title: '插入 F', subtitle: '补 1 块', fill: theme.colors.forwardRamp[2], border: theme.colors.forward, titleColor: '#FFFFFF', subtitleColor: '#EEF2FF', titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 11.42, y: 4.86, w: 0.94, h: 0.64, title: 'B/F 交错', subtitle: '持续释放', fill: theme.colors.surfaceMuted, border: theme.colors.positive, titleColor: theme.colors.positive, titleSize: 13, subtitleSize: 11 });
  components.arrow(s, { x1: 8.33, y1: 5.18, x2: 8.60, y2: 5.18, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 9.82, y1: 5.18, x2: 10.08, y2: 5.18, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 11.17, y1: 5.18, x2: 11.40, y2: 5.18, color: theme.colors.inkDark, width: 1.5 });

  // 5 块实紫 + 3 块空位
  s.addText('激活驻留：', { x: 6.76, y: 5.76, w: 1.12, h: 0.44, valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  for (let i = 0; i < 8; i++) {
    const used = i < 5;
    s.addShape(pptx.ShapeType.rect, {
      x: 7.9 + i * 0.42, y: 5.8, w: 0.36, h: 0.36,
      fill: { color: toPptHex(used ? theme.colors.activation : '#FFFFFF') },
      line: { color: toPptHex(used ? theme.colors.gridLine : theme.colors.border), width: 0.8, ...(used ? {} : { dashType: 'dash' }) }
    });
  }
  s.addText('峰值 5 块', { x: 11.32, y: 5.76, w: 1.1, h: 0.44, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });
  s.addText('核心机制：不改变任务总量，只把部分前向推迟到反向释放激活之后。', {
    x: 6.76, y: 6.3, w: 5.6, h: 0.3,
    fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.ink), margin: 0
  });

  s.addNotes(
    '【2:30–2:54｜A】在看动画之前，先用三句话把 SVPP 的调度规则讲清楚：第一步，先安排第一个微批各个切片的前向和反向，让它尽早满足反向启动条件；第二步，在不突破显存预算的前提下，利用空闲位置插入后续微批的前向；第三步，一旦驻留激活达到预算上限，就推迟新的前向，等反向释放空间后再接着排前向。看右侧对照：TeraPipe 先堆满全部 8 个前向再反向，峰值达到 8 块；SVPP 把部分前向移到反向释放之后，Stage 0 峰值就控制在了 5 块。需要强调，这套规则是在离线阶段生成合法静态调度表的，并不是运行时随机抢占。'
  );
}

// ============================================================================
// SV-04：SVPP 调度动画与激活值变化（25s，主动画 Fig. 4a，p=4, n=4, s=2, v=1）
// ============================================================================
function addScheduleAnimationSlide(ctx) {
  const { components } = ctx;

  const s = ctx.addSlide({
    id: 'svpp-schedule-animation',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: 'SVPP 与 TeraPipe 的同配置调度动画对比',
    source: '§4.1 · Fig. 4(a)（教学配置 p=4, n=4, s=2, v=1）',
    seconds: 25
  });

  const media = ctx.media('svpp-fig4a-contrast');
  components.video(s, media, {
    x: 0.78,
    y: 1.16,
    w: 11.77,
    h: 5.59,
    border: false
  });

  s.addNotes(
    '【2:54–3:19｜A（点击播放 svpp-fig4a-contrast，14.0s）】现在看同配置教学模型（p=4, n=4, s=2, v=1，每微批 1 样本，等长 F/B 时间槽）的动态对比。上方是按 TeraPipe 策略重构的同配置示例，下方严格对应论文 Fig. 4(a) 的 SVPP。注意三个关键状态：第一，t=5 时首个微批 m0 完成全部前向，满足反向条件；第二，t=8 时 SVPP 在 Stage 0 启动首次反向并释放激活块，而上方 TeraPipe 仍在积压全部 8 块；第三，之后 SVPP 每释放 1 块再插入新前向，Stage 0 峰值驻留由 8 块降为 5 块。（备注补充：在均匀划分、无重计算、无 W 延迟的理想模型下，单块激活为 A/8，峰值从 A 降为 5A/8，即该教学配置下激活峰值降低 37.5%，首次反向提前 6 步；这只是该教学配置的激活峰值比例，不代表整卡总显存或实测速度。）'
  );
}

// ============================================================================
// SV-05：VPP 进一步划分模型块（18s，§4.1, §7.3, Fig. 4b）
// ============================================================================
function addVppChunksSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-vpp-chunks',
    layout: 'comparison',
    badge: SEC_BADGE,
    title: '结合 VPP：沿模型深度进一步划分 Chunk',
    source: '§4.1 · §7.3 · Fig. 4(b)',
    seconds: 18
  });

  // 左图：普通 PP (8 层、4 卡，每卡 1 个 Chunk 含 2 层)
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 1.24, w: 5.12, h: 3.92,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });
  s.addText('普通 PP（v = 1）：每张 GPU 负责 1 段连续层', {
    x: 0.98, y: 1.38, w: 4.72, h: 0.36,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const ppGpuW = 1.04;
  const ppGap = 0.22;
  for (let g = 0; g < 4; g++) {
    const gx = 0.96 + g * (ppGpuW + ppGap);
    s.addText(`GPU ${g}`, { x: gx, y: 1.9, w: ppGpuW, h: 0.28, align: 'center', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.accent), margin: 0 });
    components.diagramBox(s, {
      x: gx, y: 2.26, w: ppGpuW, h: 1.34,
      title: `Chunk ${g}`, subtitle: `L${g * 2} / L${g * 2 + 1}`,
      fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 13
    });
    if (g < 3) {
      components.arrow(s, { x1: gx + ppGpuW + 0.02, y1: 2.93, x2: gx + ppGpuW + ppGap - 0.02, y2: 2.93, color: theme.colors.forward, width: 1.8 });
    }
  }
  s.addText('前向顺序：L0→L1 → L2→L3 → L4→L5 → L6→L7\n单次任务覆盖 2 层，首尾等待时间相对较长。', {
    x: 0.98, y: 3.96, w: 4.72, h: 0.92,
    fontFace: fontSans, fontSize: 15, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.35, margin: 0
  });

  // 右图：VPP (v = 2，8 层、4 卡，每卡持有 2 个不相邻 Chunk，含明确回环依赖 L3 -> L4)
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.18, y: 1.24, w: 6.37, h: 3.92,
    fill: { color: '#F3F7FC' }, line: { color: toPptHex(theme.colors.accent), width: 1.5 }, rectRadius: 0.08
  });
  s.addText('虚拟流水线 VPP（v = 2）：每张 GPU 持有 2 个 Chunk（总层数不变）', {
    x: 6.38, y: 1.38, w: 6.0, h: 0.36,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  const vGpuW = 1.22;
  const vGap = 0.32;
  const r1Y = 2.18;
  const r2Y = 3.68;

  for (let g = 0; g < 4; g++) {
    const gx = 6.46 + g * (vGpuW + vGap);
    s.addText(`GPU ${g}`, { x: gx, y: 1.84, w: vGpuW, h: 0.28, align: 'center', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
    // 第 1 轮 Chunk 0..3 (L0..L3)
    components.diagramBox(s, {
      x: gx, y: r1Y, w: vGpuW, h: 0.72,
      title: `C${g} : L${g}`, subtitle: '第 1 轮',
      fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5
    });
    // 第 2 轮 Chunk 4..7 (L4..L7)
    components.diagramBox(s, {
      x: gx, y: r2Y, w: vGpuW, h: 0.72,
      title: `C${g + 4} : L${g + 4}`, subtitle: '第 2 轮',
      fill: theme.colors.forwardRamp[3], border: theme.colors.gridLine, titleColor: '#FFFFFF', subtitleColor: '#E2E8F0', titleSize: 14, subtitleSize: 11.5
    });
    if (g < 3) {
      components.arrow(s, { x1: gx + vGpuW + 0.03, y1: r1Y + 0.36, x2: gx + vGpuW + vGap - 0.03, y2: r1Y + 0.36, color: theme.colors.forward, width: 1.7 });
      components.arrow(s, { x1: gx + vGpuW + 0.03, y1: r2Y + 0.36, x2: gx + vGpuW + vGap - 0.03, y2: r2Y + 0.36, color: theme.colors.accent, width: 1.7 });
    }
  }

  // 醒目的回环依赖箭头：L3 (GPU 3) -> L4 (GPU 0)
  const g3MidX = 6.46 + 3 * (vGpuW + vGap) + vGpuW / 2;
  const g0MidX = 6.46 + vGpuW / 2;
  const wrapY = 3.26;
  components.arrow(s, { x1: g3MidX, y1: r1Y + 0.74, x2: g3MidX, y2: wrapY, color: theme.colors.highlight, width: 2.0, endArrow: null });
  components.arrow(s, { x1: g3MidX, y1: wrapY, x2: g0MidX, y2: wrapY, color: theme.colors.highlight, width: 2.0, endArrow: null });
  components.arrow(s, { x1: g0MidX, y1: wrapY, x2: g0MidX, y2: r2Y - 0.02, color: theme.colors.highlight, width: 2.0 });
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.15, y: 3.04, w: 2.6, h: 0.38,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.highlight), width: 1.0 }, rectRadius: 0.05
  });
  s.addText('回环依赖：L3 (GPU 3) → L4 (GPU 0)', {
    x: 8.18, y: 3.07, w: 2.54, h: 0.34, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 12, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });

  s.addText('反向传播沿逻辑模型块逆序回环返回：C7 → C6 → … → C4 → C3 → … → C0。', {
    x: 6.38, y: 4.56, w: 6.0, h: 0.42,
    fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.backward), valign: 'middle', margin: 0
  });

  // 底部核心机制与代价总结
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.4, w: 11.77, h: 1.62,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.08
  });
  s.addText(
    [
      components.sans('机制结合：', { bold: true, fontSize: 18, color: theme.colors.accent }),
      components.sans('SPP 切分输入序列，VPP 切分模型结构。结合两者后，每次任务处理一个 Slice 在一个 Chunk 上的计算；任务更细，可以减少首尾空闲时间。\n', { fontSize: 17.5, color: theme.colors.inkDark }),
      components.sans('额外代价：', { bold: true, fontSize: 18, color: theme.colors.highlight }),
      components.sans('Chunk 是一段连续模型层，均衡划分下每张 GPU 总层数不变，但更多虚拟块会增加跨 GPU 通信次数。', { fontSize: 17.5, color: theme.colors.ink })
    ],
    { x: 1.02, y: 5.52, w: 11.3, h: 1.34, lineSpacingMultiple: 1.38, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【3:19–3:37｜A】除了切分输入序列，SVPP 还可以结合虚拟流水线 VPP 进一步切分模型结构。看这个 8 层 4 卡的简化例子：普通 PP 让每张卡负责 2 个连续层；VPP 改成每张卡持有两个不相邻的 Chunk——GPU 0 拿 L0 和 L4，依次类推。前向走完 L0 到 L3 后，从 GPU 3 回环传回 GPU 0 继续算 L4 到 L7；反向也沿模型块逆序回环返回。SPP 切分输入序列，VPP 切分模型结构，结合后每次任务更细、首尾空闲更少；但代价是虚拟块越多，跨 GPU 通信次数也会增加。（备注补充：论文 Fig. 4(b) 在 p=4,v=2,s=2,n=4 下单块激活降至 A/16、峰值 9A/16；Table 3 理论分析与 Fig. 1 实测 Llama 13B 在 SPP=4/8 下激活降幅 >70% / >80% 均归入答辩附录。）'
  );
}

// ============================================================================
// SV-06：显存预算与调度变体（16s，§4.2–4.5, Fig. 5–6）
// ============================================================================
function addMemoryBudgetSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-memory-budget',
    layout: 'content',
    badge: SEC_BADGE,
    title: '显存预算如何决定调度变体与生成过程',
    source: '§4.2–4.5 · Fig. 5–6',
    seconds: 16
  });

  // 顶部：单卡静态显存预算切分条
  s.addText('第一步：由单卡总显存扣除固定占用，得到可供激活值驻留的显存预算', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const barY = 1.62;
  const barH = 0.68;
  const segs = [
    { x: 0.78, w: 5.1, title: '静态显存：参数 + 梯度 + 优化器状态', fill: '#E2E8F0', color: theme.colors.inkDark },
    { x: 5.92, w: 1.85, title: '临时空间', fill: '#F1F5F9', color: theme.colors.inkMuted },
    { x: 7.81, w: 4.74, title: '剩余预算 → 决定首次反向前允许的前向数 f', fill: theme.colors.activation, color: '#FFFFFF' }
  ];
  segs.forEach((sg) => {
    s.addShape(pptx.ShapeType.rect, {
      x: sg.x, y: barY, w: sg.w, h: barH,
      fill: { color: toPptHex(sg.fill) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText(sg.title, {
      x: sg.x + 0.08, y: barY, w: sg.w - 0.16, h: barH, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(sg.color), margin: 0
    });
  });

  // 中部左右两幅对照小图：预算宽松 vs 预算紧张（时间—空间权衡）
  const cardY = 2.52;
  const cardH = 2.02;

  // 左：预算宽松
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: cardY, w: 5.7, h: cardH,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.forward), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('激活显存预算较宽松（允许较大 f）', {
    x: 1.0, y: cardY + 0.14, w: 5.26, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });
  // 简化时序示意块：多个 F 紧凑排布
  const looseSeq = ['F', 'F', 'F', 'F', 'F', 'F', 'B', 'F', 'B', 'B'];
  looseSeq.forEach((k, i) => {
    s.addShape(pptx.ShapeType.rect, {
      x: 1.0 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44,
      fill: { color: toPptHex(k === 'F' ? theme.colors.forwardRamp[2] : theme.colors.backwardRamp[2]) },
      line: { color: toPptHex(theme.colors.gridLine), width: 0.8 }
    });
    s.addText(k, { x: 1.0 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: k === 'F' ? 'FFFFFF' : toPptHex(theme.colors.inkDark), margin: 0 });
  });
  s.addText('提前安排更多前向任务 → 流水线气泡较少，但激活峰值较高。', {
    x: 1.0, y: cardY + 1.24, w: 5.26, h: 0.62,
    fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.28, margin: 0
  });

  // 右：预算紧张
  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.85, y: cardY, w: 5.7, h: cardH,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('激活显存预算较紧张（采用较小 f）', {
    x: 7.07, y: cardY + 0.14, w: 5.26, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.activation), margin: 0
  });
  const tightSeq = ['F', 'F', 'F', '', '', 'B', 'F', 'B', 'F', 'B'];
  tightSeq.forEach((k, i) => {
    const empty = k === '';
    s.addShape(pptx.ShapeType.rect, {
      x: 7.07 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44,
      fill: { color: empty ? 'FFFFFF' : toPptHex(k === 'F' ? theme.colors.forwardRamp[2] : theme.colors.backwardRamp[2]) },
      line: { color: toPptHex(empty ? theme.colors.border : theme.colors.gridLine), width: 0.8, ...(empty ? { dashType: 'dash' } : {}) }
    });
    if (!empty) {
      s.addText(k, { x: 7.07 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: k === 'F' ? 'FFFFFF' : toPptHex(theme.colors.inkDark), margin: 0 });
    }
  });
  s.addText('推迟部分前向，等待反向释放空间 → 峰值显存更低，但可能增加等待。', {
    x: 7.07, y: cardY + 1.24, w: 5.26, h: 0.62,
    fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.28, margin: 0
  });

  // 下方：调度生成的真实三步流程图 (§4.3)
  s.addText('静态调度表生成流程（§4.3）：在显存预算约束下选择低气泡变体', {
    x: 0.78, y: 4.76, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const genSteps = [
    { x: 0.78, w: 3.62, title: '1. 排定首个微批', sub: '安排首个微批的 F/B，并在相邻切片 B 间预留插入空位', fill: theme.colors.surfaceMuted, border: theme.colors.forward },
    { x: 4.86, w: 3.62, title: '2. 按预算 f 填入后续微批', sub: '依据首次反向前允许的前向数 f，依次填入后续微批 F 并衔接 B', fill: theme.colors.surfaceMuted, border: theme.colors.accent },
    { x: 8.94, w: 3.61, title: '3. 重排尾部反向（Fig. 6）', sub: '不改变峰值预算前提下，重排后续反向任务，缩短尾部空闲', fill: '#EEF6EB', border: theme.colors.positive }
  ];
  genSteps.forEach((gs, i) => {
    components.diagramBox(s, {
      x: gs.x, y: 5.18, w: gs.w, h: 1.06,
      title: gs.title, subtitle: gs.sub,
      fill: gs.fill, border: gs.border, titleSize: 15.5, subtitleSize: 13.5
    });
    if (i < 2) {
      components.arrow(s, { x1: gs.x + gs.w + 0.06, y1: 5.71, x2: genSteps[i + 1].x - 0.06, y2: 5.71, color: theme.colors.inkDark, width: 1.8 });
    }
  });

  s.addText('注：实际性能同时取决于通信、算子效率与并行配置搜索，选型目标是在满足显存预算的方案中寻找最优组合（而非最大 f 永远最快）。', {
    x: 0.78, y: 6.38, w: 11.77, h: 0.36,
    fontFace: fontSans, fontSize: 13.5, color: toPptHex(theme.colors.inkMuted), valign: 'middle', margin: 0
  });

  s.addNotes(
    '【3:37–3:53｜A 收束并承接下一章】在真实 GPU 上，总显存扣除参数、梯度、优化器状态和临时空间后，剩下的就是激活预算。预算宽松时，可以提前安排更多前向，气泡较少但峰值较高；预算紧张时，就推迟部分前向，等反向释放空间后再插进来，用一定等待换取更低显存。论文按下方三步离线生成调度表：先排首个微批并预留空位，再按预算填入后续微批，最后在不改变峰值的前提下重排尾部反向以缩短空闲。（备注：原论文 Fig. 5 在 p=4,v=2,s=2,n=2 下给出 f=8/5/4 对应峰值 A/2、5A/16、A/4 的变体及 Fig. 6 依赖优先重排算法，详见附录。）至此，SVPP 通过调度控制了同时驻留的激活数据；但静态调度表中的时间槽并不等长，而且 GPU 在等待其他阶段时仍会空闲。下面看论文如何利用这些等待时间。'
  );
}
