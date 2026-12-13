import { TOKENS, toPptHex } from '../../theme/tokens.mjs';

const { colors, fonts, slide: canvas, fontSize } = TOKENS;
const x0 = canvas.contentX;

function label(slide, value, x, y, w, { size = fontSize.body, color = colors.inkDark, bold = false, align = 'left' } = {}) {
  slide.addText(value, {
    x, y, w, h: 0.53, fontFace: fonts.sans, fontSize: size, bold,
    align, valign: 'middle', color: toPptHex(color), margin: 0, wrap: false
  });
}

function bar(slide, ctx, x, y, width, height, color) {
  slide.addShape(ctx.pptx.ShapeType.rect, {
    x, y, w: width, h: height, fill: { color: toPptHex(color) }, line: { type: 'none' }
  });
}

const memory = {
  id: 'evaluation-memory-budget', title: '34B 模型留给激活值的空间只有约 5 GB',
  subtitle: 'Llama 34B　·　64 张 RTX 4090　·　全局批大小 128　·　流水线 16 阶段',
  source: 'MEPipe §7.4 · Fig. 10 · Table 8', seconds: 15,
  animation: 'memory-budget',
  notes: '0:02–0:17｜点击播放。指显存条：34B 模型用一张 24 GB 卡做一个阶段，留给激活值的只有约 5 GB。DAPPLE 要重算；MEPipe 把序列切成 16 片来调度，省去重算，整轮加速 1.22 倍。'
};
const ablation = {
  id: 'evaluation-weight-ablation', title: 'W 调度让 Stage 6 更早开始梯度同步',
  subtitle: 'Llama 13B　·　64 张 RTX 4090　·　全局批大小 64　·　流水线 8 阶段，每个样本切 4 片',
  source: 'MEPipe §7.5 · Figs. 11–12 · Table 5', seconds: 17,
  animation: 'weight-trace',
  notes: '0:17–0:34｜点击播放。换到 13B，只切换 W 调度。上排每次反向后立即算 W；下排把推迟的 W 集中算完。看两块斜纹的左边：同一阶段提前约 0.20 秒开始同步。放到整轮，性能提高 9.4%。'
};

function addExperiment(ctx, { animation, notes, ...meta }) {
  const slide = ctx.addSlide({ ...meta, layout: 'diagram' });
  ctx.components.video(slide, ctx.media(animation), { x: x0, y: 1.57, w: canvas.contentW });
  slide.addNotes(notes);
}

function addSpeedupSlide(ctx) {
  const slide = ctx.addSlide({
    id: 'evaluation-speedup', layout: 'diagram', title: '同样 64 张卡，小批量的加速最明显',
    subtitle: 'Llama 13B　·　64 张 RTX 4090　·　序列长度 4096　·　每组以最快基线 DAPPLE 的单轮时间为 100%',
    source: 'MEPipe §7.1–7.2 · Fig. 8 · Table 5', seconds: 11
  });
  const plotX = x0 + 2.28;
  const plotW = 6.85;
  const resultX = x0 + 9.55;
  label(slide, '全局批大小', x0, 1.78, 2, { size: fontSize.caption });
  label(slide, '单轮迭代时间占比', plotX, 1.78, 5, { size: fontSize.caption });
  label(slide, '迭代加速比', resultX, 1.78, 2.1, { size: fontSize.caption });
  // 灰细线为同批量的 DAPPLE 全长；深色粗条为 MEPipe 时间占比。
  const results = [[32, 1.68], [64, 1.49], [128, 1.36]];
  for (const [i, [batch, speedup]] of results.entries()) {
    const y = 2.69 + i * 1.22;
    const ratio = 1 / speedup;
    label(slide, String(batch), x0, y, 2, { bold: true, size: 30 });
    bar(slide, ctx, plotX, y + 0.2, plotW, 0.08, colors.border);
    bar(slide, ctx, plotX, y + 0.04, plotW * ratio, 0.4, colors.accent);
    label(slide, Math.round(100 * ratio) + '%', plotX + plotW * ratio - 1.03, y - 0.025, 0.9,
      { size: fontSize.caption, bold: true, align: 'right', color: colors.bg });
    label(slide, speedup.toFixed(2) + '×', resultX, y, 2.1, { size: 31, bold: true });
  }
  label(slide, '深色粗条为 MEPipe，灰线终点为同组 DAPPLE（100%）。', plotX, 6.16, 9.5,
    { size: fontSize.caption, color: colors.inkMuted });
  slide.addNotes('0:34–0:45｜再看整套系统。一批 32 个样本时，MEPipe 一轮只用 DAPPLE 约六成的时间，加速 1.68 倍。批量增至 128，加速仍有 1.36 倍。各组独立归一化。Figure 8、摘要、结论写 1.68×，§7.2 正文写 1.86×，采用图中值。');
}

