// Меньше вызовов отрисовки: десятки гладких материалов сводятся к четырём с цветом вершин — дерево, металл, краска, прозрачное.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, MatName } from '../types';
type Kind = 'wood' | 'metal' | 'paint' | 'clear';
const SRC: Record<Kind, MatName> = { wood: 'oak', metal: 'steelDark', paint: 'enamelGrey', clear: 'glass' };
const OF: Partial<Record<MatName, Kind>> = {};
const set = (k: Kind, l: MatName[]) => l.forEach(n => (OF[n] = k));
set('wood', ['oak', 'maple', 'plywood', 'walnut', 'walnutDark', 'mahogany']);
set('metal', ['steel', 'steelDark', 'chrome', 'brass', 'brassOld', 'copper', 'zinc', 'aluminium', 'castIron', 'iron', 'gold']);
set('paint', ['enamelBlack', 'enamelGrey', 'enamelGreen', 'enamelRed', 'enamelWhite', 'enamelChip', 'paintGreen', 'paintWhite', 'porcelain', 'bakelite', 'ivory', 'crinkle', 'rubber', 'rubberBlack', 'paper', 'paperOld', 'card', 'cardboard', 'canvasBackdrop', 'velvetBlack', 'woolBlack', 'silkCream', 'cordBrown', 'cottonWhite', 'linen', 'leatherBrown', 'cork', 'wax', 'glassFrame']);
set('clear', ['glass', 'glassGreen', 'glassBlue', 'glassAmber', 'liquidClear']);
const made = new Map<Kind, THREE.MeshStandardMaterial>();
function common(ctx: Ctx, k: Kind) {
  let m = made.get(k);
  if (!m) {
    m = ctx.mats.get(SRC[k]).clone() as THREE.MeshStandardMaterial;
    m.name = 'общий:' + k;
    m.vertexColors = true;
    m.color.set(0xffffff);
    if (k === 'clear') m.opacity = 0.3;
    if (k === 'paint') m.roughness = 0.46;
    made.set(k, m);
  }
  return m;
}
/** Сменить материал сетки на общий: её цвет уходит в вершины. */
function dye(ctx: Ctx, o: THREE.Mesh, fresh: boolean) {
  const src = o.material as THREE.MeshStandardMaterial,
    k = Array.isArray(src) ? undefined : OF[src.name as MatName];
  if (!k || src.vertexColors) return null;
  if (fresh) o.geometry = o.geometry.clone();
  const n = o.geometry.attributes.position.count,
    c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) src.color.toArray(c, i * 3);
  o.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  o.material = common(ctx, k);
  return k;
}
/** Всё неподвижное, что мир успел поставить. Прозрачное ядро не склеивает — склеиваем здесь. */
export function meldFixed(ctx: Ctx) {
  const list: THREE.Mesh[] = [],
    clear: THREE.Mesh[] = [];
  ctx.fixed.updateMatrixWorld(true);
  ctx.fixed.traverse(o => (o as THREE.Mesh).isMesh && list.push(o as THREE.Mesh));
  for (const o of list) if (dye(ctx, o, false) === 'clear') clear.push(o);
  const m = join(clear, common(ctx, 'clear'));
  if (!m) return;
  for (const o of clear) o.removeFromParent();
  m.name = 'world:clear';
  m.renderOrder = 2;
  ctx.fixed.add(m);
}
function join(list: THREE.Mesh[], mat: THREE.Material, inv?: THREE.Matrix4) {
  if (!list.length) return null;
  const g = mergeGeometries(
    list.map(o => {
      const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) q.deleteAttribute(a);
      for (const a of Object.keys(q.attributes)) {
        const s = q.attributes[a] as THREE.BufferAttribute;
        if (s.array instanceof Float32Array && !(s as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute) continue;
        const f = new Float32Array(s.count * s.itemSize);
        for (let i = 0; i < s.count; i++) for (let j = 0; j < s.itemSize; j++) f[i * s.itemSize + j] = s.getComponent(i, j);
        q.setAttribute(a, new THREE.BufferAttribute(f, s.itemSize));
      }
      if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
      return q.applyMatrix4(inv ? inv.clone().multiply(o.matrixWorld) : o.matrixWorld);
    }),
  );
  return g ? new THREE.Mesh(g, mat) : null;
}
/** Подвижный предмет одной сеткой на материал. */
export function meld(ctx: Ctx, root: THREE.Object3D) {
  const by = new Map<THREE.Material, THREE.Mesh[]>(),
    out = new THREE.Group();
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    dye(ctx, m, true);
    const l = by.get(m.material as THREE.Material);
    l ? l.push(m) : by.set(m.material as THREE.Material, [m]);
  });
  out.name = root.name;
  for (const [mat, l] of by) {
    const m = join(l, mat, inv);
    if (m) out.add(m);
  }
  return out;
}
