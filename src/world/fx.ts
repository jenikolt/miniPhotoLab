// ctx.fx: пыль, капли, перья, искры, пар; плюс фон места: пылинки в свете крыши, дым над трубами, голуби. Две пачки спрайтов: в комнатах и на улице.
import * as THREE from 'three';
import { GLASS as G, LAB_TABLE as T } from '../core/layout';
import { clamp, damp, rng } from '../core/anim';
import type { Burst, Ctx, PoseId, V3 } from '../core/types';
import { Batch, CELL, light } from './sprites';
interface Spec {
  cell: number;
  n: number;
  size: [number, number];
  /** Разлёт в стороны, вверх, тяжесть, торможение. */
  out: number;
  up: number;
  grav: number;
  drag: number;
  life: number;
  colors: number[];
  spin: number;
  grow?: number;
  glow?: number;
  alpha?: number;
  /** Покачивается в падении: перо. */
  sway?: number;
}
const SPEC: Record<Burst, Spec> = {
  dust: { cell: CELL.puff, n: 8, size: [0.03, 0.06], out: 0.22, up: 0.16, grav: 0, drag: 1.8, life: 1.2, colors: [0xd6cfc0, 0xc2baa9], spin: 0.8, grow: 1.7, alpha: 0.34 },
  drops: { cell: CELL.drop, n: 8, size: [0.0025, 0.0055], out: 0.2, up: 0.5, grav: 4.2, drag: 0.3, life: 0.6, colors: [0xdbe6e6, 0xc4d6d4], spin: 0, alpha: 0.85 },
  feathers: { cell: CELL.feather, n: 7, size: [0.018, 0.032], out: 0.35, up: 0.5, grav: 0.5, drag: 2.6, life: 3, colors: [0xe9c25c, 0xf3dc92, 0xd9a43c], spin: 1.4, sway: 0.25 },
  spark: { cell: CELL.spark, n: 9, size: [0.012, 0.03], out: 0.32, up: 0.42, grav: 0.3, drag: 1.5, life: 0.9, colors: [0xffd77a, 0xfff0c0, 0xffb648], spin: 2.5, glow: 1 },
  steam: { cell: CELL.puff, n: 6, size: [0.03, 0.05], out: 0.1, up: 0.3, grav: -0.15, drag: 1.2, life: 1.6, colors: [0xf2f4f4], spin: 0.6, grow: 1.8, alpha: 0.4 },
  gold: { cell: CELL.spark, n: 16, size: [0.005, 0.013], out: 0.16, up: 0.22, grav: 0.12, drag: 1.6, life: 1.7, colors: [0xffd36a, 0xf2b63c, 0xfff0b8], spin: 3, glow: 1 },
};
/** На что падает: стол тёмной комнаты, рабочий стол или пол. */
function ground(x: number, z: number) {
  if (x > T.x0 && x < T.x1 && z < T.z1) return T.y + 0.004;
  if (x > -2.75 && x < -1.05 && z > 1.2 && z < 1.9) return 0.764;
  return 0.006;
}
const MAX = 120,
  F = 14, // x y z vx vy vz возраст срок размер поворот вращение r g b
  MOTES = 46,
  BIRDS = 7;
/** Где видно пылинки и где улицу. */
const DUSTY = new Set<PoseId>(['studio', 'light', 'shoot', 'window', 'retouch', 'desk', 'easel']),
  OUT = new Set<PoseId>(['title', 'home', 'studio', 'light', 'shoot', 'balcony', 'window', 'desk', 'easel', 'retouch']);
