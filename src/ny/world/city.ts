// Улица за окном: дом напротив с вывеской, ряды крыш в ложной перспективе, надземка, боковые кварталы и мостовая на общем основании.
import * as THREE from 'three';
import type { Ctx, V3 } from '../types';
import { backZ, BASE, EL, RING, SIGN } from './base';
import { BRICK, City, STEEL } from './city-kit';
import { KIND, roomsAtlas } from './city-mat';
import { hex, type P3 } from './kit';
/** Позы, из которых улицы не видно. */
const INSIDE = new Set<string>(['enlarger', 'easel', 'grain', 'dev', 'stop', 'fix', 'wash', 'board', 'lab', 'contact', 'print']);
const Y = BASE.street,
  /** Линии домов: напротив за надземкой. */
  Z1 = -6.4;
/** Люки с паром: видны за домом и у надземки против окна. */
const VENTS: V3[] = [[-5.7, Y + 0.05, -5.75], [-3.7, Y + 0.05, -5.85], [6.4, Y + 0.05, -2.75], [-7.6, Y + 0.05, -3.1]];
export function createCity(ctx: Ctx) {
  roomsAtlas(ctx);
  const root = new THREE.Group(),
    k = new City(ctx, root, 48),
    r = k.rnd;
  root.name = 'city';
  root.userData.dynamic = true;
  opposite(k);
  // дальше от окна дома того же ряда случайные
  const row = (x0: number, x1: number, z: number, d: number, w: [number, number], top: [number, number], s: number, lit: number, roofs: string[], y0 = Y) => {
    let x = x0;
    while (x < x1 - 0.2) {
      let q = w[0] + r() * (w[1] - w[0]);
      if (x1 - x - q < w[0] * 0.6) q = x1 - x;
      const c = x + q / 2,
        zz = z - r() * 0.08;
      if (zz - d > backZ(Math.max(Math.abs(c - q / 2), Math.abs(c + q / 2))) + 0.05) {
        k.at(c, 0, zz - d / 2);
        k.house({ w: q - 0.02, d, top: top[0] + r() * (top[1] - top[0]), y0, s, lit, escape: s > 0.8 && r() < 0.6 ? (r() - 0.5) * 0.4 : undefined, roof: roofs[Math.floor(r() * roofs.length)], shops: s > 0.8, sides: true });
      }
      x += q;
    }
  };
  row(-9.5, -7.06, Z1, 1.1, [1.2, 1.7], [1.5, 2.3], 1, 0.4, ['tc', 'bv', 'cl']);
  row(-1.18, 9.5, Z1, 1.1, [1.3, 2.1], [1.55, 2.45], 1, 0.42, ['tc', 'bcv', 'sl', 'tb', 'cpv', 'tv']);
  row(-9.6, 9.6, -8.05, 0.85, [0.9, 1.7], [1.7, 3.0], 0.74, 0.45, ['t', 'tc', 'c', 'bv', 't', 's']);
  row(-8.6, 8.6, -9.4, 0.7, [0.6, 1.2], [2.1, 3.55], 0.5, 0.5, ['t', '', 'c', 't', 'b']);
  // боковые кварталы ниже лофта, видны крыши
  for (const dir of [-1, 1])
    for (let ring = 0; ring < 3; ring++) {
      let z = 0.95;
      while (z > -2.7) {
        const w = Math.min(1.1 + r() * 0.5, z + 3.35);
        k.at(dir * (6.85 + ring * 1.28), 0, z - w / 2, dir < 0 ? Math.PI / 2 : -Math.PI / 2);
        k.house({ w: w - 0.02, d: 1.1, top: -0.35 + r() * 0.6 + ring * 0.42, y0: Y, s: 0.92, lit: 0.4, roof: ['tv', 'bc', 'sl', 'pc', 'cv', 'b'][Math.floor(r() * 6)], escape: ring ? undefined : (r() - 0.5) * 0.3 });
        z -= w;
      }
    }
  k.at();
  exterior(k);
  elevated(k);
  street(k);
  ground(k);
  for (const m of k.done('city', { dynamic: true })) {
    m.updateMatrix();
    m.receiveShadow = false;
    m.raycast = () => {};
  }
  ctx.live.add(root);
  return {
    root,
    smoke: k.smoke,
    vents: VENTS,
    update() {
      const g = ctx.rig;
      root.visible = g.moving || !INSIDE.has(g.pose);
    },
  };
}
/** Дома прямо против окна: слева и справа жилые с людьми в окнах, между ними низкий с вывеской. */
function opposite(k: City) {
  const z = Z1 - 0.55,
    zf = 0.55;
  k.at(-6.07, 0, z);
  k.house({ w: 1.94, d: 1.1, top: 2.62, y0: Y, s: 1, lit: 0.34, color: 0x77503f, roof: 'tc', escape: -0.24, shops: true });
  // сетка окон этого дома: 4 по ширине, этаж .92 от карниза; комнаты встают на место окон
  const cell = (w: number, n: number, i: number) => -w / 2 + (w / n) * (i + 0.5),
    fy = (top: number, e: number) => top - 0.092 - 0.92 * (e + 0.5) - 0.3;
  for (const [i, e, id] of [[3, 0, 0], [2, 1, 1], [3, 2, 2], [3, 1, 3], [2, 2, 4], [1, 0, 13], [2, 0, 14]]) k.room(id, cell(1.94, 4, i), fy(2.62, e), zf, 0.44, 0.6);
  k.at(-4.215, 0, z);
  k.house({ w: 1.73, d: 1.1, top: 0.7, y0: Y, s: 1, lit: 0.5, color: 0x64483d, roof: 'v', shops: true });
  k.word(2, 0, 0.42, zf + 0.012, 0.9, 0.2);
  signFrame(k);
  k.at(-2.25, 0, z);
  k.house({ w: 2.12, d: 1.1, top: 2.18, y0: Y, s: 1, lit: 0.36, color: 0x86695a, roof: 'lp', escape: 0.24, shops: true });
  for (const [i, e, id] of [[0, 0, 5], [1, 0, 7], [0, 1, 9], [1, 1, 11], [2, 1, 6], [3, 0, 12], [2, 0, 10], [1, 2, 8], [0, 2, 15]]) k.room(id, cell(2.12, 4, i), fy(2.18, e), zf, 0.44, 0.6);
  k.at();
  // бак сразу за вывеской: главный силуэт окна
  k.tank(-3.3, 1.55, -7.55, 1.75, 0.3);
}
/** Вывеска на крыше: железный каркас и трубки букв. Буква T искрит отдельно (seed 1). */
function signFrame(k: City) {
  const m = k.m,
    { x, y, z } = SIGN,
    W = 1.34,
    H = 0.5,
    y0 = y - H / 2;
  k.at();
  k.paint(STEEL);
  for (const e of [-0.98, -0.33, 0.33, 0.98]) {
    k.bar(m, [x + (e * W) / 2, 0.7, z], [x + (e * W) / 2, y0 + H + 0.05, z], 0.02, 0.02);
    k.bar(m, [x + (e * W) / 2, 0.7, z - 0.42], [x + (e * W) / 2, y0 + H * 0.8, z], 0.014, 0.014, false);
  }
  for (const h of [-0.06, 0.12, H - 0.12, H + 0.04]) k.bar(m, [x - W / 2, y0 + h, z], [x + W / 2, y0 + h, z], 0.014, 0.014);
  const G: Record<string, number[][]> = {
      H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]],
      O: [[0.3, 0, 0.7, 0], [0.7, 0, 1, 0.25], [1, 0.25, 1, 0.75], [1, 0.75, 0.7, 1], [0.7, 1, 0.3, 1], [0.3, 1, 0, 0.75], [0, 0.75, 0, 0.25], [0, 0.25, 0.3, 0]],
      T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]],
      E: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5], [0, 1, 1, 1]],
      L: [[0, 0, 0, 1], [0, 0, 1, 0]],
    },
    word = 'HOTEL',
    lw = 0.155,
    lh = 0.36,
    step = 0.255;
  [...word].forEach((c, i) => {
    const X = x + (i - 2) * step - lw / 2,
      Yb = y - lh / 2 + 0.02;
    // жестяная подложка буквы
    k.paint(0x3a1512);
    for (const [a, b, c2, d] of G[c]) k.bar(m, [X + a * lw, Yb + b * lh, z + 0.02], [X + c2 * lw, Yb + d * lh, z + 0.02], 0.055, 0.03);
    for (const e of [-0.013, 0.013]) {
      k.paint([1, 0.1, 0.045], KIND.neon, 5.5, i === 3 ? 1 : 0);
      for (const [a, b, c2, d] of G[c]) {
        const v = Math.abs(d - b) > Math.abs(c2 - a);
        k.rod(m, [X + a * lw + (v ? e : 0), Yb + b * lh + (v ? 0 : e), z + 0.045], [X + c2 * lw + (v ? e : 0), Yb + d * lh + (v ? 0 : e), z + 0.045], 0.0095, 0.0095, 5);
      }
    }
  });
  // подчёркивание-стрелка голубым
  k.paint([0.16, 0.62, 1], KIND.neon, 2.6);
  k.rod(m, [x - 0.58, y - 0.215, z + 0.04], [x + 0.5, y - 0.215, z + 0.04], 0.006, 0.006, 5);
  k.rod(m, [x + 0.5, y - 0.215, z + 0.04], [x + 0.6, y - 0.12, z + 0.04], 0.006, 0.006, 5);
}
/** Надземка: опоры с раскосами, две фермы, шпалы, рельсы, мостки, фонари. */
function elevated(k: City) {
  const m = k.m,
    { z, y, end } = EL,
    G = 0x3b4a44,
    hw = 0.46,
    bay = 1.92,
    n = Math.round((2 * end) / bay),
    b = (2 * end) / n,
    t = 0.24;
  for (let i = 0; i <= n; i++) {
    const x = -end + i * b;
    k.paint(G);
    for (const e of [-1, 1]) {
      k.bar(m, [x, Y, z + e * hw], [x, y - 0.07 - t, z + e * hw], 0.075, 0.075);
      k.box(m, x - 0.07, Y, z + e * hw - 0.07, x + 0.07, Y + 0.07, z + e * hw + 0.07, '-y');
      // косынки у фермы
      for (const s of [-1, 1]) k.bar(m, [x + s * 0.02, y - t - 0.32, z + e * hw], [x + s * 0.24, y - t - 0.07, z + e * hw], 0.03, 0.03, false);
    }
    k.bar(m, [x, y - t - 0.03, z - hw], [x, y - t - 0.03, z + hw], 0.06, 0.1);
    k.bar(m, [x, y - t - 0.5, z - hw], [x, y - t - 0.08, z + hw], 0.02, 0.02, false);
    k.bar(m, [x, y - t - 0.5, z + hw], [x, y - t - 0.08, z - hw], 0.02, 0.02, false);
  }
  // решётчатые фермы
  for (const e of [-1, 1]) {
    const zz = z + e * hw;
    k.paint(G);
    k.bar(m, [-end, y - 0.055, zz], [end, y - 0.055, zz], 0.06, 0.03);
    k.bar(m, [-end, y - 0.055 - t, zz], [end, y - 0.055 - t, zz], 0.06, 0.03);
    const s = 0.24,
      q = Math.round((2 * end) / s);
    for (let i = 0; i < q; i++) {
      const x = -end + i * s;
      k.bar(m, [x, y - 0.06, zz], [x + s, y - 0.05 - t, zz], 0.012, 0.018, false);
      k.bar(m, [x, y - 0.05 - t, zz], [x + s, y - 0.06, zz], 0.012, 0.018, false);
    }
    // мостки с перилами
    k.paint(0x4a3d33);
    const o = z + e * 0.72;
    k.box(m, -end, y - 0.04, Math.min(o - e * 0.12, o + e * 0.06), end, y - 0.02, Math.max(o - e * 0.12, o + e * 0.06));
    k.paint(G);
    for (const h of [0.09, 0.18]) k.bar(m, [-end, y + h - 0.02, o + e * 0.06], [end, y + h - 0.02, o + e * 0.06], 0.008, 0.008, false);
    for (let i = 0; i <= n * 4; i++) k.bar(m, [-end + (i * b) / 4, y - 0.04, o + e * 0.06], [-end + (i * b) / 4, y + 0.16, o + e * 0.06], 0.01, 0.01, false);
    // рельс, контактный рельс
    k.paint(0x8d8f92);
    k.box(m, -end, y - 0.018, z + e * 0.27 - 0.012, end, y, z + e * 0.27 + 0.012);
  }
  k.paint(0x40352d);
  for (let x = -end + 0.05; x < end; x += 0.125) k.box(m, x, y - 0.05, z - 0.6, x + 0.055, y - 0.018, z + 0.6, '-y');
  // семафор и лампы мостков
  k.paint(STEEL);
  k.rod(m, [-5.55, y, z - 0.72], [-5.55, y + 0.62, z - 0.72], 0.012, 0.012, 6);
  k.box(m, -5.6, y + 0.44, z - 0.76, -5.5, y + 0.66, z - 0.7);
  k.paint([0.1, 1, 0.5], KIND.glow, 2.2);
  k.box(m, -5.565, y + 0.57, z - 0.7, -5.535, y + 0.6, z - 0.692);
  // порталы: макет железной дороги честно прячет поезд в доме
  for (const s of [-1, 1]) {
    const a = s < 0 ? -10.35 : end - 0.02,
      c = s < 0 ? -end + 0.02 : 10.35;
    k.paint(BRICK[4], KIND.brick, 1, 9);
    k.box(m, a, Y, z - 1.0, c, 2.3, z - 0.82, '-y');
    k.box(m, a, Y, z + 0.82, c, 2.3, z + 1.0, '-y');
    k.box(m, a, 1.92, z - 0.82, c, 2.3, z + 0.82, '-z+z');
    k.box(m, a, Y, z - 0.82, c, y - 0.36, z + 0.82, '-y-z+z');
    k.paint(0x07080b);
    const x = s < 0 ? a + 0.04 : c - 0.04;
    k.box(m, x - 0.01, y - 0.36, z - 0.82, x + 0.01, 1.92, z + 0.82);
    k.paint(0x55504a);
    k.box(m, a - 0.02, 2.3, z - 1.03, c + 0.02, 2.35, z + 1.03);
  }
}
/** Мостовая, тротуары, фонари, машины там, где улицу видно сбоку от дома. */
function street(k: City) {
  const m = k.m,
    X = RING.hx - 0.06;
  k.paint(0x4c4a48);
  k.box(m, -X, Y, -2.95, X, Y + 0.05, BASE.z0, '-y');
  k.box(m, -X, Y, Z1, X, Y + 0.05, -5.95, '-y');
  for (const s of [-1, 1]) k.box(m, s < 0 ? -6.25 : 4.95, Y, BASE.z0, s < 0 ? -4.95 : 6.25, Y + 0.03, 1.12, '-y');
  k.paint(0x8a7f5a);
  for (const x of [-8.9, -7.4, -5.9, 5.8, 7.3, 8.8]) k.lamp(x, x % 2 > 0 ? -2.75 : -6.1, Y + 0.05);
  const C = [0x25324a, 0xd9a02a, 0x3a1f1f, 0x1f3a34, 0x8b8a80, 0xd9a02a];
  [-8.3, -6.4, 5.7, 7.2, 9.0].forEach((x, i) => k.car(x, i % 2 ? -5.55 : -3.35, Y, i % 2 ? -1 : 1, C[i], 0.24));
  // прохожие под фонарями
  for (const [x, z] of [[-7.1, -2.6], [-5.75, -2.65], [5.6, -2.6], [6.0, -2.7], [7.9, -6.15], [5.5, 0.2], [-5.6, -0.6]]) {
    const h = 0.6;
    k.paint(k.pick([0x2a2622, 0x3b342c, 0x26303c, 0x4a3b30]));
    k.rod(m, [x, Y + 0.05, z], [x, Y + 0.05 + h * 0.8, z], 0.075, 0.045, 7);
    k.paint(0x9a7256);
    k.geo(m, new THREE.IcosahedronGeometry(0.036, 1).translate(x, Y + 0.05 + h * 0.86, z));
    k.paint(0x1d1a18);
    k.rod(m, [x, Y + 0.05 + h * 0.89, z], [x, Y + 0.05 + h * 0.9, z], 0.065, 0.065, 8);
    k.rod(m, [x, Y + 0.05 + h * 0.9, z], [x, Y + 0.05 + h * 0.98, z], 0.038, 0.03, 8);
  }
}
/** Плита основания: мостовая и лакированный борт по дуге. */
function ground(k: City) {
  const { x: cx, z1, hx } = RING,
    n = 36,
    m = k.m,
    e = 0.1,
    y = Y + 0.05,
    b = BASE.table,
    P: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = cx - hx + (2 * hx * i) / n;
    P.push([x, backZ(x)]);
  }
  k.paint(0x34343a);
  for (let i = 0; i < n; i++) k.quad(m, [P[i][0], Y, z1], [P[i + 1][0], Y, z1], [P[i + 1][0], Y, P[i + 1][1]], [P[i][0], Y, P[i][1]]);
  k.paint(hex(0x1b1d22) as P3);
  for (let i = 0; i < n; i++) {
    const [ax, az] = P[i],
      [bx, bz] = P[i + 1];
    k.quad(m, [bx, b, bz - e], [ax, b, az - e], [ax, y, az - e], [bx, y, bz - e]);
    k.quad(m, [ax, y, az], [bx, y, bz], [bx, y, bz - e], [ax, y, az - e]);
  }
  for (const s of [0, n]) {
    const x = P[s][0],
      o = s ? x + e : x - e;
    k.box(m, Math.min(x, o), b, P[s][1] - e, Math.max(x, o), y, z1);
  }
  const f = BASE.lip;
  k.box(m, -hx - e, b, z1 - e, BASE.x0 - f, y, z1);
  k.box(m, BASE.x1 + f, b, z1 - e, hx + e, y, z1);
}
/** Наш дом снаружи: кирпич боковых стен, этаж мастерской под полом, пожарная лестница у двери. */
function exterior(k: City) {
  const m = k.m,
    { x0, x1, z0, z1, slab } = BASE,
    b0 = hex(0x6b584b) as P3;
  k.paint(b0, KIND.brick, 1, 4);
  // боковые стены повторяют срез комнат
  const side = (x: number, s: 1 | -1, h: number, a: number, b: number) => {
    const L: [number, number][] = [[z0, slab - 0.02], [z1, slab - 0.02], [z1, 1.12], [b, 1.12], [a, h], [z0, h]];
    k.slabX(x, x, L, s < 0 ? m : null, s > 0 ? m : null, null);
    k.quad(m, s < 0 ? [x, Y, z0] : [x, Y, z1], s < 0 ? [x, Y, z1] : [x, Y, z0], s < 0 ? [x, slab - 0.02, z1] : [x, slab - 0.02, z0], s < 0 ? [x, slab - 0.02, z0] : [x, slab - 0.02, z1]);
  };
  side(x0 - 0.002, -1, 3.3, 0.1, 1.35);
  side(x1 + 0.002, 1, 2.8, -0.35, 0.75);
  k.quad(m, [x1, Y, z0], [x0, Y, z0], [x0, 0.95, z0], [x1, 0.95, z0]);
  // передняя сторона этажа ниже: пять фабричных окон с рифлёным стеклом
  const n = 5,
    st = (x1 - x0) / n,
    w = 1.42,
    y0 = -1.72,
    y1 = -0.72,
    zf = z1 - 0.004;
  k.quad(m, [x0, Y, zf], [x1, Y, zf], [x1, slab - 0.02, zf], [x0, slab - 0.02, zf]);
  for (let i = 0; i < n; i++) {
    const c = x0 + st * (i + 0.5),
      a = c - w / 2,
      e = c + w / 2;
    k.paint(0xffffff, KIND.pane, 1.05, i + 1, i === 3 ? 0 : 1);
    k.quad(m, [a, y0, zf + 0.006], [e, y0, zf + 0.006], [e, y1, zf + 0.006], [a, y1, zf + 0.006]);
    k.paint(STEEL);
    for (let j = 0; j <= 6; j++) k.box(m, a + (w * j) / 6 - (j % 6 ? 0.007 : 0.018), y0, zf, a + (w * j) / 6 + (j % 6 ? 0.007 : 0.018), y1, zf + 0.02);
    for (let j = 0; j <= 4; j++) k.box(m, a, y0 + ((y1 - y0) * j) / 4 - (j % 4 ? 0.007 : 0.018), zf, e, y0 + ((y1 - y0) * j) / 4 + (j % 4 ? 0.007 : 0.018), zf + 0.02);
    k.paint(0x7d7468);
    k.box(m, a - 0.05, y0 - 0.06, zf, e + 0.05, y0 - 0.015, zf + 0.06);
    k.box(m, a - 0.05, y1 + 0.015, zf, e + 0.05, y1 + 0.075, zf + 0.022);
    // пилястры между окнами
    k.paint(b0, KIND.brick, 1, 4);
    if (i) k.box(m, x0 + st * i - 0.13, Y, zf, x0 + st * i + 0.13, slab - 0.02, zf + 0.035);
  }
  for (const [i, q] of [[0, 0], [1, 2], [2, 4]]) k.word([0, 4, 1][i], x0 + st * (q + 0.5), -0.6, zf + 0.004, [1.55, 1.5, 1.1][i], 0.2, 0.9);
  // цоколь и основание под комнатами
  k.paint(0x5d5850);
  k.box(m, x0 - 0.02, Y, z1 - 0.03, x1 + 0.02, Y + 0.11, z1 + 0.05);
  k.paint(0x4c4a48);
  const f = BASE.lip,
    b = BASE.table;
  k.box(m, x0 - f, Y - 0.01, RING.z1 - 0.12, x1 + f, Y, z1 + f - 0.03);
  k.paint(hex(0x1b1d22) as P3);
  k.box(m, x0 - f, b, RING.z1 - 0.1, x1 + f, Y - 0.01, z1 + f);
  k.paint(0x8a7440);
  k.box(m, x0 - f + 0.05, b + 0.06, z1 + f, x1 + f - 0.05, b + 0.068, z1 + f + 0.003);
  // площадка у входной двери и марш вниз
  k.paint(STEEL);
  const xa = x0 - 0.92;
  k.box(m, xa, -0.05, -1.72, x0, -0.02, -0.42);
  for (const h of [0.45, 0.9]) {
    k.bar(m, [xa, h, -1.72], [xa, h, -0.42], 0.022, 0.022);
    k.bar(m, [xa, h, -1.72], [x0, h, -1.72], 0.022, 0.022);
  }
  for (let i = 0; i <= 8; i++) k.bar(m, [xa, -0.02, -1.72 + i * 0.1625], [xa, 0.9, -1.72 + i * 0.1625], 0.014, 0.014, false);
  for (let i = 0; i <= 5; i++) k.bar(m, [xa + (i * (x0 - xa)) / 5, -0.02, -1.72], [xa + (i * (x0 - xa)) / 5, 0.9, -1.72], 0.014, 0.014, false);
  for (const e of [-1.66, -0.5]) k.bar(m, [xa + 0.04, -0.05, e], [x0, -0.75, e], 0.025, 0.025, false);
  for (const e of [0.06, 0.6]) k.bar(m, [xa + e, -0.03, -0.42], [xa + e, Y, 0.95], 0.03, 0.08, false);
  for (let i = 1; i < 11; i++) k.box(m, xa + 0.06, -0.03 + ((Y + 0.03) * i) / 11, -0.42 + (1.37 * i) / 11 - 0.07, xa + 0.6, -0.015 + ((Y + 0.03) * i) / 11, -0.42 + (1.37 * i) / 11 + 0.07);
  // дверь со стороны лестницы и лампа над ней
  k.paint(0x33473c);
  k.box(m, x0 - 0.02, 0, -1.5, x0, 2.1, -0.6);
  k.paint(0xffc27a, KIND.glow, 2.2);
  k.geo(m, new THREE.IcosahedronGeometry(0.05, 1).translate(x0 - 0.12, 2.24, -1.05));
  k.paint(STEEL);
  k.rod(m, [x0 - 0.12, 2.27, -1.05], [x0 - 0.12, 2.34, -1.05], 0.13, 0.02, 12);
  k.bar(m, [x0, 2.33, -1.05], [x0 - 0.12, 2.33, -1.05], 0.014, 0.014);
}
