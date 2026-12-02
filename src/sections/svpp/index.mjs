import { addSvppSlides } from './slides.mjs';

/**
 * SVPP 核心调度板块入口（成员 D 负责，汇报者 A，总预算 130s）
 */
export default {
  id: 'svpp',
  title: 'SVPP 核心调度',
  speaker: 'A',
  targetSeconds: 130,
  animations: [
    {
      id: 'svpp-fig4a-memory',
      entry: 'animations/svpp-fig4a.html',
      width: 1600,
      height: 760,
      fps: 30,
      durationSeconds: 13.5,
      coverSeconds: 4.8,
      staticSeconds: 13.0
    },
    {
      id: 'svpp-variants-tradeoff',
      entry: 'animations/svpp-variants.html',
      width: 1600,
      height: 760,
      fps: 30,
      durationSeconds: 10.8,
      coverSeconds: 3.4,
      staticSeconds: 10.2
    }
  ],
  async build(ctx) {
    await addSvppSlides(ctx);
  }
};
