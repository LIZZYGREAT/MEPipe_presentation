import { toPptHex } from '../../theme/tokens.mjs';

function addSpeedupSlide(ctx) {
  const { theme } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-speedup',
    layout: 'diagram',
    title: '同一套硬件上，一轮训练快了多少？',
    subtitle: 'Llama 13B  ·  64 张 RTX 4090  ·  序列长度 4096',
    source: 'MEPipe §7.1–7.2 · Fig. 8 · Table 5',
    seconds: 18
  });

  slide.addChart(ctx.pptx.ChartType.bar, [{
    name: '相对 DAPPLE 的迭代加速比',
    labels: ['32', '64', '128'],
    values: [1.68, 1.49, 1.36]
  }], {
    x: theme.slide.contentX, y: 1.65, w: theme.slide.contentW, h: 3.85,
    barDir: 'col', barGrouping: 'clustered', barGapWidthPct: 115,
    chartColors: [toPptHex(theme.colors.accent)],
    showLegend: false, showValue: true,
    dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.00"×"',
    dataLabelFontFace: theme.fonts.sans, dataLabelFontSize: 22, dataLabelFontBold: true,
    dataLabelColor: toPptHex(theme.colors.inkDark),
    catAxisLabelFontFace: theme.fonts.sans, catAxisLabelFontSize: 17,
    showCatAxisTitle: true, catAxisTitle: '全局批大小（样本数）',
    catAxisTitleFontFace: theme.fonts.sans, catAxisTitleFontSize: 16,
    showValAxisTitle: true, valAxisTitle: '相对 DAPPLE 的加速比',
    valAxisTitleFontFace: theme.fonts.sans, valAxisTitleFontSize: 16,
    valAxisLabelFormatCode: '0.0"×"', valAxisLabelFontSize: 14,
    valAxisMinVal: 0, valAxisMaxVal: 2, valAxisMajorUnit: 0.5,
    valGridLine: { color: toPptHex(theme.colors.borderSubtle), size: 0.6 }
  });
  ctx.components.callout(slide, {
    x: theme.slide.contentX, y: 5.64, w: theme.slide.contentW, h: 1.04,
    body: '比较方法包括 DAPPLE、VPP、ZB、ZBV。三组中最快的基线均为 DAPPLE。\n全局批大小为 128 时，Table 5 将 ZBV 标为显存不足。'
  });
  slide.addNotes('0:19–0:37｜把 SVPP 和权重梯度调度合起来。在 64 张 4090 上训练 Llama 13B。和最快的对照方法 DAPPLE 比，一批 32 个样本时加速 1.68 倍。批量增到 128，加速比仍有 1.36 倍。这里比较的是每轮迭代时间。\n核数：Figure 8、摘要及结论写 1.68×，§7.2 正文写 1.86×，投影采用图中值。');
}

function addAblationSlide(ctx) {
  const { theme, components } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-weight-ablation',
    layout: 'diagram',
    title: '把 W 挪进空闲时段，实测性能提升 9.4%',
    subtitle: 'Llama 13B  ·  64 张 RTX 4090  ·  全局批大小 64  ·  PP=8，SPP=4',
    source: 'MEPipe §7.5 · Figs. 11–12 · Table 5',
    seconds: 17
  });
  components.video(slide, ctx.media('weight-trace'), {
    x: theme.slide.contentX, y: 1.52, w: theme.slide.contentW
  });
  slide.addText('对照条件：同一套 MEPipe，只切换细粒度权重梯度调度。', {
    x: theme.slide.contentX, y: 6.3, w: theme.slide.contentW, h: 0.44,
    fontFace: theme.fonts.sans, fontSize: theme.fontSize.caption,
    color: toPptHex(theme.colors.inkMuted), margin: 0
  });
  slide.addNotes('0:02–0:19｜进入即点视频。看同一阶段：上排每次反向后就算 W，下排把推迟的 W 集中算完，更早进入梯度同步。对整轮训练，这项改动让性能提高了 9.4%。视频停在尾帧后切到整套系统。');
}

