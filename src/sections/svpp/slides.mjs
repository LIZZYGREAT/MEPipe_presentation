import { toPptHex } from '../../theme/tokens.mjs';

/**
 * 板块 02：SVPP 切片级流水线调度（汇报者 A，7 页共 126s）
 * SV-01 Attention 的执行结构与显存占用 (23s，新增独立机制页)
 * SV-02 序列切片与模型层、GPU 的关系 (15s，扩大主图、去除重复小图)
 * SV-03 切片任务的三类依赖 (16s)
 * SV-04 SVPP 静态调度规则 (18s，回扣显存两因素)
 * SV-05 SVPP 与 TeraPipe 调度对比 (23s，核心动画)
 * SV-06 VPP 模型块划分 (15s)
 * SV-07 显存预算与调度生成 (16s)
 */
export async function addSvppSlides(ctx) {
  addAttentionArchSlide(ctx);
  addSliceLayerArchSlide(ctx);
  addSliceDepsSlide(ctx);
  addCoreRulesSlide(ctx);
  addScheduleAnimationSlide(ctx);
  addVppChunksSlide(ctx);
  addMemoryBudgetSlide(ctx);
}

const SEC_BADGE = '02  SVPP 切片级调度';

// ============================================================================
// SV-01：单层因果 Attention 的执行结构与显存占用（23s，新增独立重点页）
// ============================================================================
function addAttentionArchSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-attention-arch',
    layout: 'content',
    badge: SEC_BADGE,
    title: '序列切片在 Attention 层中的计算过程',
    source: '§4.1 · Fig. 3（单层因果 Attention 教学示意，省略多头与其他 Block 算子）',
    seconds: 23
  });

  // 顶部显存性质统一图例（严格遵循 v2 规范：参数中性深色，绝不使用绿色 W 任务色）
  const legY = 1.14;
  const legItems = [
    { x: 0.78, fill: '#334155', border: '#1E293B', dash: null, label: '共享参数（W_{Q/K/V/O}）', w: 2.38 },
    { x: 3.24, fill: theme.colors.activationSoft, border: theme.colors.activation, dash: null, label: '激活 / 待使用数据', w: 2.1 },
    { x: 5.42, fill: '#FFFFFF', border: theme.colors.activation, dash: 'dash', label: '同层历史 K/V（训练依赖，非推理 KV cache）', w: 3.92 },
    { x: 9.42, fill: '#E2E8F0', border: theme.colors.border, dash: null, label: '算子中间量 / 工作区', w: 2.3 }
  ];
  legItems.forEach((it) => {
    s.addShape(pptx.ShapeType.rect, {
      x: it.x, y: legY + 0.04, w: 0.24, h: 0.2,
      fill: { color: toPptHex(it.fill) },
      line: { color: toPptHex(it.border), width: 1.2, ...(it.dash ? { dashType: it.dash } : {}) }
    });
    s.addText(components.math(it.label, { fontSize: 12.5, bold: true, color: theme.colors.inkDark }), {
      x: it.x + 0.3, y: legY, w: it.w, h: 0.28, valign: 'middle', margin: 0
    });
  });

  // 上半主图容器：当前切片 Slice i 的 Attention 计算数据流
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.94, y: 1.5127, w: 11.77, h: 3.0,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.border), width: 1.0 }, rectRadius: 0.08
  });

  // 顶部同层历史 K/V 虚线存储区
  s.addShape(pptx.ShapeType.roundRect, {
    x: 4.59, y: 1.63, w: 3.7197, h: 0.64,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.activation), width: 1.5, dashType: 'dash' }, rectRadius: 0.06
  });
  s.addText(components.math('本层历史 K_{<i}, V_{<i}（保存在本 GPU 本地）', { fontSize: 12.5, bold: true, color: theme.colors.activation }), {
    x: 4.67, y: 1.68, w: 3.7197, h: 0.6, align: 'center', valign: 'middle', margin: 0
  });

  // 1. 当前切片输入 Xi（紫色）
  components.diagramBox(s, {
    x: 1.02, y: 2.7485, w: 1.1725, h: 0.96,
    textX: 1.11, textY: 2.8, textW: 1.02,
    title: '切片输入 X_{i}', subtitle: '激活',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 14, subtitleSize: 11
  });

  // 2. Q/K/V 投影与共享参数 W_Q/W_K/W_V（中性深色）
  const projRows = [
    { y: 2.06, wX: 2.4125, wY: 2.06, wTextX: 2.46, wTextY: 2.1, wLbl: 'W_{Q}', pLbl: 'Q_{i} = X_{i} W_{Q}', ax2: 3.18, ay2: 2.33 },
    { y: 2.9, wX: 2.4125, wY: 2.9, wTextX: 2.4527, wTextY: 2.94, wLbl: 'W_{K}', pLbl: 'K_{i} = X_{i} W_{K}', ax2: 3.2, ay2: 3.22 },
    { y: 3.74, wX: 2.41, wY: 3.76, wTextX: 2.4527, wTextY: 3.79, wLbl: 'W_{V}', pLbl: 'V_{i} = X_{i} W_{V}', ax2: 3.18, ay2: 4.01 }
  ];
  projRows.forEach((pr) => {
    components.diagramBox(s, {
      x: pr.wX, y: pr.wY, w: 0.62, h: 0.54,
      textX: pr.wTextX, textY: pr.wTextY,
      title: pr.wLbl, fill: '#334155', border: '#1E293B', titleColor: '#FFFFFF', titleSize: 12.5, radius: 0.04
    });
    components.diagramBox(s, {
      x: 3.2, y: pr.y, w: 1.28, h: 0.54,
      title: pr.pLbl, fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 12.5, radius: 0.04
    });
    components.arrow(s, { x1: 2.18, y1: 3.22, x2: pr.ax2, y2: pr.ay2, color: theme.colors.activation, width: 1.3 });
  });
  s.addText('所有切片共享参数', {
    x: 2.26, y: 1.68, w: 1.38, h: 0.28, align: 'center',
    fontFace: fontSans, fontSize: 11.5, bold: true, color: '#334155', margin: 0
  });

  // 3. 逻辑序列组合 K_{≤i} / V_{≤i}（历史 + 当前）
  components.diagramBox(s, {
    x: 4.86, y: 2.86, w: 1.38, h: 0.58,
    title: 'K_{≤i} = [K_{<i}; K_{i}]', subtitle: '历史+当前 K',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 12, subtitleSize: 10.5, dash: 'dash'
  });
  components.diagramBox(s, {
    x: 4.86, y: 3.7, w: 1.38, h: 0.58,
    title: 'V_{≤i} = [V_{<i}; V_{i}]', subtitle: '历史+当前 V',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 12, subtitleSize: 10.5, dash: 'dash'
  });
  // 历史 K/V 虚线连向 K_{≤i} / V_{≤i}
  components.arrow(s, { x1: 5.55, y1: 2.28, x2: 5.55, y2: 2.84, color: theme.colors.activation, width: 1.5, dash: 'dash' });
  components.arrow(s, { x1: 4.47, y1: 3.17, x2: 4.87, y2: 3.1673, color: theme.colors.activation, width: 1.4 });
  components.arrow(s, { x1: 4.47, y1: 4.01, x2: 4.86, y2: 4.01, color: theme.colors.activation, width: 1.4 });
  components.arrow(s, { x1: 6.46, y1: 2.28, x2: 6.46, y2: 4.1477, color: theme.colors.activation, width: 1.3, dash: 'dash', endArrow: null });
  components.arrow(s, { x1: 6.46, y1: 4.1041, x2: 6.26, y2: 4.1041, color: theme.colors.activation, width: 1.3, dash: 'dash' });

  // 4. Score -> Mask+Softmax -> Weighted Sum Oi（浅灰算子中间量）
  components.diagramBox(s, {
    x: 6.66, y: 2.38, w: 1.52, h: 0.72,
    textW: 1.32,
    title: '相关性 Score', subtitle: 'Q_{i} K_{≤i}^{T} / √d_{k}',
    fill: '#E2E8F0', border: theme.colors.inkMuted, titleSize: 12.5, subtitleSize: 11.5
  });
  components.diagramBox(s, {
    x: 8.46, y: 2.38, w: 1.48, h: 0.72,
    title: '因果掩码 + Softmax', subtitle: 'P_{i} = softmax(S_{i}+M_{i})',
    fill: '#E2E8F0', border: theme.colors.inkMuted, titleSize: 12, subtitleSize: 10.5
  });
  components.diagramBox(s, {
    x: 8.46, y: 3.56, w: 1.48, h: 0.68,
    title: '加权求和 O_{i}', subtitle: 'O_{i} = P_{i} V_{≤i}',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 12.5, subtitleSize: 11.5
  });

  // 连线：Qi -> Score, K_{≤i} -> Score -> Mask/Softmax -> Oi, V_{≤i} -> Oi
  components.arrow(s, { x1: 4.5, y1: 2.33, x2: 6.64, y2: 2.6, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 6.26, y1: 3.06, x2: 6.64, y2: 2.86, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 8.2, y1: 2.74, x2: 8.44, y2: 2.74, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 9.2, y1: 3.12, x2: 9.2, y2: 3.54, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 6.26, y1: 3.9333, x2: 8.44, y2: 3.9333, color: theme.colors.inkDark, width: 1.5 });

  // 5. 输出投影 WO -> 输出隐藏状态 Yi
  components.diagramBox(s, {
    x: 10.34, y: 2.7, w: 0.74, h: 0.54,
    title: 'W_{O}', fill: '#334155', border: '#1E293B', titleColor: '#FFFFFF', titleSize: 13, radius: 0.04
  });
  components.diagramBox(s, {
    x: 10.22, y: 3.56, w: 1.04, h: 0.68,
    title: '输出投影', subtitle: 'O_{i} W_{O}',
    fill: '#E2E8F0', border: theme.colors.inkMuted, titleSize: 12.5, subtitleSize: 11.5
  });
  components.diagramBox(s, {
    x: 11.46, y: 3.48, w: 0.96, h: 0.84,
    title: '输出 Y_{i}', subtitle: '送下一层',
    fill: theme.colors.activationSoft, border: theme.colors.activation, titleSize: 13.5, subtitleSize: 11
  });
  components.arrow(s, { x1: 9.96, y1: 3.9, x2: 10.2, y2: 3.9, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 10.71, y1: 3.26, x2: 10.71, y2: 3.54, color: '#334155', width: 1.4 });
  components.arrow(s, { x1: 11.28, y1: 3.9, x2: 11.44, y2: 3.9, color: theme.colors.forward, width: 1.6 });

  s.addText('注：FlashAttention 等算子不必显式保存完整 T×T Score 矩阵；图中连线表示数据依赖。', {
    x: 8.54, y: 1.68, w: 3.87, h: 0.44, align: 'right', valign: 'middle',
    fontFace: fontSans, fontSize: 11.5, color: toPptHex(theme.colors.inkMuted), margin: 0
  });

  // 下半辅助图：两切片对照（同一 GPU、同一 Attention Layer、同一样本）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 4.66, w: 5.2, h: 1.48,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.forward), width: 1.1 }, rectRadius: 0.08
  });
  s.addText(components.math('Slice 0（前序 Token）：仅需自身 K_{0}, V_{0}', { fontSize: 15, bold: true, color: theme.colors.forward }), {
    x: 0.96, y: 4.74, w: 4.86, h: 0.3, margin: 0
  });
  s.addText(components.math('X_{0} 投影得到 Q_{0}, K_{0}, V_{0} → 用自身 K_{0}, V_{0} 算出隐藏状态 Y_{0}；\n完成后 K_{0}, V_{0} 保留在本层，供后续 Slice 及反向传播使用。', { fontSize: 13.5, color: theme.colors.ink }), {
    x: 0.96, y: 5.08, w: 4.86, h: 0.92, lineSpacingMultiple: 1.32, margin: 0
  });

  // 中间紫色虚线箭头连接 Slice 0 -> Slice 1
  components.arrow(s, { x1: 6.02, y1: 5.4, x2: 7.3, y2: 5.4, color: theme.colors.activation, width: 2.0, dash: 'dash' });
  s.addText(components.math('本地保留\nK_{0}, V_{0}', { fontSize: 12.5, bold: true, color: theme.colors.activation }), {
    x: 6.08, y: 4.82, w: 1.18, h: 0.52, align: 'center', valign: 'middle', margin: 0
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 7.34, y: 4.66, w: 5.21, h: 1.48,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.accent), width: 1.1 }, rectRadius: 0.08
  });
  s.addText(components.math('Slice 1（后序 Token）：读取本层 K_{0}, V_{0} + 自身 K_{1}, V_{1}', { fontSize: 15, bold: true, color: theme.colors.accent }), {
    x: 7.42, y: 4.7533, w: 5.03, h: 0.3, margin: 0
  });
  s.addText(components.math('X_{1} 投影得到 Q_{1}, K_{1}, V_{1} → 结合本地历史 K_{0}, V_{0} 与当前 K_{1}, V_{1}\n计算(切片内仍保留因果掩码)→ 注意力计算范围大于 Slice 0。', { fontSize: 13.5, color: theme.colors.ink }), {
    x: 7.4, y: 5.08, w: 5.15, h: 0.92, lineSpacingMultiple: 1.32, margin: 0
  });

  // 底部简洁正文结论（v2 建议）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.26, w: 11.77, h: 0.58,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('当前切片先通过共享投影参数生成 Q、K、V；因果注意力使用本层历史 K/V 与当前 K/V 计算输出，保留的激活及历史 K/V 将在后续计算中继续使用。', {
    x: 0.98, y: 6.3, w: 11.37, h: 0.5, valign: 'middle',
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addNotes(
    '【1:58–2:21｜A 接棒 B】为什么可以把一个样本沿 Token 序列切片？看单层因果 Attention 的计算过程：当前切片输入 Xᵢ 先通过所有切片共享的三组权重 W_Q、W_K、W_V 映射成 Q、K、V，再用 Q 和 K 计算相关性、经因果掩码和 Softmax 后对 V 加权，最后做输出投影。因为因果注意力只看自身和前文，Slice 0 只需自己的 K₀、V₀，算完后把 K₀、V₀ 保存在本层；Slice 1 读取这些本地历史 K₀、V₀ 再拼上自己的 K₁、V₁ 完成计算。注意深色框是共享的模型参数，紫色是保存在显存中的激活和跨切片历史 K/V（不是推理阶段的 KV cache），而且 Slice 1 的注意力范围更大，也为第三章的不均衡埋下伏笔。'
  );
}