export function createFx(ctx: Ctx, chimneys: { at: V3; s: number }[]) {
  const near = new Batch(ctx, MAX + MOTES + 60, 'air', [0.04, 0.12], 7),
    out = new Batch(ctx, 150, 'street', [0.4, 0.9], -5),
    L = light(),
    d = new Float32Array(MAX * F),
    spec: (Spec | null)[] = Array(MAX).fill(null),
    col = new THREE.Color(),
    c = [0, 0, 0],
    steams = new Map<string, { x: number; y: number; z: number; k: number; want: number; seed: number }>(),
    xyz = (p: THREE.Vector3 | V3): V3 => ('isVector3' in p ? [p.x, p.y, p.z] : p),
    q = rng(11),
    // дымят несколько труб в разных местах, ближние и дальние
    pick = chimneys.filter((_, i) => i % Math.max(1, Math.floor(chimneys.length / 9)) === 0).slice(0, 9),
    motes = Array.from({ length: MOTES }, () => [q(), q(), q(), 0.4 + q(), q() * 6.28]),
    birds = Array.from({ length: BIRDS }, (_, i) => [i * 0.13 + q() * 0.08, q() * 0.5, q() * 0.5, 6 + q() * 2.5]),
    SMOKE = [0.93, 0.92, 0.92],
    BIRD = [0.3, 0.32, 0.37],
    STEAM = [0.95, 0.97, 1.0],
    WARM = [1.0, 0.95, 0.84];
  near.mesh.userData.dynamic = out.mesh.userData.dynamic = true;
  // объектив аппарата не видит слой 1: пылинки оставляли бы чёрточки на снимке
  near.mesh.layers.set(1);
  out.mesh.layers.set(1);
  let next = 0,
    alive = 0;
  ctx.fx = {
    burst(kind, at, n) {
      const s = SPEC[kind],
        [x, y, z] = xyz(at),
        r = Math.random,
        count = Math.min(40, Math.round((n ?? s.n) * (ctx.quality.level ? 1 : 0.7)));
      for (let i = 0; i < count; i++) {
        next = (next + 1) % MAX;
        const a = r() * Math.PI * 2,
          w = s.out * (0.35 + 0.65 * r());
        spec[next] = s;
        col.set(s.colors[Math.floor(r() * s.colors.length)]);
        d.set([x, y, z, Math.cos(a) * w, s.up * (0.45 + 0.55 * r()), Math.sin(a) * w, 0, s.life * (0.7 + 0.5 * r()), s.size[0] + (s.size[1] - s.size[0]) * r(), s.spin ? r() * 6.28 : 0, (r() - 0.5) * 2 * s.spin, col.r, col.g, col.b], next * F);
      }
      alive = Math.max(alive, 1);
    },
    steam(id, at, k) {
      const [x, y, z] = xyz(at),
        s = steams.get(id);
      if (s) Object.assign(s, { x, y, z, want: clamp(k, 0, 1) });
      else if (k > 0) steams.set(id, { x, y, z, k: 0, want: clamp(k, 0, 1), seed: (steams.size * 0.37) % 1 });
    },
  };
  const particles = (dt: number) => {
    alive = 0;
    for (let i = 0; i < MAX; i++) {
      const s = spec[i];
      if (!s) continue;
      const o = i * F,
        age = (d[o + 6] += dt),
        k = age / d[o + 7];
      if (k >= 1) {
        spec[i] = null;
        continue;
      }
      alive++;
      const slow = Math.exp(-s.drag * dt);
      d[o + 3] *= slow;
      d[o + 5] *= slow;
      d[o + 4] = d[o + 4] * slow - s.grav * dt;
      d[o] += (d[o + 3] + (s.sway ? Math.sin(age * 4 + i) * s.sway * Math.min(1, age) : 0)) * dt;
      d[o + 1] += d[o + 4] * dt;
      d[o + 2] += d[o + 5] * dt;
      const g = ground(d[o], d[o + 2]);
      if (d[o + 1] < g && d[o + 1] > g - 0.1 && d[o + 4] < 0) {
        d[o + 1] = g;
        d[o + 3] = d[o + 4] = d[o + 5] = d[o + 10] = 0;
      }
      d[o + 9] += d[o + 10] * dt;
      const size = d[o + 8] * (1 + (s.grow ?? 0) * k) * Math.min(1, age * 14);
      c[0] = d[o + 11];
      c[1] = d[o + 12];
      c[2] = d[o + 13];
      near.add(d[o], d[o + 1], d[o + 2], size, size, d[o + 9], c, (s.alpha ?? 1) * Math.min(1, (1 - k) * (s.grow ? 1.4 : 4)), s.cell === CELL.puff ? i % 4 : s.cell, s.glow ?? 0);
    }
  };
  const vapour = (dt: number, t: number) => {
    for (const [id, s] of steams) {
      s.k = damp(s.k, s.want, 3, dt);
      if (s.want === 0 && s.k < 0.02) {
        steams.delete(id);
        continue;
      }
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.42 + i / 6 + s.seed) % 1,
          w = Math.sin(t * 1.3 + i * 2 + s.seed * 9) * 0.02 * k;
        near.add(s.x + w, s.y + k * (0.12 + 0.12 * s.k), s.z + w * 0.5, 0.012 + 0.045 * k, 0.016 + 0.06 * k, i * 1.7 + t * 0.3, STEAM, s.k * 0.5 * Math.sin(Math.PI * Math.sqrt(k)), i % 4);
      }
    }
  };
  /** Пылинки видны только там, где свет: гаснут вместе со шторами. */
  const dusty = (t: number) => {
    const lit = 0.25 + 0.75 * Math.max(ctx.env.roof, ctx.env.side * 0.6);
    for (const m of motes) {
      const y = (m[1] + t * 0.006 * m[3]) % 1,
        x = G.x0 + 0.5 + (m[0] * 4.2 + Math.sin(t * 0.13 * m[3] + m[4]) * 0.25),
        z = -1.9 + m[2] * 2.6 + Math.sin(t * 0.17 + m[4] * 2) * 0.15,
        // косой луч: выше у стекла, ниже к зрителю
        beam = clamp(1.5 - Math.abs(y * 2.6 + 0.3 - (2.3 - (z + 2.2) * 0.55)) * 1.1, 0, 1),
        a = lit * beam * (0.22 + 0.3 * Math.abs(Math.sin(t * 0.5 * m[3] + m[4]))) * Math.min(1, y * 8, (1 - y) * 8);
      const s = 0.0035 + 0.0035 * m[3];
      near.add(x, 0.3 + y * 2.6, z, s, s, 0, WARM, a, CELL.mote, 0.5);
    }
  };
  const street = (t: number) => {
    const wind = 0.32 + 0.12 * Math.sin(t * 0.21),
      N = ctx.quality.level ? 7 : 4;
    for (let j = 0; j < pick.length; j++) {
      const { at, s } = pick[j];
      for (let i = 0; i < N; i++) {
        const k = (t * 0.075 + i / N + j * 0.31) % 1,
          e = k * k,
          w = Math.sin(t * 0.7 + i * 2.1 + j) * 0.05 * k;
        out.add(at[0] + (wind * (0.4 * k + e) + w) * s * 1.6, at[1] + (0.05 + k * 0.62) * s, at[2] + w * s, (0.035 + 0.15 * k) * s, (0.035 + 0.13 * k) * s, i * 1.7 + j + t * 0.12, SMOKE, 0.34 * Math.min(1, k * 9) * (1 - k), (i + j) % 4);
      }
    }
    // стая делает круг над крышами, временами пропадая за краем
    for (const b of birds) {
      const a = t * 0.16 + b[0],
        r = 3.2 + b[1],
        x = 0.7 + Math.cos(a) * r * 1.55,
        z = -5 + Math.sin(a) * (1.1 + b[2] * 0.5),
        y = 2.05 + Math.sin(a * 2 + b[1] * 4) * 0.22 + b[2] * 0.45,
        flap = Math.sin(t * b[3] * 2.2 + b[0] * 40),
        glide = Math.sin(t * 0.9 + b[0] * 9) > 0.55;
      out.add(x, y, z, 0.075, 0.075, -Math.sin(a) * 0.12, BIRD, 0.9, glide || flap > 0 ? CELL.birdUp : CELL.birdDown, 1);
    }
  };
  return (dt: number, t: number) => {
    const { env, rig } = ctx,
      dark = env.eye;
    L.uLit.value.setRGB(1 - 0.25 * dark, 1 - 0.8 * dark, 1 - 0.85 * dark);
    L.uDim.value.setRGB(0.86 - 0.5 * dark, 0.92 - 0.8 * dark, 1 - 0.9 * dark);
    near.begin();
    if (alive) particles(dt);
    if (steams.size) vapour(dt, t);
    if (ctx.quality.level && (DUSTY.has(rig.pose) || rig.pose === 'home')) dusty(t);
    near.end();
    out.begin();
    if (OUT.has(rig.pose)) street(t);
    out.end();
  };
}
