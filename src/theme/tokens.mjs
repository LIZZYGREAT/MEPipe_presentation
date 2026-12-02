/**
 * 唯一视觉变量来源（PPTX 原生对象与 HTML/SVG 动画共用）
 * 风格：瑞士极简学术刊物风（Pure Editorial White）
 * 排印：正常文本采用无衬线黑体（思源黑体），强调文本与核心数据采用衬线宋体（思源宋体）。
 */

export const TOKENS = Object.freeze({
  slide: Object.freeze({
    layout: 'LAYOUT_WIDE',
    width: 13.333,
    height: 7.5,
    margin: Object.freeze({
      left: 0.78,
      right: 0.78,
      top: 0.44,
      bottom: 0.42
    }),
    contentX: 0.78,
    contentW: 11.773,
    headerY: 0.42,
    headerH: 0.68,
    bodyY: 1.28,
    bodyH: 5.56,
    footerY: 7.04,
    footerH: 0.28
  }),

  fonts: Object.freeze({
    primary: 'Noto Sans SC',
    sans: 'Noto Sans SC',
    serif: 'Noto Serif SC',
    mono: 'Consolas',
    webStack: '"Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
    webSerifStack: '"Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "STZhongsong", Georgia, "Times New Roman", serif',
    webMonoStack: '"DejaVu Sans Mono", Consolas, monospace'
  }),

  fontSize: Object.freeze({
    coverTitle: 46,
    coverSubtitle: 22,
    title: 34,
    subtitle: 19,
    heroStat: 46,
    heading: 24,
    body: 22,
    bodyCompact: 20,
    caption: 17,
    legend: 16.5,
    footer: 11,
    tableHeader: 19,
    tableCell: 18.5
  }),

  colors: Object.freeze({
    bg: '#FFFFFF',
    bgSoft: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceMuted: '#F4F6F9',
    ink: '#24303F',
    inkDark: '#141C24',
    inkMuted: '#64748B',
    inkFaint: '#94A3B8',
    border: '#CBD5E1',
    borderSubtle: '#E2E8F0',
    gridLine: '#24303F',
    gridHairline: '#64748B',
    accent: '#1D3557',
    accentSoft: '#EEF3F9',
    positive: '#2D6A4F',
    highlight: '#B83B2A',

    // 论文算法语义固定色（F 蓝、B 橙、W 绿、激活值紫、气泡灰）
    forward: '#4F81BD',
    backward: '#E89A50',
    weightGrad: '#78AA68',
    activation: '#8B79C6',
    bubble: '#E8E8E8',
    bubbleCell: '#FFFFFF',
    dependency: '#24303F',

    forwardRamp: Object.freeze(['#D9E2F3', '#B4C7E7', '#8FAADC', '#4F81BD']),
    backwardRamp: Object.freeze(['#FCE4D6', '#F8CBAD', '#E89A50', '#C55A11']),
    weightGradRamp: Object.freeze(['#C5E0B4', '#A9D18E', '#8EC074', '#78AA68']),
    activationSoft: '#EFEBF9'
  }),

  spacing: Object.freeze({
    xs: 0.12,
    sm: 0.22,
    md: 0.34,
    lg: 0.5
  }),

  animation: Object.freeze({
    defaultWidth: 1600,
    defaultHeight: 820,
    defaultFps: 30
  })
});

/**
 * 将 CSS #RRGGBB 色值转为 PptxGenJS 所需的 6 位十六进制（不含 #）
 */
export function toPptHex(color) {
  if (typeof color !== 'string') {
    throw new Error(`Invalid color value: ${String(color)}`);
  }
  const clean = color.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Color must be 6-digit hex, received: ${color}`);
  }
  return clean.toUpperCase();
}

/**
 * 按任务类型和 micro-batch 索引返回贴合论文的四阶色值
 */
export function getTaskColor(kind, microBatch = 0, { useRamp = true } = {}) {
  const idx = Math.max(0, Math.min(3, Number(microBatch) || 0));
  if (kind === 'F') {
    return useRamp ? TOKENS.colors.forwardRamp[idx] : TOKENS.colors.forward;
  }
  if (kind === 'B') {
    return useRamp ? TOKENS.colors.backwardRamp[idx] : TOKENS.colors.backward;
  }
  if (kind === 'W') {
    return useRamp ? TOKENS.colors.weightGradRamp[Math.min(3, idx + 1)] : TOKENS.colors.weightGrad;
  }
  if (kind === 'A') {
    return TOKENS.colors.activation;
  }
  return TOKENS.colors.bubbleCell;
}

/**
 * 根据背景亮度自动选择高对比度文字颜色（浅色块用深墨字，深色块用白字）
 */
export function getContrastInk(bgHex) {
  const clean = toPptHex(bgHex);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.56 ? '#FFFFFF' : TOKENS.colors.inkDark;
}

/**
 * 生成与 PPTX 完全一致的浏览器 CSS 变量文本
 */
export function tokensToCss() {
  const c = TOKENS.colors;
  return `:root {
  --font-sans: ${TOKENS.fonts.webStack};
  --font-serif: ${TOKENS.fonts.webSerifStack};
  --font-mono: ${TOKENS.fonts.webMonoStack};
  --color-bg: ${c.bg};
  --color-bg-soft: ${c.bgSoft};
  --color-surface: ${c.surface};
  --color-surface-muted: ${c.surfaceMuted};
  --color-ink: ${c.ink};
  --color-ink-dark: ${c.inkDark};
  --color-ink-muted: ${c.inkMuted};
  --color-ink-faint: ${c.inkFaint};
  --color-border: ${c.border};
  --color-border-subtle: ${c.borderSubtle};
  --color-grid: ${c.gridLine};
  --color-accent: ${c.accent};
  --color-positive: ${c.positive};
  --color-highlight: ${c.highlight};
  --color-forward: ${c.forward};
  --color-backward: ${c.backward};
  --color-weight-grad: ${c.weightGrad};
  --color-activation: ${c.activation};
  --color-activation-soft: ${c.activationSoft};
  --color-bubble: ${c.bubble};
  --color-bubble-cell: ${c.bubbleCell};
  --color-dependency: ${c.dependency};
  --color-f-0: ${c.forwardRamp[0]};
  --color-f-1: ${c.forwardRamp[1]};
  --color-f-2: ${c.forwardRamp[2]};
  --color-f-3: ${c.forwardRamp[3]};
  --color-b-0: ${c.backwardRamp[0]};
  --color-b-1: ${c.backwardRamp[1]};
  --color-b-2: ${c.backwardRamp[2]};
  --color-b-3: ${c.backwardRamp[3]};
}`;
}
