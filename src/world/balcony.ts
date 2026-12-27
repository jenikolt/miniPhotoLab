// Балкон: фальцевый цинк, перила, навес над теневой половиной подставки.
import type { Ctx, V3 } from '../core/types';
import { AT, BALCONY as B, LAB as L } from '../core/layout';
import { Kit, type P3 } from './kit';
import { place, spread } from './furniture';
export function createBalcony(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 21);
  // стоячие фальцы и отлив
  for (let x = 3.9; x < B.x1; x += 0.42) k.box('zinc', x, 0, B.z0, x + 0.014, 0.022, B.z1, '-y');
  k.box('zinc', L.x1 + 0.1, 0, B.z0 - 0.02, B.x1 + 0.06, 0.05, B.z0 + 0.0, '-y');
  k.box('zinc', B.x1 + 0.04, 0, B.z0 - 0.02, B.x1 + 0.06, 0.05, B.z1, '-y');
  // перила: сзади одна секция, справа две
  const span = B.z1 - B.z0 - 0.06;
  if (ctx.assets.has('railing')) {
    const add = (x: number, z: number, ry: number, len: number) => {
      const o = ctx.assets.model('railing');
      o.position.set(x, 0.02, z);
      o.rotation.y = ry;
      o.scale.x = len / 1.7;
      spread(ctx, o);
    };
    add((B.x0 + B.x1) / 2, B.z0 + 0.05, 0, 1.62);
    for (const i of [0, 1]) add(B.x1 - 0.02, B.z0 + 0.05 + span * (0.25 + 0.5 * i), Math.PI / 2, span / 2);
  } else {
    rail(k, [B.x0 + 0.04, 0, B.z0 + 0.05], [B.x1 - 0.02, 0, B.z0 + 0.05]);
    rail(k, [B.x1 - 0.02, 0, B.z0 + 0.05], [B.x1 - 0.02, 0, B.z1 - 0.01]);
  }
  k.done('balcony');
  awning(ctx);
}
/** Простая решётка, пока нет модели. */
function rail(k: Kit, a: P3, b: P3) {
  const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.11),
    at = (i: number, y: number): P3 => [a[0] + ((b[0] - a[0]) * i) / n, y, a[2] + ((b[2] - a[2]) * i) / n];
  for (const [y, w] of [[0.95, 0.04], [0.84, 0.016], [0.12, 0.02]]) k.bar('iron', at(0, y), at(n, y), w, 0.018);
  for (let i = 0; i <= n; i++) k.rod('iron', at(i, 0.02), at(i, 0.95), i % 8 ? 0.007 : 0.014, undefined, 6);
}
/** Полотняный навес: солнце светит спереди справа, поэтому полотно стоит перед правой половиной подставки, выше камеры, на кронштейне от перил. */
function awning(ctx: Ctx) {
  const at: V3 = [AT.shade[0] + 0.33, 1.74, AT.shade[2] + 0.79],
    k = new Kit(ctx, ctx.fixed, 23),
    px = B.x1 - 0.02,
    z = at[2] - 0.29,
    top = at[1] + 0.47;
  place(ctx, 'awning', { box: [1.0, 0.05, 0.6], at, mat: 'linen' });
  // стойка у перил, балка вдоль верхней кромки и подкос с завитком
  k.box('castIron', px - 0.016, 0, z - 0.016, px + 0.016, top + 0.02, z + 0.016);
  k.box('castIron', px - 0.045, 0, z - 0.045, px + 0.045, 0.012, z + 0.045);
  k.rod('castIron', [px, top + 0.02, z], [px, top + 0.07, z], 0.02, 0.004, 8);
  k.box('castIron', at[0] - 0.5, top - 0.012, z - 0.012, px, top + 0.012, z + 0.012);
  k.bar('castIron', [px, top - 0.42, z - 0.02], [at[0] - 0.16, top, z - 0.02], 0.014, 0.02);
  for (const y of [0.3, 0.86]) k.box('castIron', px - 0.02, y, z - 0.024, px + 0.024, y + 0.03, z + 0.024);
  k.done('awning');
}
/** Большая труба своего дома сразу за балконом. Возвращает место дыма. */
export function ownStack(ctx: Ctx): V3 {
  const at: V3 = [4.95, -0.42, -1.85];
  place(ctx, 'chimney_group', { box: [1.2, 1.6, 0.5], at, mat: 'brick' });
  // люкарна соседей напротив балкона
  if (ctx.assets.has('mansard_window')) place(ctx, 'mansard_window', { box: [1, 1.5, 0.6], at: [5.98, 0.0, -0.75], ry: -Math.PI / 2, s: 0.5 });
  return [at[0] + 0.2, at[1] + 1.62, at[2]];
}
