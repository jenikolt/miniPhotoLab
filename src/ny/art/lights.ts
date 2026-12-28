// Величины света и две карты теней. Карта 0 — подвес лофта у стола. Карта 1 — тёмная комната: янтарный фонарь, белая лампа или объектив увеличителя, смотря что горит.
import * as THREE from 'three';
import type { Ctx, PoseId } from '../types';
import { AT, HEAD, LAB, LOFT, SHEET, TRAYS } from '../layout';
import { ART } from '../../art/shared';
import { createEnv } from '../../art/env';
import { span } from '../../photo/paper';
import { N } from './light-glsl';
import { PENDANTS } from './lamps';
/** Настройка света; на съёмке правится через scene.userData.light. */
export const LOOK = {
  env: 0.55, ambLoft: 0.4, ambLab: 0.3, ambOut: 0.55, refl: 0.8,
  warm: 0xffdcae, warmK: 21, show: 0xfff5e6, showK: 8, bulb: 0xfffcfa, bulbK: 17,
  amber: 0xff7f1e, amberK: 85, win: 0x5a86d8, winK: 0.9, red: 0xff3a22, redK: 0.6,
  beamK: 1, bounce: 0.34, pool: 1.05,
  /** Глаз в темноте: общая яркость без луча и под лучом (зрачок сужается, негатив на листе не выгорает). */ dark: 1.9, lit: 1.15, litFar: 1.6,
};
/** Чему служит карта теней тёмной комнаты: фонарь, белая лампа, объектив. */
type Role = 0 | 1 | 2;
const NIGHT = new Set<PoseId>(['lab', 'enlarger', 'easel', 'grain', 'dev', 'stop', 'fix', 'wash', 'board']),
  BOTH = new Set<PoseId>(['title', 'home']);
