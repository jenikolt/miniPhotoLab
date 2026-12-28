// Набор декоратора Б: атлас бумаг и мелкой краски, прозрачные следы (мокрое, тени), модели, касания, слияние.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dress, setLook } from '../../art/shade';
import { rng } from '../../core/anim';
import { tapBox } from '../../core/taps';
import type { Ctx, MatName, SoundName } from '../types';
import { PAGES, STAINS, type Draw, type G } from './lab-pages';
export type At = readonly [number, number, number];
export interface Cell {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}
export interface Pose {
  at?: At;
  /** градусы */ ry?: number;
  rx?: number;
  rz?: number;
  k?: number;
}
const D = Math.PI / 180,
  PAD = 4;
/** Холст с полками: новый лист встаёт на самую подходящую по высоте. */
class Atlas {
  private rows: { x: number; y: number; h: number }[] = [{ x: 12, y: 0, h: 40 }];
  private canvas = document.createElement('canvas');
  private g: G;
  readonly tex: THREE.CanvasTexture;
  readonly white: [number, number];
  constructor(
    ctx: Ctx,
    readonly size: number,
    solid: boolean,
  ) {
    this.canvas.width = this.canvas.height = size;
    this.g = this.canvas.getContext('2d')!;
    if (solid) {
      this.g.fillStyle = '#fff';
      this.g.fillRect(0, 0, size, size);
    }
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
      console.warn('Атлас декора Б полон', w, h);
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
/** Краски, у которых свой материал важен: дерево, металл, стекло. Остальное красится в атласе. */
const KEEP = /^(walnut|walnutDark|oak|brass|steel|zinc|glass.*|liquid.*|glow.*)$/,
  SAME: Record<string, MatName> = { gold: 'brass', brassOld: 'brass' },
  GLOSS: Record<string, number> = { porcelain: 1, enamelWhite: 0.9, mahogany: 0.7, iron: 0.6, castIron: 0.4, wax: 0.5, rubber: 0.3, leatherBrown: 0.4, leatherBellows: 0.4, eyeDark: 0.8, lips: 0.4 };
export class LabKit {
  readonly paper: Atlas;
  readonly ink: Atlas;
  /** Непрозрачный: бумага и краска. Цвет в вершинах, блеск в их альфе. */
  readonly sheet: THREE.MeshStandardMaterial;
  /** Прозрачный: следы и мягкие тени. */
  readonly stain: THREE.MeshBasicMaterial;
  readonly dark = new THREE.Group();
  readonly desk = new THREE.Group();
  readonly nook = new THREE.Group();
  private cells = new Map<string, Cell>();
  taps = 0;
  constructor(readonly ctx: Ctx) {
    this.paper = new Atlas(ctx, 2048, true);
    this.ink = new Atlas(ctx, 512, false);
    this.sheet = dress(new THREE.MeshStandardMaterial({ name: 'labPaper', map: this.paper.tex, roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), { grime: 0.06, fiber: 1, fiberK: 0.05, fiberT: 0.25, thin: 0.12 }, ctx.quality.level > 0);
    this.sheet.onBeforeCompile = function (this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms) {
      setLook.call(this, s);
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.13, vColor.a );\ndiffuseColor.a = 1.0;');
    } as never;
    this.sheet.customProgramCacheKey = () => 'lab-paper';
    // без освещения: следы только темнят, блик им дают капли
    this.stain = new THREE.MeshBasicMaterial({ name: 'labStain', map: this.ink.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // крупное вперёд: так листы плотнее ложатся в атлас
    for (const [id, p] of Object.entries(PAGES).sort((a, b) => b[1].h * b[1].dens - a[1].h * a[1].dens)) this.cells.set(id, this.paper.cell(p.w * p.dens, p.h * p.dens, p.draw));
    for (const [id, p] of Object.entries(STAINS).sort((a, b) => b[1].h - a[1].h)) this.cells.set('~' + id, this.ink.cell(p.w, p.h, p.draw));
  }
  /** Лист из атласа лицом к +Z, центр в нуле; f гнёт его: (u, v сверху) → z. */
  page(id: string, o: { k?: number; gloss?: number; nx?: number; ny?: number; bend?: (u: number, v: number) => number; r?: number } = {}) {
    const p = PAGES[id],
      k = o.k ?? 1,
      soft = o.bend || o.r,
      g = new THREE.PlaneGeometry(p.w * k, p.h * k, o.nx ?? (soft ? 8 : 1), o.ny ?? (o.bend ? 6 : 1)),
      a = g.attributes.position as THREE.BufferAttribute,
      uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      if (o.bend) a.setZ(i, o.bend(uv.getX(i), 1 - uv.getY(i)));
      // ярлык обёрнут вокруг склянки радиуса r
      if (o.r) {
        const t = a.getX(i) / o.r;
        a.setX(i, Math.sin(t) * o.r);
        a.setZ(i, Math.cos(t) * o.r - o.r);
      }
    }
    if (soft) g.computeVertexNormals();
    return this.mesh(this.map(g, this.cells.get(id)!), 0xffffff, o.gloss ?? 0);
  }
  /** Круглый листок радиуса r лицом к +Z: циферблат. */
  round(id: string, r: number, gloss = 0) {
    return this.mesh(this.map(new THREE.CircleGeometry(r, 36), this.cells.get(id)!), 0xffffff, gloss);
  }
  /** Подвижный узел: отцепить от неподвижного, слить по материалам и отдать живой группе. */
  loose(o: THREE.Object3D) {
    o.updateWorldMatrix(true, true);
    this.ctx.live.attach(o);
    o.userData.dynamic = true;
    const kids = o.children.filter(c => !(c as THREE.Mesh).isMesh),
      own = o.children.filter(c => (c as THREE.Mesh).isMesh),
      g = new THREE.Group();
    for (const m of own) g.add(m);
    const self = (o as THREE.Mesh).isMesh;
    for (const m of fuse([g], [0, 0, 0], o.name)) if (!self) o.add(m);
    return { node: o, kids };
  }
  private map(g: THREE.BufferGeometry, c: Cell) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u0 + (c.u1 - c.u0) * uv.getX(i), c.v0 + (c.v1 - c.v0) * uv.getY(i));
    return g;
  }
  /** Сетка в материале атласа: цвет и блеск уходят в вершины. */
  mesh(g: THREE.BufferGeometry, color: THREE.ColorRepresentation | THREE.Color, gloss = 0) {
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, gloss], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(a, 4));
    return new THREE.Mesh(g, this.sheet);
  }
  /** Одноцветное тело: все точки развёртки в белом углу атласа. */
  solid(g: THREE.BufferGeometry, color: THREE.ColorRepresentation | THREE.Color, gloss = 0) {
    const n = g.attributes.position.count,
      uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set(this.paper.white, i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return this.mesh(g, color, gloss);
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, gloss = 0) {
    return this.solid(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, gloss);
  }
  /** След на столе w×d метров, лежит на y + .5 мм. */
  spot(id: keyof typeof STAINS, w: number, d: number, at: At, to: THREE.Object3D, ry = 0) {
    const m = new THREE.Mesh(this.map(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.cells.get('~' + id)!), this.stain);
    m.position.set(at[0], at[1] + 0.0006, at[2]);
    m.rotation.y = ry * D;
    to.add(m);
    return m;
  }
  /** Капли: сплюснутые полусферы, живут одним бликом. */
  drops(list: [number, number, number][], y: number, to: THREE.Object3D) {
    for (const [x, z, r] of list) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 4, 0, 7, 0, Math.PI / 2).scale(1, 0.38, 1), this.ctx.mats.get('liquidClear'));
      m.position.set(x, y + 0.0004, z);
      to.add(m);
    }
  }
  /** Крупинки мела или соли: крошечные коробочки, свет комнаты на них честный. */
  powder(x: number, y: number, z: number, w: number, d: number, n: number, seed: number, to: THREE.Object3D) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28,
        q = r() * Math.sqrt(r()),
        s = 0.0007 + r() * r() * 0.0021,
        b = this.box(s, s * 0.6, s * 0.8, 0xf0ebdf, 0.2);
      this.place(b, { at: [x + Math.cos(a) * q * w * 0.5, y, z + Math.sin(a) * q * d * 0.5], ry: r() * 90 });
      to.add(b);
    }
  }
  /** Модель, перекрашенная в атлас. tint — подмена цвета по имени материала; shade — мягкая тень под ней. */
  model(name: string, p: Pose, to: THREE.Object3D, o: { tint?: Record<string, number>; shade?: number } = {}) {
    const g = this.place(this.paint(this.ctx.assets.model(name), o.tint), p);
    to.add(g);
    if (o.shade !== 0 && p.at) {
      const b = new THREE.Box3().setFromObject(g),
        w = b.max.x - b.min.x,
        d = b.max.z - b.min.z;
      this.spot('shade', w * 1.35 + 0.012, d * 1.35 + 0.012, [(b.min.x + b.max.x) / 2, p.at[1] - 0.0002, (b.min.z + b.max.z) / 2 + 0.003], to);
    }
    return g;
  }
  paint<T extends THREE.Object3D>(root: T, tint: Record<string, number> = {}): T {
    root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material === this.sheet || m.material === this.stain) return;
      const mat = m.material as THREE.MeshStandardMaterial,
        n = mat.name;
      m.castShadow = false;
      if (tint[n] === undefined && SAME[n]) m.material = this.ctx.mats.get(SAME[n]);
      else if (tint[n] !== undefined || !KEEP.test(n)) {
        const q = this.solid(m.geometry.clone(), tint[n] ?? mat.color, GLOSS[n] ?? 0);
        m.geometry = q.geometry;
        m.material = this.sheet;
      }
    });
    return root;
  }
  place<T extends THREE.Object3D>(g: T, p: Pose) {
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    g.rotation.set((p.rx ?? 0) * D, (p.ry ?? 0) * D, (p.rz ?? 0) * D, 'YXZ');
    if (p.k) g.scale.setScalar(p.k);
    return g;
  }
  put<T extends THREE.Object3D>(g: T, p: Pose, to: THREE.Object3D) {
    to.add(this.place(g, p));
    return g;
  }
  /** Повесить лист на стену, лицо повёрнуто на ry; отступает от стены и держится на гвоздике. */
  hang(id: string, at: At, ry: number, to: THREE.Object3D, rz = 0, k = 1) {
    const p = PAGES[id],
      s = 0.004 + (p.h * k) * 0.02,
      g = this.page(id, { k, bend: (u, v) => 0.001 + s * v * v + 0.0012 * Math.sin(u * 5 + v * 3) * v });
    this.put(g, { at, ry, rz }, to);
    const nail = this.put(new THREE.Mesh(new THREE.SphereGeometry(0.0036, 8, 5), this.ctx.mats.get('brass')), { at: [0, p.h * k * 0.465, 0.002] }, g);
    void nail;
    return g;
  }
  /** Верх предмета под точкой: полка, стол. Модели других ролей могут сдвинуться, вещи останутся на них. */
  top(x: number, z: number, from: number, fallback: number, depth = 0.6) {
    const r = new THREE.Raycaster(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0), 0, depth),
      roots = [this.ctx.fixed, this.ctx.live];
    let y = -1;
    for (const q of roots) {
      q.updateWorldMatrix(true, true);
      const h = r.intersectObject(q, true).find(i => i.object.visible && (i.object as THREE.Mesh).isMesh);
      if (h) y = Math.max(y, h.point.y);
    }
    return y < 0 ? fallback : y;
  }
  /** Реплика по касанию; несколько идут по кругу. */
  tap(id: string, label: string, say: string | string[], size: At, at: At, o: { sound?: SoundName; fx?: () => void; to?: THREE.Object3D } = {}) {
    const L = typeof say === 'string' ? [say] : say,
      pos = new THREE.Vector3(...at);
    let n = -1;
    this.ctx.taps.add({
      id: 'decor:' + id,
      label,
      obj: tapBox(o.to ?? this.ctx.live, [...size], [...at]),
      say: () => L[(n = (n + 1) % L.length)],
      onTap: () => {
        if (o.sound) this.ctx.audio.play(o.sound, { pos, gain: 0.6 });
        o.fx?.();
      },
    });
    this.taps++;
  }
  /** Слить всё неподвижное по материалам. Начало сетки в своей комнате: ядро склеит её с соседями по материалу. */
  finish() {
    this.paper.tex.needsUpdate = this.ink.tex.needsUpdate = true;
    const zones: [THREE.Object3D[], At, string][] = [
      [[this.dark, this.nook], [2.2, 0, -1.6], 'labDark'],
      [[this.desk], [-1.9, 0, 1.5], 'labDesk'],
    ];
    for (const [roots, at, name] of zones) for (const m of fuse(roots, at, name)) this.ctx.fixed.add(m);
  }
}
/** Плоские атрибуты без индексов: иначе разные источники не сливаются. */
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
/** По сетке на материал; начало координат — в точке at. */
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
      console.warn('Декор Б: не слилось', mat.name);
      continue;
    }
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.position.set(...at);
    m.receiveShadow = true;
    // следы на столе — раньше стекла, которое на них стоит
    if (mat.transparent) m.renderOrder = mat.name === 'labStain' ? 1 : 2;
    out.push(m);
  }
  return out;
}
