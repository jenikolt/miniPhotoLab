// Набор декоратора А: атлас (портреты, бумаги, мелкая краска одним материалом), модели, рамы, касания, слияние.
import { PLACES } from '../world/furniture';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dress, setLook } from '../../art/shade';
import { tapBox } from '../../core/taps';
import type { Ctx, MatName, SoundName } from '../types';
export type At = readonly [number, number, number];
export type G2 = CanvasRenderingContext2D;
export type Draw = (g: G2, w: number, h: number) => void;
export interface Cell { u0: number; v0: number; u1: number; v1: number }
export interface Pose {
  at?: At;
  /** градусы */ ry?: number;
  rx?: number;
  rz?: number;
  k?: number;
}
export const RAD = Math.PI / 180;
const PAD = 4,
  /** Эти материалы остаются библиотечными и склеиваются с мебелью; прочее красится в атласе. */
  KEEP = /^(walnut|walnutDark|oak|brass|glass.*|glow.*)$/,
  SAME: Record<string, MatName> = { gold: 'brass', brassOld: 'brass' },
  GLOSS: Record<string, number> = { porcelain: 1, enamelWhite: 0.9, curtainBlue: 0.75, paintGreen: 0.7, paintWhite: 0.5, iron: 0.5, castIron: 0.4, zinc: 0.6, eyeDark: 1, silkRed: 0.35, silkCream: 0.3, leatherBrown: 0.4, enamelChip: 0.5 };
