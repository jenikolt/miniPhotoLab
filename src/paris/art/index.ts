import type { Ctx, Part } from '../types';
import { createBackdrop } from './backdrop';
import { createLights } from './lights';
import { createMats } from '../../art/materials';
import { patchStandard } from '../../art/shade';
import { kit } from './light-glsl';
/** Художник: материалы, свет, фон. Кадр собирает post.ts. */
export function createArt(ctx: Ctx): Part {
  // правка шейдера — до первой компиляции
  patchStandard(n => ctx.assets.texture(n), ctx.quality.level, kit);
  ctx.mats = createMats(ctx);
  const lights = createLights(ctx);
  createBackdrop(ctx);
  return { update: (dt, t) => lights.update(dt, t) };
}
