// Декоратор Б: тёмная комната, рабочий стол, уголок мадам.
import type { Ctx, Part } from '../core/types';
import { createDark, ticker } from './lab-dark';
import { createDesk, createNook } from './lab-desk';
import { LabKit } from './lab-kit';
const LAB = new Set(['lab', 'dev', 'water', 'fix', 'gold', 'lampView']);
export function createLabDecor(ctx: Ctx): Part {
  const k = new LabKit(ctx),
    beam = createDark(k),
    tick = ticker();
  createDesk(k);
  createNook(k);
  k.finish();
  if (ctx.qa) Object.assign(window, { __labDecor: { taps: k.taps, atlas: k.paper.used, ink: k.ink.used } });
  return {
    update(dt, t) {
      if (!LAB.has(ctx.rig.pose)) return;
      beam(dt);
      tick(dt, t);
    },
  };
}
