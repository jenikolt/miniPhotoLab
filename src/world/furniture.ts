// Крупная неподвижная мебель из наборов studio и lab. Устройства (аппарат, ванночки, фонарь, рамку, пресс, коробку, мольбертик) ставит аниматор.
import * as THREE from 'three';
import type { Ctx, MatName, V3 } from '../core/types';
import { Kit, type P3 } from './kit';
import { AT, BACKDROP, DOORS, LAB as L, LAB_TABLE as T, STUDIO as S } from '../core/layout';
type Size = [w: number, h: number, d: number];
interface Put {
  /** Габарит серой коробки, пока модели нет. */ box: Size;
  at: V3;
  ry?: number;
  mat?: MatName;
  live?: boolean;
  s?: number;
}
const H = Math.PI / 2;
export const PLACES: Record<string, Put | Put[]> = {
  // ателье
  posing_chair: { box: [0.48, 0.95, 0.5], at: AT.chair, ry: H, mat: 'velvetRose' },
  headrest: { box: [0.08, 1.4, 0.08], at: [AT.chair[0] - 0.4, 0, AT.chair[2]], ry: H, mat: 'castIron', live: true },
  backdrop_frame: { box: [0, 0, 0], at: [BACKDROP.x - 0.13, 0, BACKDROP.z], ry: H },
  desk: { box: [1.7, 0.76, 0.7], at: AT.desk, mat: 'walnut' },
  chair_bent: [
    { box: [0.42, 0.86, 0.46], at: [-0.8, 0, 1.55], ry: -H - 0.25, mat: 'walnutDark' },
    { box: [0.42, 0.86, 0.46], at: [0.4, 0, -1.76], mat: 'walnutDark' },
  ],
  retouch_desk: { box: [0.7, 0.8, 0.5], at: AT.retouch, ry: Math.PI, mat: 'walnut' },
  stove: { box: [0.45, 0.9, 0.45], at: AT.stove, ry: 0.35, mat: 'castIron' },
  stool: { box: [0.34, 0.48, 0.34], at: [-3.0, 0, 1.72], mat: 'oak' },
  column: { box: [0.35, 1.05, 0.35], at: [-3.35, 0, -1.85], mat: 'plaster' },
  side_table: { box: [0.5, 0.7, 0.5], at: [-1.95, 0, -1.8], mat: 'velvetRose' },
  cabinet: { box: [1.0, 1.9, 0.4], at: [-0.32, 0, -1.9], mat: 'mahogany' },
  mirror: { box: [0.5, 0.9, 0.04], at: [0.62, 1.05, S.z0 + 0.02], mat: 'brassOld' },
  coat_stand: { box: [0.3, 1.8, 0.3], at: [0.74, 0, 1.78], mat: 'walnutDark' },
  reflector: { box: [1.0, 1.6, 0.1], at: [-4.36, 0, 1.2], ry: H, mat: 'cottonWhite' },
  // тёмная комната
  lab_table: { box: [2.1, 0.88, 0.65], at: [(T.x0 + T.x1) / 2, 0, (T.z0 + T.z1) / 2], mat: 'walnutDark' },
  sink: { box: [0.45, 0.35, 0.5], at: [L.x0 + 0.315, AT.sink[1] - 0.18, AT.sink[2]], ry: H, mat: 'zinc' },
  tap_brass: { box: [0.05, 0.1, 0.1], at: [L.x0 + 0.02, 1.02, AT.sink[2]], ry: H, mat: 'brass' },
  towel_rail: { box: [0.4, 0.05, 0.08], at: [L.x0 + 0.012, 0.75, -0.72], ry: H, mat: 'brassOld' },
  shelf: [
    { box: [1.9, 0.05, 0.2], at: [2.28, 1.2, S.z0 + 0.1], mat: 'walnutDark' },
    { box: [1.9, 0.05, 0.2], at: [L.x1 - 0.1, 1.5, -1.0], ry: -H, mat: 'walnutDark' },
  ],
  lab_stool: { box: [0.34, 0.6, 0.34], at: [2.95, 0, -0.95], mat: 'walnutDark' },
  yellow_window: { box: [0.6, 0.7, 0.06], at: [2.75, 1.55, S.z0 + 0.05], mat: 'walnut', live: true },
  door_curtain: { box: [0.9, 2.05, 0.1], at: [(S.x1 + L.x0) / 2, 0, (DOORS.lab.z0 + DOORS.lab.z1) / 2], ry: H, mat: 'velvetBlack' },
  // балкон
  print_stand: { box: [1.55, 0.85, 0.45], at: AT.stand, mat: 'oak' },
};
export function place(ctx: Ctx, name: string, q: Put) {
  let o: THREE.Object3D;
  if (ctx.assets.has(name)) o = ctx.assets.model(name);
  else {
    if (!q.box[0]) return null;
    o = new THREE.Mesh(new THREE.BoxGeometry(...q.box).translate(0, q.box[1] / 2, 0), ctx.mats.get(q.mat ?? 'linen'));
    o.castShadow = o.receiveShadow = true;
  }
  o.name = name;
  o.position.set(...q.at);
  o.rotation.y = q.ry ?? 0;
  if (q.s) o.scale.setScalar(q.s);
  if (q.live) ctx.live.add(o);
  else spread(ctx, o);
  return o;
}
/** Неподвижная модель — сразу сетками в осях места (левая и правая половина макета): ядро склеит их со стенами, вызовов меньше. */
export function spread(ctx: Ctx, o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const cx = o.position.x > L.x0 - 0.02 ? 5 : 0,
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
export function createFurniture(ctx: Ctx) {
  for (const [n, q] of Object.entries(PLACES)) for (const p of Array.isArray(q) ? q : [q]) place(ctx, n, p);
  pipe(ctx);
  // стекло жёлтого окна: за рамой, светится, когда рубиновый фонарь погашен
  const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), ctx.mats.get('glowYellow'));
  w.position.set(2.75, 1.9, S.z0 + 0.012);
  ctx.fixed.add(w);
}
/** Печная труба. Своя, а не stove_pipe: у модели колено на 3.3 м, выше среза щипцовой стены. */
function pipe(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 31),
    turn = (PLACES.stove as Put).ry!,
    // патрубок печки сзади от середины
    x = AT.stove[0] - 0.08 * Math.sin(turn),
    z = AT.stove[2] - 0.08 * Math.cos(turn),
    y = 2.28,
    r = 0.052,
    R = 0.11,
    pts: P3[] = [];
  k.rod('iron', [x, 0.88, z], [x, y - R, z], r, r, 14, { caps: false });
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push([x - R + Math.cos(a) * R, y - R + Math.sin(a) * R, z]);
  }
  for (let i = 0; i < 5; i++) k.rod('iron', pts[i], pts[i + 1], r, r, 14, { caps: false });
  k.rod('iron', pts[5], [S.x0, y, z], r, r, 14, { caps: false });
  for (const h of [0.9, 1.5, y - R - 0.02]) k.rod('iron', [x, h, z], [x, h + 0.035, z], r + 0.006, r + 0.006, 14);
  k.rod('iron', [x - R - 0.03, y, z], [x - R, y, z], r + 0.006, r + 0.006, 14);
  k.rod('brassOld', [S.x0, y, z], [S.x0 + 0.014, y, z], 0.1, 0.092, 18);
  // заслонка
  k.rod('brassOld', [x + r, 1.28, z], [x + r + 0.07, 1.28, z], 0.005, 0.005, 6);
  k.rod('brassOld', [x + r + 0.07, 1.25, z], [x + r + 0.07, 1.31, z], 0.007, 0.007, 6);
  k.done('pipe');
}
