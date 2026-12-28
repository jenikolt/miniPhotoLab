// Декоратор Б: тёмная комната. У каждого своё место на полке, свой карандаш и свой кружок на проволоке.
import type { Ctx, Part } from '../types';
import { LabKit } from './lab-kit';
import { createSink } from './lab-sink';
import { createBench } from './lab-bench';
import { createWalls } from './lab-walls';
/** Позы, где видно, что в тёмной комнате что-то качается. */
const SEEN = new Set<string>(['lab', 'enlarger', 'easel', 'dev', 'stop', 'fix', 'wash', 'board', 'home', 'title']);
export function createLabDecor(ctx: Ctx): Part {
  const k = new LabKit(ctx),
    clock = createBench(k);
  createSink(k);
  createWalls(k);
  k.finish();
  k.prints();
  if (ctx.qa) Object.assign(window, { __labDecor: { taps: k.taps, atlas: k.paper.used, ink: k.ink.used } });
  return {
    update(dt, t) {
      if (!SEEN.has(ctx.rig.pose)) return;
      clock(t);
      k.swing(dt);
    },
  };
}
