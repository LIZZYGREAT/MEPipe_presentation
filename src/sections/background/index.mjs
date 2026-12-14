import { addBackgroundSlides } from './slides.mjs';

export default {
  id: 'background',
  title: '研究背景与已有方法',
  speaker: 'B',
  targetSeconds: 118,
  animations: [
    {
      id: 'bg-existing-schedules',
      entry: 'animations/existing-schedules.html',
      width: 1600,
      height: 620,
      fps: 30,
      durationSeconds: 9.0,
      coverSeconds: 2.8,
      staticSeconds: 8.6
    }
  ],
  async build(ctx) {
    await addBackgroundSlides(ctx);
  }
};
