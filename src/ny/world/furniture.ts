// Крупные вещи дома и лаборатории из наборов room и lab. Приборы, которые двигает аниматор, и мелочи декораторов ставят они сами.
import * as THREE from 'three';
import type { Ctx, MatName, V3 } from '../types';
import { AT, BENCH as B, ENTRY, LAB as L, SINK, WINDOW as W } from '../layout';
import { Kit } from './kit';
interface Put {
  /** Габарит серой коробки, пока модели нет. */ box: [w: number, h: number, d: number];
  at: V3;
  ry?: number;
  mat?: MatName;
  live?: boolean;
}
const H = Math.PI / 2;
export const PLACES: Record<string, Put | Put[]> = {
  // лофт
  window_steel: { box: [0, 0, 0], at: [(W.x0 + W.x1) / 2, W.y0, W.z - 0.05] },
  table_big: { box: [2, 0.76, 0.95], at: AT.table, mat: 'maple' },
  counter: { box: [0.6, 1.05, 1.3], at: AT.counter, mat: 'enamelGreen' },
  cabinet_flat: { box: [1.5, 0.8, 0.5], at: AT.cabinet, mat: 'oak' },
  column: { box: [0.24, 3.3, 0.24], at: AT.column, mat: 'castIron' },
  radiator: { box: [0.9, 0.7, 0.2], at: AT.radiator, mat: 'castIron' },
  radio: { box: [0.36, 0.24, 0.2], at: AT.radio, ry: -0.12, mat: 'bakelite' },
  fire_door: { box: [0.9, 2.1, 0.06], at: [ENTRY.x + 0.075, 0, (ENTRY.z0 + ENTRY.z1) / 2], ry: H, mat: 'enamelGreen' },
  stool_high: { box: [0.34, 0.66, 0.34], at: [-4.57, 0, 1.15], ry: H, mat: 'steelDark' },
  water_cooler: { box: [0.32, 1.35, 0.32], at: [0.36, 0, -0.72], ry: -H, mat: 'enamelWhite' },
  phone_wall: { box: [0.2, 0.25, 0.1], at: [AT.column[0], 1.36, AT.column[2] + 0.115], mat: 'bakelite' },
  // тёмная комната
  sink_wood: { box: [1.75, 0.86, 0.73], at: [(SINK.x0 + SINK.x1) / 2, 0, (SINK.z0 + SINK.z1) / 2], mat: 'zinc' },
  faucet: { box: [0.1, 0.12, 0.2], at: [4.64, 1.06, L.z0 + 0.12], mat: 'brassOld' },
  safelight: [
    { box: [0.3, 0.26, 0.14], at: [AT.lampA[0], AT.lampA[1] - 0.125, L.z0 + 0.115], mat: 'enamelBlack' },
    { box: [0.3, 0.26, 0.14], at: [AT.lampB[0], AT.lampB[1] - 0.125, L.z0 + 0.115], mat: 'enamelBlack' },
  ],
  print_board: { box: [0.46, 0.36, 0.03], at: [AT.board[0], AT.board[1] - 0.18, L.z0 + 0.1], mat: 'enamelGrey' },
  press_mount: { box: [0.6, 1.0, 0.6], at: AT.press, ry: -H, mat: 'enamelGrey' },
  print_washer: { box: [0.5, 0.22, 0.5], at: [3.35, 0.215, -1.74], ry: 0.4, mat: 'zinc' },
  paper_safe: { box: [0.32, 0.1, 0.38], at: [1.55, 0.24, -1.76], ry: 0.1, mat: 'enamelBlack' },
  trimmer: { box: [0.36, 0.06, 0.36], at: [0.97, 0.78, -0.16], ry: H, mat: 'plywood' },
};
export function place(ctx: Ctx, name: string, q: Put) {
  let o: THREE.Object3D;
  if (ctx.assets.has(name)) o = ctx.assets.model(name);
  else {
    if (!q.box[0]) return null;
    o = new THREE.Mesh(new THREE.BoxGeometry(...q.box).translate(0, q.box[1] / 2, 0), ctx.mats.get(q.mat ?? 'linen'));
    o.castShadow = o.receiveShadow = true;
  }
  // бутыль кулера в 1948 году стеклянная, а не синий пластик
  if (name === 'water_cooler') o.traverse(m => (m as THREE.Mesh).isMesh && ((m as THREE.Mesh).material as THREE.Material).name === 'glassBlue' && ((m as THREE.Mesh).material = ctx.mats.get('glass')));
  o.name = name;
  o.position.set(...q.at);
  o.rotation.y = q.ry ?? 0;
  // стёкла дрожат от поезда, рама неподвижна
  const glass = name === 'window_steel' ? o.getObjectByName('glass') : undefined;
  if (glass) {
    ctx.live.attach(glass);
    glass.name = 'window_glass';
    glass.userData.dynamic = true;
  }
  if (q.live) {
    o.userData.dynamic = true;
    ctx.live.add(o);
  } else spread(ctx, o);
  return o;
}
/** Неподвижная модель — сразу сетками в осях места (лофт или тёмная комната): ядро склеит их со стенами, вызовов меньше. */
export function spread(ctx: Ctx, o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const cx = o.position.x > L.x0 - 0.06 ? 5 : 0,
    m4 = new THREE.Matrix4(),
    list: THREE.Mesh[] = [];
  o.traverse(q => {
    if ((q as THREE.Mesh).isMesh) list.push(q as THREE.Mesh);
  });
  for (const q of list) {
    const g = q.geometry.clone().applyMatrix4(m4.makeTranslation(-cx, 0, 0).multiply(q.matrixWorld)),
      m = new THREE.Mesh(g, q.material);
    m.position.x = cx;
    m.castShadow = q.castShadow;
    m.receiveShadow = q.receiveShadow;
    m.name = o.name;
    ctx.fixed.add(m);
  }
}
/** Стул стоит там, где сидит человек: у Нелл и у гостя места разные. */
const CHAIR = { nell: [-1.35, 0.25, 25], guest: [-1.0, 0.2, -20] } as const;
export function createFurniture(ctx: Ctx) {
  for (const [n, q] of Object.entries(PLACES)) for (const p of Array.isArray(q) ? q : [q]) place(ctx, n, p);
  for (const [x, z, ry] of [[-2.95, 0.22, 0.35], [-2.16, 0.24, -0.12]]) place(ctx, 'chair_wood', { box: [0.42, 0.46, 0.44], at: [x, 0, z], ry, mat: 'oak' });
  bench(ctx);
  const chair = place(ctx, 'chair_wood', { box: [0.42, 0.46, 0.44], at: [CHAIR.nell[0], 0, CHAIR.nell[1]], mat: 'oak', live: true })!;
  chair.traverse(m => (m.castShadow = true));
  let who = '';
  return () => {
    const w = ctx.entities.people.here('guest') ? 'guest' : 'nell';
    if (w === who) return;
    who = w;
    const [x, z, ry] = CHAIR[w];
    chair.position.set(x, 0, z);
    chair.rotation.y = (ry * Math.PI) / 180;
    ctx.shadowsDirty();
  };
}
/** Стол увеличителей: сбит из бруса, верх обит чёрным линолеумом, под ним полка. Рядом столик с резаком. */
function bench(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 21),
    m = ctx.mats,
    w = m.tint('oak', 0x6e5238),
    y = B.y;
  k.box('rubberBlack', B.x0, y - 0.006, B.z0, B.x1, y, B.z1 - 0.012);
  k.box('plywood', B.x0, y - 0.034, B.z0, B.x1, y - 0.006, B.z1 - 0.012);
  k.box(w, B.x0 - 0.01, y - 0.045, B.z1 - 0.012, B.x1 + 0.01, y + 0.003, B.z1 + 0.01);
  k.box(w, B.x0 + 0.03, y - 0.14, B.z1 - 0.07, B.x1 - 0.03, y - 0.034, B.z1 - 0.045);
  k.box(w, B.x0 + 0.03, y - 0.14, B.z0 + 0.03, B.x1 - 0.03, y - 0.034, B.z0 + 0.055);
  for (const x of [B.x0 + 0.05, 1.98, B.x1 - 0.05]) {
    for (const z of [B.z0 + 0.06, B.z1 - 0.085]) k.box(w, x - 0.035, 0, z - 0.035, x + 0.035, y - 0.034, z + 0.035);
    k.box(w, x - 0.02, 0.16, B.z0 + 0.06, x + 0.02, 0.215, B.z1 - 0.085);
    // болты
    for (const h of [0.62, 0.7]) k.rod('steel', [x, h, B.z1 - 0.05], [x, h, B.z1 - 0.04], 0.011, 0.009, 6);
  }
  k.box('plywood', B.x0 + 0.02, 0.215, B.z0 + 0.03, B.x1 - 0.02, 0.237, B.z1 - 0.06);
  // ящики и папки на полке
  const c = [0x8a2f24, 0x3c4a44, 0x8d7440, 0x2c3440];
  for (let i = 0; i < 4; i++) k.box(m.tint('cardboard', c[i]), 2.1 + i * 0.012, 0.237 + i * 0.05, -2.02, 2.42 - i * 0.008, 0.284 + i * 0.05, -1.72);
  k.box('enamelGrey', 0.95, 0.237, -2.0, 1.28, 0.5, -1.68);
  k.box('steelDark', 1.06, 0.4, -1.68, 1.17, 0.415, -1.665);
  // столик с резаком у перегородки
  const x0 = L.x0 + 0.03,
    x1 = 1.22,
    z0 = -0.5,
    z1 = 0.18;
  k.box('plywood', x0, 0.752, z0, x1, 0.78, z1);
  k.box(w, x0 + 0.03, 0.67, z0 + 0.03, x1 - 0.03, 0.752, z1 - 0.03);
  for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.05, z1 - 0.05]) k.box(w, x - 0.025, 0, z - 0.025, x + 0.025, 0.67, z + 0.025);
  k.box('plywood', x0 + 0.03, 0.22, z0 + 0.03, x1 - 0.03, 0.238, z1 - 0.03);
  k.done('bench');
}
