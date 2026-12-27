// Коробка макета: подставка, полы в разрезе, стены с панелями, перегородка и дверные коробки, глухие части крыши.
import type { Ctx } from '../core/types';
import { BALCONY as B, DOORS, GLASS as G, LAB as L, STUDIO as S } from '../core/layout';
import { TABLE_Y } from '../art/backdrop';
import { Kit, type Mat, type P3 } from './kit';
/** Толщина наружных стен. */
export const T = 0.14;
/** Скат: угол и длина. Местные оси крыши: z вверх по скату от свеса, y наружу. */
export const SLOPE = Math.atan2(G.y2 - G.y1, G.z2 - G.z1),
  RUN = Math.hypot(G.y2 - G.y1, G.z2 - G.z1);
/** Край подставки: спереди и по бокам на .35 шире пола; сзади её продолжает город. */
export const BASE = { x0: S.x0 - 0.35, x1: B.x1 + 0.35, z1: S.z1 + 0.35 };
type ZY = [number, number][];
export function createShell(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 3),
    m = ctx.mats,
    dado = m.tint('paintGreen', 0x77857a),
    cut: Mat = 'walnutDark',
    /** Рейка по срезу стены: чуть шире самой стены. */
    cap = (x0: number, x1: number, pts: ZY) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a: P3 = [(x0 + x1) / 2, pts[i][1], pts[i][0]],
          b: P3 = [(x0 + x1) / 2, pts[i + 1][1], pts[i + 1][0]];
        k.bar(cut, a, b, x1 - x0 + 0.02, 0.022);
      }
    },
    /** Грань стены в плоскости X лицом к s. */
    faceX = (mat: Mat, x: number, s: 1 | -1, pts: ZY) => k.slabX(x, x, pts, s < 0 ? mat : null, s > 0 ? mat : null, null),
    /** Панели, плинтус и рейка вдоль стены: from…to по z (стена X) или по x (стена Z). */
    panels = (axis: 'x' | 'z', at: number, s: 1 | -1, from: number, to: number, h: number, mat: Mat = dado) => {
      const w = to - from,
        n = Math.max(1, Math.round(w / 0.56)),
        b = (mt: Mat, u0: number, u1: number, y0: number, y1: number, d: number) => {
          const p0 = Math.min(at, at + s * d),
            p1 = Math.max(at, at + s * d);
          axis === 'x' ? k.box(mt, p0, y0, u0, p1, y1, u1) : k.box(mt, u0, y0, p0, u1, y1, p1);
        };
      b(mat, from, to, 0, h, 0.004);
      b(cut, from, to, 0, 0.11, 0.022);
      b(cut, from, to, 0.11, 0.125, 0.014);
      b(mat, from, to, 0.125, 0.19, 0.016);
      b(mat, from, to, h - 0.09, h - 0.03, 0.016);
      b(cut, from, to, h - 0.03, h, 0.034);
      for (let i = 0; i <= n; i++) {
        const c = from + (w * i) / n;
        b(mat, Math.max(from, c - 0.035), Math.min(to, c + 0.035), 0.19, h - 0.09, 0.016);
      }
      // филёнка внутри рамы
      for (let i = 0; i < n; i++) b(mat, from + (w * i) / n + 0.075, from + (w * (i + 1)) / n - 0.075, 0.23, h - 0.13, 0.012);
    };
  floors(k, m.tint('plaster', 0xcfc3ad));
  // ───── левая щипцовая стена ─────
  const front = 2.5,
    outer: ZY = [[S.z0 - T, -0.35], [S.z1, -0.35], [S.z1, front], [G.z2, G.y2], [S.z0 - T, G.y1 - 0.06]];
  faceX(m.tint('plaster', 0xc9bda6), S.x0 - T, -1, outer);
  k.box('stone', S.x0 - T, 0, S.z1 - 0.004, S.x0, front, S.z1, '-z-y'); // торец
  faceX('wallpaper', S.x0, 1, [[S.z0, 0.9], [S.z1, 0.9], [S.z1, front], [G.z2, G.y2], [S.z0, G.y1]]);
  panels('x', S.x0, 1, S.z0, S.z1, 0.9);
  cap(S.x0 - T, S.x0, [[S.z1, 0], [S.z1, front], [G.z2, G.y2]]);
  // карниз под обрезом обоев
  k.bar(cut, [S.x0 + 0.012, front - 0.05, S.z1], [S.x0 + 0.012, G.y2 - 0.05, G.z2], 0.024, 0.04);
  // дымоход соседа на наружной стене: кирпичный выступ
  k.box(m.tint('brick', 0x8a5f50), S.x0 - T - 0.16, -0.35, -0.55, S.x0 - T, 3.02, 0.05, '+x-y');
  k.box('stone', S.x0 - T - 0.19, 3.02, -0.58, S.x0 - T + 0.02, 3.08, 0.08);
  // ───── задняя стена ателье: парапет, простенки ─────
  k.box('stone', S.x0 - T, -0.35, S.z0 - T, L.x1 + 0.1, 0.9, S.z0 - 0.004, '-y+z');
  k.box(dado, S.x0, 0, S.z0 - 0.004, S.x1, 0.9, S.z0, '-y-z');
  panels('z', S.z0, 1, S.x0, S.x1, 0.9);
  k.box('oak', G.x0 - 0.05, 0.9, S.z0 - T - 0.04, G.x1 + 0.05, 0.93, S.z0 + 0.07); // подоконник
  for (const [a, b] of [[S.x0 - T, G.x0], [G.x1, S.x1 + 0.1]]) {
    k.box('stone', a, 0.9, S.z0 - T, b, G.y1, S.z0 - 0.01, '+z');
    k.box('wallpaper', Math.max(a, S.x0), 0.9, S.z0 - 0.01, Math.min(b, S.x1), G.y1, S.z0, '-z');
  }
  // глухие части ската
  k.at(0, G.y1, G.z1, 0, 1, -SLOPE);
  for (const [a, b] of [[S.x0 - T - 0.03, G.x0], [G.x1, S.x1 + 0.12]]) {
    k.box('plaster', a, -0.02, -0.02, b, 0, RUN, '+y');
    k.box(cut, a, 0, -0.14, b, 0.07, RUN, '-y');
    k.box('zinc', a - 0.01, 0.07, -0.2, b + 0.01, 0.085, RUN + 0.02, '-y');
    for (let x = a + 0.02; x < b; x += 0.36) k.box('zinc', x, 0.085, -0.2, x + 0.02, 0.115, RUN, '-y');
  }
  k.at();
  // конёк с обрезанным южным скатом: стропила кончаются ровным спилом
  k.box('walnut', S.x0 - T, G.y2 - 0.1, G.z2 - 0.02, S.x1 + 0.1, G.y2 + 0.04, G.z2 + 0.07);
  k.box('zinc', S.x0 - T - 0.04, G.y2 + 0.06, G.z2 - 0.06, S.x1 + 0.14, G.y2 + 0.085, G.z2 + 0.1);
  k.rod('zinc', [S.x0 - T - 0.04, G.y2 + 0.09, G.z2 + 0.02], [S.x1 + 0.14, G.y2 + 0.09, G.z2 + 0.02], 0.035, 0.035, 8);
  const south = Math.atan2(G.y2 - front, S.z1 - G.z2);
  k.at(0, G.y2, G.z2 + 0.04, 0, 1, south);
  for (let i = 0; i <= 10; i++) {
    const x = S.x0 - T + 0.04 + (i * (S.x1 + 0.1 - S.x0 + T - 0.08)) / 10;
    k.box('walnut', x - 0.03, -0.06, 0, x + 0.03, 0.04, 0.3);
  }
  k.box('oak', S.x0 - T, 0.04, 0, S.x1 + 0.1, 0.055, 0.22);
  k.box('zinc', S.x0 - T - 0.04, 0.055, 0, S.x1 + 0.14, 0.066, 0.17);
  k.at();
  // ───── перегородка ателье — тёмная комната ─────
  const D = DOORS.lab,
    pf = 2.3,
    part: ZY = [[S.z0, 0], [D.z0, 0], [D.z0, pf], [G.z2, G.y2 - 0.04], [S.z0, G.y1]],
    stub = (z0: number, z1: number, h0: number, h1: number): ZY => [[z0, 0], [z1, 0], [z1, h1], [z0, h0]];
  faceX('wallpaper', S.x1, -1, part);
  faceX('wallDark', L.x0, 1, part);
  panels('x', S.x1, -1, S.z0, D.z0 - 0.06, 0.9);
  cap(S.x1, L.x0, [[D.z0, 0], [D.z0, pf], [G.z2, G.y2 - 0.04]]);
  const p2 = stub(D.z1, S.z1, 1.25, 0.95);
  faceX('wallpaper', S.x1, -1, p2);
  faceX('wallDark', L.x0, 1, p2);
  panels('x', S.x1, -1, D.z1 + 0.06, S.z1, 0.9);
  cap(S.x1, L.x0, [[S.z1, 0], [S.z1, 0.95], [D.z1, 1.25]]);
  doorway(k, S.x1, L.x0, D);
  // ───── тёмная комната ─────
  const h = L.h;
  k.box('stone', L.x0, 0.9, S.z0 - T, L.x1 + 0.1, h, S.z0 - 0.01, '-y+z');
  k.box('wallDark', L.x0, 0, S.z0 - 0.01, L.x1, h, S.z0, '-z-y');
  k.box(cut, L.x0 - 0.02, h, S.z0 - T - 0.01, L.x1 + 0.11, h + 0.022, S.z0 + 0.01);
  panels('z', S.z0, 1, L.x0, L.x1, 0.9, m.tint('wallDark', 0x3a2f29));
  const E = DOORS.balcony,
    right: ZY = [[S.z0, 0], [E.z0, 0], [E.z0, 2.28], [S.z0, h]],
    low = stub(E.z1, S.z1, 1.25, 0.95);
  for (const w of [right, low]) {
    faceX('wallDark', L.x1, -1, w);
    faceX('stone', L.x1 + 0.1, 1, w);
  }
  panels('x', L.x1, -1, S.z0, E.z0 - 0.06, 0.9, m.tint('wallDark', 0x3a2f29));
  panels('x', L.x1, -1, E.z1 + 0.06, S.z1, 0.9, m.tint('wallDark', 0x3a2f29));
  panels('x', L.x0, 1, S.z0, D.z0 - 0.06, 0.9, m.tint('wallDark', 0x3a2f29));
  panels('x', L.x0, 1, D.z1 + 0.06, S.z1, 0.9, m.tint('wallDark', 0x3a2f29));
  cap(L.x1, L.x1 + 0.1, [[E.z0, 0], [E.z0, 2.28], [S.z0, h]]);
  cap(L.x1, L.x1 + 0.1, [[S.z1, 0], [S.z1, 0.95], [E.z1, 1.25]]);
  doorway(k, L.x1, L.x1 + 0.1, E);
  // рустовка и цоколь на балконной стороне
  const joint = m.tint('stone', 0xa1957f);
  for (const y of [0.34, 0.7, 1.06, 1.42, 1.78, 2.14]) k.box(joint, L.x1 + 0.1, y, S.z0, L.x1 + 0.103, y + 0.008, E.z0 - 0.06, '-x');
  k.box('stone', L.x1 + 0.1, 0, S.z0, L.x1 + 0.13, 0.2, E.z0 - 0.06, '-x-y');
  k.box('stone', L.x1 + 0.1, 0, E.z1 + 0.06, L.x1 + 0.13, 0.2, S.z1, '-x-y');
  // свинцовая водосточная труба с балкона
  k.rod('zinc', [L.x1 + 0.17, 0, -0.86], [L.x1 + 0.17, 2.3, -0.86], 0.035, 0.035, 10);
  for (const y of [0.25, 1.1, 1.95]) k.rod('zinc', [L.x1 + 0.17, y, -0.86], [L.x1 + 0.17, y + 0.04, -0.86], 0.042, 0.042, 10);
  // остеклённая дверь на балкон, открыта к стене
  k.at(L.x1 + 0.125, 0, E.z0 - 0.02, Math.PI / 2 + 0.05);
  door(k, 0.78, E.h - 0.04);
  k.at();
  pipes(k);
  k.done('shell');
}
/** Полы в разрезе: доски, балки, потолок этажа ниже, ореховая подставка. */
function floors(k: Kit, plaster: Mat) {
  const z = S.z1,
    y1 = -0.215;
  k.quad('parquet', [S.x0, 0, z], [S.x1 + 0.05, 0, z], [S.x1 + 0.05, 0, S.z0], [S.x0, 0, S.z0], { u0: 0 });
  k.quad('tileFloor', [L.x0 - 0.05, 0, z], [L.x1 + 0.05, 0, z], [L.x1 + 0.05, 0, S.z0], [L.x0 - 0.05, 0, S.z0]);
  k.quad('zinc', [L.x1 + 0.05, 0, z], [B.x1 + 0.06, 0, z], [B.x1 + 0.06, 0, B.z0 - 0.06], [L.x1 + 0.05, 0, B.z0 - 0.06]);
  // торец пола: паркет, чёрный пол, балки, штукатурка
  const a = S.x0 - T,
    b = B.x1 + 0.06;
  k.box('oak', a, -0.024, z - 0.03, S.x1 + 0.05, -0.001, z + 0.012);
  k.box('brick', L.x0 - 0.05, -0.024, z - 0.03, L.x1 + 0.05, -0.001, z + 0.012);
  k.box('zinc', L.x1 + 0.05, -0.04, z - 0.03, b, -0.001, z + 0.03);
  k.box('walnut', a, -0.05, z - 0.03, b, -0.024, z + 0.004);
  k.box('woolBlack', a, y1, z - 0.14, b, -0.05, z - 0.12, '-y+y-z');
  k.box(plaster, a, y1, z - 0.14, b, y1 + 0.022, z + 0.004);
  const n = 27;
  for (let i = 0; i <= n; i++) {
    const x = a + 0.05 + ((b - a - 0.1) * i) / n;
    k.box('walnut', x - 0.045, y1 + 0.022, z - 0.13, x + 0.045, -0.05, z, '-y+y-z');
  }
  // боковой торец балкона: каменный карниз с модульонами
  k.box('stone', b - 0.02, -0.12, B.z0 - 0.06, b + 0.03, -0.004, z + 0.004);
  k.box('stone', b - 0.02, y1, B.z0 - 0.06, b, -0.12, z + 0.004);
  for (let i = 0; i < 9; i++) k.box('stone', b, -0.2, B.z0 + 0.02 + i * 0.37, b + 0.022, -0.12, B.z0 + 0.12 + i * 0.37);
  // подставка: профиль с фаской
  const p0 = BASE,
    zb = 0.6;
  const e = 0.03;
  k.box('walnut', p0.x0, TABLE_Y, zb, p0.x1, y1 - e, p0.z1);
  k.quad('walnut', [p0.x0, y1 - e, p0.z1], [p0.x1, y1 - e, p0.z1], [p0.x1 - e, y1 - 0.002, p0.z1 - e], [p0.x0 + e, y1 - 0.002, p0.z1 - e]);
  k.quad('walnut', [p0.x1, y1 - e, p0.z1], [p0.x1, y1 - e, zb], [p0.x1 - e, y1 - 0.002, zb], [p0.x1 - e, y1 - 0.002, p0.z1 - e]);
  k.quad('walnut', [p0.x0, y1 - e, zb], [p0.x0, y1 - e, p0.z1], [p0.x0 + e, y1 - 0.002, p0.z1 - e], [p0.x0 + e, y1 - 0.002, zb]);
  k.quad('walnut', [p0.x0 + e, y1 - 0.002, p0.z1 - e], [p0.x1 - e, y1 - 0.002, p0.z1 - e], [p0.x1 - e, y1 - 0.002, zb], [p0.x0 + e, y1 - 0.002, zb]);
  k.box('brassOld', p0.x0 + 0.04, TABLE_Y + 0.045, p0.z1, p0.x1 - 0.04, TABLE_Y + 0.051, p0.z1 + 0.003, '-z');
}
/** Дверная коробка в разрезанной стене: стойки, перемычка, порог. */
function doorway(k: Kit, x0: number, x1: number, d: { z0: number; z1: number; h: number }) {
  const o = 0.03;
  for (const [a, b] of [[d.z0 - 0.07, d.z0 + 0.012], [d.z1 - 0.012, d.z1 + 0.07]]) {
    k.box('walnutDark', x0 - o, 0, a, x1 + o, d.h + 0.02, b);
    k.box('walnutDark', x0 - o - 0.012, 0, a - 0.008, x1 + o + 0.012, 0.16, b + 0.008);
  }
  k.box('walnutDark', x0 - o - 0.01, d.h + 0.02, d.z0 - 0.09, x1 + o + 0.01, d.h + 0.1, d.z1 + 0.09);
  k.box('walnutDark', x0 - o - 0.03, d.h + 0.1, d.z0 - 0.11, x1 + o + 0.03, d.h + 0.118, d.z1 + 0.11);
  k.box('oak', x0 - 0.02, 0, d.z0 + 0.012, x1 + 0.02, 0.014, d.z1 - 0.012);
}
/** Створка: низ глухой, верх стеклянный. Местные оси: от петли вдоль +X. */
function door(k: Kit, w: number, h: number) {
  const g: Mat = 'paintGreen';
  k.box(g, 0, 0.02, 0, 0.08, h, 0.036);
  k.box(g, w - 0.08, 0.02, 0, w, h, 0.036);
  for (const [a, b] of [[0.02, 0.2], [0.78, 0.86], [1.4, 1.43], [h - 0.09, h]]) k.box(g, 0.08, a, 0.002, w - 0.08, b, 0.034);
  k.box(g, 0.08, 0.2, 0.01, w - 0.08, 0.78, 0.026);
  k.box(g, 0.13, 0.25, 0.006, w - 0.13, 0.73, 0.03);
  k.box('glass', 0.08, 0.86, 0.016, w - 0.08, h - 0.09, 0.02);
  k.rod('brassOld', [w - 0.04, 1.0, -0.05], [w - 0.04, 1.0, 0.086], 0.008, 0.008, 8);
  for (const z of [-0.05, 0.086]) k.rod('brassOld', [w - 0.04, 1.0, z], [w - 0.13, 1.0, z], 0.009, 0.006, 8);
}
/** Трубы: вода к раковине, газ вдоль плинтуса, слив. */
function pipes(k: Kit) {
  const x = L.x0 + 0.03;
  k.rod('copper', [x, 0.13, -1.45], [x, 0.13, -0.05], 0.011, 0.011, 8);
  k.rod('copper', [x, 0.13, -0.05], [x, 1.06, -0.05], 0.011, 0.011, 8);
  k.rod('zinc', [L.x0 + 0.3, 0, 0], [L.x0 + 0.3, 0.52, 0], 0.024, 0.024, 10);
  k.rod('zinc', [L.x0 + 0.3, 0, 0], [L.x0 + 0.3, 0.02, 0], 0.045, 0.04, 12);
  for (const z of [-1.1, -0.5]) k.box('brassOld', L.x0, 0.115, z, L.x0 + 0.045, 0.145, z + 0.015);
  for (const y of [0.45, 0.85]) k.box('brassOld', L.x0, y, -0.065, L.x0 + 0.045, y + 0.012, -0.035);
}
