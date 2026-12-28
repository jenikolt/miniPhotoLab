// Свет: солнце с тенью (светит только на балкон и крыши), небо и формулы из shade.ts: остекление со шторами, рубиновый фонарь, жёлтое окно.
// Окна ателье берут у three только карты теней. В крупных позах карта сжимается до модели: тень носа и подбородка на снимке настоящая.
import * as THREE from 'three';
import type { Ctx, PoseId } from '../types';
import { AT, BALCONY, SEATS, STUDIO } from '../layout';
import { A, ART } from '../../art/shared';
import { createEnv } from '../../art/env';
/** Настройка света; на съёмке правится через scene.userData.light. dir — откуда светит. */
export const LOOK = {
  sun: 0xffd9a0, sunK: 5.6, dir: [0.34, 0.8, 0.82] as [number, number, number],
  sky: 0xdfeaf6, skyK: 14, sideK: 2.15, hemi: 1.05, ground: 0x9c8a74,
  fill: 0xfff3e2, fillK: 1.0, env: 0.55, tint: 0xffffff,
  ruby: 0xff200e, rubyK: 0.62, yellow: 0xfff0d9, yellowK: 3.2,
  /** Сила света в середине ванночки на крупном плане. */ pool: 1.9,
};
/** Откуда падают тени окон: бок почти горизонтально, верх спереди сверху. */
const DIRS = [new THREE.Vector3(0.36, 0.42, -1.9).normalize(), new THREE.Vector3(1.0, 1.6, -1.1).normalize()];
/** Рамки карт теней: у модели и на всё ателье. half — полуширина и полувысота, м. */
const TIGHT = { c: new THREE.Vector3(SEATS.clemence.at[0] - 0.1, 0.92, SEATS.clemence.at[1]), half: [1.05, 1.05] },
  WIDE = { c: new THREE.Vector3((STUDIO.x0 + STUDIO.x1) / 2, 1.0, 0), half: [3.6, 3.0] };
const CLOSE = new Set<PoseId>(['light', 'glass', 'shoot']),
  SUNNY = new Set<PoseId>(['title', 'home', 'balcony', 'sun', 'shade']),
  INDOOR = new Set<PoseId>(['title', 'home', 'studio', 'light', 'glass', 'shoot', 'desk', 'press', 'easel', 'box', 'retouch', 'window']);