export function createLights(ctx: Ctx) {
  const { scene, env, quality: q } = ctx,
    dusk = new THREE.DirectionalLight(0x86a4e0, 0.35),
    spots = [0, 1].map(() => new THREE.SpotLight(0xffffff, 0)),
    c = new THREE.Color(),
    [loft, lab] = spots;
  scene.userData.light = LOOK;
  scene.environment = createEnv(ctx.renderer);
  dusk.position.set(-3, 6, 5);
  scene.add(dusk, dusk.target);
  for (const l of spots) {
    l.castShadow = true;
    l.shadow.autoUpdate = false;
    l.shadow.needsUpdate = true;
    l.shadow.mapSize.setScalar([512, 1024, 2048][q.level]);
    l.shadow.normalBias = 0.02;
    scene.add(l, l.target);
  }
  const aim = (l: THREE.SpotLight, from: readonly number[], to: readonly number[], angle: number, near: number, far: number) => {
    l.position.set(from[0], from[1], from[2]);
    l.target.position.set(to[0], to[1], to[2]);
    l.angle = angle;
    l.distance = far;
    l.shadow.camera.near = near;
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
    l.shadow.needsUpdate = true;
  };
  {
    const p = PENDANTS[1];
    aim(loft, p, [p[0] - 0.3, 0, p[2] - 0.35], 1.13, 0.34, 6.5);
  }
  let role: Role | -1 = -1,
    lens = -1,
    fade = 0,
    pool = 0,
    turn = 0,
    pupil = 0,
    warm = 3,
    first = true,
    sol = 0,
    solo: THREE.Object3D | null = null;
  const roles = (r: Role, y: number) => {
    if (r === 2) aim(lab, [AT.easel[0], y, AT.easel[2]], [AT.easel[0], 0.8, AT.easel[2] - 0.001], 0.72, 0.05, 1.4);
    else if (r === 1) aim(lab, AT.bulb, [AT.bulb[0], 0, AT.bulb[2] - 0.7], 1.15, 0.3, 5);
    else aim(lab, [AT.lampA[0], AT.lampA[1] + 0.05, AT.lampA[2] + 0.12], [3.1, 0.2, -0.6], 1.12, 0.12, 5.5);
  };
  /** Тени обстановки лежат одной сеткой: раскладываем треугольники по комнатам, каждая карта рисует своё. Стены, пол и сами абажуры тени не дают. */
  const split = () => {
    const o = ctx.fixed.children.find(m => m.name === 'baked:тень') as THREE.Mesh | undefined;
    if (!o) return;
    const g = o.geometry,
      a = g.attributes.position.array as Float32Array,
      n = a.length / 9,
      bins: number[][] = [[], [], []];
    for (let i = 0; i < n; i++) {
      const j = i * 9,
        x = (a[j] + a[j + 3] + a[j + 6]) / 3,
        y = (a[j + 1] + a[j + 4] + a[j + 7]) / 3,
        z = (a[j + 2] + a[j + 5] + a[j + 8]) / 3,
        up = Math.max(a[j + 1], a[j + 4], a[j + 7]);
      let b = 2;
      if (up > 0.006 && z > LOFT.z0 + 0.03 && y < 2.0) b = x < LOFT.x1 - 0.02 && x > LOFT.x0 + 0.03 ? 0 : x > LAB.x0 + 0.02 && x < LAB.x1 - 0.02 ? 1 : 2;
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
      if (k === loft.shadow.camera) g.setDrawRange(0, at[1]);
      else g.setDrawRange(at[1], at[2] - at[1]);
    };
    scene.userData.shadowTris = at;
  };
  const put = (i: number, col: number, k: number) => {
      c.set(col);
      ART[i].set(c.r, c.g, c.b, k);
    };
  return {
    /** Прожектор тёмной комнаты: его карту читает луч в воздухе. */
    lab,
    /** Служит ли карта сейчас объективу. */
    beaming: () => role === 2,
    update(dt: number, t: number) {
      if (first) {
        first = false;
        split();
        scene.traverse(o => {
          const m = o as THREE.Mesh,
            a = m.material as THREE.Material;
          if (m.isMesh && a && !Array.isArray(a) && a.transparent) m.castShadow = false;
        });
      }
      const pose = ctx.rig?.pose ?? 'home',
        P = ctx.photo,
        y = AT.easel[1] + THREE.MathUtils.lerp(HEAD.low, HEAD.high, env.height),
        want: Role = env.beam > 0.02 ? 2 : env.white > 0.5 ? 1 : 0;
      if (want !== role || (want === 2 && Math.abs(y - lens) > 0.002)) {
        if (want !== role) fade = 0;
        role = want;
        lens = y;
        roles(want, y);
        ctx.renderer.shadowMap.needsUpdate = true;
        warm = Math.max(warm, 1);
      }
      fade = Math.min(1, fade + dt * 3);
      // карта рисуется, только если её место видно; издали карты чередуются
      if (warm > 0) warm--;
      else {
        turn = (turn + 1) % 4;
        const both = BOTH.has(pose);
        loft.shadow.needsUpdate = both ? turn === 0 : !NIGHT.has(pose);
        lab.shadow.needsUpdate = both ? turn === 2 : NIGHT.has(pose);
      }
      const expo = scene.userData.expo as { dark: number } | undefined;
      pupil += (env.beam - pupil) * Math.min(1, dt * (env.beam > pupil ? 5 : 1.6));
      if (expo) expo.dark = THREE.MathUtils.lerp(LOOK.dark, pose === 'easel' || pose === 'grain' ? LOOK.lit : LOOK.litFar, pupil);
      scene.environmentIntensity = LOOK.env;
      ART[N.ENV].set(env.amber, env.white, env.beam, env.eye);
      ART[N.HALL].set(env.hall, 0.25 * Math.min(1, env.show * 4) + 0.75 * env.show, env.sign, env.train);
      ART[N.AMB].set(LOOK.ambLoft, LOOK.ambLab, LOOK.ambOut, LOOK.refl);
      // в общем виде глаз не привык к темноте: янтарь ярче, чтобы рядом с лофтом читались оба света
      put(N.AMBER, LOOK.amber, LOOK.amberK * THREE.MathUtils.lerp(1.7, 1, env.eye));
      put(N.WARM, LOOK.warm, LOOK.warmK);
      put(N.SHOW, LOOK.show, LOOK.showK);
      put(N.BULB, LOOK.bulb, LOOK.bulbK);
      put(N.WIN, LOOK.win, LOOK.winK);
      put(N.RED, LOOK.red, LOOK.redK);
      ART[N.BEAM].set(AT.easel[0], y, AT.easel[2], env.beam * LOOK.beamK);
      // пятно на высоте листа — весь кадр негатива: он больше листа и ездит вместе с кадрировкой
      const crop = P?.crop;
      if (crop) {
        const [w, h] = span(crop, P.ratio),
          sw = crop.turned ? SHEET.h : SHEET.w,
          sh = crop.turned ? SHEET.w : SHEET.h;
        ART[N.RECT].set(AT.easel[0] + ((0.5 - crop.x) * sw) / w, AT.easel[2] + ((0.5 - crop.y) * sh) / h, sw / w / 2, sh / h / 2);
      } else ART[N.RECT].set(AT.easel[0], AT.easel[2], 0.15, 0.1);
      if (P) c.copy(P.tint);
      ART[N.TINT].set(c.r, c.g, c.b, 0);
      ART[N.SHAD].set(0.9, role === 0 ? fade * 0.8 : 0, role === 1 ? fade * 0.9 : 0, role === 2 ? 0.95 : 0);
      // второй увеличитель Сола (аниматор устройств зовёт его sol-beam): отсвет его листа на лице и руках
      solo ??= scene.getObjectByName('sol-beam') ?? null;
      const on = solo?.visible ? 1 - 0.75 * env.white : 0;
      sol += (on - sol) * Math.min(1, dt * 12);
      ART[N.TIME].set(t % 1000, LOOK.bounce, sol, 0);
      const bath = (TRAYS as readonly string[]).includes(pose) ? AT[pose as (typeof TRAYS)[number]] : null;
      pool += ((bath ? 1 : 0) - pool) * Math.min(1, dt * 2.5);
      if (bath) ART[N.POOL].set(bath[0], bath[2], LOOK.pool, 0);
      ART[N.POOL].w = pool;
    },
  };
}
export type Lights = ReturnType<typeof createLights>;
