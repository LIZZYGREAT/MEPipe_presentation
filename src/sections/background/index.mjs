import { addBackgroundSlides } from './slides.mjs';

export default {
  id: 'background',
  title: '问题背景与已有方法',
  speaker: 'B',
  targetSeconds: 80,
  animations: [
    {
      id: 'bg-existing-schedules',
      entry: 'animations/existing-schedules.html',
      width: 1600,
      height: 680,
      fps: 30,
      durationSeconds: 9.6,
      coverSeconds: 2.68,
      staticSeconds: 9.2
    }
  ],
  async build(ctx) {
    await addBackgroundSlides(ctx);
  }
};
