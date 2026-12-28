// Архитектор: лофт и тёмная комната в разрезе, улица с надземкой за окном, вывеска, поезд, летучие эффекты.
import type { Ctx, Part } from '../types';
import { createShell } from './shell';
import { createFurniture } from './furniture';
import { createCurtains } from './curtains';
import { createCity } from './city';
import { createSky } from './sky';
import { createSign } from './sign';
import { createTrain } from './train';
import { createLively } from './lively';
import { createFx } from './fx';
import { meldFixed } from './meld';
export function createWorld(ctx: Ctx): Part {
  const parts: ((dt: number, t: number) => void)[] = [];
  createShell(ctx);
  parts.push(createFurniture(ctx));
  parts.push(createCurtains(ctx));
  const city = createCity(ctx);
  parts.push(createSky(ctx, city.root));
  parts.push(createTrain(ctx, city.root));
  parts.push(createSign(ctx));
  parts.push(createLively(ctx));
  meldFixed(ctx);
  parts.push(createFx(ctx, city.smoke, city.vents));
  parts.push(city.update);
  return {
    update(dt, t) {
      for (const p of parts) p(dt, t);
    },
  };
}
