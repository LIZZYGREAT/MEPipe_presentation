import { TOKENS, tokensToCss } from '../theme/tokens.mjs';

/**
 * 浏览器端公共动画初始化入口：
 * - 注入与 PPTX 一致的 CSS 变量和字体
 * - 等待本地字体就绪后暴露 window.renderAt(seconds) 与 window.__animationReady
 * - 支持 ?t=<seconds> 单帧定位及 ?autoplay=1 实时循环预览
 */
export async function initAnimation({
  width = TOKENS.animation.defaultWidth,
  height = TOKENS.animation.defaultHeight,
  durationSeconds = 8,
  fps = TOKENS.animation.defaultFps,
  renderAt
}) {
  if (typeof renderAt !== 'function') {
    throw new Error('initAnimation requires a renderAt(seconds) callback');
  }

  const style = document.createElement('style');
  style.textContent = `
${tokensToCss()}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: ${width}px;
  height: ${height}px;
  overflow: hidden;
  background: var(--color-bg);
  color: var(--color-ink-dark);
  font-family: var(--font-sans);
}
svg {
  display: block;
  width: ${width}px;
  height: ${height}px;
  font-family: var(--font-sans);
}
`;
  document.head.appendChild(style);

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const safeRenderAt = (seconds) => {
    const t = Number.isFinite(seconds) ? Math.max(0, Math.min(durationSeconds, seconds)) : 0;
    renderAt(t, { durationSeconds, fps, width, height });
  };

  window.renderAt = safeRenderAt;
  window.__animationMeta = { width, height, durationSeconds, fps };

  const params = new URLSearchParams(window.location.search);
  const tParam = params.get('t');
  const autoplay = params.get('autoplay') === '1';

  if (tParam !== null) {
    safeRenderAt(parseFloat(tParam) || 0);
  } else if (autoplay) {
    let paused = false;
    let startTs = null;
    let elapsedAtPause = 0;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        paused = !paused;
        if (!paused) startTs = performance.now() - elapsedAtPause * 1000;
      }
    });
    window.addEventListener('click', () => {
      paused = !paused;
      if (!paused) startTs = performance.now() - elapsedAtPause * 1000;
    });

    const tick = (now) => {
      if (startTs === null) startTs = now;
      if (!paused) {
        elapsedAtPause = ((now - startTs) / 1000) % durationSeconds;
        safeRenderAt(elapsedAtPause);
      }
      requestAnimationFrame(tick);
    };
    safeRenderAt(0);
    requestAnimationFrame(tick);
  } else {
    safeRenderAt(0);
  }

  window.__animationReady = true;
}
