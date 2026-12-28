// Набор для города: дома, баки, пожарные лестницы, фонари, машины. Всё одним материалом «город», одним вызовом отрисовки.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { hex, Kit, type P3 } from './kit';
import { cityMat, KIND, roomUV, wordUV } from './city-mat';
export const BRICK = [0x74503f, 0x64493c, 0x836452, 0x574540, 0x7b6553, 0x6a5548, 0x8a7c69, 0x575049],
  TAR = 0x2c2c33,
  STEEL = 0x22262c,
  WOOD = [0x6b4a34, 0x5c4232, 0x77563e];
/** Куда сдвинуть вырез комнаты: -1 влево, 1 вправо. */
const SHIFT: Record<number, number> = { 0: 0.4, 5: 0.3, 6: 0.3, 7: 0.7, 10: 0.5, 11: 0.4, 15: 0.6 };
export interface House {
  w: number; d: number; top: number;
  /** Низ: земля или крыша соседа. */ y0: number;
  /** Мелкость: шаг окна и этажа. */ s: number;
  lit: number;
  color?: number;
  /** Пожарная лестница на фасаде: место по ширине -0.5..0.5. */ escape?: number;
  /** Что на крыше: бак, будка, трубы, бельё, голубятня, фонарь. */ roof?: string;
  sides?: boolean;
  shops?: boolean;
}
export class City extends Kit {
  m = cityMat();
  smoke: { at: P3; s: number }[] = [];
  private seed = 1;
  constructor(ctx: Ctx, root: THREE.Object3D, seed: number) {
    super(ctx, root, seed);
    this.cast = false;
  }
  pick(a: number[], k = 1) {
    return hex(a[Math.floor(this.rnd() * a.length)], k * (0.85 + this.rnd() * 0.3));
  }
  /** Следующие части — простая поверхность цвета c. clip — обрезать у края пути (вагоны). */
  paint(c: number | P3, kind: number = KIND.plain, power = 1, seed = 0, lit = 0) {
    this.tint = typeof c === 'number' ? hex(c) : c;
    this.info = [kind, seed, lit, power];
    return this;
  }
  /** Фасад a-b-c-d (низ слева, низ справа, верх справа, верх слева): окна по сетке, счёт этажей от карниза. */
  facade(a: P3, b: P3, c: P3, d: P3, s: number, lit: number, color: P3) {
    const w = Math.hypot(b[0] - a[0], b[2] - a[2]),
      h = d[1] - a[1],
      n = Math.max(1, Math.round(w / (0.52 * s))),
      v1 = 20 - 0.1,
      v0 = v1 - h / (0.92 * s);
    this.paint(color, KIND.facade, 1.25, (this.seed = (this.seed * 7 + 3) % 97), lit);
    this.quad(this.m, a, b, c, d, { uv: [[0, v0], [n, v0], [n, v1], [0, v1]] });
  }
  house(h: House) {
    const { w, d, top, y0, s } = h,
      a = w / 2,
      b = d / 2,
      m = this.m,
      wall = h.color === undefined ? this.pick(BRICK) : hex(h.color),
      side = wall.map(v => v * 0.86) as P3,
      ph = top + 0.1 * s;
    this.facade([-a, y0, b], [a, y0, b], [a, top, b], [-a, top, b], s, h.lit, wall);
    if (h.sides !== false) {
      this.facade([a, y0, b], [a, y0, -b], [a, top, -b], [a, top, b], s, h.lit * 0.6, side);
      this.facade([-a, y0, -b], [-a, y0, b], [-a, top, b], [-a, top, -b], s, h.lit * 0.6, side);
    }
    // парапет и карниз
    this.paint(wall.map(v => v * 0.9) as P3, KIND.brick, 1, this.seed);
    this.box(m, -a, top, b - 0.05 * s, a, ph, b, '-y');
    this.box(m, -a, top, -b, a, ph, -b + 0.05 * s, '-y');
    this.box(m, -a, top, -b, -a + 0.05 * s, ph, b, '-y');
    this.box(m, a - 0.05 * s, top, -b, a, ph, b, '-y');
    this.paint(this.pick([0x6d665c, 0x57564f, 0x4a5a50]));
    this.box(m, -a - 0.02 * s, top - 0.03 * s, b, a + 0.02 * s, top + 0.05 * s, b + 0.07 * s);
    if (s > 0.7) for (let i = 0; i < w / (0.15 * s); i++) this.box(m, -a + (i + 0.3) * 0.15 * s, top - 0.09 * s, b, -a + (i + 0.62) * 0.15 * s, top - 0.03 * s, b + 0.045 * s, '-z');
    this.box(m, -a - 0.012 * s, ph, b - 0.06 * s, a + 0.012 * s, ph + 0.018 * s, b + 0.012 * s);
    this.paint(TAR);
    this.quad(m, [-a, top + 0.004, b], [a, top + 0.004, b], [a, top + 0.004, -b], [-a, top + 0.004, -b]);
    if (h.escape !== undefined) this.escape(h.escape * w, b, top, y0, s);
    if (h.shops) this.shops(w, b, y0, s);
    for (const q of h.roof ?? '') this.roof(q, w, d, top, s);
  }
  private roof(q: string, w: number, d: number, y: number, s: number) {
    const m = this.m,
      r = this.rnd,
      x = (r() - 0.5) * w * 0.6,
      z = (r() - 0.5) * d * 0.45;
    if (q === 't') this.tank(x, y, z, s * (0.85 + r() * 0.3));
    if (q === 'b') {
      // будка лестницы с дверью
      this.paint(this.pick(BRICK, 0.9), KIND.brick, 1, 3);
      this.box(m, x - 0.17 * s, y, z - 0.15 * s, x + 0.17 * s, y + 0.36 * s, z + 0.15 * s, '-y');
      this.paint(TAR);
      this.box(m, x - 0.19 * s, y + 0.36 * s, z - 0.17 * s, x + 0.19 * s, y + 0.38 * s, z + 0.18 * s);
      this.paint(r() < 0.5 ? 0xffb060 : 0x15181e, r() < 0.5 ? KIND.glow : KIND.plain, 0.9);
      this.quad(m, [x - 0.05 * s, y + 0.02, z + 0.153 * s], [x + 0.05 * s, y + 0.02, z + 0.153 * s], [x + 0.05 * s, y + 0.27 * s, z + 0.153 * s], [x - 0.05 * s, y + 0.27 * s, z + 0.153 * s]);
    }
    if (q === 'c') {
      for (let i = 0; i < 2; i++) {
        const cx = x + (i - 0.5) * 0.5 * s,
          h = (0.28 + r() * 0.3) * s;
        this.paint(this.pick(BRICK), KIND.brick, 1, 5);
        this.box(m, cx - 0.075 * s, y, z - 0.06 * s, cx + 0.075 * s, y + h, z + 0.06 * s, '-y');
        this.paint(0x4b453f);
        this.box(m, cx - 0.09 * s, y + h, z - 0.075 * s, cx + 0.09 * s, y + h + 0.025 * s, z + 0.075 * s);
        for (const e of [-0.035, 0.035]) this.rod(m, [cx + e * s, y + h, z], [cx + e * s, y + h + 0.09 * s, z], 0.022 * s, 0.02 * s, 6);
        if (!i) this.smoke.push({ at: this.world([cx, y + h + 0.1 * s, z]), s });
      }
    }
    if (q === 'l') {
      // бельё: простыни, рубашки, чулки
      const z0 = d * 0.12,
        x0 = -w * 0.4,
        x1 = w * 0.36;
      this.paint(STEEL);
      for (const e of [x0, x1]) {
        this.rod(m, [e, y, z0], [e, y + 0.42 * s, z0], 0.012 * s, 0.012 * s, 5);
        this.bar(m, [e, y + 0.4 * s, z0 - 0.09 * s], [e, y + 0.4 * s, z0 + 0.09 * s], 0.012 * s, 0.012 * s);
      }
      for (const e of [-0.08, 0.08]) {
        this.paint(0x77756f);
        this.bar(m, [x0, y + 0.41 * s, z0 + e * s], [x1, y + 0.41 * s, z0 + e * s], 0.004, 0.004, false);
        for (let u = x0 + 0.05; u < x1 - 0.12 * s; ) {
          const cw = (0.07 + r() * 0.16) * s,
            ch = (0.12 + r() * 0.16) * s,
            zz = z0 + e * s,
            k = (r() - 0.5) * 0.04;
          this.paint(this.pick([0xd8d3c6, 0xb9c4d0, 0xc9a59a, 0xe0dccf, 0x8fa3b5]));
          this.quad(m, [u, y + 0.41 * s - ch, zz + k], [u + cw, y + 0.41 * s - ch, zz + k * 0.4], [u + cw, y + 0.41 * s, zz], [u, y + 0.41 * s, zz], { two: true });
          u += cw + (0.02 + r() * 0.05) * s;
        }
      }
    }
    if (q === 'p') {
      // голубятня: сетка и полки
      const px = w * 0.24,
        pz = -d * 0.12;
      this.paint(this.pick(WOOD, 1.1));
      this.box(m, px - 0.2 * s, y + 0.1 * s, pz - 0.12 * s, px + 0.2 * s, y + 0.32 * s, pz + 0.1 * s);
      this.paint(TAR);
      this.box(m, px - 0.22 * s, y + 0.32 * s, pz - 0.15 * s, px + 0.22 * s, y + 0.345 * s, pz + 0.16 * s);
      this.paint(0x1a1512);
      for (let i = 0; i < 4; i++) this.box(m, px + (-0.18 + i * 0.095) * s, y + 0.15 * s, pz + 0.1 * s, px + (-0.11 + i * 0.095) * s, y + 0.27 * s, pz + 0.104 * s);
      this.paint(0xb9b6ae);
      for (let i = 0; i < 5; i++) {
        const u = px + (-0.17 + i * 0.08 + r() * 0.02) * s;
        this.box(m, u, y + 0.345 * s, pz - 0.02, u + 0.035 * s, y + 0.375 * s, pz + 0.03 * s);
        this.box(m, u + 0.022 * s, y + 0.375 * s, pz - 0.004, u + 0.036 * s, y + 0.392 * s, pz + 0.014 * s);
      }
      this.paint(this.pick(WOOD));
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(m, px + i * 0.18 * s - 0.01, y, pz + j * 0.1 * s - 0.01, px + i * 0.18 * s + 0.01, y + 0.1 * s, pz + j * 0.1 * s + 0.01);
    }
    if (q === 's') {
      // стеклянный фонарь мастерской, светится
      const p = 0.16 * s,
        l = Math.min(0.4 * s, w * 0.3);
      this.paint(0x4a4f52);
      this.box(m, x - l, y, z - p, x + l, y + 0.07 * s, z + p, '-y');
      const g = (e: number) => {
        this.paint(0xffc070, KIND.glow, 0.75);
        this.quad(m, [x - l * e, y + 0.07 * s, z + p * e], [x + l * e, y + 0.07 * s, z + p * e], [x + l * e, y + 0.19 * s, z], [x - l * e, y + 0.19 * s, z]);
      };
      g(1);
      g(-1);
      this.paint(STEEL);
      for (let i = 0; i <= 5; i++) {
        const u = x - l + (2 * l * i) / 5;
        this.bar(m, [u, y + 0.072 * s, z + p], [u, y + 0.195 * s, z], 0.01, 0.01, false);
        this.bar(m, [u, y + 0.072 * s, z - p], [u, y + 0.195 * s, z], 0.01, 0.01, false);
      }
      this.bar(m, [x - l, y + 0.195 * s, z], [x + l, y + 0.195 * s, z], 0.014, 0.014);
    }
    if (q === 'v') {
      this.paint(0x6c7277);
      for (let i = 0; i < 3; i++) {
        const u = (r() - 0.5) * w * 0.8,
          v = (r() - 0.5) * d * 0.7;
        this.rod(m, [u, y, v], [u, y + 0.14 * s, v], 0.02 * s, 0.02 * s, 6);
        this.rod(m, [u, y + 0.14 * s, v], [u, y + 0.17 * s, v], 0.045 * s, 0.012 * s, 7);
      }
    }
  }
  /** Водонапорный бак: клёпка, обручи, конус, ноги с раскосами. */
  tank(x: number, y: number, z: number, s: number, at = 0.4) {
    const m = this.m,
      R = 0.21 * s,
      y0 = y + at * s,
      y1 = y0 + 0.44 * s,
      n = 14;
    this.paint(this.pick(WOOD));
    this.rod(m, [x, y0, z], [x, y1, z], R, R * 0.95, n);
    this.paint(STEEL);
    for (let i = 0; i < 5; i++) {
      const h = y0 + (0.03 + i * 0.095) * s;
      this.rod(m, [x, h, z], [x, h + 0.009 * s, z], R * 1.025, R * 1.025, n, { caps: false });
    }
    this.paint(0x3a3331);
    this.rod(m, [x, y1, z], [x, y1 + 0.17 * s, z], R * 1.12, 0.008 * s, n);
    this.paint(STEEL);
    const L = R * 0.8,
      c: [number, number][] = [[-L, -L], [L, -L], [L, L], [-L, L]];
    this.box(m, x - R, y0 - 0.035 * s, z - R, x + R, y0, z + R);
    c.forEach(([i, j], q) => {
      const [i2, j2] = c[(q + 1) % 4];
      this.rod(m, [x + i * 1.12, y, z + j * 1.12], [x + i, y0, z + j], 0.013 * s, 0.013 * s, 4, { caps: false });
      this.bar(m, [x + i * 1.12, y + 0.02, z + j * 1.12], [x + i2, y0 - 0.04 * s, z + j2], 0.008 * s, 0.008 * s, false);
      this.bar(m, [x + i2 * 1.12, y + 0.02, z + j2 * 1.12], [x + i, y0 - 0.04 * s, z + j], 0.008 * s, 0.008 * s, false);
    });
    this.rod(m, [x, y, z], [x, y0, z], 0.018 * s, 0.018 * s, 5, { caps: false });
    // лесенка
    for (const e of [-0.03, 0.03]) this.bar(m, [x + e * s, y, z + R * 1.12], [x + e * s, y1 + 0.02 * s, z + R * 1.05], 0.006 * s, 0.006 * s, false);
    for (let h = y + 0.04 * s; h < y1; h += 0.05 * s) this.bar(m, [x - 0.03 * s, h, z + R * 1.09], [x + 0.03 * s, h, z + R * 1.09], 0.005 * s, 0.005 * s, false);
  }
  private escape(x: number, z: number, top: number, y0: number, s: number) {
    const m = this.m,
      st = 0.92 * s,
      w = 0.5 * s,
      d = 0.17 * s;
    this.paint(STEEL);
    let i = 0;
    for (let y = top - 0.81 * s; y > y0 + 0.5 * s; y -= st, i++) {
      this.box(m, x - w, y - 0.014 * s, z, x + w, y, z + d);
      for (const h of [0.09, 0.18]) {
        this.bar(m, [x - w, y + h * s, z + d], [x + w, y + h * s, z + d], 0.008 * s, 0.008 * s, false);
        for (const e of [-w, w]) this.bar(m, [x + e, y + h * s, z], [x + e, y + h * s, z + d], 0.008 * s, 0.008 * s, false);
      }
      for (let u = -w; u <= w + 0.001; u += w / 5) this.bar(m, [x + u, y, z + d], [x + u, y + 0.18 * s, z + d], 0.006 * s, 0.006 * s, false);
      if (y - st > y0 + 0.5 * s) {
        const e = i % 2 ? 1 : -1;
        for (const q of [0.03, 0.12]) this.bar(m, [x - e * w * 0.75, y, z + q * s], [x + e * w * 0.45, y - st, z + q * s], 0.01 * s, 0.022 * s, false);
        for (let k = 1; k < 9; k++) {
          const u = k / 9,
            X = x + e * w * (-0.75 + 1.2 * u);
          this.box(m, X - 0.025 * s, y - st * u - 0.004, z + 0.03 * s, X + 0.025 * s, y - st * u, z + 0.12 * s);
        }
      }
    }
  }
  /** Витрины первого этажа: свет, навес. */
  private shops(w: number, b: number, y0: number, s: number) {
    const m = this.m,
      n = Math.max(1, Math.round(w / (0.9 * s))),
      st = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + i * st + 0.05,
        x1 = x0 + st - 0.1,
        on = this.rnd() < 0.7;
      this.paint(0x2a2320);
      this.box(m, x0, y0, b, x1, y0 + 0.62 * s, b + 0.03, '-z');
      this.paint(on ? this.pick([0xffc27a, 0xffd9a0, 0xfff0cf, 0xa8ffd0]) : [0.02, 0.03, 0.06], KIND.glow, 1.2);
      this.quad(m, [x0 + 0.04, y0 + 0.1, b + 0.032], [x1 - 0.04, y0 + 0.1, b + 0.032], [x1 - 0.04, y0 + 0.5 * s, b + 0.032], [x0 + 0.04, y0 + 0.5 * s, b + 0.032]);
      this.paint(this.pick([0x7a2f28, 0x2f5a48, 0x8a6a34, 0x34506e]));
      this.quad(m, [x0, y0 + 0.48 * s, b + 0.2 * s], [x1, y0 + 0.48 * s, b + 0.2 * s], [x1, y0 + 0.64 * s, b + 0.03], [x0, y0 + 0.64 * s, b + 0.03], { two: true });
    }
  }
  /** Комната из атласа в настоящем проёме: рама, подоконник. */
  room(i: number, x: number, y: number, z: number, w: number, h: number, power = 2.7) {
    const m = this.m,
      [p0, v0, p1, v1] = roomUV(i),
      a = w / 2,
      // проём уже квадрата: вырезаем середину со сдвигом к герою
      cut = ((p1 - p0) * (1 - w / h)) / 2,
      mid = (SHIFT[i] ?? 0) * cut,
      u0 = p0 + cut + mid,
      u1 = p1 - cut + mid;
    this.paint(0x4a453f);
    this.box(m, x - a - 0.03, y - 0.03, z, x + a + 0.03, y, z + 0.05);
    this.box(m, x - a - 0.025, y + h, z, x + a + 0.025, y + h + 0.035, z + 0.03);
    this.paint(0xffffff, KIND.room, power, i);
    this.quad(m, [x - a, y, z + 0.008], [x + a, y, z + 0.008], [x + a, y + h, z + 0.008], [x - a, y + h, z + 0.008], { uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
    this.paint(0x231f1c);
    const t = 0.011;
    this.box(m, x - a, y, z, x - a + t, y + h, z + 0.022);
    this.box(m, x + a - t, y, z, x + a, y + h, z + 0.022);
    this.box(m, x - a, y + h * 0.52, z, x + a, y + h * 0.52 + t, z + 0.024);
    this.box(m, x - a, y + h - t, z, x + a, y + h, z + 0.022);
    this.box(m, x - a, y, z, x + a, y + t, z + 0.022);
  }
  /** Выцветшая надпись краской по кирпичу. */
  word(i: number, x: number, y: number, z: number, w: number, h: number, power = 0.7) {
    const [u0, v0, u1, v1] = wordUV(i);
    this.paint(BRICK[1], KIND.print, power);
    this.quad(this.m, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], { uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
  }
  /** Уличный фонарь с жёлтым шаром. */
  lamp(x: number, z: number, y: number, h = 1.05) {
    this.paint(STEEL);
    this.rod(this.m, [x, y, z], [x, y + 0.12, z], 0.04, 0.028, 7);
    this.rod(this.m, [x, y + 0.12, z], [x, y + h, z], 0.014, 0.01, 6, { caps: false });
    this.paint(0xffb45c, KIND.glow, 2.4);
    this.geo(this.m, new THREE.IcosahedronGeometry(0.052, 1).translate(x, y + h + 0.04, z));
    this.paint(STEEL);
    this.rod(this.m, [x, y + h + 0.075, z], [x, y + h + 0.1, z], 0.045, 0.01, 7);
  }
  /** Машина 1940-х: покатые кузов и кабина. dir — куда едет по x. */
  car(x: number, z: number, y: number, dir: 1 | -1, color: number, s = 0.4) {
    const m = this.m,
      L = 2.3 * s,
      W = 0.82 * s,
      prof: [number, number][] = [[-1, 0.32], [-0.98, 0.62], [-0.8, 0.86], [-0.62, 0.98], [-0.42, 1.42], [-0.12, 1.55], [0.18, 1.5], [0.38, 1.02], [0.86, 0.94], [0.99, 0.72], [1, 0.32]];
    this.paint(color);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [a, h] = prof[i],
        [b, k] = prof[i + 1],
        A = x + dir * a * L,
        B = x + dir * b * L,
        wa = h > 1.1 ? W * 0.74 : W,
        wb = k > 1.1 ? W * 0.74 : W,
        p: P3[] = [[A, y + h * s, z + wa], [B, y + k * s, z + wb], [B, y + k * s, z - wb], [A, y + h * s, z - wa]];
      if (dir < 0) p.reverse();
      this.quad(m, p[0], p[1], p[2], p[3]);
      for (const e of [1, -1]) {
        const q: P3[] = [[A, y + 0.3 * s, z + e * W], [B, y + 0.3 * s, z + e * W], [B, y + k * s, z + e * wb], [A, y + h * s, z + e * wa]];
        if (e * dir < 0) q.reverse();
        this.quad(m, q[0], q[1], q[2], q[3]);
      }
    }
    this.paint(0x0c0f16);
    for (const e of [1, -1]) {
      const q: P3[] = [[x - dir * 0.36 * L, y + 1.06 * s, z + e * W * 0.99], [x + dir * 0.2 * L, y + 1.06 * s, z + e * W * 0.99], [x + dir * 0.12 * L, y + 1.44 * s, z + e * W * 0.79], [x - dir * 0.32 * L, y + 1.44 * s, z + e * W * 0.79]];
      if (e * dir < 0) q.reverse();
      this.quad(m, q[0], q[1], q[2], q[3]);
      for (const u of [-0.6, 0.62]) this.rod(m, [x + dir * u * L, y + 0.32 * s, z + e * W * 0.7], [x + dir * u * L, y + 0.32 * s, z + e * W * 1.03], 0.32 * s, 0.32 * s, 10);
      this.paint(0xfff0c0, KIND.glow, 1.8);
      this.box(m, x + dir * L * 0.995 - 0.012, y + 0.7 * s, z + e * W * 0.7 - 0.02, x + dir * L * 0.995 + 0.012, y + 0.82 * s, z + e * W * 0.7 + 0.02);
      this.paint(0xff2a14, KIND.glow, 1.1);
      this.box(m, x - dir * L * 0.99 - 0.01, y + 0.66 * s, z + e * W * 0.75 - 0.012, x - dir * L * 0.99 + 0.01, y + 0.74 * s, z + e * W * 0.75 + 0.012);
      this.paint(0x0c0f16);
    }
  }
}
