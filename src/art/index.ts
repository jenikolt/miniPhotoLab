import type { Ctx, Part } from '../core/types';
import { createBackdrop } from './backdrop';
import { createLights } from './lights';
import { createMats } from './materials';
import { patchStandard } from './shade';
/** Художник: материалы, свет, фон. Кадр собирает post.ts. */
export function createArt(ctx: Ctx): Part {
  // правка шейдера — до первой компиляции
  patchStandard(n => ctx.assets.texture(n), ctx.quality.level);
  ctx.mats = createMats(ctx);
  const lights = createLights(ctx);
  createBackdrop(ctx);
  return { update: (dt, t) => lights.update(dt, t) };
}
