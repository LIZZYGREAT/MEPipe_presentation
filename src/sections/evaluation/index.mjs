import { toPptHex } from '../../theme/tokens.mjs';

function addSpeedupSlide(ctx) {
  const { theme } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-speedup',
    layout: 'diagram',
    title: '同一套硬件上，一轮训练快了多少？',
    subtitle: 'Llama 13B  ·  64 张 RTX 4090  ·  序列长度 4096',
    source: 'MEPipe §7.1–7.2 · Fig. 8 · Table 5',
    seconds: 20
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
  slide.addNotes('0:02–0:22｜在 64 张 4090 上训练 Llama 13B。和最快的对照方法 DAPPLE 比，一批 32 个样本时加速 1.68 倍。批量增到 128，加速比仍有 1.36 倍。这里比较的是每轮迭代时间。\n核数：Figure 8、摘要及结论写 1.68×，§7.2 正文写 1.86×，投影采用图中值。');
}

function addAblationSlide(ctx) {
  const { theme, components, zones } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-weight-ablation',
    layout: 'comparison',
    title: '单独开启权重梯度调度，有多少收益？',
    subtitle: '同一套 MEPipe 配置  ·  Llama 13B  ·  64 张 RTX 4090  ·  全局批大小 64',
    source: 'MEPipe §7.5 · Figs. 11–12 · Table 5',
    seconds: 15
  });
  components.callout(slide, {
    ...zones.comparison.left, y: 1.95, h: 1.75,
    title: '关闭  ·  Figure 11',
    body: '反向传播后立即计算对应的权重梯度。各切片耗时不同，迭代中段出现等待。'
  });
  components.callout(slide, {
    ...zones.comparison.right, y: 1.95, h: 1.75,
    title: '开启  ·  Figure 12', accent: theme.colors.positive,
    body: '在空闲时段计算已就绪的权重梯度。后部阶段还可推迟部分任务，缩短尾部等待。'
  });
  slide.addText('+9.4%', {
    x: theme.slide.contentX, y: 4.05, w: theme.slide.contentW, h: 1.05,
    fontFace: theme.fonts.sans, fontSize: 66, bold: true, align: 'center',
    margin: 0, color: toPptHex(theme.colors.positive)
  });
  slide.addText('相对关闭细粒度权重梯度调度时的性能提升', {
    x: theme.slide.contentX, y: 5.35, w: theme.slide.contentW, h: 0.55,
    fontFace: theme.fonts.sans, fontSize: theme.fontSize.body, align: 'center',
    margin: 0, color: toPptHex(theme.colors.ink)
  });
  slide.addNotes('0:22–0:37｜只改变权重梯度的计算时机。关闭时，每次反向后立即计算；开启后，已就绪的任务能填进空闲时段，中段和尾部的等待都减少了。这组实验的性能提高了 9.4%。');
}

function addCostSlide(ctx) {
  const { theme, components } = ctx;
  const slide = ctx.addSlide({
    id: 'evaluation-hardware-cost',
    layout: 'comparison',
    title: '迭代时间接近，两套集群的采购成本相差多少？',
    subtitle: 'Llama 13B  ·  全局批大小 128  ·  每台服务器配备 8 张 GPU',
    source: 'MEPipe §7.6 · Table 9',
    seconds: 18
  });
  components.table(slide, {
    x: theme.slide.contentX, y: 1.75, w: theme.slide.contentW,
    colW: [3.05, 4.36, 4.36], rowH: 0.65,
    headers: ['集群配置', '64 张 RTX 4090', '32 张 A100（80 GB）'],
    rows: [
      ['每轮迭代', '5852 毫秒', '6131 毫秒'],
      ['服务器采购价', '8 台 × 3 万美元', '4 台 × 15 万美元'],
      ['集群采购总价', '24 万美元', '60 万美元']
    ]
  });
  components.kpiCard(slide, {
    x: theme.slide.contentX, y: 4.75, w: theme.slide.contentW, h: 1.6,
    value: '约 2.5×', label: '按论文的服务器采购价估算，RTX 4090 集群的性价比更高。'
  });
  slide.addNotes('0:37–0:55｜两套集群每轮都约六秒。按论文当时的采购价，4090 集群花 24 万美元，A100 集群花 60 万。MEPipe 提前释放激活值，再用就绪任务填补等待，让显存有限的 GPU 也能高效训练。');
}

export default {
  id: 'evaluation',
  title: '实验分析与总结',
  speaker: 'B',
  targetSeconds: 55,
  animations: [],
  build(ctx) {
    const slide = ctx.addSlide({ id: 'evaluation-divider', layout: 'divider', seconds: 2 });
    ctx.components.sectionDivider(slide, { number: '04', title: '实验分析与总结' });
    slide.addNotes('0:00–0:02｜B 接过 A 的方法介绍：实际快了多少？随即切到迭代加速比。');
    addSpeedupSlide(ctx);
    addAblationSlide(ctx);
    addCostSlide(ctx);
  }
};
