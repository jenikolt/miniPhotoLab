import * as THREE from 'three';
import type { Ctx, Part } from '../types';
import { AT, HEAD } from '../layout';
import { createEnv } from '../../art/env';
import { createMats } from '../../art/materials';
import { patchStandard } from '../../art/shade';
import { ART } from '../../art/shared';
import { kit, N } from './light-glsl';
/** Художник: материалы, свет, фон. Кадр собирает src/art/post.ts. */
export function createArt(ctx: Ctx): Part {
  // правка шейдера — до первой компиляции
  patchStandard(n => ctx.assets.texture(n), ctx.quality.level, kit);
  ctx.mats = createMats(ctx);
  const { env, scene } = ctx,
    moon = new THREE.DirectionalLight(0x9fb8e0, 0.6);
  moon.position.set(-2, 6, 4);
  scene.add(moon, moon.target);
  scene.background = new THREE.Color(0x14161c);
  scene.environment = createEnv(ctx.renderer);
  scene.environmentIntensity = 0.5;
  return {
    update(_dt, t) {
      ART[N.ENV].set(env.amber, env.white, env.beam, env.eye);
      ART[N.HALL].set(env.hall, env.show, env.sign, env.train);
      ART[N.AMB].set(1, 1, 1, 1);
      ART[N.AMBER].set(1, 0.36, 0.05, 1.1);
      ART[N.WARM].set(1, 0.8, 0.56, 5);
      ART[N.BEAM].set(AT.easel[0], AT.easel[1] + THREE.MathUtils.lerp(HEAD.low, HEAD.high, env.height), AT.easel[2], env.beam);
      ART[N.TIME].x = t % 1000;
    },
  };
}
