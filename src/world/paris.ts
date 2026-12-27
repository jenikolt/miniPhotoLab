// Дальний Париж: живописная панорама дугой по заднему краю подставки, как задник игрушечного театра. Верх и бока растворяются в фоне.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { RING } from './city';
/** Горизонт картины (ровно посередине) и её высота; ширина чуть растянута по дуге. */
const HORIZON = 1.35,
  H = 9,
  W = 21,
  Y0 = -0.22,
  Y1 = 5.7,
  LEFT = 1.6,
  RIGHT = 1.6,
  TURN = 0.03;
export function createParis(ctx: Ctx, root: THREE.Object3D) {
  const t = ctx.assets.texture('paris');
  if (!t) return () => {};
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.needsUpdate = true;
  const nu = 72,
    ys = [Y0, 1.2, 2.6, 3.6, 4.4, 5.1, Y1],
    al = [1, 1, 1, 0.92, 0.62, 0.22, 0],
    pos: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    r = RING.r - 0.02,
    total = W + LEFT + RIGHT;
  for (let j = 0; j < ys.length; j++)
    for (let i = 0; i <= nu; i++) {
      const s = (i / nu) * total,
        a = (s - total / 2) / r + TURN, // 0 — прямо назад, + вправо
        e = Math.min(1, s / 1.6, (total - s) / 1.6),
        w = e * e * (3 - 2 * e);
      pos.push(RING.x + Math.sin(a) * r, ys[j], RING.z - Math.cos(a) * r);
      uv.push((s - LEFT) / W, 0.5 + (ys[j] - HORIZON) / H);
      col.push(1, 1, 1, al[j] * w);
      if (i < nu && j < ys.length - 1) {
        const q = j * (nu + 1) + i;
        idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ name: 'paris', map: t, vertexColors: true, transparent: true, depthWrite: false }),
    o = new THREE.Mesh(g, m);
  o.name = 'paris';
  o.renderOrder = -10;
  o.layers.set(1);
  root.add(o);
  const clear = new THREE.Color(1, 1, 1),
    cloud = new THREE.Color(0.8, 0.83, 0.86);
  return () => {
    m.color.lerpColors(cloud, clear, ctx.env.sun).multiplyScalar(1 - 0.55 * ctx.env.eye);
  };
}
