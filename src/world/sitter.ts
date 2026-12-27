// Условная модель для проверки света и снимка. Уходит, как только появляется набор people.
import * as THREE from 'three';
import type { Ctx, MatName } from '../core/types';
export function createSitter(ctx: Ctx) {
  if (ctx.assets.has('clemence')) return;
  const at = (g: THREE.BufferGeometry, m: MatName, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(g, ctx.mats.get(m));
    o.position.set(x, y, z);
    ctx.live.add(o);
  };
  at(new THREE.SphereGeometry(0.11, 32, 24).scale(1, 1.25, 0.9), 'skinPale', -3.12, 1.3, -0.3);
  at(new THREE.SphereGeometry(0.022, 16, 12), 'skinPale', -3.005, 1.29, -0.3);
  for (const s of [-1, 1]) at(new THREE.SphereGeometry(0.013, 12, 8), 'eyeDark', -3.02, 1.33, -0.3 + s * 0.04);
  at(new THREE.SphereGeometry(0.125, 24, 16).scale(1, 1.2, 1), 'hairDark', -3.16, 1.34, -0.3);
  at(new THREE.CylinderGeometry(0.1, 0.42, 1.1, 32), 'silkRed', -3.15, 0.6, -0.3);
}