export function createLights(ctx: Ctx) {
  const { scene, env, quality: q } = ctx,
    sun = new THREE.DirectionalLight(0xffffff, 1),
    panes = DIRS.map(() => new THREE.DirectionalLight(0xffffff, 0)),
    hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1),
    c = new THREE.Color(),
    v = new THREE.Vector3();
  scene.userData.light = LOOK;
  scene.environment = createEnv(ctx.renderer);
  // порядок важен: шейдер знает солнце как 0, бок как 1, верх как 2
  for (const l of [sun, ...panes]) {
    l.castShadow = true;
    l.shadow.autoUpdate = false;
    l.shadow.needsUpdate = true;
    scene.add(l, l.target);
  }
  scene.add(hemi);
  sun.shadow.mapSize.setScalar(q.shadow);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 2.5;
  v.set(...LOOK.dir).normalize();
  sun.target.position.set((BALCONY.x0 + BALCONY.x1) / 2, 0.8, 0.5);
  sun.position.copy(sun.target.position).addScaledVector(v, 8);
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -2.4;
  cam.right = cam.top = 2.4;
  cam.near = 1;
  cam.far = 14;
  for (const l of panes) {
    l.shadow.mapSize.setScalar([512, 1024, 2048][q.level]);
    l.shadow.normalBias = 0.004;
  }
  let close: boolean | null = null,
    /** Кадры, когда рисуются все карты сразу: старт и смена рамки. */
    pool = 0,
    warm = 0,
    turn = 0;
  const frame = (tight: boolean) => {
    close = tight;
    warm = 2;
    const F = tight ? TIGHT : WIDE,
      s = ART[A.SHAD];
    panes.forEach((l, i) => {
      const d = DIRS[i],
        k = l.shadow.camera,
        // от стекла внутрь: стена и сами шторы тени не дают
        dist = i ? Math.min(6, (2.72 - F.c.y) / d.y) : Math.min(6, (F.c.z + 2.02) / -d.z);
      l.target.position.copy(F.c);
      l.position.copy(F.c).addScaledVector(d, 6);
      k.left = -F.half[0];
      k.right = F.half[0];
      k.bottom = -F.half[1];
      k.top = F.half[1];
      k.near = tight ? 6 - dist : 1.5;
      k.far = 6 + (tight ? 2.4 : 5);
      k.updateProjectionMatrix();
      l.updateMatrixWorld();
      l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
      const range = k.far - k.near;
      s.setComponent(i, 1 / F.half[0]);
      s.setComponent(2 + i, 0.006 / range);
    });
    ctx.renderer.shadowMap.needsUpdate = true;
  };
  /** Тени неподвижной обстановки лежат одной сеткой: раскладываем треугольники по местам, чтобы каждая карта рисовала только своё. */
  const split = () => {
    const o = ctx.fixed.children.find(m => m.name === 'baked:тень') as THREE.Mesh | undefined;
    if (!o) return;
    const g = o.geometry,
      a = g.attributes.position.array as Float32Array,
      n = a.length / 9,
      bins: number[][] = [[], [], [], []],
      S = SEATS.clemence.at;
    for (let i = 0; i < n; i++) {
      const j = i * 9,
        x = (a[j] + a[j + 3] + a[j + 6]) / 3,
        y0 = Math.min(a[j + 1], a[j + 4], a[j + 7]),
        y = (a[j + 1] + a[j + 4] + a[j + 7]) / 3,
        z = (a[j + 2] + a[j + 5] + a[j + 8]) / 3;
      let b = 3;
      if (x > 3.3) b = 2;
      // стекло, стены и пол ателье света не загораживают
      else if (x < STUDIO.x1 && x > STUDIO.x0 + 0.02 && z > -2.08 && z < STUDIO.z1 && y0 > 0.004 && y < 2.9 && y < 2.2 + (z + 2.2) * 0.667) b = Math.hypot(x - S[0], z - S[1]) < 0.75 ? 0 : 1;
      bins[b].push(i);
    }
    const out = new Float32Array(a.length),
      at = [0];
    let w = 0;
    for (const b of bins) {
      for (const i of b) {
        out.set(a.subarray(i * 9, i * 9 + 9), w);
        w += 9;
      }
      at.push(w / 3);
    }
    a.set(out);
    g.attributes.position.needsUpdate = true;
    o.onBeforeShadow = (_r, _o, _c, k) => {
      if (k === cam) g.setDrawRange(at[2], at[3] - at[2]);
      else g.setDrawRange(0, at[close ? 1 : 2]);
    };
    scene.userData.shadowTris = at;
  };
  let first = true;
  return {
    update(dt: number, t: number) {
      if (first) {
        first = false;
        split();
        // прозрачное, светящееся и сами шторы тени не отбрасывают
        scene.traverse(o => {
          const m = o as THREE.Mesh,
            a = m.material as THREE.Material;
          if (/^curtain_/.test(o.name)) o.traverse(k => void (k.castShadow = false));
          if (m.isMesh && a && !Array.isArray(a) && a.transparent) m.castShadow = false;
        });
      }
      const pose = ctx.rig?.pose ?? 'home',
        tight = CLOSE.has(pose);
      if (tight !== close) frame(tight);
      // карта теней рисуется, только если её место видно
      if (warm > 0) warm--;
      else {
        // издали тени обновляются по очереди, по одной карте через кадр: дыхание людей там не видно, а вызовов меньше; на телефоне вблизи карты чередуются
        const wide = !tight && INDOOR.has(pose);
        turn = (turn + 1) % 6;
        sun.shadow.needsUpdate = SUNNY.has(pose) && (!wide || turn === 0);
        panes.forEach((l, i) => (l.shadow.needsUpdate = tight ? q.level > 1 || turn % 2 === i : wide && turn === i * 2 + 2));
      }
      const s = env.sun;
      sun.color.set(LOOK.sun);
      sun.intensity = LOOK.sunK * (0.1 + 0.9 * s);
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
      put(A.FCOL, LOOK.fill, LOOK.sideK);
      put(A.SKY, LOOK.sky, LOOK.skyK);
      put(A.RUBY, LOOK.ruby, LOOK.rubyK);
      put(A.YEL, LOOK.yellow, LOOK.yellowK);
      put(A.ETINT, LOOK.tint, 1);
      const bath = pose === 'dev' || pose === 'fix' || pose === 'water' || pose === 'gold' ? AT[pose] : null,
        P = ART[A.POOL];
      pool += ((bath ? 1 : 0) - pool) * Math.min(1, dt * 2.5);
      if (bath) P.set(bath[0], bath[2], LOOK.pool * (pose === 'fix' ? 1.5 : 1), 0);
      P.w = pool;
      ART[A.ZONE].set(s, env.cloth, t % 1000, 0);
    },
  };
}
