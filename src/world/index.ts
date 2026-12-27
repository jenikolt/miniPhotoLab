// Архитектор: ателье под стеклянной крышей, тёмная комната, балкон, крыши и дальний Париж, летучие эффекты.
import type { Ctx, Part } from '../core/types';
import { createShell } from './shell';
import { createGlass } from './glass';
import { createCurtains } from './curtains';
import { createCanvas } from './canvas';
import { createFurniture } from './furniture';
import { createBalcony, ownStack } from './balcony';
import { createCity } from './city';
import { createParis } from './paris';
import { createSitter } from './sitter';
import { createFx } from './fx';
export function createWorld(ctx: Ctx): Part {
  const parts: ((dt: number, t: number) => void)[] = [];
  createShell(ctx);
  createGlass(ctx);
  parts.push(createCurtains(ctx));
  createCanvas(ctx);
  createFurniture(ctx);
  createBalcony(ctx);
  const city = createCity(ctx);
  city.smoke.unshift({ at: ownStack(ctx), s: 1 });
  parts.push(createParis(ctx, city.root));
  createSitter(ctx);
  parts.push(createFx(ctx, city.smoke));
  parts.push(city.update);
  return {
    update(dt, t) {
      for (const p of parts) p(dt, t);
    },
  };
}