// ============================================================================
// SV-02：序列切片、Layer 与 Stage 的关系（15s，原第 7 页左图扩大，去除重复小图）
// ============================================================================
function addSliceLayerArchSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-slice-layer-arch',
    layout: 'content',
    badge: SEC_BADGE,
    title: '序列切片、模型层与 GPU 阶段的关系',
    source: '§2.1–2.2 · §4.1 · Fig. 3（普通 PP 示例 v = 1）',
    seconds: 15
  });

  s.addText('同一微批的两个 Slice 依次穿过所有层：每层独立生成并本地保留本层 K/V，阶段边界仅跨卡传隐藏状态', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  // 左侧 Token 序列输入
  components.diagramBox(s, {
    x: 0.78, y: 2.1, w: 1.38, h: 0.92,
    title: 'Slice 0', subtitle: '前序 Token',
    fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 15.5, subtitleSize: 12.5
  });
  components.diagramBox(s, {
    x: 0.78, y: 3.84, w: 1.38, h: 0.92,
    title: 'Slice 1', subtitle: '后序 Token',
    fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 15.5, subtitleSize: 12.5
  });

  // Stage 0 / GPU 0 容器（宽阔清晰）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 2.52, y: 1.66, w: 4.46, h: 3.42,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.accent), width: 1.6 }, rectRadius: 0.08
  });
  s.addText('GPU 0 / Stage 0（持有 Layer 0–1）', {
    x: 2.66, y: 1.74, w: 4.18, h: 0.3, align: 'center',
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  // Stage 1 / GPU 1 容器
  s.addShape(pptx.ShapeType.roundRect, {
    x: 8.08, y: 1.66, w: 4.47, h: 3.42,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.accent), width: 1.6 }, rectRadius: 0.08
  });
  s.addText('GPU 1 / Stage 1（持有 Layer 2–3）', {
    x: 8.22, y: 1.74, w: 4.18, h: 0.3, align: 'center',
    fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  const layerCols = [
    { x: 2.78, name: 'Layer 0', s0TextX: 2.7733, s0TextW: 1.7, s1TextX: 2.82, s1TextW: 1.6 },
    { x: 5.04, name: 'Layer 1', s0TextX: 5.06, s0TextW: 1.74, s1TextX: 5.1, s1TextW: 1.54 },
    { x: 8.34, name: 'Layer 2', s0TextX: 8.38, s0TextW: 1.7, s1TextX: 8.38, s1TextW: 1.54 },
    { x: 10.6, name: 'Layer 3', s0TextX: 10.6, s0TextY: 2.19, s0TextW: 1.7067, s1TextX: 10.64, s1TextW: 1.54 }
  ];
  const nodeW = 1.66;
  const nodeH = 0.84;
  const yS0 = 2.14;
  const yS1 = 3.88;

  layerCols.forEach((col, i) => {
    components.diagramBox(s, {
      x: col.x, y: yS0, w: nodeW, h: nodeH,
      textX: col.s0TextX, textY: col.s0TextY, textW: col.s0TextW,
      title: `${col.name} · F`, subtitle: 'Slice 0（生成本层 KV）',
      fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14.5, subtitleSize: 11.5
    });
    components.diagramBox(s, {
      x: col.x, y: yS1, w: nodeW, h: nodeH,
      textX: col.s1TextX, textW: col.s1TextW,
      title: `${col.name} · F`, subtitle: 'Slice 1（读本层 KV）',
      fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14.5, subtitleSize: 11.5
    });
    // 同层虚线本地 KV 依赖
    components.arrow(s, {
      x1: col.x + nodeW / 2, y1: yS0 + nodeH + 0.03,
      x2: col.x + nodeW / 2, y2: yS1 - 0.03,
      color: theme.colors.activation, width: 1.8, dash: 'dash'
    });
    s.addText('本层 K/V 本地依赖', {
      x: col.x - 0.08, y: 3.24, w: nodeW + 0.16, h: 0.3, align: 'center',
      fontFace: fontSans, fontSize: 12, bold: true, color: toPptHex(theme.colors.activation), margin: 0
    });

    if (i < layerCols.length - 1) {
      const nextX = layerCols[i + 1].x;
      const isCrossGpu = i === 1;
      components.arrow(s, {
        x1: col.x + nodeW + 0.04, y1: yS0 + nodeH / 2,
        x2: nextX - 0.04, y2: yS0 + nodeH / 2,
        color: isCrossGpu ? theme.colors.highlight : theme.colors.forward, width: isCrossGpu ? 2.4 : 1.7
      });
      components.arrow(s, {
        x1: col.x + nodeW + 0.04, y1: yS1 + nodeH / 2,
        x2: nextX - 0.04, y2: yS1 + nodeH / 2,
        color: isCrossGpu ? theme.colors.highlight : theme.colors.forward, width: isCrossGpu ? 2.4 : 1.7
      });
      if (isCrossGpu) {
        s.addShape(pptx.ShapeType.roundRect, {
          x: 7.06, y: 2.18, w: 0.94, h: 0.56,
          fill: { color: '#FEF2F2' }, line: { color: toPptHex(theme.colors.highlight), width: 1.0 }, rectRadius: 0.05
        });
        s.addText('跨卡\n隐藏状态', {
          x: 7.06, y: 2.18, w: 0.94, h: 0.56, align: 'center', valign: 'middle',
          fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
        });
        s.addShape(pptx.ShapeType.roundRect, {
          x: 7.06, y: 3.92, w: 0.94, h: 0.56,
          fill: { color: '#FEF2F2' }, line: { color: toPptHex(theme.colors.highlight), width: 1.0 }, rectRadius: 0.05
        });
        s.addText('跨卡\n隐藏状态', {
          x: 7.06, y: 3.92, w: 0.94, h: 0.56, align: 'center', valign: 'middle',
          fontFace: fontSans, fontSize: 11.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
        });
      }
    }
  });

  components.arrow(s, { x1: 2.2, y1: 2.56, x2: 2.74, y2: 2.56, color: theme.colors.forward, width: 1.7 });
  components.arrow(s, { x1: 2.2, y1: 4.3, x2: 2.74, y2: 4.3, color: theme.colors.forward, width: 1.7 });

  // 底部两条清晰说明：概念区分 + 与 CP 的区别
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.26, w: 11.77, h: 1.54,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText(
    [
      components.sans('概念区分：', { bold: true, fontSize: 15.5, color: theme.colors.accent }),
      components.sans('Layer 是模型真实层；Stage 是物理流水线阶段（普通 PP 示例 v=1 对应连续层，VPP 下可含多个 Chunk）；Slice 切分输入 Token 序列，不切分权重。每层由自身输入与参数独立生成 K/V，不把 Layer 0 的 K/V 传给 Layer 1。\n', { fontSize: 14.5, color: theme.colors.ink }),
      components.sans('与 CP 的区别：', { bold: true, fontSize: 15.5, color: theme.colors.positive }),
      components.sans('PP/SPP 中历史 K/V 在本层 GPU 内使用，跨阶段主要发送隐藏状态与反向梯度；CP 将序列分布到不同 GPU，需要在 Attention 层交换上下文。', { fontSize: 14.5, color: theme.colors.inkDark })
    ],
    { x: 0.98, y: 5.34, w: 11.37, h: 1.38, lineSpacingMultiple: 1.32, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【2:21–2:36｜A】把刚才的单层 Attention 放回多层、多 GPU 结构里看：每个 Layer 都会用自己的输入和参数重新生成本层的 K/V，不会把 Layer 0 的 K/V 直接传给 Layer 1。两个切片沿实线向前穿过每一层，本层的历史 K/V 留在该层所在的 GPU 本地，只有跨 GPU 边界处才发送隐藏状态（反向则逆向传回隐藏状态梯度）。这就是 SPP 能够沿序列切片而不引入 CP 式层内跨卡通信的根本原因。'
  );
}

// ============================================================================
// SV-03：切片任务的三类依赖（16s，原第 8 页微调，§4.1, Fig. 3–4a）
// ============================================================================
function addSliceDepsSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-slice-deps',
    layout: 'split',
    badge: SEC_BADGE,
    title: '从张量依赖过渡到 Stage 粒度的切片任务依赖',
    source: '§4.1 · Fig. 3 & Fig. 4(a)',
    seconds: 16
  });

  s.addText('单微批 m0（2 个 Slice × 4 个 Stage）的前向与反向依赖图', {
    x: 0.78, y: 1.22, w: 7.35, h: 0.34,
    fontFace: fontSans, fontSize: 17.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const stageXs = [1.56, 3.12, 4.68, 6.24];
  const bw = 1.06;
  const bh = 0.56;

  stageXs.forEach((sx, i) => {
    s.addText(`Stage ${i}`, {
      x: sx, y: 1.62, w: bw, h: 0.28, align: 'center',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
    });
  });

  const fy0 = 1.96;
  const fy1 = 2.94;
  s.addText('Slice 0', { x: 0.78, y: fy0, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });
  s.addText('Slice 1', { x: 0.78, y: fy1, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.forward), margin: 0 });

  stageXs.forEach((sx, i) => {
    components.diagramBox(s, { x: sx, y: fy0, w: bw, h: bh, title: `F(s0, St${i})`, fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 13 });
    components.diagramBox(s, { x: sx, y: fy1, w: bw, h: bh, title: `F(s1, St${i})`, fill: theme.colors.forwardRamp[2], border: theme.colors.gridLine, titleColor: '#FFFFFF', titleSize: 13 });
    components.arrow(s, { x1: sx + bw / 2, y1: fy0 + bh + 0.02, x2: sx + bw / 2, y2: fy1 - 0.02, color: theme.colors.activation, width: 1.6, dash: 'dash' });
    if (i < 3) {
      components.arrow(s, { x1: sx + bw + 0.03, y1: fy0 + bh / 2, x2: stageXs[i + 1] - 0.03, y2: fy0 + bh / 2, color: theme.colors.forward, width: 1.7 });
      components.arrow(s, { x1: sx + bw + 0.03, y1: fy1 + bh / 2, x2: stageXs[i + 1] - 0.03, y2: fy1 + bh / 2, color: theme.colors.forward, width: 1.7 });
    }
  });

  // F -> B 折返条件箭头（保留用户手工修订的宽框与 14pt 字号）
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

  const by1 = 4.58;
  const by0 = 5.56;
  s.addText('Slice 1', { x: 0.78, y: by1, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });
  s.addText('Slice 0', { x: 0.78, y: by0, w: 0.72, h: bh, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: toPptHex(theme.colors.backward), margin: 0 });

  stageXs.forEach((sx, i) => {
    components.diagramBox(s, { x: sx, y: by1, w: bw, h: bh, title: `B(s1, St${i})`, fill: theme.colors.backwardRamp[2], border: theme.colors.gridLine, titleColor: theme.colors.inkDark, titleSize: 13 });
    components.diagramBox(s, { x: sx, y: by0, w: bw, h: bh, title: `B(s0, St${i})`, fill: theme.colors.backwardRamp[0], border: theme.colors.backward, titleSize: 13 });
    components.arrow(s, { x1: sx + bw / 2, y1: by1 + bh + 0.02, x2: sx + bw / 2, y2: by0 - 0.02, color: theme.colors.activation, width: 1.6, dash: 'dash' });
    if (i > 0) {
      components.arrow(s, { x1: sx - 0.03, y1: by1 + bh / 2, x2: stageXs[i - 1] + bw + 0.03, y2: by1 + bh / 2, color: theme.colors.backward, width: 1.7 });
      components.arrow(s, { x1: sx - 0.03, y1: by0 + bh / 2, x2: stageXs[i - 1] + bw + 0.03, y2: by0 + bh / 2, color: theme.colors.backward, width: 1.7 });
    }
  });
  // v2 要求：在反向虚线箭头旁标出“∂K₀、∂V₀ 的额外贡献”
  s.addText(components.math('∂K_{0}, ∂V_{0} 的额外贡献（本层本地累加）', { fontSize: 12, bold: true, color: theme.colors.activation }), {
    x: 2.38, y: 5.2, w: 3.45, h: 0.28, align: 'center', margin: 0
  });

  s.addText(components.math('实线：跨 Stage 隐藏状态 / 隐藏状态梯度     \n 虚线：同 Stage 内本层 K/V 与 ∂K_{0}, ∂V_{0} 贡献', { fontSize: 13.5, bold: true, color: theme.colors.inkMuted }), {
    x: 0.65, y: 6.32, w: 7.45, h: 0.48, margin: 0
  });

  const rules = [
    {
      y: 1.56,
      h: 1.54,
      title: '1. 前向依赖（F → F）',
      accent: theme.colors.forward,
      text: '同一切片须先取得上一 Stage 输出；后序切片还需要当前 Stage 各层保存的前序 K/V。'
    },
    {
      y: 3.3,
      h: 1.54,
      title: '2. 反向启动条件（F → B）',
      accent: theme.colors.highlight,
      text: '论文采用的调度在同一微批所有切片完成前向后启动该微批反向，无需等待其他微批全部完成前向。'
    },
    {
      y: 5.14,
      h: 1.58,
      titleY: 5.22,
      bodyY: 5.7,
      bodyH: 0.7,
      title: '3. 反向依赖（B → B）',
      accent: theme.colors.backward,
      text: '跨 Stage 逆向回传隐藏状态梯度；同 Stage 内先算后序切片反向，将对早期 K/V 的额外梯度贡献累加后，再完成早期切片反向。'
    }
  ];
  rules.forEach((r) => {
    components.callout(s, {
      x: 8.32, y: r.y, w: 4.23, h: r.h,
      titleY: r.titleY,
      bodyY: r.bodyY,
      bodyH: r.bodyH,
      title: r.title,
      accent: r.accent,
      body: [components.sans(r.text, { fontSize: 15, color: theme.colors.ink })]
    });
  });

  s.addNotes(
    '【2:36–2:52｜A】从张量依赖抽象到 Stage 粒度的任务，调度必须遵守三类依赖：第一，前向任务既沿实线依赖上一 Stage 的隐藏状态，也沿虚线依赖同 Stage 的前序 K/V；第二，论文采用的调度在同一个微批所有切片完成前向后启动该微批反向（不代表所有训练系统都必须等全序列才算局部梯度）；第三，反向沿实线跨 Stage 逆向回传隐藏状态梯度，同 Stage 内必须先算 Slice 1 反向、把 ∂K₀ 和 ∂V₀ 的额外梯度贡献本地累加给 Slice 0，再算 Slice 0 反向。（备注：早期 K/V 的总梯度包含自身注意力分支与后续切片使用它所产生的分支之和。）'
  );
}

