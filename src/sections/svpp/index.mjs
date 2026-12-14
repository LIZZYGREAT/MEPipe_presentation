import { addSvppSlides } from './slides.mjs';

/**
 * 板块 02：SVPP 切片级流水线调度（汇报者 A，6 页共 125s，1 段核心对比动画）
 */
export default {
  id: 'svpp',
  title: 'SVPP 切片级调度',
  speaker: 'A',
  targetSeconds: 125,
  animations: [
    {
      id: 'svpp-fig4a-contrast',
      entry: 'animations/svpp-order-contrast.html',
      width: 1600,
      height: 760,
      fps: 30,
      durationSeconds: 14.0,
      coverSeconds: 3.1,
      staticSeconds: 13.5
    }
  ],
  async build(ctx) {
    await addSvppSlides(ctx);
  }
};