// 每个机箱画八个插槽；机箱数与 Table 9 的两套实际集群一致。
function drawCluster(slide, ctx, zone, { name, servers, price, total, time }) {
  const { theme, pptx } = ctx;
  const ink = toPptHex(theme.colors.inkDark);
  const text = (value, y, size, bold = false) => slide.addText(value, {
    x: zone.x, y, w: zone.w, h: 0.52, fontFace: theme.fonts.sans,
    fontSize: size, bold, color: ink, margin: 0, valign: 'middle'
  });
  text(name, 1.64, theme.fontSize.heading, true);
  for (let i = 0; i < servers; i++) {
    const x = zone.x + (i % 4) * 1.39;
    const y = 2.45 + Math.floor(i / 4) * 0.48;
    slide.addShape(pptx.ShapeType.rect, {
      x, y, w: 1.26, h: 0.37, rectRadius: 0.03,
      fill: { color: toPptHex(theme.colors.surfaceMuted) },
      line: { color: toPptHex(theme.colors.inkMuted), width: 0.9 }
    });
    for (let slot = 0; slot < 8; slot++) {
      slide.addShape(pptx.ShapeType.rect, {
        x: x + 0.09 + slot * 0.14, y: y + 0.095, w: 0.085, h: 0.18,
        fill: { color: toPptHex(theme.colors.accent) }, line: { type: 'none' }
      });
    }
  }
  text(`${servers} 台 × ${price} 万美元 = ${total} 万美元`, 3.59, theme.fontSize.bodyCompact);
  text(`${time} 毫秒 / 轮`, 4.25, 31, true);
}

function addCostSlide(ctx) {
  const { theme, components } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-hardware-cost',
    layout: 'comparison',
    title: '回到开场的两种 GPU：每轮都约 6 秒',
    subtitle: 'Llama 13B  ·  全局批大小 128  ·  每个机箱代表一台八卡服务器',
    source: 'MEPipe §7.6 · Table 9',
    seconds: 18
  });
  drawCluster(slide, ctx, ctx.zones.comparison.left, {
    name: '32 张 A100（80 GB）', servers: 4, price: 15, total: 60, time: 6131
  });
  drawCluster(slide, ctx, ctx.zones.comparison.right, {
    name: '64 张 RTX 4090（24 GB）', servers: 8, price: 3, total: 24, time: 5852
  });
  components.callout(slide, {
    x: theme.slide.contentX, y: 5.2, w: theme.slide.contentW, h: 1.35,
    title: '约 2.5× 的性价比',
    body: '迭代时间接近时，RTX 4090 集群只需约四成的服务器采购成本。'
  });
  slide.addNotes('0:37–0:55｜回到开场的两种卡。两套集群每轮都约六秒。按论文当时的采购价，八台 4090 共 24 万美元，四台 A100 共 60 万。提前释放激活值，再用就绪任务填补等待，让显存有限的 GPU 也能高效训练。');
}

export default {
  id: 'evaluation',
  title: '实验分析与总结',
  speaker: 'B',
  targetSeconds: 55,
  animations: [{
    id: 'weight-trace', entry: 'animations/weight-trace.html',
    width: 1440, height: 560, fps: 30, durationSeconds: 10, coverSeconds: 0, staticSeconds: 9
  }],
  build(ctx) {
    const slide = ctx.addSlide({ id: 'evaluation-divider', layout: 'divider', seconds: 2 });
    ctx.components.sectionDivider(slide, { number: '04', title: '实验分析与总结', subtitle: '从 W 队列到实测迭代时间' });
    slide.addNotes('0:00–0:02｜B 接过 A 的方法介绍：W 调度实际快了多少？随即切到实测时间线。');
    addAblationSlide(ctx);
    addSpeedupSlide(ctx);
    addCostSlide(ctx);
  }
};
