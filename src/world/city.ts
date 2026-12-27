// Соседние крыши: дома в ложной перспективе (дальше — мельче) на продолжении подставки. Всё в слое 1: объектив аппарата его не рисует.
import * as THREE from 'three';
import type { Ctx, V3 } from '../core/types';
import { BALCONY as B, STUDIO as S } from '../core/layout';
import { TABLE_Y } from '../art/backdrop';
import { hex, Kit, tinted, type P3 } from './kit';
import { BASE } from './shell';
/** Город стоит на сегменте пологой дуги: по её краю идёт панорама. z1 — передний край, hx — половина ширины. */
export const RING = { x: 0.5, z: 8.2, r: 16, z1: 0.6, hx: 9.2 };
/** Задний край подставки при данном x. */
export const backZ = (x: number, r = RING.r) => RING.z - Math.sqrt(r * r - (x - RING.x) ** 2);
/** Позы, из которых ни крыш, ни неба не видно: город не рисуется. */
const INSIDE = new Set<string>(['dev', 'water', 'fix', 'gold', 'lampView', 'glass', 'loupe', 'lab', 'press', 'box']);
const WALLS = [0xd6d0c4, 0xc9c1b2, 0xbdb5a6, 0xdcd8ce, 0xb9ae9c, 0xcbbfb2],
  SLATE = [0x55606c, 0x4b5561, 0x626c76, 0x5a6068],
  ZINC = [0x9fabb2, 0x8d9aa3, 0xb0b9bd, 0x98a29f],
  POTS = [0xa5644a, 0x955641, 0xb0785a, 0x86503f],
  BRICK = [0x9c6a56, 0x8c5f50, 0xa87c66],
  TREE = [0x94763f, 0x846339, 0xa1834a, 0x76683c, 0x666540],
  DARK = hex(0x39424a),
  GY = -0.23;
