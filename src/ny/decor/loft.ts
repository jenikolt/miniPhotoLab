// Лофт кооператива вечером: снимки соседей, бумаги, пальто, кофе, коробки, стулья для лекции. Подвижное и реплики по касанию — в loft-live.ts.
import type { Ctx, Part } from '../types';
import { Kit } from './kit';
import { NOTES, PAGES } from './loft-pages';
import { Prints } from './loft-prints';
import { createWalls } from './loft-walls';
import { createProps } from './loft-props';
import { createLive } from './loft-live';
export function createLoftDecor(ctx: Ctx): Part {
  const k = new Kit(ctx, 'loft'),
    prints = new Prints(k);
  // высокое вперёд: так атлас ложится плотнее
  for (const [id, p] of Object.entries({ ...PAGES, ...NOTES }).sort((a, b) => b[1].h * b[1].dens - a[1].h * a[1].dens)) k.cell(id, p.w * p.dens, p.h * p.dens, p.draw);
  createWalls(k, prints);
  createProps(k);
  const live = createLive(k);
  k.finish();
  prints.load();
  return live;
}