// ============================================================================
// SV-04：SVPP 静态调度规则（18s，简化并回扣 BG-04 显存两因素，§4.1–4.3）
// ============================================================================
function addCoreRulesSlide(ctx) {
  const { pptx, components, theme } = ctx;
  const fontSans = theme.fonts.sans;

  const s = ctx.addSlide({
    id: 'svpp-core-rules',
    layout: 'split',
    badge: SEC_BADGE,
    title: 'SVPP 的静态调度规则：交错前反向控制驻留激活',
    source: '§4.1–4.3',
    seconds: 18
  });

  s.addText('离线构造静态 F/B 调度表的三步规则', {
    x: 0.78, y: 1.2, w: 5.5, h: 0.36,
    fontFace: fontSans, fontSize: 18.5, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const steps = [
    { num: '步骤 1', accent: theme.colors.forward, text: '先排定首个微批各切片的 F/B，并在相邻不同切片的 B 之间预留可插入位置。' },
    { num: '步骤 2', accent: theme.colors.accent, text: '按显存预算在空位插入后续微批的 F，达到预算上限后推迟新 F，待 B 释放后再排。' },
    { num: '步骤 3', accent: theme.colors.positive, text: '全部微批排定后，消除末尾不必要空位并对尾部反向做依赖优先重排。' }
  ];

  steps.forEach((st, i) => {
    const sy = 1.68 + i * 1.16;
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.78, y: sy, w: 5.45, h: 1.0,
      fill: { color: toPptHex(theme.colors.bgSoft) },
      line: { color: toPptHex(theme.colors.border), width: 1.0 },
      rectRadius: 0.06
    });
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.94, y: sy + 0.16, w: 0.96, h: 0.34,
      fill: { color: toPptHex(st.accent) }, line: { type: 'none' }, rectRadius: 0.05
    });
    s.addText(st.num, {
      x: 0.94, y: sy + 0.16, w: 0.96, h: 0.34, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: 13.5, bold: true, color: 'FFFFFF', margin: 0
    });
    s.addText(st.text, {
      x: 2.04, y: sy + 0.08, w: 4.05, h: 0.84, valign: 'middle',
      fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.inkDark), lineSpacingMultiple: 1.26, margin: 0
    });
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.69, y: 5.2, w: 5.5, h: 0.8,
    fill: { color: toPptHex(theme.colors.accentSoft) }, line: { type: 'none' }, rectRadius: 0.06
  });
  s.addText('关键区分：以上是离线生成静态 F/B 调度表的规则，不是运行时遇到 OOM 后再临时停等。', {
    x: 0.78, y: 5.26, w: 5.3, h: 0.68, valign: 'middle',
    fontFace: fontSans, fontSize: 14.5, bold: true, color: toPptHex(theme.colors.accent), lineSpacingMultiple: 1.28, margin: 0
  });

  // 右侧：TeraPipe vs SVPP Stage 0 流程与驻留块对照
  s.addText('Stage 0 执行顺序与激活块变化对照（p=4, n=4, s=2）', {
    x: 6.56, y: 1.14, w: 6.057, h: 0.42,
    fontFace: fontSans, fontSize: 18, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.56, y: 1.68, w: 5.99, h: 2.02,
    fill: { color: '#FFFFFF' }, line: { color: toPptHex(theme.colors.border), width: 1.1 }, rectRadius: 0.08
  });
  s.addText('TeraPipe 策略：所有前向排在反向之前', {
    x: 6.76, y: 1.78, w: 5.5, h: 0.3,
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });
  components.diagramBox(s, { x: 6.76, y: 2.16, w: 2.52, h: 0.6, title: '连续 8 个前向 F', subtitle: '全部 4 个微批的切片', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 9.64, y: 2.16, w: 0.92, h: 0.6, title: '等待', fill: '#FFFFFF', border: theme.colors.border, titleColor: theme.colors.inkMuted, titleSize: 13.5, dash: 'dash' });
  components.diagramBox(s, { x: 10.88, y: 2.16, w: 1.48, h: 0.6, title: '连续 8 个 B', subtitle: '开始释放', fill: theme.colors.backwardRamp[1], border: theme.colors.backward, titleSize: 14, subtitleSize: 11.5 });
  components.arrow(s, { x1: 9.3, y1: 2.46, x2: 9.62, y2: 2.46, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 10.58, y1: 2.46, x2: 10.86, y2: 2.46, color: theme.colors.inkDark, width: 1.5 });

  s.addText('激活驻留：', { x: 6.76, y: 3.04, w: 1.12, h: 0.42, valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  for (let i = 0; i < 8; i++) {
    s.addShape(pptx.ShapeType.rect, { x: 7.9 + i * 0.42, y: 3.08, w: 0.36, h: 0.34, fill: { color: toPptHex(theme.colors.activation) }, line: { color: toPptHex(theme.colors.gridLine), width: 0.8 } });
  }
  s.addText('峰值 8 块', { x: 11.32, y: 3.04, w: 1.1, h: 0.42, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.highlight), margin: 0 });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.56, y: 3.92, w: 5.99, h: 2.08,
    fill: { color: '#F6FAF7' }, line: { color: toPptHex(theme.colors.positive), width: 1.4 }, rectRadius: 0.08
  });
  s.addText('SVPP 重排：部分前向移至反向释放之后', {
    x: 6.76, y: 4.02, w: 5.5, h: 0.3,
    fontFace: fontSans, fontSize: 16, bold: true, color: toPptHex(theme.colors.positive), margin: 0
  });
  components.diagramBox(s, { x: 6.76, y: 4.4, w: 1.55, h: 0.6, title: '前 5 个 F', subtitle: '达预算上限', fill: theme.colors.forwardRamp[1], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 8.62, y: 4.4, w: 1.18, h: 0.6, title: '提前 B', subtitle: '释放 1 块', fill: theme.colors.backwardRamp[2], border: theme.colors.backward, titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 10.1, y: 4.4, w: 1.05, h: 0.6, title: '插入 F', subtitle: '补 1 块', fill: theme.colors.forwardRamp[2], border: theme.colors.forward, titleColor: '#FFFFFF', subtitleColor: '#EEF2FF', titleSize: 14, subtitleSize: 11.5 });
  components.diagramBox(s, { x: 11.42, y: 4.4, w: 0.94, h: 0.6, title: 'B/F 交错', subtitle: '持续释放', fill: theme.colors.surfaceMuted, border: theme.colors.positive, titleColor: theme.colors.positive, titleSize: 13, subtitleSize: 11 });
  components.arrow(s, { x1: 8.33, y1: 4.7, x2: 8.6, y2: 4.7, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 9.82, y1: 4.7, x2: 10.08, y2: 4.7, color: theme.colors.inkDark, width: 1.5 });
  components.arrow(s, { x1: 11.17, y1: 4.7, x2: 11.4, y2: 4.7, color: theme.colors.inkDark, width: 1.5 });

  s.addText('激活驻留：', { x: 6.76, y: 5.26, w: 1.12, h: 0.42, valign: 'middle', fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0 });
  for (let i = 0; i < 8; i++) {
    const used = i < 5;
    s.addShape(pptx.ShapeType.rect, {
      x: 7.9 + i * 0.42, y: 5.3, w: 0.36, h: 0.34,
      fill: { color: toPptHex(used ? theme.colors.activation : '#FFFFFF') },
      line: { color: toPptHex(used ? theme.colors.gridLine : theme.colors.border), width: 0.8, ...(used ? {} : { dashType: 'dash' }) }
    });
  }
  s.addText('峰值 5 块', { x: 11.32, y: 5.26, w: 1.1, h: 0.42, align: 'right', valign: 'middle', fontFace: fontSans, fontSize: 15, bold: true, color: toPptHex(theme.colors.positive), margin: 0 });

  // 页底回扣 BG-04 显存构成两因素
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 6.18, w: 11.77, h: 0.64,
    fill: { color: toPptHex(theme.colors.activationSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.0 }, rectRadius: 0.06
  });
  s.addText('回扣显存两因素：序列切片使每块激活变小；SVPP 交错调度使峰值同时保存的块数从 8 块减至 5 块。', {
    x: 1.0, y: 6.24, w: 11.35, h: 0.52, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });

  s.addNotes(
    '【2:52–3:10｜A】SVPP 按三条规则在离线阶段生成静态调度表：先排定首个微批的 F/B 并在相邻不同切片的 B 之间预留空位；再按显存预算插入后续微批的 F，达到预算上限后把新 F 推迟到 B 释放之后；最后消除尾部多余空位并重排。回扣前面讲的激活显存两个决定因素：序列切片缩小了单块大小，而 SVPP 交错调度把 Stage 0 同时驻留的块数从 8 块压到 5 块。'
  );
}

