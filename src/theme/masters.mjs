import { TOKENS, toPptHex } from './tokens.mjs';

export const MASTER_NAMES = Object.freeze({
  cover: 'MEPIPE_COVER',
  divider: 'MEPIPE_DIVIDER',
  content: 'MEPIPE_CONTENT',
  diagram: 'MEPIPE_DIAGRAM',
  split: 'MEPIPE_SPLIT',
  comparison: 'MEPIPE_COMPARISON'
});

/**
 * 各类版式的标准内容安全区（单位：英寸）
 * 全白极简刊物风：去除冗余顶条、分割横线和侧边装饰条，完全依靠留白与网格对齐建立秩序。
 */
export const LAYOUT_ZONES = Object.freeze({
  cover: Object.freeze({
    x: 0.92,
    y: 1.35,
    w: 11.49,
    h: 5.1
  }),
  divider: Object.freeze({
    x: 1.15,
    y: 2.1,
    w: 11.0,
    h: 3.4
  }),
  content: Object.freeze({
    x: TOKENS.slide.contentX,
    y: 1.34,
    w: TOKENS.slide.contentW,
    h: 5.5
  }),
  diagram: Object.freeze({
    x: TOKENS.slide.contentX,
    y: 1.28,
    w: TOKENS.slide.contentW,
    h: 5.58
  }),
  split: Object.freeze({
    left: Object.freeze({ x: TOKENS.slide.contentX, y: 1.34, w: 5.2, h: 5.48 }),
    right: Object.freeze({ x: 6.38, y: 1.34, w: 6.17, h: 5.48 })
  }),
  comparison: Object.freeze({
    left: Object.freeze({ x: TOKENS.slide.contentX, y: 1.34, w: 5.62, h: 5.48 }),
    right: Object.freeze({ x: 6.93, y: 1.34, w: 5.62, h: 5.48 })
  })
});

/**
 * 向单一 PptxGenJS 实例注册全部公共版式（纯白画布，零视觉杂音）
 */
export function registerSlideMasters(pptx) {
  for (const title of Object.values(MASTER_NAMES)) {
    pptx.defineSlideMaster({
      title,
      background: { color: toPptHex(TOKENS.colors.bg) },
      objects: []
    });
  }
}

/**
 * 将逻辑版式名称映射为已注册的母版名
 */
export function resolveMasterName(layout = 'content') {
  const key = String(layout).toLowerCase();
  if (!MASTER_NAMES[key]) {
    throw new Error(
      `Unknown slide layout "${layout}". Allowed layouts: ${Object.keys(MASTER_NAMES).join(', ')}`
    );
  }
  return MASTER_NAMES[key];
}