function addCostSlide(ctx) {
  const slide = ctx.addSlide({
    id: 'evaluation-hardware-cost', layout: 'comparison', title: '每轮都约 6 秒，4090 集群采购价仅为四成',
    subtitle: 'Llama 13B　·　全局批大小 128　·　按论文时期的八卡服务器采购价计算',
    source: 'MEPipe §7.6 · Table 9', seconds: 10
  });
  const timeX = x0 + 4.15;
  const costX = x0 + 8.23;
  const width = 3.2;
  label(slide, '集群配置', x0, 1.78, 3.8, { size: fontSize.caption });
  label(slide, '单轮迭代时间', timeX, 1.78, width, { size: fontSize.caption });
  label(slide, '整机采购价', costX, 1.78, width, { size: fontSize.caption });
  const clusters = [
    { name: '32 张 A100', servers: 4, unitPrice: 15, ms: 6131 },
    { name: '64 张 RTX 4090', servers: 8, unitPrice: 3, ms: 5852 }
  ];
  for (const [i, { name, servers, unitPrice, ms }] of clusters.entries()) {
    const y = 2.52 + i * 1.55;
    const price = servers * unitPrice;
    label(slide, name, x0, y, 4, { size: 26, bold: true });
    label(slide, servers + ' 台 × ' + unitPrice + ' 万美元', x0, y + 0.58, 3.9,
      { size: fontSize.caption, color: colors.inkMuted });
    label(slide, (ms / 1000).toFixed(3) + ' 秒', timeX, y, width, { size: 26, bold: true });
    label(slide, price + ' 万美元', costX, y, width, { size: 26, bold: true });
    bar(slide, ctx, timeX, y + 0.72, width * ms / 6131, 0.17, colors.inkMuted);
    bar(slide, ctx, costX, y + 0.72, width * price / 60, 0.17, colors.accent);
  }
  label(slide, '在这组实验中，相近的迭代性能对应约 2.5 倍的采购性价比。', x0, 5.96, canvas.contentW,
    { size: fontSize.bodyCompact, bold: true });
  slide.addNotes('0:45–0:55｜回到开场。两套集群每轮都约六秒。按论文的整机采购价，4090 集群花 24 万美元，A100 花 60 万，前者只需四成。');
}

export default {
  id: 'evaluation', title: '实验分析与总结', speaker: 'B', targetSeconds: 55,
  animations: [
    { id: 'memory-budget', durationSeconds: 12, coverSeconds: 2.1, staticSeconds: 11 },
    { id: 'weight-trace', durationSeconds: 13, coverSeconds: 0, staticSeconds: 12 }
  ].map(spec => ({ ...spec, entry: 'animations/' + spec.id + '.html', width: 1440, height: 620, fps: 30 })),
  build(ctx) {
    const slide = ctx.addSlide({ id: 'evaluation-divider', layout: 'divider', seconds: 2 });
    ctx.components.sectionDivider(slide, { number: '04', title: '实验分析与总结', subtitle: '调度给真实训练带来了什么？' });
    slide.addNotes('0:00–0:02｜B 接过 A：真实训练快了多少？');
    addExperiment(ctx, memory);
    addExperiment(ctx, ablation);
    addSpeedupSlide(ctx);
    addCostSlide(ctx);
  }
};
