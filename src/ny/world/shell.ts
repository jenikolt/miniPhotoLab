// Коробка макета: стены в разрезе с крашеным торцом, полы, перегородка-самострой, проём, балки, трубы и проводка.
import { Color, type MeshStandardMaterial } from 'three';
import type { Ctx } from '../types';
import { DOOR, LAB as L, LOFT as S, RAIL, SLIT, WINDOW as W } from '../layout';
import { BASE, T } from './base';
import { Kit, type Mat, type P3 } from './kit';
type ZY = [number, number][];
/** Срез боковых стен: сзади полная высота, к зрителю стена спускается и не закрывает рабочие места. */
const cutLine = (h: number, z0: number, z1: number, low: number): ZY => [[z0, h], [z1, low], [S.z1, low]];
export function createShell(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 3),
    m = ctx.mats,
    cut = m.tint('enamelBlack', 0x4a342c),
    dado = m.tint('enamelGreen', 0x4d6256),
    skirt: Mat = 'enamelBlack',
    timber = m.tint('oak', 0x7a5c40),
    z = S.z0,
    /** Накладка по срезу. */
    cap = (x0: number, x1: number, pts: ZY) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a: P3 = [(x0 + x1) / 2, pts[i][1], pts[i][0]],
          b: P3 = [(x0 + x1) / 2, pts[i + 1][1], pts[i + 1][0]];
        k.bar(cut, a, b, x1 - x0 + 0.012, 0.022);
      }
    },
    faceX = (mat: Mat, x: number, s: 1 | -1, pts: ZY) => k.slabX(x, x, pts, s < 0 ? mat : null, s > 0 ? mat : null, null),
    poly = (z0: number, top: ZY): ZY => [[z0, 0], [top[top.length - 1][0], 0], ...[...top].reverse()];
  floors(k, cut);
  // ───── лофт: левая стена ─────
  const left = cutLine(S.h, 0.1, 1.35, 1.12);
  faceX('brickPaint', S.x0, 1, poly(z, [[z, S.h], ...left]));
  faceX(dado, S.x0 + 0.003, 1, [[z, 0], [S.z1, 0], [S.z1, 1.1], [z, 1.1]]);
  k.box(skirt, S.x0, 0, z, S.x0 + 0.018, 0.13, S.z1);
  k.box(skirt, S.x0, 1.1, z, S.x0 + 0.006, 1.115, S.z1 - 0.9);
  cap(S.x0 - T, S.x0, [[z - T, S.h], ...left]);
  k.box(cut, S.x0 - T - 0.006, 0, S.z1 - 0.012, S.x0 + 0.006, 1.12, S.z1 + 0.01);
  // ───── лофт: задняя стена с окном ─────
  const back = (x0: number, x1: number, y0: number, y1: number, mat: Mat = 'brickPaint', d = 0) =>
    k.quad(mat, [x0, y0, z + d], [x1, y0, z + d], [x1, y1, z + d], [x0, y1, z + d], { u0: x0, v0: y0 });
  back(S.x0, W.x0, 0, S.h);
  back(W.x0, W.x1, 0, W.y0);
  back(W.x0, W.x1, W.y1, S.h);
  back(W.x1, S.x1 + 0.05, 0, S.h);
  back(S.x0, W.x0 - 0.04, 0, 1.1, dado, 0.003);
  back(W.x0 - 0.04, W.x1 + 0.04, 0, W.y0 - 0.04, dado, 0.003);
  back(W.x1 + 0.04, S.x1, 0, 1.1, dado, 0.003);
  for (const [a, b] of [[S.x0, W.x0 - 0.04], [W.x1 + 0.04, S.x1]]) k.box(skirt, a, 1.1, z, b, 1.115, z + 0.006);
  k.box(skirt, S.x0, 0, z, S.x1, 0.13, z + 0.018);
  k.box(cut, S.x0 - T - 0.006, S.h, z - T - 0.006, S.x1 + 0.056, S.h + 0.022, z + 0.006);
  k.box(cut, S.x1 + 0.044, L.h, z - T - 0.006, S.x1 + 0.056, S.h, z + 0.006);
  // откосы, подоконник, стальная перемычка
  k.box('brickPaint', W.x0 - 0.002, W.y0, z - T, W.x0, W.y1, z, '-x-y+y-z+z');
  k.quad('brickPaint', [W.x0, W.y0, z], [W.x0, W.y0, z - T], [W.x0, W.y1, z - T], [W.x0, W.y1, z]);
  k.quad('brickPaint', [W.x1, W.y0, z - T], [W.x1, W.y0, z], [W.x1, W.y1, z], [W.x1, W.y1, z - T]);
  k.box('stone', W.x0 - 0.07, W.y0 - 0.045, z - T, W.x1 + 0.07, W.y0, z + 0.075);
  k.box('steelDark', W.x0 - 0.12, W.y1, z - T, W.x1 + 0.12, W.y1 + 0.13, z + 0.012);
  for (let i = 0; i < 9; i++) k.rod('steelDark', [W.x0 - 0.06 + i * 0.246, W.y1 + 0.065, z + 0.01], [W.x0 - 0.06 + i * 0.246, W.y1 + 0.065, z + 0.02], 0.014, 0.009, 8);
  windowSteel(ctx, k);
  // ───── перегородка: снаружи крашеная фанера, внутри чёрная ─────
  const P = [[z, L.h], [-0.5, L.h], [0.6, 2.32], [DOOR.z0, 2.32]] as ZY,
    x0 = S.x1,
    x1 = L.x0,
    // чуть светлее чёрной краски: в янтарном свете должны читаться углы
    inner = m.tint('wallDark', new Color().copy((m.get('wallDark') as MeshStandardMaterial).color).multiplyScalar(1.8).getHex()),
    outer: Mat = 'plasterGreen';
  faceX(outer, x0, -1, poly(z, P));
  faceX(inner, x1, 1, poly(z, P));
  cap(x0, x1, P);
  const stub: ZY = [[DOOR.z1, 0], [S.z1, 0], [S.z1, 1.12], [DOOR.z1, 1.12]];
  faceX(outer, x0, -1, stub);
  faceX(inner, x1, 1, stub);
  cap(x0, x1, [[DOOR.z1, 1.12], [S.z1, 1.12]]);
  k.box(cut, x0 - 0.006, 0, S.z1 - 0.012, x1 + 0.006, 1.12, S.z1 + 0.01);
  // нащельники листов фанеры и плинтусы
  for (const q of [-1.38, -0.16]) k.box(outer, x0 - 0.008, 0.12, q - 0.03, x0, q < -0.5 ? L.h : 2.62, q + 0.03);
  for (const [a, b] of [[z, DOOR.z0 - 0.07], [DOOR.z1 + 0.07, S.z1]]) {
    k.box(skirt, x0 - 0.018, 0, a, x0, 0.12, b);
    k.box(skirt, x1, 0, a, x1 + 0.018, 0.12, b);
  }
  // дверная коробка из бруса, чуть кривая, как в самострое
  for (const [q, e] of [[DOOR.z0, 0.006], [DOOR.z1, -0.008]] as const) k.bar(timber, [0.65, 0, q - Math.sign(q - 1.2) * -0.035], [0.65, 2.3, q - Math.sign(q - 1.2) * -0.035 + e], 0.16, 0.07);
  k.bar(timber, [0.65, 2.335, DOOR.z0 - 0.09], [0.65, 2.322, DOOR.z1 + 0.1], 0.17, 0.08);
  k.box('steelDark', x0 - 0.03, 0, DOOR.z0, x1 + 0.03, 0.01, DOOR.z1);
  // ───── тёмная комната ─────
  back(x1, L.x1, 0, L.h, inner);
  k.box(skirt, x1, 0, z, L.x1, 0.12, z + 0.018);
  k.box(cut, S.x1 + 0.056, L.h, z - T - 0.006, L.x1 + T + 0.006, L.h + 0.022, z + 0.006);
  const right = cutLine(L.h, -0.35, 0.75, 1.12);
  faceX(inner, L.x1, -1, poly(z, [[z, L.h], ...right]));
  k.box(skirt, L.x1 - 0.018, 0, z, L.x1, 0.12, S.z1);
  cap(L.x1, L.x1 + T, [[z - T, L.h], ...right]);
  k.box(cut, L.x1 - 0.006, 0, S.z1 - 0.012, L.x1 + T + 0.006, 1.12, S.z1 + 0.01);
  slit(ctx, k);
  beams(k, timber, cut);
  pipes(k);
  k.done('shell');
}
/** Полы в разрезе: доски, чёрный пол, балки, жестяной потолок этажа ниже. */
function floors(k: Kit, cut: Mat) {
  const z = S.z1,
    a = BASE.x0,
    b = BASE.x1,
    mid = 0.65;
  k.quad('floorWorn', [S.x0, 0, z], [mid, 0, z], [mid, 0, S.z0], [S.x0, 0, S.z0]);
  k.quad('lino', [mid, 0, z], [L.x1, 0, z], [L.x1, 0, L.z0], [mid, 0, L.z0]);
  k.box(cut, a - 0.006, -0.028, z - 0.02, b + 0.006, -0.0005, z + 0.01);
  k.box('oak', a, -0.055, z - 0.03, b, -0.028, z + 0.002);
  k.box('woolBlack', a, BASE.slab, z - 0.13, b, -0.055, z - 0.12, '-y+y-z');
  k.box('galvan', a - 0.01, BASE.slab - 0.02, z - 0.13, b + 0.01, BASE.slab + 0.012, z + 0.02);
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const x = a + 0.06 + ((b - a - 0.12) * i) / n;
    k.box('oak', x - 0.05, BASE.slab + 0.012, z - 0.12, x + 0.05, -0.055, z - 0.002, '-y+y-z');
  }
  // торцы по бокам
  for (const [p, q] of [[a - 0.004, a], [b, b + 0.004]]) {
    k.box(cut, p, -0.028, S.z0 - T, q, 0, z + 0.01);
    k.box('stone', p, BASE.slab - 0.02, S.z0 - T, q, -0.028, z + 0.002);
  }
}
/** Стальное фабричное окно: переплёт 5×6, средняя часть поворотная и приоткрыта. Нужна, только пока нет модели window_steel. */
function windowSteel(ctx: Ctx, k: Kit) {
  if (ctx.assets.has('window_steel')) return;
  const z = W.z - 0.075,
    f: Mat = 'steelDark',
    w = W.x1 - W.x0,
    h = W.y1 - W.y0;
  for (let i = 0; i <= 5; i++) {
    const x = W.x0 + (w * i) / 5,
      e = i % 5 ? 0.009 : 0.022;
    k.box(f, Math.max(W.x0, x - e), W.y0, z - 0.02, Math.min(W.x1, x + e), W.y1, z + 0.018);
  }
  for (let i = 0; i <= 5; i++) {
    const y = W.y0 + (h * i) / 5,
      e = i % 5 ? 0.009 : 0.022;
    k.box(f, W.x0, Math.max(W.y0, y - e), z - 0.018, W.x1, Math.min(W.y1, y + e), z + 0.016);
  }
}
/** Маленькое окно тёмной комнаты: рама, чёрное сукно на гвоздях, сбоку осталась щель. */
function slit(ctx: Ctx, k: Kit) {
  const z = SLIT.z,
    x0 = 2.44,
    x1 = 2.93,
    y0 = SLIT.y0 - 0.05,
    y1 = SLIT.y1 + 0.05,
    fr = ctx.mats.tint('wallDark', 0x2a2420);
  for (const [a, b, c, d] of [[x0 - 0.05, x0, y0, y1], [x1, x1 + 0.05, y0, y1], [x0 - 0.05, x1 + 0.05, y1, y1 + 0.05], [x0 - 0.07, x1 + 0.07, y0 - 0.04, y0]]) k.box(fr, a, c, z, b, d, z + 0.035);
  k.cast = false;
  // улица в щели: красное стекло темнеет вместе с вывеской
  k.box('glowNeon', SLIT.x - 0.007, SLIT.y0, z + 0.002, SLIT.x + 0.008, SLIT.y1, z + 0.004, '-z');
  k.box('woolBlack', x0, y0, z + 0.001, x1, y1, z + 0.0015, '-z');
  k.cast = true;
  // сукно складками до щели и узкая полоса за ней
  const cloth = (a: number, b: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n,
        v = a + ((b - a) * (i + 1)) / n,
        p = i % 2 ? 0.03 : 0.012,
        q = i % 2 ? 0.012 : 0.03;
      k.quad('curtainBlack', [u, y0 - 0.03, z + p + 0.01], [v, y0 - 0.03, z + q + 0.01], [v, y1 + 0.02, z + q + 0.006], [u, y1 + 0.02, z + p + 0.006]);
    }
  };
  cloth(x0 - 0.03, SLIT.x - 0.008, 14);
  cloth(SLIT.x + 0.009, x1 + 0.03, 3);
  for (let i = 0; i < 6; i++) k.rod('steel', [x0 + i * 0.09, y1 + 0.012, z + 0.03], [x0 + i * 0.09, y1 + 0.012, z + 0.042], 0.006, 0.004, 6);
}
/** Прогон на колонне и два бруса с лампами: остаток перекрытия, спилены ровно. */
function beams(k: Kit, w: Mat, cut: Mat) {
  const y = S.h,
    zc = -1.35;
  k.box(w, S.x0, y, zc - 0.11, S.x1, y + 0.22, zc + 0.11);
  k.box(cut, S.x1, y - 0.004, zc - 0.114, S.x1 + 0.012, y + 0.224, zc + 0.114);
  for (const x of [-3.4, -1.2]) {
    k.box(w, x - 0.05, y + 0.06, S.z0, x + 0.05, y + 0.22, 0.75);
    k.box(cut, x - 0.054, y + 0.056, 0.75, x + 0.054, y + 0.224, 0.762);
    // скоба
    k.box('steelDark', x - 0.06, y + 0.05, zc + 0.108, x + 0.06, y + 0.225, zc + 0.116);
  }
  // в тёмной комнате: брусок под белую лампу и кронштейн под шнур выключателя
  k.box(w, 2.95, 2.93, S.z0, 3.05, 3.03, -0.38);
  k.box(cut, 2.946, 2.926, -0.38, 3.054, 3.034, -0.368);
  k.rod('steelDark', [2.88, 2.775, S.z0], [2.88, 2.775, -1.27], 0.011, 0.011, 8);
  k.rod('steelDark', [2.88, 2.775, S.z0], [2.88, 2.775, S.z0 + 0.015], 0.035, 0.035, 12);
}
/** Стояк отопления, спринклеры, кабель в трубах, розетки, щиток, вода к мойке, вытяжка. */
function pipes(k: Kit) {
  const z = S.z0,
    st: Mat = 'zinc',
    sd: Mat = 'steelDark';
  // стояк у левого угла и подводка к радиатору
  k.rod(sd, [S.x0 + 0.09, 0, z + 0.09], [S.x0 + 0.09, S.h, z + 0.09], 0.03, 0.03, 12, { caps: false });
  k.rod(sd, [S.x0 + 0.09, 0, z + 0.09], [S.x0 + 0.09, 0.02, z + 0.09], 0.06, 0.05, 12);
  k.rod(sd, [S.x0 + 0.09, 0.16, z + 0.09], [-3.9, 0.16, z + 0.1], 0.018, 0.018, 8);
  // спринклерная труба красная вдоль задней стены
  const red: Mat = 'enamelRed';
  k.rod(red, [S.x0, 3.12, z + 0.11], [S.x1, 3.12, z + 0.11], 0.021, 0.021, 10);
  for (const x of [-4.0, -2.2, -0.4]) {
    k.rod('brassOld', [x, 3.1, z + 0.11], [x, 3.055, z + 0.11], 0.01, 0.007, 6);
    k.rod('brassOld', [x, 3.05, z + 0.11], [x, 3.046, z + 0.11], 0.022, 0.022, 10);
  }
  for (const x of [-4.6, -3.1, -1.6, -0.1]) k.box(sd, x - 0.012, 3.09, z, x + 0.012, 3.15, z + 0.135);
  // кабель: щиток, коробки, выключатель, розетки
  const con = (a: P3, b: P3) => k.rod(st, a, b, 0.0095, 0.0095, 7, { caps: false });
  k.box('enamelGrey', S.x0, 1.4, 0.44, S.x0 + 0.09, 1.82, 0.72);
  k.box(sd, S.x0 + 0.09, 1.42, 0.46, S.x0 + 0.094, 1.8, 0.7);
  k.box('bakelite', S.x0 + 0.094, 1.56, 0.64, S.x0 + 0.115, 1.66, 0.66);
  con([S.x0 + 0.03, 1.4, 0.58], [S.x0 + 0.03, 0.42, 0.58]);
  k.box(sd, S.x0, 0.32, 0.53, S.x0 + 0.04, 0.42, 0.63);
  for (const x of [-2.41]) {
    con([x, 0.36, z + 0.012], [x, 2.95, z + 0.012]);
    k.box('bakelite', x - 0.035, 0.27, z, x + 0.035, 0.38, z + 0.012);
    for (const y of [0.7, 1.25, 2.1]) k.box(sd, x - 0.018, y, z, x + 0.018, y + 0.012, z + 0.024);
  }
  con([-2.41, 2.95, z + 0.012], [0, 2.95, z + 0.012]);
  for (const x of [-1.8, -0.9, 0]) con([x, 2.95, z + 0.012], [x, 2.76, z + 0.012]);
  // выставочная проволока с талрепами
  k.cast = false;
  k.rod('steel', [RAIL.x0, RAIL.y, RAIL.z], [RAIL.x1, RAIL.y, RAIL.z], 0.0014, 0.0014, 5);
  for (const [x, s] of [[RAIL.x0, 1], [RAIL.x1, -1]]) {
    k.rod('brassOld', [x, RAIL.y, z], [x, RAIL.y, RAIL.z + 0.012], 0.005, 0.005, 6);
    k.rod('steel', [x + s * 0.02, RAIL.y, RAIL.z], [x + s * 0.08, RAIL.y, RAIL.z], 0.0045, 0.0045, 6);
  }
  k.cast = true;
  // ───── тёмная комната ─────
  // вытяжной короб с решёткой
  const dk: Mat = 'zinc';
  k.box(dk, 3.1, 2.42, z, L.x1, 2.68, z + 0.24);
  for (const x of [3.1, 3.68, 4.26]) k.box(dk, x, 2.405, z, x + 0.025, 2.695, z + 0.255);
  k.box('enamelBlack', 3.3, 2.46, z + 0.24, 3.62, 2.64, z + 0.246);
  for (let i = 0; i < 6; i++) k.box(dk, 3.31, 2.475 + i * 0.027, z + 0.246, 3.61, 2.483 + i * 0.027, z + 0.256);
  // вода: горячая и холодная вдоль стены над мойкой
  for (const [y, c] of [[1.09, 'copper'], [1.145, 'zinc']] as const) {
    k.rod(c, [4.72, y, z + 0.03], [L.x1, y, z + 0.03], 0.011, 0.011, 8, { caps: false });
    k.rod(c, [4.72, y, z + 0.03], [4.72, 0.3, z + 0.03], 0.011, 0.011, 8);
  }
  // слив
  k.rod(sd, [3.9, 0, z + 0.3], [3.9, 0.55, z + 0.3], 0.028, 0.028, 10);
  k.rod(sd, [3.9, 0, z + 0.3], [3.9, 0.02, z + 0.3], 0.055, 0.05, 12);
  // проводка к фонарям и увеличителям
  con([0.8, 2.3, z + 0.012], [3.1, 2.3, z + 0.012]);
  for (const x of [1.0, 1.9]) con([x, 2.3, z + 0.012], [x, x < 1.5 ? 1.12 : 2.12, z + 0.012]);
  k.box(sd, 0.95, 1.02, z, 1.07, 1.12, z + 0.04);
  for (const x of [0.985, 1.035]) k.box('bakelite', x - 0.014, 1.045, z + 0.04, x + 0.014, 1.095, z + 0.047);
  con([3.1, 2.3, z + 0.012], [3.1, 2.24, z + 0.012]);
  con([3.1, 2.24, z + 0.012], [3.62, 2.24, z + 0.012]);
  con([3.62, 2.24, z + 0.012], [3.62, 2.05, z + 0.012]);
}
