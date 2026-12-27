// Живописный задник: холст спускается с вала и ложится на пол под стул. Видимый объективу край не попадает в кадр «portrait».
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { BACKDROP as D } from '../core/layout';
import { Kit } from './kit';
/** Радиус перехода со стены на пол и длина холста на полу. */
const R = 0.42,
  FLOOR = 1.42,
  DROP = D.h - R,
  LEN = DROP + (Math.PI / 2) * R + FLOOR;
export function createCanvas(ctx: Ctx) {
  const nu = 24,
    nv = 60,
    pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const s = (j / nv) * LEN;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        // холст висит не идеально: лёгкая волна у краёв, на полу складка
        z = D.z + (0.5 - u) * D.w,
        e = Math.pow(Math.abs(u - 0.5) * 2, 3),
        w = Math.sin(u * 19 + s * 1.3) * 0.004 + e * Math.sin(s * 3.1 + u * 4) * 0.012;
      let x: number, y: number;
      if (s < DROP) [x, y] = [D.x + 0.012 + w * Math.min(1, s * 2), D.h - s];
      else if (s < DROP + (Math.PI / 2) * R) {
        const a = (s - DROP) / R;
        [x, y] = [D.x + 0.012 + R * (1 - Math.cos(a)) + w, 0.006 + R * (1 - Math.sin(a))];
      } else {
        const f = s - DROP - (Math.PI / 2) * R;
        [x, y] = [D.x + 0.012 + R + f, 0.006 + e * 0.004 + Math.max(0, Math.sin(u * 9 + 1) * 0.002)];
      }
      pos.push(x, y, z);
      // картина занимает отвесную часть и поворот; на полу её земля повторяется туда и обратно
      const span = DROP + R * 1.1,
        v = s < span ? 1 - (s / span) * 0.93 : 0.07 + 0.055 * Math.sin(((s - span) / 0.19) * Math.PI * 0.5 + Math.PI);
      uv.push(u, v);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = ctx.mats.get('canvasBackdrop').clone() as THREE.MeshStandardMaterial,
    t = ctx.assets.texture('backdrop') ?? painted();
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  m.map = t;
  m.color.set(0xffffff);
  m.side = THREE.DoubleSide;
  m.name = 'canvasBackdrop';
  const o = new THREE.Mesh(g, m);
  o.name = 'backdrop';
  o.userData.dynamic = true;
  o.receiveShadow = true;
  ctx.fixed.add(o);
  // вал, рейка и своя рама, пока нет модели; с моделью остаётся вал
  const k = new Kit(ctx, ctx.fixed, 9),
    z0 = D.z - D.w / 2,
    z1 = D.z + D.w / 2;
  if (!ctx.assets.has('backdrop_frame')) {
    k.rod('oak', [D.x - 0.03, D.h + 0.01, z0 - 0.06], [D.x - 0.03, D.h + 0.01, z1 + 0.06], 0.036, 0.036, 14);
    for (const z of [z0 - 0.03, z1 + 0.03]) {
      k.box('walnut', D.x - 0.1, 0.06, z - 0.025, D.x - 0.05, D.h + 0.06, z + 0.025);
      k.box('walnut', D.x - 0.26, 0.02, z - 0.03, D.x + 0.1, 0.07, z + 0.03);
      k.bar('walnut', [D.x - 0.24, 0.07, z], [D.x - 0.08, 0.6, z], 0.03, 0.03);
    }
    k.box('walnut', D.x - 0.09, 0.3, z0, D.x - 0.06, 0.36, z1);
    k.done('canvas');
  }
}
/** Запасной рисунок: облачный серый фон, самый обычный для ателье. */
function painted() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!,
    f = g.createLinearGradient(0, 0, 0, 512);
  f.addColorStop(0, '#7d7a75');
  f.addColorStop(0.55, '#a8a49b');
  f.addColorStop(1, '#827c72');
  g.fillStyle = f;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = (i * 197) % 512,
      y = (i * 131) % 460,
      r = 40 + ((i * 53) % 90),
      q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, i % 2 ? 'rgba(200,196,186,.10)' : 'rgba(80,76,72,.09)');
    q.addColorStop(1, 'rgba(120,120,120,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 512, 512);
  }
  return new THREE.CanvasTexture(c);
}
