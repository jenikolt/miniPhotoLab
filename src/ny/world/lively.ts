// То, что вздрагивает от поезда: подвесы лофта, лампы над снимками, белая лампа, стёкла окна. Пыль с балок.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { AT, LOFT } from '../layout';
import { PENDANT } from './base';
import { spread } from './furniture';
import { meld } from './meld';
/** Точка подвеса и насколько размашисто качается. */
interface Swing { o: THREE.Object3D; k: number; w: number; a: number; v: number; b: number; u: number }
const BEAM = LOFT.h + 0.06;
export function createLively(ctx: Ctx) {
  const list: Swing[] = [],
    hang = (src: THREE.Object3D, x: number, y: number, z: number, len: number) => {
      const g = new THREE.Group(),
        o = meld(ctx, src);
      g.position.set(x, y, z);
      o.position.set(0, -len, 0);
      g.add(o);
      g.userData.dynamic = true;
      ctx.live.add(g);
      list.push({ o: g, k: 1, w: Math.sqrt(9.8 / len), a: 0, v: 0, b: 0, u: 0 });
    };
  for (const x of PENDANT.x) {
    const o = ctx.assets.has('pendant') ? ctx.assets.model('pendant') : rough(ctx, 0.2),
      cord = o.getObjectByName('cord'),
      cup = o.getObjectByName('cup'),
      len = BEAM - PENDANT.edge;
    if (cord) cord.scale.y = (len - 0.28) / 0.72;
    if (cup) cup.position.y = len;
    hang(o, x, BEAM, PENDANT.z, len);
  }
  const white = ctx.assets.has('bulb_shade') ? ctx.assets.model('bulb_shade') : rough(ctx, 0.15);
  hang(white, AT.bulb[0], 2.93, AT.bulb[2], 0.49);
  if (ctx.assets.has('spot_lamp'))
    for (const x of [-1.8, -0.9, 0]) {
      const o = ctx.assets.model('spot_lamp');
      o.position.set(x, 2.505, LOFT.z0);
      o.traverse(q => (q.castShadow = false));
      spread(ctx, o);
    }
  const glass = ctx.live.getObjectByName('window_glass') ?? null,
    z0 = glass?.position.z ?? 0,
    at = new THREE.Vector3();
  let dust = 0;
  return (dt: number, t: number) => {
    const { env } = ctx,
      s = Math.max(0, env.train - 0.35) / 0.65,
      h = Math.min(dt, 1 / 30);
    for (let i = 0; i < list.length; i++) {
      const q = list[i];
      if (s === 0 && Math.abs(q.a) + Math.abs(q.b) + Math.abs(q.v) + Math.abs(q.u) < 0.0004) {
        if (q.a || q.b) q.o.rotation.set((q.b = q.u = 0), 0, (q.a = q.v = 0));
        continue;
      }
      // маятник, которому толчки приходят в такт с колёсами
      const hit = s * s * 0.95;
      q.v += (-q.a * q.w * q.w - q.v * 0.55 + Math.sin(t * 5.1 + i * 2.1) * hit) * h;
      q.u += (-q.b * q.w * q.w - q.u * 0.55 + Math.sin(t * 4.3 + i) * hit * 0.7) * h;
      q.a += q.v * h;
      q.b += q.u * h;
      q.o.rotation.set(q.b + Math.sin(t * 63 + i) * 0.004 * s, 0, q.a + Math.sin(t * 71 + i * 2) * 0.004 * s);
    }
    if (glass) {
      glass.position.z = z0 + Math.sin(t * 83) * 0.0012 * s;
      glass.rotation.x = Math.sin(t * 57) * 0.0022 * s;
      glass.rotation.y = Math.sin(t * 69) * 0.0022 * s;
    }
    if (s > 0.8 && (dust -= dt) < 0) {
      dust = 0.5 + Math.random() * 0.7;
      const x = Math.random() < 0.5 ? -3.4 : -1.2;
      ctx.fx.burst('dust', at.set(x + (Math.random() - 0.5) * 0.4, LOFT.h, -0.9 + Math.random() * 1.4), 3);
    }
  };
}
/** Простой абажур, пока нет модели. */
function rough(ctx: Ctx, r: number) {
  const g = new THREE.Group(),
    a = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r, r * 0.7, 24, 1, true).translate(0, r * 0.35, 0), ctx.mats.get('curtainBlack')),
    b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8).translate(0, 0.05, 0), ctx.mats.get('glowBulb'));
  g.add(a, b);
  return g;
}
