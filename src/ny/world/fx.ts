// ctx.fx: пыль, капли, перья, искры, пар; плюс фон места: пылинки под лампами лофта, дым над трубами, пар из люка, ночные птицы. Две пачки спрайтов: в комнатах и на улице.
import * as THREE from 'three';
import { AT, BENCH, SINK } from '../layout';
import { clamp, damp, rng } from '../../core/anim';
import type { Burst, Ctx, PoseId, V3 } from '../types';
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
/** На что падает: стол увеличителей, мойка, общий стол или пол. */
function ground(x: number, z: number) {
  if (x > BENCH.x0 && x < BENCH.x1 && z < BENCH.z1) return BENCH.y + 0.004;
  if (x > SINK.x0 && x < SINK.x1 && z < SINK.z1) return SINK.y + 0.004;
  if (Math.abs(x - AT.table[0]) < 1 && Math.abs(z - AT.table[2]) < 0.47) return 0.764;
  return 0.006;
}
const MAX = 120,
  F = 14, // x y z vx vy vz возраст срок размер поворот вращение r g b
  MOTES = 46,
  BIRDS = 5;
/** Где видно пылинки и где улицу. */
const DUSTY = new Set<PoseId>(['home', 'loft', 'window', 'wall', 'show', 'counter']),
  OUT = new Set<PoseId>(['title', 'home', 'loft', 'window', 'wall', 'show', 'counter']);
export function createFx(ctx: Ctx, chimneys: { at: V3; s: number }[], vents: V3[]) {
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
    SMOKE = [0.2, 0.235, 0.36],
    BIRD = [0.02, 0.025, 0.05],
    STEAM = [0.95, 0.97, 1.0],
    WARM = [1.0, 0.86, 0.62],
    HOT = [0, 0, 0];
  near.mesh.userData.dynamic = out.mesh.userData.dynamic = true;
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
  /** Пылинки видны в конусах двух подвесов. */
  const dusty = (t: number) => {
    const lit = ctx.env.hall;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i],
        y = (m[1] + t * 0.008 * m[3]) % 1,
        r = (0.12 + 0.75 * (1 - y)) * Math.sqrt(m[0]),
        w = m[4] + t * 0.05 * m[3],
        x = (i % 2 ? -3.4 : -1.2) + Math.cos(w) * r,
        z = 0.6 + Math.sin(w) * r,
        a = lit * (0.16 + 0.24 * Math.abs(Math.sin(t * 0.5 * m[3] + m[4]))) * Math.min(1, y * 6, (1 - y) * 6),
        s = 0.0016 + 0.0014 * m[3];
      near.add(x, 0.9 + y * 1.45, z, s, s, 0, WARM, a, CELL.mote, 0.5);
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
    // пар из люков: снизу жёлтый от фонарей, выше синеет; у вывески краснеет
    for (let j = 0; j < vents.length; j++) {
      const v = vents[j];
      for (let i = 0; i < N + 2; i++) {
        const k = (t * 0.13 + i / (N + 2) + j * 0.43) % 1,
          q = 1 - k,
          w = Math.sin(t * 0.9 + i * 2.3 + j * 5) * 0.12 * k;
        HOT[0] = 0.16 + 0.34 * q * q;
        HOT[1] = 0.17 + 0.17 * q * q;
        HOT[2] = 0.27 - 0.1 * q;
        out.add(v[0] + w + k * 0.35, v[1] + k * 1.5, v[2] + w * 0.4, 0.06 + 0.26 * k, 0.06 + 0.3 * k, i * 1.7 + j + t * 0.15, HOT, 0.42 * Math.min(1, k * 8) * q, (i + j) % 4);
      }
    }
    // стая делает круг над крышами, временами пропадая за краем
    for (const b of birds) {
      const a = t * 0.16 + b[0],
        r = 3.2 + b[1],
        x = -2.2 + Math.cos(a) * r * 1.55,
        z = -8.2 + Math.sin(a) * (1.1 + b[2] * 0.5),
        y = 3.2 + Math.sin(a * 2 + b[1] * 4) * 0.22 + b[2] * 0.45,
        flap = Math.sin(t * b[3] * 2.2 + b[0] * 40),
        glide = Math.sin(t * 0.9 + b[0] * 9) > 0.55;
      out.add(x, y, z, 0.075, 0.075, -Math.sin(a) * 0.12, BIRD, 0.9, glide || flap > 0 ? CELL.birdUp : CELL.birdDown, 1);
    }
  };
  return (dt: number, t: number) => {
    const { env, rig } = ctx,
      dark = env.eye;
    // в темноте пар и капли янтарные, при белом свете обычные
    const amber = dark * (1 - env.white);
    L.uLit.value.setRGB(1 - 0.35 * amber, 1 - 0.72 * amber, 1 - 0.93 * amber);
    L.uDim.value.setRGB(0.8 - 0.55 * amber, 0.82 - 0.72 * amber, 0.95 - 0.92 * amber);
    near.begin();
    if (alive) particles(dt);
    if (steams.size) vapour(dt, t);
    if (ctx.quality.level && DUSTY.has(rig.pose)) dusty(t);
    near.end();
    out.begin();
    if (OUT.has(rig.pose)) street(t);
    out.end();
  };
}
