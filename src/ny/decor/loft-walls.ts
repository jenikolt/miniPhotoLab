// Стены лофта: снимки соседей тремя группами над выставкой, доска объявлений, график, афиша, вывеска стойки. Полоса y 1.4…1.9 над шкафом пустая: там снимки игрока.
import * as THREE from 'three';
import { rng } from '../../core/anim';
import type { RollId } from '../photo/types';
import { AT, LOFT } from '../layout';
import { type At, type Cell, type Kit } from './kit';
import { GROUPS, NOTES, PAGES, strip } from './loft-pages';
import type { Prints } from './loft-prints';
const Z = LOFT.z0 + 0.008,
  /** Чуть загнутый угол и отставший край. */
  curl = (a: number) => (u: number, v: number) => a * Math.max(0, u + v - 1.35) ** 2 + a * 0.25 * Math.max(0, 0.3 - u) ** 2;
type Hung = [x: number, y: number, long: number, tall: boolean, roll: RollId, n: number, hard: number, rz?: number];
/** Середина, длинная сторона в метрах, стоячий ли, плёнка, номер, жёсткость. Смонтированы без полей, как у молодых. */
const WALL: Hung[] = [
  // «Ночная смена»
  [-2.09, 2.36, 0.4, false, 'club', 0, 0.9], [-1.76, 2.41, 0.3, true, 'club', 1, 0.7], [-2.16, 2.14, 0.2, false, 'club', 2, 0.5, 1], [-1.92, 2.135, 0.21, false, 'club', 3, 0.8], [-1.73, 2.16, 0.17, false, 'city', 5, 0.6, -2],
  // «Улица и порт»
  [-1.27, 2.33, 0.48, false, 'street', 0, 0.6], [-0.91, 2.36, 0.33, true, 'street', 1, 0.7], [-1.42, 2.09, 0.19, false, 'street', 2, 0.4, -1], [-1.19, 2.09, 0.2, false, 'street', 3, 0.8], [-0.95, 2.1, 0.21, false, 'street', 4, 0.5, 1],
  // «Наш квартал»
  [-0.42, 2.38, 0.34, true, 'city', 0, 0.8], [-0.12, 2.42, 0.36, false, 'city', 1, 0.5], [0.235, 2.38, 0.3, false, 'city', 2, 0.9], [-0.42, 2.1, 0.19, false, 'city', 3, 0.6, 2], [-0.18, 2.17, 0.21, false, 'city', 4, 0.6], [0.045, 2.14, 0.26, false, 'street', 5, 0.7], [0.29, 2.14, 0.2, false, 'club', 4, 0.8, -1],
];
export function createWalls(k: Kit, prints: Prints) {
  /** Отпечаток на картоне: тёмный торец отделяет его от стены. */
  const print = (long: number, tall: boolean, c: Cell, at: At, ry = 0, rz = 0, o: { rx?: number; board?: number } = {}) => {
    const w = tall ? long / 1.5 : long,
      h = tall ? long : long / 1.5,
      g = new THREE.Group();
    k.put(k.box(w, h, 0.006, o.board ?? 0xcfc6b2), { at: [0, 0, 0.003] }, g);
    k.put(k.leaf(w - 0.004, h - 0.004, c, 0.35), { at: [0, 0, 0.0072] }, g);
    return k.put(g, { at, ry, rz, rx: o.rx });
  };
  WALL.forEach(([x, y, long, tall, roll, n, hard, rz], i) => print(long, tall, prints.cell(roll, n, tall, long > 0.28 ? 300 : 190, hard), [x, y, Z + (i % 3) * 0.002], 0, rz));
  GROUPS.forEach((s, i) => k.put(k.leaf(0.21, 0.034, k.cell('group' + i, 210, 34, strip(s))), { at: [[-1.95, -1.19, -0.06][i], [1.985, 1.98, 1.985][i], Z + 0.006], rz: [1, -1, 1.5][i] }));
  const page = (id: string, at: At, ry = 0, rz = 0, bend = 0) => {
    const p = PAGES[id] ?? NOTES[id];
    return k.put(k.leaf(p.w, p.h, k.cell(id, 0, 0, () => {}), 0, bend ? curl(bend) : undefined), { at, ry, rz });
  };
  // ── левая стена: часы и афиша бала над дверью
  const X = LOFT.x0 + 0.008;
  page('ball', [X, 2.56, -0.56], 90, 1.2, 0.03);
  // ── перегородка: пробковая доска
  const board = new THREE.Group(),
    c = k.cell('cork', 128, 96, (g, w, h) => {
      g.fillStyle = '#a9804f';
      g.fillRect(-4, -4, w + 8, h + 8);
      const R = rng(7);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = i % 2 ? 'rgba(70,42,20,.35)' : 'rgba(230,190,130,.35)';
        g.fillRect(R() * w, R() * h, 1.6, 1.6);
      }
    });
  k.put(k.leaf(1.04, 0.74, c), { at: [0, 0, 0.012] }, board);
  for (const s of [-1, 1]) {
    k.put(k.box(1.1, 0.035, 0.024, 0x8a6238, 0.2), { at: [0, s * 0.377, 0.012] }, board);
    k.put(k.box(0.035, 0.79, 0.024, 0x8a6238, 0.2), { at: [s * 0.532, 0, 0.012] }, board);
  }
  const on = (id: string, x: number, y: number, rz: number, z = 0) => {
    const p = NOTES[id];
    k.put(k.leaf(p.w, p.h, k.cell(id, 0, 0, () => {}), 0, curl(0.06)), { at: [x, y, 0.0145 + z], rz }, board);
  };
  on('room', -0.4, 0.26, 2);
  on('hunt', -0.16, 0.24, -3);
  on('fare', 0.38, 0.27, 3);
  on('key', 0.12, 0.28, -2);
  on('sell', -0.38, 0.06, -2);
  on('model', 0.42, 0.08, -4);
  on('cat', 0.19, 0.12, 2, 0.002);
  const pic = (x: number, y: number, long: number, tall: boolean, roll: RollId, n: number, rz: number) =>
    k.put(k.leaf(tall ? long / 1.5 : long, tall ? long : long / 1.5, prints.cell(roll, n, tall, 190, 0.6), 0.35, curl(0.05)), { at: [x, y, 0.0145], rz }, board);
  pic(-0.33, -0.17, 0.2, false, 'city', 6, 3);
  pic(-0.07, -0.13, 0.24, true, 'city', 7, -2);
  pic(0.15, -0.19, 0.2, false, 'city', 8, 2);
  pic(0.38, -0.17, 0.2, false, 'club', 5, -3);
  k.put(board, { at: [LOFT.x1 - 0.006, 1.58, -1.42], ry: -90 });
  // ── лицо стойки: вывеска и график дежурств
  const F = AT.counter[0] + 0.3;
  k.put(k.box(PAGES.price.w + 0.02, PAGES.price.h + 0.02, 0.014, 0x1c352f, 0.4), { at: [F + 0.018, 0.68, AT.counter[2] + 0.24], ry: 90, rz: -0.8 });
  page('price', [F + 0.027, 0.68, AT.counter[2] + 0.24], 90, -0.8);
  page('duty', [F + 0.022, 0.66, AT.counter[2] - 0.36], 90, 1.2);
}
