// Серая коробка ведущего: габариты из layout.ts. Архитектор заменяет целиком.
import * as THREE from 'three';
import type { Ctx, MatName, Part } from '../core/types';
import { AT, BACKDROP, BALCONY, GLASS, LAB, LAB_TABLE, LENS, STUDIO } from '../core/layout';
export function createWorld(ctx: Ctx): Part {
  const box = (m: MatName, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), ctx.mats.get(m));
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    o.castShadow = o.receiveShadow = true;
    ctx.fixed.add(o);
    return o;
  };
  const S = STUDIO, L = LAB, B = BALCONY, G = GLASS;
  box('parquet', S.x0, S.x1, -0.1, 0, S.z0, S.z1);
  box('tileFloor', L.x0, L.x1, -0.1, 0, L.z0, L.z1);
  box('zinc', B.x0, B.x1, -0.1, 0, B.z0, B.z1);
  box('wallpaper', S.x0 - 0.1, S.x0, 0, S.h, S.z0, S.z1);
  box('wallpaper', S.x0, S.x1, 0, G.y0, S.z0 - 0.1, S.z0);
  box('glowSky', G.x0, G.x1, G.y0, G.y1, S.z0 - 0.06, S.z0 - 0.04);
  box('wallDark', 1.0, 1.1, 0, L.h, L.z0, 0.55);
  box('wallDark', L.x0, L.x1, 0, L.h, L.z0 - 0.1, L.z0);
  box('stone', 3.4, 3.5, 0, L.h, L.z0, 0.3);
  box('canvasBackdrop', BACKDROP.x - 0.02, BACKDROP.x, 0, BACKDROP.h, BACKDROP.z - BACKDROP.w / 2, BACKDROP.z + BACKDROP.w / 2);
  box('walnut', LAB_TABLE.x0, LAB_TABLE.x1, 0, LAB_TABLE.y, LAB_TABLE.z0, LAB_TABLE.z1);
  for (const t of ['dev', 'water', 'fix', 'gold'] as const) box('porcelain', AT[t][0] - 0.1, AT[t][0] + 0.1, AT[t][1], AT[t][1] + 0.012, AT[t][2] - 0.13, AT[t][2] + 0.13);
  box('glowRuby', AT.lamp[0] - 0.1, AT.lamp[0] + 0.1, AT.lamp[1] - 0.13, AT.lamp[1] + 0.13, AT.lamp[2], AT.lamp[2] + 0.02);
  box('oak', 3.6, 5.1, 0, 0.88, 0.12, 0.58);
  box('walnut', -2.75, -1.05, 0, 0.76, 1.2, 1.9);
  box('walnut', 0.05, 0.75, 0, 0.78, -1.45, -0.95);
  box('mahogany', LENS[0] + 0.05, -0.2, 1.05, 1.35, -0.45, -0.15);
  // условная модель: проверка света и чувствительности к цвету
  const at = (g: THREE.BufferGeometry, m: MatName, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(g, ctx.mats.get(m));
    o.position.set(x, y, z);
    ctx.live.add(o);
    return o;
  };
  at(new THREE.SphereGeometry(0.11, 32, 24).scale(1, 1.25, 0.9), 'skinPale', -3.12, 1.3, -0.3);
  at(new THREE.SphereGeometry(0.022, 16, 12), 'skinPale', -3.005, 1.29, -0.3);
  for (const s of [-1, 1]) at(new THREE.SphereGeometry(0.013, 12, 8), 'eyeDark', -3.02, 1.33, -0.3 + s * 0.04);
  at(new THREE.SphereGeometry(0.125, 24, 16).scale(1, 1.2, 1), 'hairDark', -3.16, 1.34, -0.3);
  at(new THREE.CylinderGeometry(0.1, 0.42, 1.1, 32), 'silkRed', -3.15, 0.6, -0.3);
  at(new THREE.BoxGeometry(0.3, 0.4, 0.3), 'cottonWhite', -2.95, 0.2, -0.75);
  return {};
}
