// Северное остекление: отвесная стена и скат на железных переплётах, водосток, проволоки и штанга для штор.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { GLASS as G } from '../core/layout';
import { Kit } from './kit';
import { RUN, SLOPE } from './shell';
export const BAYS = 9;
export function createGlass(ctx: Ctx) {
  const k = new Kit(ctx, ctx.fixed, 5),
    W = G.x1 - G.x0,
    f = 'glassFrame' as const,
    z = G.z1;
  // стекло: по одному листу на плоскость, швы дают переплёты
  const pane = new THREE.PlaneGeometry(W, G.y1 - G.y0),
    wall = new THREE.Mesh(pane, ctx.mats.get('glass')),
    roof = new THREE.Mesh(new THREE.PlaneGeometry(W, RUN), ctx.mats.get('glass'));
  wall.position.set((G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2, z - 0.03);
  roof.position.set((G.x0 + G.x1) / 2, (G.y1 + G.y2) / 2 + 0.03, (G.z1 + G.z2) / 2);
  roof.rotation.x = Math.PI / 2 - SLOPE;
  for (const q of [wall, roof]) {
    q.renderOrder = 2;
    q.name = 'glazing';
    ctx.fixed.add(q);
  }
  // стена
  k.box(f, G.x0, G.y0 + 0.03, z - 0.06, G.x1, G.y0 + 0.075, z - 0.005);
  k.box(f, G.x0, G.y1 - 0.05, z - 0.07, G.x1, G.y1 + 0.03, z + 0.01);
  k.box(f, G.x0, 1.62, z - 0.048, G.x1, 1.645, z - 0.014);
  for (let i = 0; i <= BAYS; i++) {
    const x = G.x0 + (W * i) / BAYS,
      big = i % 3 === 0,
      w = big ? 0.024 : 0.011;
    k.box(f, Math.max(G.x0, x - w), G.y0 + 0.03, z - (big ? 0.065 : 0.05), Math.min(G.x1, x + w), G.y1, z - (big ? 0 : 0.012));
  }
  // форточка с рычагом: вторая секция справа
  const fx = G.x0 + (W * 7) / BAYS;
  k.box('brassOld', fx + 0.22, 1.66, z - 0.012, fx + 0.235, 1.74, z + 0.012);
  k.box('brassOld', fx + 0.22, 1.725, z + 0.004, fx + 0.29, 1.738, z + 0.014);
  // скат
  k.at(0, G.y1, G.z1, 0, 1, -SLOPE);
  for (let i = 0; i <= BAYS; i++) {
    const x = G.x0 + (W * i) / BAYS,
      big = i % 3 === 0,
      w = big ? 0.026 : 0.012;
    k.box(f, Math.max(G.x0, x - w), big ? -0.04 : 0, 0, Math.min(G.x1, x + w), 0.045, RUN);
  }
  // листы внахлёст
  for (const s of [0.62, 1.22]) k.box(f, G.x0, 0.026, s - 0.008, G.x1, 0.036, s + 0.008);
  // свинцовый фартук внизу и вверху
  k.box('zinc', G.x0, 0.034, -0.16, G.x1, 0.05, 0.06);
  k.box('zinc', G.x0, 0.034, RUN - 0.07, G.x1, 0.055, RUN + 0.04);
  // проволоки под скатом
  for (const x of WIRES) k.rod('steel', [x, -0.055, 0.03], [x, -0.055, RUN - 0.04], 0.0035, 0.0035, 5);
  k.at();
  // водосток
  const gy = G.y1 - 0.06,
    gz = z - 0.24;
  k.rod('zinc', [G.x0 - 0.46, gy, gz], [1.12, gy, gz], 0.055, 0.055, 10);
  // штанга боковой шторы
  k.rod('brassOld', [G.x0 + 0.01, 2.2, ROD_Z], [G.x1 + 0.16, 2.2, ROD_Z], 0.009, 0.009, 8);
  for (const x of [G.x0 + 0.03, -2.05, G.x1 + 0.13]) k.box('brassOld', x - 0.006, 2.19, z, x + 0.006, 2.21, ROD_Z);
  k.done('glass');
}
/** Штанга боковой шторы отстоит от стекла. */
export const ROD_Z = G.z1 + 0.09;
/** Проволоки верхней шторы: по краям секций. */
export const WIRES = [G.x0 + 0.05, G.x0 + 1.5, G.x0 + 3.0, G.x1 - 0.05];
