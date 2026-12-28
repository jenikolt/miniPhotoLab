// Черновик: коробка комнат в верных размерах. Дальше ведёт архитектор.
import * as THREE from 'three';
import type { Ctx, Part } from '../types';
import { AT, BENCH, DOOR, LAB, LOFT, SINK, WINDOW } from '../layout';
export function createWorld(ctx: Ctx): Part {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    ctx.fixed.add(o);
  };
  const M = ctx.mats,
    brick = M.get('brick'),
    dark = M.get('wallDark'),
    W = WINDOW;
  box(LOFT.x0, LOFT.x1 + 0.05, -0.1, 0, -2.2, 2.2, M.get('oak'));
  box(LAB.x0 - 0.05, LAB.x1, -0.1, 0, -2.2, 2.2, M.get('slate'));
  box(LOFT.x0, W.x0, 0, LOFT.h, -2.3, -2.2, brick);
  box(W.x0, W.x1, 0, W.y0, -2.3, -2.2, brick);
  box(W.x0, W.x1, W.y1, LOFT.h, -2.3, -2.2, brick);
  box(W.x1, LOFT.x1, 0, LOFT.h, -2.3, -2.2, brick);
  box(LAB.x0, LAB.x1, 0, LAB.h, -2.3, -2.2, dark);
  box(LOFT.x0 - 0.1, LOFT.x0, 0, LOFT.h, -2.3, 0.4, brick);
  box(LAB.x1, LAB.x1 + 0.1, 0, LAB.h, -2.3, 0.4, dark);
  box(0.6, 0.7, 0, LAB.h, -2.2, DOOR.z0, dark);
  box(BENCH.x0, BENCH.x1, 0, BENCH.y, BENCH.z0, BENCH.z1, M.get('walnutDark'));
  box(SINK.x0, SINK.x1, 0, SINK.y, SINK.z0, SINK.z1, M.get('zinc'));
  box(AT.table[0] - 1, AT.table[0] + 1, 0, 0.76, AT.table[2] - 0.47, AT.table[2] + 0.47, M.get('oak'));
  box(AT.counter[0] - 0.3, AT.counter[0] + 0.3, 0, 1.05, AT.counter[2] - 0.65, AT.counter[2] + 0.65, M.get('walnut'));
  box(AT.cabinet[0] - 0.75, AT.cabinet[0] + 0.75, 0, 0.8, -2.15, -1.65, M.get('oak'));
  return {};
}
