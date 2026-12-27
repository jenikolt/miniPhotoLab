// Свет: одно солнце с тенью (светит только на балкон и крыши), небо и формулы из shade.ts: остекление со шторами, рубиновый фонарь, жёлтое окно.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { BALCONY } from '../core/layout';
import { A, ART } from './shared';
import { createEnv } from './env';
/** Настройка света; на съёмке правится через scene.userData.light. */
export const LOOK = {
  sun: 0xffe2b0, sunK: 5.2, dir: [0.42, 0.95, 0.75] as [number, number, number],
  sky: 0xdfeaf6, skyK: 7.5, hemi: 0.75, ground: 0x9c8a74,
  fill: 0xfff3e2, fillK: 0.45, env: 0.55, tint: 0xffffff,
  ruby: 0xff1c0a, rubyK: 0.62, yellow: 0xffcf86, yellowK: 3.4,
};
export function createLights(ctx: Ctx) {
  const { scene, env, quality: q } = ctx,
    sun = new THREE.DirectionalLight(0xffffff, 1),
    hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1),
    cam = sun.shadow.camera,
    c = new THREE.Color(),
    v = new THREE.Vector3();
  scene.userData.light = LOOK;
  scene.environment = createEnv(ctx.renderer);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(q.shadow);
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target, hemi);
  v.set(...LOOK.dir).normalize();
  sun.target.position.set((BALCONY.x0 + BALCONY.x1) / 2, 0.8, 0.5);
  sun.position.copy(sun.target.position).addScaledVector(v, 8);
  cam.left = cam.bottom = -2.4;
  cam.right = cam.top = 2.4;
  cam.near = 1;
  cam.far = 14;
  cam.updateProjectionMatrix();
  sun.shadow.normalBias = 0.01;
  let first = true;
  return {
    update(_dt: number, t: number) {
      if (first) {
        first = false;
        // прозрачное и светящееся тени не отбрасывает
        scene.traverse(o => {
          const m = o as THREE.Mesh,
            a = m.material as THREE.Material;
          if (m.isMesh && a && !Array.isArray(a) && a.transparent) m.castShadow = false;
        });
      }
      const s = env.sun;
      sun.color.set(LOOK.sun);
      sun.intensity = LOOK.sunK * (0.12 + 0.88 * s);
      hemi.color.set(LOOK.sky);
      hemi.groundColor.set(LOOK.ground);
      hemi.intensity = LOOK.hemi;
      scene.environmentIntensity = LOOK.env;
      ART[A.ENV].set(env.roof, env.side, env.ruby, env.eye);
      v.set(0.3, 0.62, 0.8).normalize();
      ART[A.FILL].set(v.x, v.y, v.z, LOOK.fillK * Math.PI * 0.5);
      const put = (i: number, col: number, k: number) => {
        c.set(col);
        ART[i].set(c.r, c.g, c.b, k);
      };
      put(A.FCOL, LOOK.fill, 0);
      put(A.SKY, LOOK.sky, LOOK.skyK);
      put(A.RUBY, LOOK.ruby, LOOK.rubyK);
      put(A.YEL, LOOK.yellow, LOOK.yellowK);
      put(A.ETINT, LOOK.tint, 1);
      ART[A.ZONE].set(s, env.cloth, t % 1000, 0);
    },
  };
}
