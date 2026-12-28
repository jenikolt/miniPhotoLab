// Общее для устройств: простые замены моделей, склейка мелочи узла в одну сетку, створка, пружина.
import * as THREE from 'three';
import { ease, tween } from '../../core/anim';
import type { Ctx, MatName, SoundName } from '../types';
export const RAD = Math.PI / 180;
export const dyn = <T extends THREE.Object3D>(o: T): T => {
  o.userData.dynamic = true;
  return o;
};
export const smooth = (a: number, b: number, k: number) => {
  const t = Math.min(1, Math.max(0, (k - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const at = new THREE.Vector3();
export const sound = (ctx: Ctx, n: SoundName, o: THREE.Object3D, gain = 1, rate = 1) => ctx.audio?.play(n, { pos: o.getWorldPosition(at).clone(), gain, rate });

/** Подвижная створка: новое движение подхватывает с текущего места, старые обещания завершаются. */
export class Hinge {
  k = 0;
  to = 0;
  private id = 0;
  constructor(private set: (k: number) => void) {}
  go(v: number, sec: number, e = ease.io): Promise<void> {
    const me = ++this.id,
      a = this.k;
    this.to = v;
    if (Math.abs(a - v) < 1e-3) return Promise.resolve();
    return tween(
      sec * Math.max(0.35, Math.min(1, Math.abs(v - a))),
      q => {
        if (me !== this.id) return;
        this.k = a + (v - a) * q;
        this.set(this.k);
      },
      e,
    );
  }
}
/** Затухающая пружина: вес, отставание и докачивание. w — частота, z — затухание (1 без колебаний). */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public w: number,
    public z: number,
  ) {}
  step(to: number, dt: number) {
    const n = Math.max(1, Math.ceil((dt * this.w) / 0.3)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.w * this.w * (to - this.x) - 2 * this.z * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  still(to: number, e = 1e-4) {
    return Math.abs(this.x - to) < e && Math.abs(this.v) < e * 5;
  }
}

/** Мелочь узла красится вершинами: латунь, кожа и дерево одного узла — один вызов отрисовки. */
let mixMat: THREE.MeshStandardMaterial | null = null;
export function mix() {
  if (mixMat) return mixMat;
  const m = (mixMat = new THREE.MeshStandardMaterial({ name: 'device-mix', vertexColors: true, roughness: 1, metalness: 1 }));
  m.onBeforeCompile = p => {
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRM; varying vec4 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM;');
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vRM;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  m.customProgramCacheKey = () => 'dev-mix';
  return m;
}
const V = new THREE.Vector3();
interface Piece {
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  mx: THREE.Matrix4;
}
function merge(list: Piece[], own: boolean) {
  const n = list.reduce((s, p) => s + p.geo.attributes.position.count, 0),
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    col = new Float32Array(n * 3),
    rm = new Uint8Array(n * 4),
    idx: number[] = [],
    N = new THREE.Matrix3();
  let v = 0;
  for (const p of list) {
    const P = p.geo.attributes.position,
      M = p.geo.attributes.normal,
      U = p.geo.attributes.uv,
      I = p.geo.index,
      b = v,
      c = p.mat.color,
      dim = p.mat.map ? 0.62 : 1,
      flip = p.mx.determinant() < 0;
    N.getNormalMatrix(p.mx);
    for (let i = 0; i < P.count; i++, v++) {
      V.fromBufferAttribute(P, i).applyMatrix4(p.mx).toArray(pos, v * 3);
      V.fromBufferAttribute(M, i).applyMatrix3(N).normalize().toArray(nor, v * 3);
      if (U) ((uv[v * 2] = U.getX(i)), (uv[v * 2 + 1] = U.getY(i)));
      ((col[v * 3] = c.r * dim), (col[v * 3 + 1] = c.g * dim), (col[v * 3 + 2] = c.b * dim));
      rm[v * 4] = p.mat.roughness * 255;
      rm[v * 4 + 1] = p.mat.metalness * 255;
    }
    const m = I?.count ?? P.count;
    for (let i = 0; i < m; i += 3) {
      const q = [0, 1, 2].map(j => b + (I ? I.getX(i + j) : i + j));
      flip ? idx.push(q[0], q[2], q[1]) : idx.push(q[0], q[1], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (own) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  else {
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aRM', new THREE.BufferAttribute(rm, 4, true));
  }
  g.setIndex(idx);
  return g;
}
const EMPTY = new THREE.MeshBasicMaterial({ name: 'пусто' });
/** Собрать узел: крупные материалы (keep), прозрачное и светящееся остаются своими, мелочь — одной сеткой. Подвижные подузлы не трогаются. */
export function meld(root: THREE.Object3D, keep: MatName[] = []) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    bins = new Map<THREE.Material | null, Piece[]>(),
    dead: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o !== root && o.userData.dynamic) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material)) {
      const s = m.material as THREE.MeshStandardMaterial,
        k = s.transparent || s.name.startsWith('glow') || keep.includes(s.name as MatName) ? s : null;
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k)!.push({ geo: m.geometry, mat: s, mx: inv.clone().multiply(m.matrixWorld) });
      dead.push(m);
    }
    o.children.forEach(walk);
  };
  walk(root);
  for (const m of dead) {
    if (m === root || m.children.length) {
      m.geometry = new THREE.BufferGeometry();
      m.material = EMPTY;
      m.castShadow = false;
      m.layers.disableAll();
    } else m.removeFromParent();
  }
  for (const [k, list] of bins) {
    const m = new THREE.Mesh(merge(list, !!k), k ?? mix());
    m.castShadow = !k?.transparent;
    m.receiveShadow = true;
    if (k?.transparent) m.renderOrder = 5;
    m.name = 'meld';
    root.add(m);
  }
  return root;
}
/** Перекрасить части модели по имени материала; null — убрать часть. */
export function recolor(root: THREE.Object3D, map: Record<string, THREE.Material | null>) {
  const dead: THREE.Object3D[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || !(m.material.name in map)) return;
    const to = map[m.material.name];
    to ? (m.material = to) : dead.push(m);
  });
  dead.forEach(o => o.removeFromParent());
  return root;
}
/** Есть ли узел в модели. */
export function find(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let r: THREE.Object3D | null = null;
  root.traverse(o => {
    if (!r && o !== root && o.name === name) r = o;
  });
  return r;
}
/** Подвижный узел модели; нет — пустышка, чтобы движение не падало. */
export function node(root: THREE.Object3D, name: string): THREE.Object3D {
  let r = find(root, name);
  if (!r) {
    r = new THREE.Group();
    r.name = name;
    root.add(r);
  }
  return dyn(r);
}
/** Простая форма из цилиндров и коробок: замены моделей. */
export class Rough {
  g = new THREE.Group();
  constructor(private ctx: Ctx) {}
  add(mat: MatName, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, this.ctx.mats.get(mat));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    this.g.add(m);
    return this;
  }
  /** y — низ. */
  box(mat: MatName, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z);
  }
  cyl(mat: MatName, r1: number, r0: number, h: number, x = 0, y = 0, z = 0, seg = 16) {
    return this.add(mat, new THREE.CylinderGeometry(r1, r0, h, seg), x, y + h / 2, z);
  }
  /** Узел с осью в (x, y, z); форма внутри — в координатах узла. */
  sub(name: string, x: number, y: number, z: number, f?: (r: Rough) => void) {
    const r = new Rough(this.ctx);
    f?.(r);
    const n = dyn(r.g);
    n.name = name;
    n.position.set(x, y, z);
    this.g.add(n);
    return this;
  }
}
export const take = (ctx: Ctx, name: string, rough: (r: Rough) => void) => {
  if (ctx.assets.has(name)) return ctx.assets.model(name);
  const r = new Rough(ctx);
  rough(r);
  r.g.name = name;
  return r.g;
};
/** Сдвинуть предмет так, чтобы узел name (или запасная точка) оказался в точке at родителя. */
export function hang(root: THREE.Object3D, name: string, at: readonly [number, number, number], spare: readonly [number, number, number]) {
  root.position.set(0, 0, 0);
  root.updateWorldMatrix(true, true);
  const o = find(root, name),
    p = o ? root.worldToLocal(o.getWorldPosition(new THREE.Vector3())) : new THREE.Vector3(...spare);
  root.position.set(at[0] - p.x, at[1] - p.y, at[2] - p.z);
  return p;
}
