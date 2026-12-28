// Рука печатника. Кисти — модели hand_hold и hand_shade; пока их нет, кисть лепится один раз при сборке из капсул с мягким сращением (поле расстояний → сетка), предплечье и рукав тают у нижнего края.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { dyn, meld } from './dev-kit';
type P = [number, number, number];
/** Капсула с двумя радиусами. g — группа: палец гладко растёт из ладони, но не слипается с соседним. */
interface Bone { a: P; b: P; r0: number; r1: number; g: number }
const chain = (g: number, r: number[], ...p: P[]): Bone[] => p.slice(1).map((b, i) => ({ a: p[i], b, r0: r[i], r1: r[i + 1], g }));
/** Щепоть: в начале координат сходятся большой и указательный, инструмент уходит к −Z, рука — к +Z. */
const GRIP: Bone[] = [
  ...chain(0, [0.0125, 0.0135], [-0.017, 0.008, 0.066], [-0.01, 0.006, 0.122]),
  ...chain(0, [0.0125, 0.014], [0.002, 0.011, 0.06], [0.004, 0.007, 0.122]),
  ...chain(0, [0.0125, 0.0135], [0.019, 0.008, 0.065], [0.014, 0.006, 0.122]),
  ...chain(0, [0.011, 0.013], [0.034, 0.001, 0.074], [0.018, 0.003, 0.122]),
  ...chain(0, [0.017, 0.0225, 0.032], [0.004, 0.003, 0.11], [0.005, 0.002, 0.18], [0.007, 0, 0.32]),
  ...chain(1, [0.011, 0.0092, 0.0082, 0.0072], [-0.018, 0.01, 0.064], [-0.016, 0.026, 0.026], [-0.008, 0.017, 0.004], [-0.002, 0.007, -0.006]),
  ...chain(2, [0.011, 0.0095, 0.0085, 0.0075], [0.002, 0.012, 0.058], [0.008, 0.02, 0.014], [0.009, 0.004, 0.001], [0.004, -0.008, 0.001]),
  ...chain(3, [0.0105, 0.009, 0.008, 0.0072], [0.02, 0.009, 0.062], [0.026, 0.012, 0.02], [0.024, -0.008, 0.014], [0.016, -0.02, 0.028]),
  ...chain(4, [0.0095, 0.008, 0.007, 0.0065], [0.035, 0.001, 0.072], [0.041, 0, 0.036], [0.037, -0.016, 0.032], [0.028, -0.023, 0.045]),
  ...chain(5, [0.015, 0.0125, 0.0098, 0.0078], [-0.012, -0.004, 0.118], [-0.03, -0.008, 0.076], [-0.025, -0.01, 0.034], [-0.004, -0.008, 0.001]),
];
/** Козырёк: ладонь вниз, пальцы вместе и чуть согнуты; начало — середина тени. */
const PALM: Bone[] = [
  ...[-0.027, -0.009, 0.009, 0.026].flatMap((x, i): Bone[] => {
    const l = [0.9, 1, 0.94, 0.78][i],
      z = [0.012, 0.006, 0.01, 0.019][i];
    return [
      ...chain(0, [0.0115, 0.0145], [x, 0.004, z], [x * 0.5 + 0.002, 0, 0.09]),
      ...chain(i + 1, [0.0108, 0.0095, 0.0085, 0.0074], [x, 0.006, z], [x * 1.08, 0.009, z - 0.043 * l], [x * 1.08, 0.003, z - 0.069 * l], [x * 1.05, -0.006, z - 0.089 * l]),
    ];
  }),
  ...chain(0, [0.02, 0.0225, 0.032], [0.002, -0.002, 0.1], [0.002, 0, 0.135], [0.004, 0, 0.28]),
  ...chain(6, [0.016, 0.0125, 0.01, 0.0085], [-0.016, -0.008, 0.08], [-0.037, -0.012, 0.045], [-0.042, -0.012, 0.018], [-0.037, -0.013, -0.006]),
];
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
function sculpt(bones: Bone[], lo: P, hi: P, cell: number) {
  const part = new Float32Array(7);
  const field = (x: number, y: number, z: number) => {
    part.fill(1);
    for (const b of bones) {
      const dx = b.b[0] - b.a[0],
        dy = b.b[1] - b.a[1],
        dz = b.b[2] - b.a[2],
        px = x - b.a[0],
        py = y - b.a[1],
        pz = z - b.a[2],
        t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))),
        d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - b.r0 - (b.r1 - b.r0) * t;
      part[b.g] = smin(part[b.g], d, b.g ? 0.004 : 0.014);
    }
    let d = 1;
    // между пальцами остаётся складка, с ладонью палец сходится мягко
    for (let g = 1; g < 7; g++) d = smin(d, part[g], 0.0025);
    return smin(d, part[0], 0.011);
  };
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1),
    [nx, ny, nz] = n,
    F = new Float32Array(nx * ny * nz),
    at = (i: number, j: number, k: number) => i + nx * (j + ny * k),
    id = new Int32Array(F.length).fill(-1),
    pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const v = new THREE.Vector3(),
    g = new THREE.Vector3(),
    e = 0.0008;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let s = 0;
        for (let c = 0; c < 8; c++) if (F[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0) s++;
        if (!s || s === 8) continue;
        // вершина ячейки: середина и два шага к поверхности
        v.set(lo[0] + (i + 0.5) * cell, lo[1] + (j + 0.5) * cell, lo[2] + (k + 0.5) * cell);
        for (let q = 0; q < 3; q++) {
          const d = field(v.x, v.y, v.z);
          g.set(field(v.x + e, v.y, v.z) - field(v.x - e, v.y, v.z), field(v.x, v.y + e, v.z) - field(v.x, v.y - e, v.z), field(v.x, v.y, v.z + e) - field(v.x, v.y, v.z - e)).normalize();
          if (q < 2) v.addScaledVector(g, -d);
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(v.x, v.y, v.z);
        nor.push(g.x, g.y, g.z);
      }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const c = at(i, j, k),
          a = F[c] < 0;
        for (let ax = 0; ax < 3; ax++) {
          if (a === F[c + step[ax]] < 0) continue;
          const u = step[(ax + 1) % 3],
            w = step[(ax + 2) % 3],
            q = [id[c], id[c - u], id[c - u - w], id[c - w]];
          if (q.some(x => x < 0)) continue;
          a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
        }
      }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.setIndex(idx);
  return geo;
}
/** Закатанный рукав: труба со складками; к локтю прозрачность уходит в ноль. */
/** r0 — начать сразу с трубы этого радиуса, без отворота. */
function sleeve(z0: number, r0 = 0) {
  const ring = r0 ? [0, 0.04, 0.08, 0.14, 0.2, 0.26, 0.32, 0.4, 0.5].map(z => [z, r0 + z * 0.02]) : [
      [0, 0.029], [-0.004, 0.036], [0.004, 0.041], [0.03, 0.0425], [0.036, 0.04], [0.037, 0.0385], [0.07, 0.041], [0.12, 0.043], [0.18, 0.046], [0.25, 0.049], [0.33, 0.052], [0.42, 0.055], [0.52, 0.058],
    ],
    N = 20,
    pos: number[] = [],
    col: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  ring.forEach(([z, r], j) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        w = r0 || j > 5 ? 0.0022 * Math.sin(z * 95 + a * 2) + 0.0016 * Math.sin(z * 41 - a * 3) : 0;
      pos.push(Math.cos(a) * (r + w), Math.sin(a) * (r + w) * 0.93, z0 + z);
      uv.push((i / N) * 0.3, z);
      const k = Math.min(1, Math.max(0, r0 ? (0.5 - z) / 0.3 : (0.5 - z) / 0.27));
      col.push(1, 1, 1, k * k * (3 - 2 * k));
      if (j && i) {
        const b = j * (N + 1) + i;
        idx.push(b - N - 2, b - N - 1, b, b - N - 2, b, b - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export interface Arm {
  root: THREE.Object3D;
  /** grip — щепоть, palm — ладонь козырьком. */
  pose(p: 'grip' | 'palm'): void;
}
export function createArm(ctx: Ctx): Arm {
  const cell = ctx.quality.level > 1 ? 0.0036 : 0.0045,
    skin = ctx.mats.get('skinOlive'),
    cloth = (ctx.mats.get('shirtBlue') as THREE.MeshStandardMaterial).clone(),
    root = dyn(new THREE.Group()),
    make = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(g, m);
      o.receiveShadow = true;
      return o;
    };
  cloth.vertexColors = true;
  cloth.transparent = true;
  cloth.side = THREE.FrontSide;
  cloth.forceSinglePass = true;
  const side = new THREE.Vector3(0, 0, 1),
    hand = (name: string, from: P, elbow: P, rough: () => THREE.BufferGeometry, cuff: number) => {
      const g = new THREE.Group(),
        real = ctx.assets.has(name);
      if (real) {
        const o = ctx.assets.model(name);
        // ногти — той же кожей, зазор под отворотом — той же тканью: кисть с рукавом рисуются за два вызова
        o.traverse(q => {
          const m = q as THREE.Mesh,
            n = m.isMesh ? (m.material as THREE.Material).name : '';
          if (n) m.material = ctx.mats.get(n.startsWith('skin') ? 'skin' : 'shirtBlue');
        });
        g.add(meld(o, ['skin', 'shirtBlue']));
      }
      else g.add(make(rough(), skin));
      // у модели рукав кончается у локтя: дальше плечо, которое тает
      const up = make(real ? upper : sleeve(0), cloth);
      up.renderOrder = 7;
      if (real) {
        up.position.set(...elbow);
        up.quaternion.setFromUnitVectors(side, new THREE.Vector3(...elbow).sub(new THREE.Vector3(...from)).normalize());
      } else up.position.z = cuff;
      g.add(up);
      root.add(g);
      return g;
    },
    upper = sleeve(-0.075, 0.0555),
    grip = hand('hand_hold', [0.051, 0.058, 0.079], [0.085, 0.045, 0.35], () => sculpt(GRIP, [-0.06, -0.05, -0.022], [0.06, 0.05, 0.31], cell), 0.225),
    palm = hand('hand_shade', [0.004, 0.006, 0.088], [0.06, -0.012, 0.345], () => sculpt(PALM, [-0.066, -0.048, -0.1], [0.06, 0.044, 0.27], cell), 0.185);
  root.name = 'arm';
  return {
    root,
    pose(p) {
      grip.visible = p === 'grip';
      palm.visible = p === 'palm';
    },
  };
}
