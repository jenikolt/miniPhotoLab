import type * as THREE from 'three';
import type { Ctx, Part } from '../types';
import { createMats } from '../../art/materials';
import { dress, patchStandard } from '../../art/shade';
import { createBackdrop } from './backdrop';
import { createBeam } from './beam';
import { kit } from './light-glsl';
import { createLights } from './lights';
/** Художник: материалы, свет, фон, луч в воздухе. Кадр собирает src/art/post.ts. */
export function createArt(ctx: Ctx): Part {
  // правка шейдера — до первой компиляции
  patchStandard(n => ctx.assets.texture(n), ctx.quality.level, kit);
  ctx.mats = createMats(ctx);
  // отпечатки: луч на них рисует ведущий, свет луча их не трогает, а тёплый свет ламп не желтит
  for (const o of [ctx.photo.sheet, ctx.photo.strip, ctx.photo.contact])
    o.traverse(q => {
      const m = (q as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m) dress(m, { leaf: true });
    });
  const lights = createLights(ctx),
    beam = createBeam(ctx, lights);
  createBackdrop(ctx);
  return {
    update(dt, t) {
      lights.update(dt, t);
      beam.update(dt);
    },
  };
}
