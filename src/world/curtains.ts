// Две шторы: верхняя собирается по проволокам к коньку, боковая едет по штанге вправо. Форма считается заново, только пока меняется env.
import * as THREE from 'three';
import type { Ctx, MatName } from '../core/types';
import { GLASS as G } from '../core/layout';
import { clamp, lerp } from '../core/anim';
import { tapBox } from '../core/taps';
import { ROD_Z, WIRES } from './glass';
import { RUN, SLOPE } from './shell';
/** Полотно: сетка nu×nv, которую заполняет put(u, v). */
class Cloth {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private nor: Float32Array;
  constructor(
    private nu: number,
    private nv: number,
    mat: THREE.Material,
    size: [number, number],
  ) {
    const n = (nu + 1) * (nv + 1),
      g = new THREE.BufferGeometry(),
      uv = new Float32Array(n * 2),
      idx: number[] = [];
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    for (let j = 0, i = 0; j <= nv; j++)
      for (let u = 0; u <= nu; u++, i++) {
        uv[i * 2] = (u / nu) * size[0];
        uv[i * 2 + 1] = (j / nv) * size[1];
        if (u < nu && j < nv) idx.push(i, i + 1, i + nu + 2, i, i + nu + 2, i + nu + 1);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    // стекло кончается здесь же: границы постоянные
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((G.x0 + G.x1) / 2, 2.1, -1.6), 2.9);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(G.x0, 0.85, G.z1), new THREE.Vector3(G.x1 + 0.2, 3.35, G.z2 + 0.1));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.receiveShadow = true;
  }
  fill(put: (u: number, v: number, o: number[]) => void) {
    const { nu, nv, pos: p, nor: q } = this,
      o = [0, 0, 0],
      w = nu + 1;
    for (let j = 0, i = 0; j <= nv; j++)
      for (let u = 0; u <= nu; u++, i++) {
        put(u / nu, j / nv, o);
        p.set(o, i * 3);
      }
    for (let j = 0, i = 0; j <= nv; j++)
      for (let u = 0; u <= nu; u++, i++) {
        const a = (u < nu ? i + 1 : i) * 3,
          b = (u ? i - 1 : i) * 3,
          c = (j < nv ? i + w : i) * 3,
          d = (j ? i - w : i) * 3,
          ax = p[a] - p[b], ay = p[a + 1] - p[b + 1], az = p[a + 2] - p[b + 2],
          bx = p[c] - p[d], by = p[c + 1] - p[d + 1], bz = p[c + 2] - p[d + 2],
          x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx,
          l = Math.hypot(x, y, z) || 1;
        q[i * 3] = x / l;
        q[i * 3 + 1] = y / l;
        q[i * 3 + 2] = z / l;
      }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
/** Ткань против неба: просвечивает, поэтому немного светится сама. */
function lit(ctx: Ctx, n: MatName, color: number, glow: number, k: number) {
  const m = ctx.mats.get(n).clone() as THREE.MeshStandardMaterial;
  m.color.set(color);
  m.emissive.set(glow);
  m.emissiveIntensity = k;
  m.side = THREE.DoubleSide;
  return m;
}
export function createCurtains(ctx: Ctx) {
  const holder = (name: string) => {
      const g = new THREE.Group();
      g.name = name;
      g.userData.dynamic = true;
      ctx.live.add(g);
      return g;
    },
    roof = holder('curtain_roof'),
    side = holder('curtain_side'),
    NR = 13,
    NS = 21,
    A = new Cloth(27, NR * 8, lit(ctx, 'curtainWhite', 0xe9e0cd, 0xf3ecdc, 0.34), [4.4, 2.4]),
    B = new Cloth(NS * 8, 7, lit(ctx, 'curtainBlue', 0x93a9bd, 0xb4c8da, 0.32), [5.6, 1.2]),
    sin = Math.sin(SLOPE),
    cos = Math.cos(SLOPE);
  roof.add(A.mesh);
  side.add(B.mesh);
  // Браться можно за любое место проёма, даже когда штора собрана
  const t = tapBox(roof, [G.x1 - G.x0, 0.05, RUN], [(G.x0 + G.x1) / 2, (G.y1 + G.y2) / 2, (G.z1 + G.z2) / 2]);
  t.rotation.x = -SLOPE;
  tapBox(side, [G.x1 - G.x0, G.y1 - G.y0 - 0.04, 0.05], [(G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2, ROD_Z]);
  const fold = (fabric: number, len: number, n: number) => Math.sqrt(Math.max(0, fabric * fabric - len * len)) / (2 * n);
  const drawRoof = (k: number) => {
    const len = lerp(RUN - 0.07, 0.24, k),
      amp = Math.min(0.13, fold(RUN * 1.1, len, NR) * 1.5),
      x0 = WIRES[0] - 0.03,
      w = WIRES[3] - x0 + 0.03;
    A.fill((u, v, o) => {
      const x = x0 + w * u;
      // между проволоками полотно провисает
      let q = 0;
      for (let i = 0; i < 3; i++) if (x >= WIRES[i] && x <= WIRES[i + 1]) q = Math.sin((Math.PI * (x - WIRES[i])) / (WIRES[i + 1] - WIRES[i]));
      const s = RUN - 0.05 - len * v,
        wob = Math.sin(x * 2.3 + v * 9) * 0.5 + Math.sin(x * 5.1 - v * 17) * 0.3,
        f = 0.5 - 0.5 * Math.cos(v * NR * 2 * Math.PI + wob * 0.35),
        drop = 0.062 + f * amp * (0.85 + 0.25 * q + wob * 0.12) + q * (0.025 + 0.06 * k * f);
      o[0] = x;
      o[1] = G.y1 + s * sin - drop;
      o[2] = G.z1 + s * cos + drop * 0.12;
    });
  };
  const drawSide = (k: number) => {
    const W = G.x1 - G.x0 - 0.03,
      len = lerp(W, 0.5, k),
      amp = Math.min(0.075, fold(W * 1.18, len, NS) * 0.95),
      right = G.x1 + lerp(-0.01, 0.1, k);
    B.fill((u, v, o) => {
      const low = 1 - v,
        wob = Math.sin(u * 23) * 0.5 + Math.sin(u * 47 + low * 2) * 0.3,
        ph = u * NS * 2 * Math.PI + wob * 0.5 * (0.4 + low);
      o[0] = right - len * (1 - u) + Math.sin(ph * 2) * amp * 0.12;
      o[1] = lerp(0.965, 2.225, v) + Math.cos(ph) * 0.004 * low;
      o[2] = ROD_Z + 0.012 + amp * 0.55 + Math.cos(ph) * amp * (0.5 + 0.35 * low) + low * 0.01;
    });
  };
  let r = -1,
    s = -1;
  return () => {
    const a = clamp(ctx.env.roof, 0, 1),
      b = clamp(ctx.env.side, 0, 1);
    if (Math.abs(a - r) > 0.0005) drawRoof((r = a));
    if (Math.abs(b - s) > 0.0005) drawSide((s = b));
  };
}