// ============================================================================
// SV-05：SVPP 与 TeraPipe 调度对比动画（23s，主动画 Fig. 4a）
// ============================================================================
function addScheduleAnimationSlide(ctx) {
  const { components } = ctx;

  const s = ctx.addSlide({
    id: 'svpp-schedule-animation',
    layout: 'diagram',
    badge: SEC_BADGE,
    title: 'SVPP 与 TeraPipe 的同配置调度动画对比',
    source: '§4.1 · Fig. 4(a)（教学配置 p=4, n=4, s=2, v=1）',
    seconds: 23
  });

  const media = ctx.media('svpp-fig4a-contrast');
  components.video(s, media, {
    x: 0.78, y: 1.16, w: 11.77, h: 5.59, border: false
  });

  s.addNotes(
    '【3:10–3:33｜A（点击播放 svpp-fig4a-contrast，14.0s）】看同配置（p=4, n=4, s=2, v=1，每槽 1 时间单位）的动态对比：上方按 TeraPipe 策略重构，下方是论文 Fig. 4(a) 的 SVPP。注意三个时刻：第一，t=5 时首个微批 m0 完成全部前向，满足反向启动条件；第二，SVPP 在 Stage 0 于 t=8 启动首次反向，并于 t=9 完工释放对应激活块，而上方 TeraPipe 仍在积压全部 8 块；第三，此后 SVPP 每释放 1 块再安排新前向，Stage 0 峰值驻留由 8 块降至 5 块。（备注：共 64 个切片任务、总长 22 步；理想等块模型下单块 A/8，峰值 A → 5A/8，该教学配置激活峰值降 37.5%。）'
  );
}

