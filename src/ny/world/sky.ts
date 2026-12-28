// Дальний город и вечернее небо: живописный задник на дуге по заднему краю основания. Верх и бока растворяются в фоне.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { RING } from './base';
const HORIZON = 1.5,
  /** Доля высоты картины под горизонтом. */
  LOW = 0.31,
  H = 14.6,
  Y0 = -1.95,
  YS = [Y0, 1, 3, 4.6, 5.8, 6.8, 7.8],
  AL = [1, 1, 1, 1, 0.8, 0.35, 0];
export function createSky(ctx: Ctx, root: THREE.Object3D) {
  const t = ctx.assets.texture('ny-sky');
  if (!t) return () => {};
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.needsUpdate = true;
  const nu = 72,
    pos: number[] = [],
    uv: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    r = RING.r - 0.03,
    // дуга шире основания: при крайнем повороте сбоку не должно быть пустоты
    A = 1.12,
    total = 2 * A * r,
    s0 = total / 2 - Math.asin(RING.hx / RING.r) * r;
  for (let j = 0; j < YS.length; j++)
    for (let i = 0; i <= nu; i++) {
      const a = -A + (2 * A * i) / nu,
        s = (i / nu) * total,
        e = Math.min(1, s / 4, (total - s) / 4),
        w = e * e * (3 - 2 * e);
      pos.push(RING.x + Math.sin(a) * r, YS[j], RING.z - Math.cos(a) * r);
      uv.push(0.03 + (s - s0) / (H * 1.5), LOW + (YS[j] - HORIZON) / H);
      col.push(1, 1, 1, AL[j] * w);
      if (i < nu && j < YS.length - 1) {
        const q = j * (nu + 1) + i;
        idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ name: 'небо', map: t, vertexColors: true, transparent: true, depthWrite: false }),
    o = new THREE.Mesh(g, m);
  o.name = 'sky';
  o.renderOrder = -10;
  o.raycast = () => {};
  root.add(o);
  return () => {
    m.color.setScalar(0.82 * (1 - 0.35 * ctx.env.eye));
  };
}
