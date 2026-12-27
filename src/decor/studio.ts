// Ателье и балкон: обжитое место мадам Перрен. Реквизит, портреты и бумаги; подвижное и реплики по касанию.
import type { Ctx, Part } from '../core/types';
import { Kit } from './kit';
import { PAGES } from './studio-pages';
import { Prints } from './studio-prints';
import { createBalconyDecor } from './studio-balcony';
import { createProps } from './studio-props';
import { createWalls, picture } from './studio-walls';
export function createStudioDecor(ctx: Ctx): Part {
  const k = new Kit(ctx);
  // высокое вперёд: так атлас ложится плотнее
  picture(k, 'poster');
  const { prices } = PAGES;
  k.cell('prices', prices.w * prices.dens, prices.h * prices.dens, prices.draw);
  const prints = new Prints(k);
  picture(k, 'painting');
  for (const [id, p] of Object.entries(PAGES).sort((a, b) => b[1].h * b[1].dens - a[1].h * a[1].dens)) k.cell(id, p.w * p.dens, p.h * p.dens, p.draw);
  const parts = [createWalls(k, prints), createProps(k, prints), createBalconyDecor(k)];
  k.finish();
  if (ctx.qa) ctx.scene.userData.studioDecor = { atlas: k.atlas.used, taps: k.taps };
  return {
    update(dt, t) {
      for (const p of parts) p.update?.(dt, t);
    },
  };
}