// ============================================================================
// SV-06：VPP 模型块划分（15s，保留回环图并明确贡献归属与代价，§4.1, §7.3, Fig. 4b）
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
    seconds: 15
  });

  // 左图：普通 PP (v = 1)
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

  // 右图：VPP (v = 2)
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
    components.diagramBox(s, {
      x: gx, y: r1Y, w: vGpuW, h: 0.72,
      title: `C${g} : L${g}`, subtitle: '第 1 轮',
      fill: theme.colors.forwardRamp[0], border: theme.colors.forward, titleSize: 14, subtitleSize: 11.5
    });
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

  s.addText('反向传播沿逻辑模型块逆序回环返回：\n                                 C7 → C6 → … → C4 → C3 → … → C0。', {
    x: 6.38, y: 4.56, w: 6.0, h: 0.42,
    fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(theme.colors.backward), valign: 'middle', margin: 0
  });

  // 底部机制与代价（保留用户修订的 1.62 高度，明确 VPP 是已有技术）
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: 5.36, w: 11.77, h: 1.54,
    fill: { color: toPptHex(theme.colors.surfaceMuted) }, line: { type: 'none' }, rectRadius: 0.08
  });
  s.addText(
    [
      components.sans('作用与贡献：', { bold: true, fontSize: 17, color: theme.colors.accent }),
      components.sans('SPP 切分输入序列，已有技术 VPP 切分模型深度；结合后每次任务为一个 Slice 在一个 Chunk 上的计算，单任务层数更少、有望减少首尾空闲（MEPipe 的贡献在于切片级交错调度与显存约束变体选择）。\n', { fontSize: 16, color: theme.colors.inkDark }),
      components.sans('通信代价：', { bold: true, fontSize: 17, color: theme.colors.highlight }),
      components.sans('均衡划分下每卡总层数不变，但更多虚拟块会增加跨 GPU 边界通信，并非越多 Chunk 越好。', { fontSize: 16, color: theme.colors.ink })
    ],
    { x: 1.02, y: 5.44, w: 11.3, h: 1.38, lineSpacingMultiple: 1.34, valign: 'middle', isTextBox: true, margin: 0 }
  );

  s.addNotes(
    '【3:33–3:48｜A】SPP 切分输入序列，还可以叠加已有的虚拟流水线 VPP 切分模型深度：固定 8 层 4 卡下，每张 GPU 总层数不变，但拆成两个不相邻 Chunk，前向走完 L3 后从 GPU 3 回环到 GPU 0 算 L4，反向逆序回环。结合后单次任务更细、有望减少首尾空闲，但代价是更多跨 GPU 边界通信，并不是 Chunk 越多越好。（备注：Fig. 4(b) 与 Table 3 详细公式归入附录。）'
  );
}