class Atlas {
  private rows: { x: number; y: number; h: number }[] = [{ x: 12, y: 0, h: 40 }];
  private canvas = document.createElement('canvas');
  private g: G2;
  readonly tex: THREE.CanvasTexture;
  readonly white: [number, number];
  constructor(ctx: Ctx, readonly size: number) {
    this.canvas.width = this.canvas.height = size;
    this.g = this.canvas.getContext('2d')!;
    this.g.fillStyle = '#fff';
    this.g.fillRect(0, 0, size, size);
    this.white = [4 / size, 1 - 4 / size];
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = ctx.quality.mobile ? 4 : 8;
  }
  cell(w: number, h: number, draw: Draw): Cell {
    const s = this.size;
    w = Math.ceil(w);
    h = Math.ceil(h);
    const H = h + PAD,
      W = w + PAD,
      last = this.rows[this.rows.length - 1],
      end = last.y + last.h,
      free = this.rows.filter(r => r.h >= H && r.x + W <= s).sort((p, q) => p.h - q.h);
    let row = free.find(r => r.h < H * 1.35);
    if (!row && end + H <= s) this.rows.push((row = { x: 0, y: end, h: H }));
    row ??= free[0];
    if (!row) {
      console.warn('Атлас декора А полон', w, h);
      return { u0: 0, v0: 0.999, u1: 0.001, v1: 1 };
    }
    const x = row.x + PAD / 2,
      y = row.y + PAD / 2,
      g = this.g;
    g.save();
    g.beginPath();
    g.rect(x - PAD / 2, y - PAD / 2, W, H);
    g.clip();
    g.translate(x, y);
    draw(g, w, h);
    g.restore();
    row.x += W;
    return { u0: x / s, v0: 1 - (y + h) / s, u1: (x + w) / s, v1: 1 - y / s };
  }
  get used() {
    const r = this.rows[this.rows.length - 1];
    return (r.y + r.h) / this.size;
  }
}
export class Kit {
  readonly atlas: Atlas;
  /** Непрозрачный лист: цвет в вершинах, блеск в их альфе. Программа общая с набором декоратора Б (тот же код и ключ). */
  readonly sheet: THREE.MeshStandardMaterial;
  readonly room = new THREE.Group();
  readonly balcony = new THREE.Group();
  private cells = new Map<string, Cell>();
  taps = 0;
  constructor(readonly ctx: Ctx) {
    this.atlas = new Atlas(ctx, 2048);
    this.sheet = dress(new THREE.MeshStandardMaterial({ name: 'studioPaper', map: this.atlas.tex, roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), { grime: 0.06, fiber: 1, fiberK: 0.05, fiberT: 0.25, thin: 0.12 }, ctx.quality.level > 0);
    this.sheet.onBeforeCompile = function (this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms) {
      setLook.call(this, s);
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.13, vColor.a );\ndiffuseColor.a = 1.0;');
    } as never;
    this.sheet.customProgramCacheKey = () => 'lab-paper';
  }
  /** Ячейка с рисунком w×h пикселей, один раз на имя. */
  cell(key: string, w: number, h: number, draw: Draw) {
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = this.atlas.cell(w, h, draw)));
    return c;
  }
  map(g: THREE.BufferGeometry, c: Cell) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u0 + (c.u1 - c.u0) * uv.getX(i), c.v0 + (c.v1 - c.v0) * uv.getY(i));
    return g;
  }
  mesh(g: THREE.BufferGeometry, color: THREE.ColorRepresentation = 0xffffff, gloss = 0) {
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, gloss], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(a, 4));
    return new THREE.Mesh(g, this.sheet);
  }
  /** Одноцветное тело: вся развёртка в белом углу атласа. */
  solid(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, gloss = 0) {
    const n = g.attributes.position.count,
      uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set(this.atlas.white, i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return this.mesh(g, color, gloss);
  }
  /** Лист w×h метров лицом к +Z; bend(u, v сверху) → z. */
  leaf(w: number, h: number, c: Cell, gloss = 0, bend?: (u: number, v: number) => number) {
    const g = new THREE.PlaneGeometry(w, h, bend ? 6 : 1, bend ? 6 : 1);
    if (bend) {
      const a = g.attributes.position as THREE.BufferAttribute,
        uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) a.setZ(i, bend(uv.getX(i), 1 - uv.getY(i)));
      g.computeVertexNormals();
    }
    return this.mesh(this.map(g, c), 0xffffff, gloss);
  }
  /** Модель набора; all — перекрасить целиком, вместе с деревом (подвижное: один вызов). */
  model(name: string, p: Pose, to?: THREE.Object3D | null, o: { tint?: Record<string, number>; all?: boolean } = {}) {
    const g = this.place(this.paint(this.ctx.assets.model(name), o), p);
    if (to) to.add(g);
    return g;
  }
  paint<T extends THREE.Object3D>(root: T, o: { tint?: Record<string, number>; all?: boolean } = {}): T {
    root.traverse(q => {
      const m = q as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material === this.sheet) return;
      const mat = m.material as THREE.MeshStandardMaterial,
        n = mat.name,
        t = o.tint?.[n];
      if (t === undefined && !o.all && SAME[n]) m.material = this.ctx.mats.get(SAME[n]);
      else if (t !== undefined || o.all || !KEEP.test(n)) {
        // у дерева цвет материала поднят под карту
        const gain = (mat.userData.gain as number) ?? 1,
          s = this.solid(m.geometry.clone(), t ?? mat.color.clone().multiplyScalar(1 / gain), GLOSS[n] ?? (/brass|gold/i.test(n) ? 0.8 : 0));
        m.geometry = s.geometry;
        m.material = this.sheet;
      }
    });
    return root;
  }
  place<T extends THREE.Object3D>(g: T, p: Pose) {
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    g.rotation.set((p.rx ?? 0) * RAD, (p.ry ?? 0) * RAD, (p.rz ?? 0) * RAD, 'YXZ');
    if (p.k) g.scale.setScalar(p.k);
    return g;
  }
  put<T extends THREE.Object3D>(g: T, p: Pose, to: THREE.Object3D) {
    to.add(this.place(g, p));
    return g;
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, gloss = 0) {
    return this.solid(new THREE.BoxGeometry(w, h, d), color, gloss);
  }
  /** Подвижное: слить группу в одну сетку на материал и отдать живым. Дочерние узлы names остаются отдельными. */
  loose(src: THREE.Object3D, names: string[] = [], cast = false) {
    const node = new THREE.Group(),
      kids: Record<string, THREE.Object3D> = {};
    node.position.copy(src.position);
    node.quaternion.copy(src.quaternion);
    node.scale.copy(src.scale);
    src.position.set(0, 0, 0);
    src.quaternion.identity();
    src.scale.setScalar(1);
    src.updateMatrixWorld(true);
    for (const n of names) {
      const k = src.getObjectByName(n);
      if (!k) continue;
      const g = new THREE.Group();
      g.name = n;
      k.getWorldPosition(g.position);
      const o = g.position.clone();
      k.removeFromParent();
      k.position.copy(o);
      k.updateMatrixWorld(true);
      for (const m of fuse([k], [o.x, o.y, o.z], n)) {
        m.position.set(0, 0, 0);
        g.add(m);
      }
      kids[n] = g;
      node.add(g);
    }
    for (const m of fuse([src], [0, 0, 0], src.name)) node.add(m);
    node.userData.dynamic = true;
    node.traverse(o => (o.castShadow = cast));
    this.ctx.live.add(node);
    return { node, kids };
  }
  tap(id: string, label: string, say: string | string[], size: At, at: At, o: { sound?: SoundName; fx?: () => void; ry?: number } = {}) {
    const L = typeof say === 'string' ? [say] : say,
      pos = new THREE.Vector3(...at),
      obj = tapBox(this.ctx.live, [...size], [...at]);
    let n = -1;
    if (o.ry) obj.rotation.y = o.ry * RAD;
    this.ctx.taps.add({
      id: 'decor:' + id,
      label,
      obj,
      say: () => L[(n = (n + 1) % L.length)],
      onTap: () => {
        if (o.sound) this.ctx.audio.play(o.sound, { pos, gain: 0.6 });
        o.fx?.();
      },
    });
    this.taps++;
  }
  /** Точка крепления чужой модели: узел node внутри предмета name, в мире. */
  spot(name: string, node: string, fallback: At): THREE.Vector3 {
    // мир склеен и имён не хранит: точка берётся из модели и места мебели в PLACES
    const at = PLACES[name],
      q = Array.isArray(at) ? at[0] : at,
      m = this.ctx.assets.has(name) ? this.ctx.assets.model(name) : null;
    m?.position.set(0, 0, 0);
    m?.updateMatrixWorld(true);
    const o = m?.getObjectByName(node);
    if (!q || !o) {
      console.warn(`Декор А: нет точки ${name}/${node}`);
      return new THREE.Vector3(...fallback);
    }
    return o.getWorldPosition(new THREE.Vector3()).multiplyScalar(q.s ?? 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), q.ry ?? 0).add(new THREE.Vector3(...q.at));
  }
  finish() {
    this.atlas.tex.needsUpdate = true;
    for (const [g, at, name] of [[this.room, [-2, 0, -1.6], 'studioRoom'], [this.balcony, [4.5, 0, 0.5], 'studioBalcony']] as [THREE.Object3D, At, string][])
      for (const m of fuse([g], at, name)) this.ctx.fixed.add(m);
  }
}
/** Обычные неиндексированные атрибуты: иначе разные источники не сливаются. */
function plain(m: THREE.Mesh) {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(),
    keep = ['position', 'normal', 'uv', ...((m.material as THREE.Material).vertexColors ? ['color'] : [])],
    n = g.attributes.position.count;
  for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  for (const k of keep) {
    const a = g.attributes[k] as THREE.BufferAttribute | undefined;
    if (!a) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * (k === 'uv' ? 2 : 3)), k === 'uv' ? 2 : 3));
    else if ((a as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || !(a.array instanceof Float32Array)) {
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
  }
  return g;
}
/** По сетке на материал; начало координат в точке at. */
export function fuse(roots: THREE.Object3D[], at: At, name: string) {
  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>(),
    out: THREE.Mesh[] = [],
    back = new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]);
  for (const r of roots) {
    r.updateWorldMatrix(true, true);
    r.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      const g = plain(m).applyMatrix4(back.clone().multiply(m.matrixWorld)),
        b = bins.get(m.material);
      b ? b.push(g) : bins.set(m.material, [g]);
    });
  }
  for (const [mat, list] of bins) {
    const g = mergeGeometries(list);
    if (!g) {
      console.warn('Декор А: не слилось', mat.name);
      continue;
    }
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.position.set(...at);
    m.receiveShadow = true;
    m.castShadow = !mat.transparent;
    if (mat.transparent) m.renderOrder = 2;
    out.push(m);
  }
  return out;
}
