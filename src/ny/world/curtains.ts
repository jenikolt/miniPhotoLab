// Чёрная двойная занавесь в проёме: световой тамбур. Две шторы на разных сторонах перегородки, между ними шаг темноты. Вздрагивает от поезда и касания.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { DOOR } from '../layout';
import { clamp, damp } from '../../core/anim';
import { tapBox } from '../../core/taps';
import { spread } from './furniture';
class Cloth {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  constructor(
    private nu: number,
    private nv: number,
    mat: THREE.Material,
  ) {
    const n = (nu + 1) * (nv + 1),
      g = new THREE.BufferGeometry(),
      uv = new Float32Array(n * 2),
      idx: number[] = [];
    this.pos = new Float32Array(n * 3);
    for (let j = 0, i = 0; j <= nv; j++)
      for (let u = 0; u <= nu; u++, i++) {
        uv[i * 2] = (u / nu) * 1.6;
        uv[i * 2 + 1] = (j / nv) * 2.1;
        if (u < nu && j < nv) idx.push(i, i + 1, i + nu + 2, i, i + nu + 2, i + nu + 1);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(DOOR.x, 1.05, 1.2), 1.4);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  fill(put: (u: number, v: number, o: number[]) => void) {
    const { nu, nv, pos } = this,
      o = [0, 0, 0];
    for (let j = 0, i = 0; j <= nv; j++) for (let u = 0; u <= nu; u++, i++) (put(u / nu, j / nv, o), pos.set(o, i * 3));
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }
}
/** Край проёма, сторона перегородки, занятая часть. Обе вместе закрывают проём с нахлёстом. */
const TWO = [
  { x: 0.5, side: -1, z0: 0.71, z1: 1.38 },
  { x: 0.8, side: 1, z0: 1.0, z1: 1.71 },
];
const TOP = 2.17;
export function createCurtains(ctx: Ctx) {
  const root = new THREE.Group(),
    mat = ctx.mats.get('curtainBlack');
  root.name = 'door_curtain';
  root.userData.dynamic = true;
  ctx.live.add(root);
  const set = TWO.map((c, n) => {
    const cl = new Cloth(72, 7, mat),
      N = 8;
    root.add(cl.mesh);
    if (ctx.assets.has('curtain_rail')) {
      const r = ctx.assets.model('curtain_rail');
      // ось трубы на y .06, z .07 от стены
      r.position.set(c.x - c.side * 0.07, TOP - 0.06, 1.2);
      r.rotation.y = (c.side * Math.PI) / 2;
      for (let i = 0; i < 10; i++) {
        const q = r.getObjectByName('ring' + i),
          z = c.z0 + 0.03 + ((c.z1 - c.z0 - 0.06) * i) / 9;
        if (q) q.position.x = -c.side * (z - 1.2);
      }
      spread(ctx, r);
    } else {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.16, 10).rotateX(Math.PI / 2), ctx.mats.get('steelDark'));
      r.position.set(c.x, TOP, 1.2);
      ctx.fixed.add(r);
    }
    return (t: number, k: number) =>
      cl.fill((u, v, o) => {
        const low = 1 - v,
          wob = Math.sin(u * 19 + n * 3) * 0.5 + Math.sin(u * 41 + low * 1.6) * 0.3,
          ph = u * N * 2 * Math.PI + wob * 0.7 * (0.3 + low),
          amp = 0.026 + 0.014 * low,
          w = Math.sin(t * 5.5 - u * 5 - low * 2.2 + n * 2) * k * low * low * 0.05;
        o[0] = c.x + Math.cos(ph) * amp + w + c.side * low * 0.01;
        o[1] = 0.022 + v * (TOP - 0.068 - 0.022) + (v > 0.99 ? Math.cos(ph) * 0.004 : 0);
        o[2] = c.z0 + (c.z1 - c.z0) * u + Math.sin(ph * 2) * 0.006 + w * 0.3;
      });
  });
  let k = 0,
    drawn = -1;
  const tap = tapBox(root, [0.4, 2.0, 0.9], [DOOR.x, 1.05, 1.2]);
  ctx.taps.add({
    id: 'world-curtain',
    obj: tap,
    label: 'Чёрная занавесь',
    say: 'Две шторы и шаг темноты между ними. Сначала закрой первую, потом открывай вторую: свету сюда нельзя.',
    onTap() {
      k = 1;
      ctx.audio.play('curtain', { pos: new THREE.Vector3(DOOR.x, 1.2, 1.2) });
    },
  });
  return (dt: number, t: number) => {
    k = damp(k, clamp((ctx.env.train - 0.75) * 0.7, 0, 0.18), k > 0.2 ? 1.3 : 3, dt);
    if (k < 0.004 && drawn === 0) return;
    drawn = k < 0.004 ? 0 : 1;
    for (const f of set) f(t, drawn ? k : 0);
  };
}