interface House { w: number; d: number; y: number; roof: number; s: number; near: boolean }
export function createCity(ctx: Ctx) {
  const root = new THREE.Group(),
    k = new Kit(ctx, root, 77),
    wall = tinted(ctx, 'plaster'),
    slate = tinted(ctx, 'slate'),
    zinc = tinted(ctx, 'zinc'),
    smoke: { at: V3; s: number }[] = [],
    r = k.rnd,
    pick = (a: number[], dim = 1): P3 => hex(a[Math.floor(r() * a.length)], dim * (0.92 + r() * 0.16));
  root.name = 'city';
  root.userData.dynamic = true;
  k.cast = false;
  /** Дом в местных осях: фасад к +Z и -Z, низ на GY, y — карниз. */
  const house = (h: House) => {
    const { w, d, y, s } = h,
      a = w / 2,
      b = d / 2,
      m1 = h.roof * 0.62, // крутая нижняя часть мансарды
      in1 = 0.2 * h.roof,
      top = y + h.roof,
      wc = pick(WALLS),
      sc = pick(SLATE),
      zc = pick(ZINC);
    k.tint = wc;
    k.box(wall, -a, GY, -b, a, y, b, '-y+y');
    // торец мансарды над стеной
    for (const e of [-1, 1]) {
      const p: P3[] = [[e * a, y, b], [e * a, y, -b], [e * a, y + m1, -b + in1], [e * a, top, 0], [e * a, y + m1, b - in1]];
      if (e < 0) p.reverse();
      for (let i = 1; i < 4; i++) k.tri(wall, p[0], p[i], p[i + 1]);
    }
    k.tint = hex(0xeee5d3);
    k.box(wall, -a - 0.02 * s, y - 0.05 * s, -b - 0.035 * s, a + 0.02 * s, y, b + 0.035 * s, '-y');
    // окна верхних этажей
    const n = Math.max(2, Math.round(w / (0.34 * s))),
      st = w / n;
    for (const f of [1, -1]) {
      if (f < 0 && !h.near) continue;
      k.tint = DARK;
      for (let i = 0; i < n; i++) {
        const x = -a + st * (i + 0.5),
          z = f * (b + 0.004),
          q = 0.075 * s,
          P = (dx: number, yy: number): P3 => [x + dx * f, yy, z];
        for (let e = 0; e < 3; e++) {
          const y1 = y - (0.1 + e * 0.42) * s,
            y0 = y1 - 0.24 * s;
          if (y0 < GY) break;
          k.quad(slate, P(-q, y0), P(q, y0), P(q, y1), P(-q, y1));
        }
      }
    }
    // мансарда: сланец, выше — цинк
    k.tint = sc;
    for (const f of [1, -1]) k.quad(slate, [-a * f, y, b * f], [a * f, y, b * f], [a * f, y + m1, (b - in1) * f], [-a * f, y + m1, (b - in1) * f]);
    k.tint = zc;
    for (const f of [1, -1]) {
      k.quad(zinc, [-a * f, y + m1, (b - in1 + 0.012) * f], [a * f, y + m1, (b - in1 + 0.012) * f], [a * f, top, 0], [-a * f, top, 0]);
      if (h.near)
        for (let i = 1; i < n * 2; i++) {
          const x = -a + (w * i) / (n * 2);
          k.bar(zinc, [x, y + m1 + 0.006, (b - in1) * f], [x, top + 0.006, 0], 0.012 * s, 0.022 * s, false);
        }
    }
    k.bar(zinc, [-a, top, 0], [a, top, 0], 0.035 * s, 0.035 * s);
    // люкарны
    for (const f of [1, -1]) {
      if (f < 0 && !h.near) continue;
      for (let i = 0; i < n; i++) {
        if (r() < 0.12) continue;
        const x = -a + st * (i + 0.5),
          q = 0.085 * s,
          y0 = y + 0.05 * s,
          y1 = y + Math.min(m1 * 0.86, 0.34 * s),
          z1 = b - in1 * 0.1,
          z0 = b - in1 * 1.5,
          zz = f * (z1 + 0.004),
          z2 = f * (z1 + 0.025 * s);
        k.tint = hex(0xe6dcc8);
        k.box(wall, x - q, y0, Math.min(f * z0, f * z1), x + q, y1, Math.max(f * z0, f * z1), '-y');
        k.tint = DARK;
        const g = q * 0.62 * f;
        k.quad(slate, [x - g, y0 + 0.03 * s, zz], [x + g, y0 + 0.03 * s, zz], [x + g, y1 - 0.03 * s, zz], [x - g, y1 - 0.03 * s, zz]);
        k.tint = zc;
        k.box(zinc, x - q * 1.25, y1, Math.min(f * z0, z2), x + q * 1.25, y1 + 0.025 * s, Math.max(f * z0, z2), '-y');
      }
    }
    // брандмауэры с трубами: в Париже они стоят по торцам дома стенкой
    for (const e of [-1, 1]) {
      if (e > 0 && r() < 0.25) continue;
      const t = 0.075 * s,
        x = e * (a - t + 0.006),
        L = b * (0.5 + r() * 0.35),
        c = (r() - 0.5) * b * 0.5,
        ht = top + (0.12 + r() * 0.24) * s;
      k.tint = r() < 0.4 ? pick(BRICK) : pick(WALLS, 0.86);
      k.box(wall, x - t, y, c - L, x + t, ht, c + L, '-y');
      k.tint = hex(0xded4c0);
      k.box(wall, x - t * 1.25, ht, c - L - 0.01, x + t * 1.25, ht + 0.03 * s, c + L + 0.01, '-y');
      const np = Math.max(2, Math.round((2 * L) / (0.19 * s)));
      for (let i = 0; i < np; i++) {
        if (r() < 0.16) continue;
        const z = c - L + ((i + 0.5) * 2 * L) / np,
          hh = (0.12 + r() * 0.1) * s,
          y0 = ht + 0.03 * s;
        k.tint = pick(POTS);
        k.rod(wall, [x, y0, z], [x, y0 + hh, z], (0.04 + r() * 0.014) * s, 0.034 * s, h.near ? 7 : 5, { caps: false });
        k.tint = hex(0x2a211d);
        k.rod(wall, [x, y0 + hh - 0.012, z], [x, y0 + hh - 0.01, z], 0.031 * s, 0.031 * s, 5);
      }
      if (r() < 0.45) smoke.push({ at: k.world([x, ht + 0.2 * s, c + (r() - 0.5) * L]), s });
    }
  };
  // ряды за домом: чем дальше, тем мельче и выше над горизонтом
  const inside = (x: number, z: number, m = 0.15) => Math.abs(x - RING.x) < RING.hx - m && z > backZ(x) + m;
  const rows = [
    { z: -3.25, d: 1.0, w: [1.5, 2.2], y: [0.0, 0.16], roof: 0.52, s: 0.95, near: true },
    { z: -4.42, d: 0.85, w: [1.1, 1.7], y: [0.16, 0.36], roof: 0.46, s: 0.78, near: true },
    { z: -5.42, d: 0.72, w: [0.9, 1.3], y: [0.34, 0.54], roof: 0.38, s: 0.62, near: false },
    { z: -6.25, d: 0.6, w: [0.65, 1.05], y: [0.52, 0.74], roof: 0.32, s: 0.5, near: false },
    { z: -6.95, d: 0.5, w: [0.5, 0.8], y: [0.68, 0.92], roof: 0.27, s: 0.4, near: false },
  ];
  for (const q of rows) {
    let x = -8.7;
    while (x < 9.6) {
      const w = q.w[0] + r() * (q.w[1] - q.w[0]),
        c = x + w / 2;
      if (inside(c - w / 2, q.z - q.d / 2) && inside(c + w / 2, q.z - q.d / 2)) {
        k.at(c, 0, q.z + (r() - 0.5) * 0.08);
        house({ w, d: q.d, y: q.y[0] + r() * (q.y[1] - q.y[0]), roof: q.roof * (0.9 + r() * 0.25), s: q.s, near: q.near });
      }
      x += w + (r() < 0.22 ? 0.3 : 0.015);
    }
  }
  // кварталы по бокам, фасадом к мастерской
  for (const [x0, dir] of [[S.x0 - 1.42, -1], [B.x1 + 1.02, 1]] as const)
    for (let ring = 0; ring < 3; ring++) {
      let z = 0.42;
      const x = x0 + dir * ring * 1.05;
      while (z > -2.6) {
        const w = 1.0 + r() * 0.5;
        if (inside(x + dir * 0.45, z - w / 2, 0.02) && z - w > -2.95) {
          k.at(x, 0, z - w / 2, Math.PI / 2);
          house({ w, d: 0.9, y: -0.06 + r() * 0.12 + ring * 0.16, roof: 0.44, s: 0.8, near: !ring });
        }
        z -= w + 0.02;
      }
    }
  k.at();
  // осенние каштаны во дворах и вдоль улиц
  const leaves = (x: number, y: number, z: number, q: number) => {
    for (let i = 0; i < 13; i++) {
      const g = new THREE.IcosahedronGeometry(q * (0.2 + r() * 0.22), 1);
      g.scale(1, 0.82, 1);
      g.translate(x + (r() - 0.5) * q * 1.3, y + (r() - 0.35) * q * 0.9, z + (r() - 0.5) * q);
      k.tint = pick(TREE);
      k.geo(wall, g);
    }
  };
  for (const [x, z, y, q] of [[-5.35, -2.75, 0.12, 0.42], [-7.1, -2.72, 0.05, 0.36], [6.0, -2.72, 0.1, 0.4], [7.6, -2.7, 0.06, 0.34], [-1.7, -2.68, -0.02, 0.24], [2.4, -3.85, 0.24, 0.3], [-3.4, -3.86, 0.26, 0.28], [5.0, -3.86, 0.28, 0.3], [8.4, -3.86, 0.24, 0.32], [-6.2, -4.96, 0.42, 0.26], [0.6, -4.96, 0.44, 0.22], [4.2, -5.86, 0.62, 0.2], [7.4, -4.96, 0.4, 0.24]]) leaves(x, y, z, q);
  own(k, wall, slate, zinc);
  ground(k, wall);
  for (const m of k.done('city', { dynamic: true, layer: 1 })) m.updateMatrix();
  ctx.live.add(root);
  ctx.camera.layers.enable(1);
  return {
    root,
    smoke,
    update() {
      const g = ctx.rig;
      root.visible = g.moving || !INSIDE.has(g.pose);
    },
  };
}
/** Своя крыша ниже балкона и карниз под окнами ателье. */
function own(k: Kit, wall: THREE.Material, slate: THREE.Material, zinc: THREE.Material) {
  const x0 = 3.52,
    x1 = B.x1 + 0.08,
    z0 = B.z0 - 0.08,
    z1 = -2.3;
  k.tint = hex(0x5a646e);
  k.quad(slate, [x1, -0.03, z0], [x0, -0.03, z0], [x0, GY + 0.02, z1], [x1, GY + 0.02, z1]);
  k.tint = hex(0x9fabb2);
  k.box(zinc, x0, -0.06, z0 - 0.02, x1, -0.012, z0 + 0.06);
  k.rod(zinc, [x0, GY + 0.05, z1 - 0.04], [x1, GY + 0.05, z1 - 0.04], 0.045, 0.045, 8);
  // пристройка справа: низкая цинковая крыша вместо голого двора
  k.tint = hex(0x8f9ba2);
  k.quad(zinc, [x1 + 0.45, GY + 0.03, 0.5], [x1 + 0.45, GY + 0.03, -2.35], [x1 - 0.04, -0.13, -2.35], [x1 - 0.04, -0.13, 0.5]);
  for (let z = 0.4; z > -2.3; z -= 0.3) k.bar(zinc, [x1 - 0.04, -0.122, z], [x1 + 0.45, GY + 0.038, z], 0.012, 0.02, false);
  k.tint = hex(0xc9c1b2);
  k.box(wall, x1 - 0.04, GY, 0.5, x1 + 0.47, GY + 0.1, 0.56, '-y');
  k.tint = hex(0xd8cab0);
  k.box(wall, S.x0 - 0.2, -0.12, -2.5, 3.52, -0.02, -2.33);
  k.tint = hex(0x9fabb2);
  k.box(zinc, S.x0 - 0.2, -0.02, -2.52, 3.52, 0, -2.33);
}
/** Основание города: мостовая и ореховый борт по дуге. */
function ground(k: Kit, wall: THREE.Material) {
  const { x: cx, z1, hx } = RING,
    n = 40,
    y = GY + 0.04,
    e = 0.09,
    P: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = cx - hx + (2 * hx * i) / n;
    P.push([x, backZ(x)]);
  }
  k.tint = hex(0x6f6a62);
  for (let i = 0; i < n; i++) {
    const [ax, az] = P[i],
      [bx, bz] = P[i + 1];
    k.quad(wall, [ax, GY, z1], [bx, GY, z1], [bx, GY, bz], [ax, GY, az]);
    k.quad('walnut', [bx, TABLE_Y, bz - e], [ax, TABLE_Y, az - e], [ax, y, az - e], [bx, y, bz - e]);
    k.quad('walnut', [ax, y, az], [bx, y, bz], [bx, y, bz - e], [ax, y, az - e]);
  }
  for (const s of [0, n]) {
    const x = P[s][0],
      o = s ? x + e : x - e;
    k.box('walnut', Math.min(x, o), TABLE_Y, P[s][1] - e, Math.max(x, o), y, z1);
  }
  for (const [a, b] of [[P[0][0] - e, BASE.x0], [BASE.x1, P[n][0] + e]]) k.box('walnut', a, TABLE_Y, z1 - e, b, y, z1);
}
