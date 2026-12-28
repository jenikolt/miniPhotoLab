// Вещи лофта: вешалка, велосипед под окном, кофейный угол, шкаф с камерами, стеллаж с коробками, стол Нелл, стулья для лекции.
// Места людей SPOTS, стол вокруг контактного листа и подход к двери тёмной комнаты свободны.
import * as THREE from 'three';
import { rng } from '../../core/anim';
import { AT } from '../layout';
import { type At, type Kit, type Place } from './kit';
import { label, LABELS, PAGES } from './loft-pages';
export const HOOKS = { x: -4.79, y: 1.72, z: 0.4 };
/** z крючка i (доска повёрнута к +X). */
export const hookZ = (i: number) => HOOKS.z + 0.4 - i * 0.2;
export const BIKE: Place = { at: [-3.5, 0, -1.68], rx: -5, ry: 1.5 };
export const SHELF: At = [-1.99, 0, -2.02];
export const RACK: At = [0.42, 0, 0.12];
export const LECTURE: [x: number, z: number, ry: number][] = [[-0.72, 1.12, 174], [-0.18, 1.16, 186], [-0.76, 1.78, 171], [-0.2, 1.84, 200]];
const TINTS = [0xa5342a, 0x2f5a7a, 0xd8a83e, 0x4c6b55, 0x2c2e35, 0xc9b48c, 0x7a3f55, 0xbf6a35];
/** Мелкое стекло красим глухим: линзы, лампа вспышки, пепельница. Прозрачной остаётся банка. */
export const LENSES = { glassBlue: 0x1d2f4d, glassFrost: 0xe8ecea, glassAmber: 0x6a3a14, glassGreen: 0x3f6a50 };
export function createProps(k: Kit) {
  const M = (name: string, at: At, ry = 0, o: Omit<Place, 'at' | 'ry'> & { tint?: Record<string, number> } = {}) => k.model(name, { at, ry, ...o }, k.root, { tint: { ...LENSES, ...o.tint } }),
    page = (id: string, at: At, p: Place = {}) => k.put(k.leaf(PAGES[id].w, PAGES[id].h, k.cell(id, 0, 0, () => {})), { ...p, at }),
    has = (n: string) => k.ctx.assets.has(n);
  let nBox = 0;
  /** Коробка с отпечатками: своя краска и ярлык на торце. */
  const box = (at: At, ry: number, to: THREE.Object3D = k.root, tag = true) => {
    const i = nBox++,
      g = k.model('na_printbox', {}, null, { tint: { enamelRed: TINTS[(i * 5) % TINTS.length] } });
    if (tag) k.put(k.leaf(0.14, 0.024, k.cell('label' + (i % LABELS.length), 150, 26, label(LABELS[i % LABELS.length], i))), { at: [((i % 3) - 1) * 0.03, 0.0275, 0.1118] }, g);
    return k.put(g, { at, ry }, to);
  };
  // ── левая стена: вешалка, под ней краска и инструменты с последней стройки
  M('na_hooks', [HOOKS.x, HOOKS.y, HOOKS.z], 90);
  const hang = (n: string, i: number, dy = 0.03) => M(n, [HOOKS.x + 0.055, HOOKS.y + dy, hookZ(i)], 90);
  hang('na_scarf', 0, 0.02);
  hang('na_jacket', 1);
  hang('na_umbrella', 2, 0);
  hang('na_coat', 3);
  M('na_toolbox', [-4.6, 0, 0.16], 78);
  M('na_paintcan', [-4.56, 0, -0.2], 20);
  M('na_tripod', [-4.6, 0, -1.98], 20, { rz: 6, rx: -5 });
  // ── под окном: рамы и рулон картона за велосипедом, на подоконнике герань
  M('na_geranium', [-4.2, 0.962, -2.13], 20, { k: 0.85 });
  // ── кофейный угол: самодельная полка, внутри коробки
  M('na_shelf', SHELF);
  const s = (x: number, y: number, z = 0): At => [SHELF[0] + x, y, SHELF[2] + z];
  M('na_mug', s(0.265, 0.9, 0.09), -40);
  M('na_mug', s(-0.02, 0.9, 0.11), 70, { tint: { enamelGreen: 0xa5342a } });
  M('na_doughnuts', s(0.13, 0.9, -0.05), -8, { k: 0.85 });
  for (let i = 0; i < 4; i++) box(s(-0.13 + 0.012 * (i % 2), 0.62 + i * 0.046, 0.03), (i % 3) * 3 - 3);
  M('na_books', s(0.15, 0.62, 0.05), 0, { k: 0.78 });
  for (let i = 0; i < 5; i++) box(s(0.13 - 0.015 * (i % 2), 0.32 + i * 0.046, 0.03), 4 - (i % 3) * 3);
  M('na_glove', s(-0.15, 0.32, 0.05), 20, { k: 0.9 });
  M('na_crate', s(0, 0.02, 0.0), 0, { k: 0.8 });
  // ── под снимками у шкафа
  const C = AT.cabinet, top = 0.8;
  M('na_folder', [C[0] - 0.42, top, C[2] + 0.02], 8);
  M('na_folder', [C[0] - 0.4, top + 0.024, C[2] + 0.0], -5, { tint: { cardboard: 0x3e4c44 } });
  M('na_campress', [C[0] - 0.38, top + 0.048, C[2] + 0.0], 22);
  M('na_bookstack', [C[0] - 0.02, top, C[2] + 0.0], -10);
  M('na_camtlr', [C[0] + 0.17, top, C[2] + 0.14], -20);
  // справа от шкафа: сложенные стулья и папки у стены, ящик с рулонами
  if (has('chair_folded')) for (let i = 0; i < 3; i++) M('chair_folded', [0.3 + i * 0.035, 0.0, -2.07 + i * 0.075], 4 - i * 5, { rx: -7 });
  M('na_crate', [-0.0, 0, -1.93], 84, { k: 0.9 });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.CylinderGeometry(0.02 + (i % 2) * 0.006, 0.02 + (i % 2) * 0.006, 0.6 - i * 0.05, 10);
    k.put(k.solid(g, [0xe6dcc4, 0xd6c7a2, 0x6d7f86, 0xe6dcc4, 0x9a4436][i]), { at: [-0.05 + (i % 3) * 0.055, 0.36, -2.0 + (i * 0.061) % 0.16], rz: 5 - i * 3, rx: -4 + i * 2 });
  }
  // ── стеллаж у перегородки: архив кооператива
  M('na_shelf_tall', RACK, -90);
  const R = rng(48),
    r = (z: number, y: number, x = 0): At => [RACK[0] + x, y, RACK[2] + z];
  for (const [z, y, n] of [[-0.38, 0.84, 5], [-0.08, 0.84, 3], [-0.36, 1.22, 4], [0.36, 1.22, 5], [0.1, 0.46, 6], [0.4, 0.46, 4]] as const) for (let i = 0; i < n; i++) box(r(z + (R() - 0.5) * 0.02, y + i * 0.046, (R() - 0.5) * 0.02), -90 + (R() - 0.5) * 7);
  M('na_books', r(0.34, 0.84), -90);
  M('na_books', r(-0.36, 0.46), -90, { tint: { enamelRed: 0x4c6b55, woolNavy: 0x8a5a2c, flannel: 0x2f4a66 } });
  M('na_bookstack', r(0.02, 1.22), -70, { k: 0.9 });
  M('na_crate', r(-0.3, 0.08), -90, { k: 0.92 });
  M('na_crate', r(0.24, 0.08), -86, { k: 0.92 });
  M('na_folder', r(-0.2, 1.6), 84, { k: 0.7 });
  M('na_flatcap', r(0.3, 1.6), -70);
  // ── стойка: касса, тетрадь взносов, банка
  const D = AT.counter, cy = 1.05;
  if (has('register')) M('register', [D[0] - 0.02, cy, D[2] - 0.38], 90);
  page('ledger', [D[0] - 0.06, cy + 0.012, D[2] + 0.05], { rx: -90, ry: -86 });
  k.put(k.box(0.31, 0.01, 0.21, 0x3a2a24, 0.2), { at: [D[0] - 0.06, cy + 0.005, D[2] + 0.05], ry: -86 });
  M('na_jar', [D[0] + 0.17, cy, D[2] + 0.08], 90);
  k.put(k.leaf(PAGES.jar.w, PAGES.jar.h, k.cell('jar', 0, 0, () => {})), { at: [D[0] + 0.2285, cy + 0.065, D[2] + 0.08], ry: 90 });
  M('na_papercup', [D[0] - 0.12, cy, D[2] + 0.32]);
  if (has('cash_box')) M('cash_box', [D[0] + 0.05, cy, D[2] + 0.44], 98);
  // ── общий стол: слева архивные отпечатки и пепельница, справа хозяйство Нелл
  const T = AT.table, ty = 0.763;
  M('na_folder', [T[0] - 0.7, ty, T[2] - 0.22], 82, { k: 0.8 });
  box([T[0] - 0.71, ty + 0.018, T[2] - 0.2], 14);
  box([T[0] - 0.7, ty + 0.064, T[2] - 0.21], 5);
  M('na_ashtray', [T[0] - 0.54, ty, T[2] + 0.12], 30);
  M('na_mug', [T[0] - 0.78, ty, T[2] + 0.14], 130);
  M('na_cam35', [T[0] - 0.6, ty, T[2] + 0.3], 24);
  k.put(k.box(PAGES.notebook.w + 0.01, 0.008, PAGES.notebook.h + 0.01, 0x26385a, 0.2), { at: [T[0] + 0.78, ty + 0.004, T[2] - 0.2], ry: 24 });
  page('notebook', [T[0] + 0.78, ty + 0.009, T[2] - 0.2], { rx: -90, ry: 24 });
  M('na_pencils', [T[0] + 0.93, ty, T[2] - 0.02], 40, { k: 0.85 });
  M('na_sandwich', [T[0] + 0.49, ty, T[2] - 0.3], 15);
  M('na_papercup', [T[0] + 0.92, ty, T[2] + 0.32]);
  page('news', [T[0] - 0.33, ty + 0.002, T[2] - 0.27], { rx: -90, ry: 10 });
  // ── лекция: четыре стула смотрят на стену, позади проектор на ящиках
  if (has('chair_fold')) for (const [x, z, ry] of LECTURE) M('chair_fold', [x, 0, z], ry);
  M('na_beret', [LECTURE[2][0], 0.455, LECTURE[2][1]], 30);
  M('na_crate', [-1.36, 0, 1.86], 4);
  M('na_crate', [-1.35, 0.3, 1.86], -5);
  k.put(k.box(0.44, 0.018, 0.38, 0xb8925f), { at: [-1.36, 0.609, 1.87], ry: 5 });
  M('na_projector', [-1.36, 0.618, 1.9], 8);
  box([-1.0, 0, 2.02], 30);
  // доска с темой вечера прислонена к столу спереди
  {
    const g = new THREE.Group(), p = PAGES.slate;
    k.put(k.box(p.w + 0.05, p.h + 0.05, 0.018, 0x8a6238, 0.2), {}, g);
    k.put(k.leaf(p.w, p.h, k.cell('slate', 0, 0, () => {})), { at: [0, 0, 0.0105] }, g);
    k.put(g, { at: [T[0] - 0.45, 0.245, T[2] + 0.62], rx: -14, ry: 3 });
  }
}