// ============================================================================
// SV-07：显存预算与调度生成（16s，复用 BG-04 显存语义并标注局部示意，§4.2–4.5）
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

  // 顶部：复用 BG-04 中性深色/浅灰/紫色语义的显存预算条
  s.addText('承接显存构成：单卡总容量扣除静态占用与临时空间，剩余部分决定激活预算', {
    x: 0.78, y: 1.2, w: 11.77, h: 0.34,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const barY = 1.62;
  const barH = 0.66;
  const segs = [
    { x: 0.78, w: 5.1, title: '静态占用：参数 + 参数梯度 + 优化器状态', fill: '#334155', color: '#FFFFFF' },
    { x: 5.92, w: 1.85, title: '临时空间', fill: '#E2E8F0', color: theme.colors.inkDark },
    { x: 7.81, w: 4.74, title: '剩余激活预算 → 决定首次反向前允许的 F 数量 f', fill: theme.colors.activation, color: '#FFFFFF' }
  ];
  segs.forEach((sg) => {
    s.addShape(pptx.ShapeType.rect, {
      x: sg.x, y: barY, w: sg.w, h: barH,
      fill: { color: toPptHex(sg.fill) }, line: { color: toPptHex(theme.colors.gridLine), width: 1.0 }
    });
    s.addText(sg.title, {
      x: sg.x + 0.08, y: barY, w: sg.w - 0.16, h: barH, align: 'center', valign: 'middle',
      fontFace: fontSans, fontSize: 14, bold: true, color: toPptHex(sg.color), margin: 0
    });
  });

  // 中部：两类预算变体对比（明确标注“局部调度示意”）
  const cardY = 2.48;
  const cardH = 2.02;

  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.78, y: cardY, w: 5.7, h: cardH,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.forward), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('激活预算较宽松（局部调度示意 · 较大 f）', {
    x: 1.0, y: cardY + 0.14, w: 5.26, h: 0.34,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.accent), margin: 0
  });
  const looseSeq = ['F', 'F', 'F', 'F', 'F', 'F', 'B', 'F', 'B', '…'];
  looseSeq.forEach((k, i) => {
    const isEll = k === '…';
    s.addShape(pptx.ShapeType.rect, {
      x: 1.0 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44,
      fill: { color: isEll ? '#FFFFFF' : toPptHex(k === 'F' ? theme.colors.forwardRamp[2] : theme.colors.backwardRamp[2]) },
      line: { color: toPptHex(isEll ? theme.colors.border : theme.colors.gridLine), width: 0.8 }
    });
    s.addText(k, { x: 1.0 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: k === 'F' ? 'FFFFFF' : toPptHex(theme.colors.inkDark), margin: 0 });
  });
  s.addText('提前安排更多前向任务 → 流水线气泡较少，但激活峰值较高。', {
    x: 1.0, y: cardY + 1.22, w: 5.26, h: 0.62,
    fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.28, margin: 0
  });

  s.addShape(pptx.ShapeType.roundRect, {
    x: 6.85, y: cardY, w: 5.7, h: cardH,
    fill: { color: toPptHex(theme.colors.bgSoft) }, line: { color: toPptHex(theme.colors.activation), width: 1.2 }, rectRadius: 0.08
  });
  s.addText('激活预算较紧张（局部调度示意 · 较小 f）', {
    x: 7.07, y: cardY + 0.14, w: 5.26, h: 0.34,
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.activation), margin: 0
  });
  const tightSeq = ['F', 'F', 'F', '', '', 'B', 'F', 'B', 'F', '…'];
  tightSeq.forEach((k, i) => {
    const empty = k === '' || k === '…';
    s.addShape(pptx.ShapeType.rect, {
      x: 7.07 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44,
      fill: { color: empty ? '#FFFFFF' : toPptHex(k === 'F' ? theme.colors.forwardRamp[2] : theme.colors.backwardRamp[2]) },
      line: { color: toPptHex(empty ? theme.colors.border : theme.colors.gridLine), width: 0.8, ...(k === '' ? { dashType: 'dash' } : {}) }
    });
    if (k !== '') {
      s.addText(k, { x: 7.07 + i * 0.51, y: cardY + 0.62, w: 0.47, h: 0.44, align: 'center', valign: 'middle', fontFace: fontSans, fontSize: 13.5, bold: true, color: k === 'F' ? 'FFFFFF' : toPptHex(theme.colors.inkDark), margin: 0 });
    }
  });
  s.addText('推迟部分前向，等待反向释放空间 → 峰值更低，但等待增多（总任务量相同）。', {
    x: 7.07, y: cardY + 1.22, w: 5.26, h: 0.62,
    fontFace: fontSans, fontSize: 15.5, color: toPptHex(theme.colors.ink), lineSpacingMultiple: 1.28, margin: 0
  });

  // 下方：精简三步生成流程 + 承接第三章过渡句
  s.addText('静态调度表生成三步流程（§4.3）', {
    x: 0.78, y: 4.7, w: 11.77, h: 0.32,
    fontFace: fontSans, fontSize: 17, bold: true, color: toPptHex(theme.colors.inkDark), margin: 0
  });

  const genSteps = [
    { x: 0.78, w: 3.62, title: '1. 排首批并预留空位', sub: '安排首个微批的 F/B，并在相邻切片 B 间留空', fill: theme.colors.surfaceMuted, border: theme.colors.forward },
    { x: 4.86, w: 3.62, title: '2. 按预算插入后续前向', sub: '依据允许的前向数 f 填入后续 F 并衔接 B', fill: theme.colors.surfaceMuted, border: theme.colors.accent },
    { x: 8.94, w: 3.61, title: '3. 调整尾部反向', sub: '不变峰值下重排后续反向，缩短尾部空闲', fill: '#EEF6EB', border: theme.colors.positive }
  ];
  genSteps.forEach((gs, i) => {
    components.diagramBox(s, {
      x: gs.x, y: 5.1, w: gs.w, h: 1.0,
      title: gs.title, subtitle: gs.sub,
      fill: gs.fill, border: gs.border, titleSize: 15.5, subtitleSize: 13.5
    });
    if (i < 2) {
      components.arrow(s, { x1: gs.x + gs.w + 0.06, y1: 5.6, x2: genSteps[i + 1].x - 0.06, y2: 5.6, color: theme.colors.inkDark, width: 1.8 });
    }
  });

  s.addText('遗留问题：即使离线调度顺序合理，真实算子耗时仍不完全相同——如何利用剩余等待时间？', {
    x: 0.78, y: 6.3, w: 11.77, h: 0.42, align: 'center', valign: 'middle',
    fontFace: fontSans, fontSize: 16.5, bold: true, color: toPptHex(theme.colors.highlight), margin: 0
  });

  s.addNotes(
    '【3:48–4:04｜A 收束并承接下一章】承接前面的显存构成图：总容量扣除静态占用和临时空间后，剩余预算决定了首次反向前能排多少个前向。预算宽松时气泡更少、峰值较高；预算紧张时推迟部分前向换取更低显存。调度器按“排首批留空位 → 按预算插前向 → 调整尾部反向”三步离线生成调度表（Fig. 5 三种变体与 Fig. 6 优先级细节见附录）。但即使离线顺序合理，真实算子耗时仍不完全相同，下面看第二项机制如何利用这些剩余等待时间。'
  );
}
