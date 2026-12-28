// Модель дальнего плана вливается в город: её вершины берут цвет материала и рисуются тем же вызовом.
import * as THREE from 'three';
import type { Ctx } from '../types';
import type { City } from './city-kit';
import { KIND } from './city-mat';
export function absorb(ctx: Ctx, k: City, name: string, seed = 0, clip = true) {
  const o = ctx.assets.model(name),
    c = new THREE.Color();
  o.updateMatrixWorld(true);
  o.traverse(q => {
    const m = q as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld),
      a = m.material as THREE.MeshStandardMaterial,
      s = clip ? -1 : 1;
    c.copy(a.color).multiplyScalar(1 / ((a.userData.gain as number) ?? 1));
    if (a.name === 'glowWindow') {
      // высота окна 0..1 для пассажиров
      g.computeBoundingBox();
      const b = g.boundingBox!,
        p = g.attributes.position,
        uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) uv[i * 2 + 1] = (p.getY(i) - b.min.y) / Math.max(0.01, b.max.y - b.min.y);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      k.paint(0xffffff, KIND.car, 2.1, seed);
    } else if (a.emissive && a.emissive.getHex()) k.paint([a.emissive.r, a.emissive.g, a.emissive.b], KIND.glow, s * 2.4);
    else k.paint([c.r, c.g, c.b], KIND.plain, s, seed);
    k.geo(k.m, g);
  });
}
