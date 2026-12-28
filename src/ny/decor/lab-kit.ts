// Набор декоратора Б: атлас бумаг и краски, прозрачные следы, модели, касания, слияние неподвижного и одна сетка на всё, что качается.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dress, setLook } from '../../art/shade';
import { tapBox } from '../../core/taps';
import type { Ctx, MatName, SoundName } from '../types';
import { PAGES, STAINS, type Draw, type G, type PageId, type StainId } from './lab-pages';
import { develops, type Later } from './lab-pics';
export type At = readonly [number, number, number];
interface Cell { u0: number; v0: number; u1: number; v1: number }
export interface Place {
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
  private rows: { x: number; y: number; h: number }[] = [{ x: 12, y: 0, h: 24 }];
  private canvas = document.createElement('canvas');
  private g: G;
  readonly tex: THREE.CanvasTexture;
  readonly white: [number, number];
  constructor(ctx: Ctx, readonly w: number, readonly h: number, solid: boolean) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.g = this.canvas.getContext('2d')!;
    if (solid) {
      this.g.fillStyle = '#fff';
      this.g.fillRect(0, 0, w, h);
    }
    this.white = [4 / w, 1 - 4 / h];
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = ctx.quality.mobile ? 4 : 8;
  }
  cell(w: number, h: number, draw: Draw): Cell {
    w = Math.ceil(w);
    h = Math.ceil(h);
    const H = h + PAD,
      W = w + PAD,
      last = this.rows[this.rows.length - 1],
      end = last.y + last.h,
      free = this.rows.filter(r => r.h >= H && r.x + W <= this.w).sort((p, q) => p.h - q.h);
    let row = free.find(r => r.h < H * 1.3);
    if (!row && end + H <= this.h) this.rows.push((row = { x: 0, y: end, h: H }));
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
    return { u0: x / this.w, v0: 1 - (y + h) / this.h, u1: (x + w) / this.w, v1: 1 - y / this.h };
  }
  /** Перерисовать готовую ячейку: снимок проявился. */
  redraw(c: Cell, draw: Draw) {
    const g = this.g,
      w = (c.u1 - c.u0) * this.w,
      h = (c.v1 - c.v0) * this.h;
    g.save();
    g.beginPath();
    g.rect(c.u0 * this.w - PAD / 2, (1 - c.v1) * this.h - PAD / 2, w + PAD, h + PAD);
    g.clip();
    g.translate(c.u0 * this.w, (1 - c.v1) * this.h);
    draw(g, w, h);
    g.restore();
    this.tex.needsUpdate = true;
  }
  get used() {
    const r = this.rows[this.rows.length - 1];
    return (r.y + r.h) / this.h;
  }
}
/** Краски, у которых свой материал важен. Остальное красится в атласе и рисуется одним вызовом. */
const KEEP = /^(plywood|steel|glass|glassAmber|liquidDev|liquidClear|glowDial)$/,
  SAME: Partial<Record<string, MatName>> = { maple: 'plywood', chrome: 'steel', galvan: 'steel', aluminium: 'steel', steelDark: 'steel' },
  GLOSS: Record<string, number> = {
    porcelain: 1, enamelWhite: 0.9, enamelBlack: 0.7, enamelRed: 0.8, enamelGreen: 0.75, enamelGrey: 0.6, bakelite: 0.9, ivory: 0.55, walnutDark: 0.65, rubberBlack: 0.45,
    silkRed: 0.6, apron: 0.45, eyeDark: 0.8, cordBrown: 0.3, brass: 0.95, steel: 0.95, chrome: 1, galvan: 0.6, aluminium: 0.8, steelDark: 0.7, maple: 0.3, cork: 0.05, glowDial: 0.4,
  };
const BROWN = 0x5f2f12;
interface Mover { from: number; n: number; pivot: THREE.Vector3; axis: THREE.Vector3; a: number; v: number; shown: number; stiff: number; drag: number; max: number }
export class LabKit {
  readonly paper: Atlas;
  readonly ink: Atlas;
  /** Непрозрачный: бумага и краска. Цвет в вершинах, блеск в их альфе. */
  readonly sheet: THREE.MeshStandardMaterial;
  /** Прозрачный: следы и мягкие тени. */
  readonly stain: THREE.MeshBasicMaterial;
  readonly room = new THREE.Group();
  taps = 0;
  private cells = new Map<string, Cell>();
  private moverGeo: THREE.BufferGeometry[] = [];
  private moverCount = 0;
  private movers: Mover[] = [];
  private rest!: { p: Float32Array; n: Float32Array };
  private moving?: THREE.Mesh;
  constructor(readonly ctx: Ctx) {
    this.paper = new Atlas(ctx, 2048, 2048, true);
    this.ink = new Atlas(ctx, 512, 512, false);
    this.sheet = dress(new THREE.MeshStandardMaterial({ name: 'labPaper', map: this.paper.tex, roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), { grime: 0.06, fiber: 1, fiberK: 0.05, fiberT: 0.25, thin: 0.12 }, ctx.quality.level > 0);
    this.sheet.onBeforeCompile = function (this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms) {
      setLook.call(this, s);
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.13, vColor.a );\ndiffuseColor.a = 1.0;');
    } as never;
    this.sheet.customProgramCacheKey = () => 'lab-paper';
    this.stain = new THREE.MeshBasicMaterial({ name: 'labStain', map: this.ink.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // крупное вперёд: так листы плотнее ложатся в атлас
    for (const [id, p] of Object.entries(PAGES).sort((a, b) => b[1].h * b[1].dens - a[1].h * a[1].dens)) this.cells.set(id, this.paper.cell(p.w * p.dens, p.h * p.dens, p.draw));
    for (const [id, p] of Object.entries(STAINS).sort((a, b) => b[1].h - a[1].h)) this.cells.set('~' + id, this.ink.cell(p.w, p.h, p.draw));
  }
  /** Напечатать снимки с плёнок соседей, когда плёнки загрузятся. */
  prints() {
    const list = Object.entries(PAGES).flatMap(([id, p]) => ('later' in p ? [[id, p.later as Later] as [string, Later]] : []));
    develops(list, p => this.ctx.assets.url(p), (id, d) => this.paper.redraw(this.cells.get(id)!, d));
  }
  /** Лист из атласа лицом к +Z, центр в нуле; bend гнёт его: (u, v сверху) → z; r — обернуть вокруг склянки. */
  page(id: PageId, o: { k?: number; gloss?: number; nx?: number; ny?: number; bend?: (u: number, v: number) => number; r?: number } = {}) {
    const p = PAGES[id],
      k = o.k ?? 1,
      soft = o.bend || o.r,
      g = new THREE.PlaneGeometry(p.w * k, p.h * k, o.nx ?? (soft ? 8 : 1), o.ny ?? (o.bend ? 6 : 1)),
      a = g.attributes.position as THREE.BufferAttribute,
      uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      if (o.bend) a.setZ(i, o.bend(uv.getX(i), 1 - uv.getY(i)));
      if (o.r) {
        const t = a.getX(i) / o.r;
        a.setX(i, Math.sin(t) * o.r);
        a.setZ(i, Math.cos(t) * o.r);
      }
    }
    if (soft) g.computeVertexNormals();
    return this.mesh(this.map(g, this.cells.get(id)!), 0xffffff, o.gloss ?? 0);
  }
  /** Круглый листок радиуса r лицом к +Z: циферблат. */
  round(id: PageId, r: number, gloss = 0) {
    return this.mesh(this.map(new THREE.CircleGeometry(r, 40), this.cells.get(id)!), 0xffffff, gloss);
  }
  private map(g: THREE.BufferGeometry, c: Cell) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u0 + (c.u1 - c.u0) * uv.getX(i), c.v0 + (c.v1 - c.v0) * uv.getY(i));
    return g;
  }
  private mesh(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, gloss = 0) {
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, gloss], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(a, 4));
    return new THREE.Mesh(g, this.sheet);
  }
  /** Одноцветное тело: все точки развёртки в белом углу атласа. */
  solid(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, gloss = 0) {
    const n = g.attributes.position.count,
      uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set(this.paper.white, i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return this.mesh(g, color, gloss);
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, gloss = 0) {
    return this.solid(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, gloss);
  }
  /** След или тень на столе w×d метров. */
  spot(id: StainId, w: number, d: number, at: At, ry = 0, to: THREE.Object3D = this.room) {
    const m = new THREE.Mesh(this.map(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.cells.get('~' + id)!), this.stain);
    m.position.set(at[0], at[1] + 0.0006, at[2]);
    m.rotation.y = ry * D;
    to.add(m);
    return m;
  }
  /** Капли: сплюснутые полусферы, живут одним бликом. */
  drops(list: [number, number, number][], y: number) {
    for (const [x, z, r] of list) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 4, 0, 7, 0, Math.PI / 2).scale(1, 0.38, 1), this.ctx.mats.get('liquidClear'));
      m.position.set(x, y + 0.0004, z);
      this.room.add(m);
    }
  }
  /** Модель, перекрашенная в атлас. tint — подмена цвета по имени материала; shade: 0 — без тени под ней (висит); all — и дерево с металлом в атлас. */
  model(name: string, p: Place, o: { tint?: Record<string, number>; shade?: number; all?: boolean; to?: THREE.Object3D } = {}) {
    const to = o.to ?? this.room,
      g = this.place(this.paint(this.ctx.assets.model(name), o.tint, o.all), p);
    to.add(g);
    if (o.shade !== 0 && p.at) {
      const b = new THREE.Box3().setFromObject(g),
        w = b.max.x - b.min.x,
        d = b.max.z - b.min.z;
      this.spot('shade', w * 1.35 + 0.012, d * 1.35 + 0.012, [(b.min.x + b.max.x) / 2, p.at[1] - 0.0002, (b.min.z + b.max.z) / 2 + 0.003], 0, to);
    }
    return g;
  }
  private paint<T extends THREE.Object3D>(root: T, tint: Record<string, number> = {}, all = false): T {
    root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material === this.sheet || m.material === this.stain) return;
      const mat = m.material as THREE.MeshStandardMaterial,
        n = mat.name;
      m.castShadow = false;
      if (!all && tint[n] === undefined && SAME[n]) m.material = this.ctx.mats.get(SAME[n]!);
      // аптечное стекло бурое, а не оранжевое
      else if (!all && n === 'glassAmber') m.material = this.ctx.mats.tint(n, BROWN);
      else if (all || tint[n] !== undefined || !KEEP.test(n)) {
        const c = tint[n] !== undefined ? new THREE.Color(tint[n]) : mat.color.clone().multiplyScalar(1 / (mat.userData.gain ?? 1)),
          q = this.solid(m.geometry.clone(), c, GLOSS[n] ?? 0);
        m.geometry = q.geometry;
        m.material = this.sheet;
      }
    });
    return root;
  }
  place<T extends THREE.Object3D>(g: T, p: Place) {
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    g.rotation.set((p.rx ?? 0) * D, (p.ry ?? 0) * D, (p.rz ?? 0) * D, 'YXZ');
    if (p.k) g.scale.setScalar(p.k);
    return g;
  }
  put<T extends THREE.Object3D>(g: T, p: Place, to: THREE.Object3D = this.room) {
    to.add(this.place(g, p));
    return g;
  }
  /** Лист на стене: держится на кнопке, низ отстаёт. */
  hang(id: PageId, at: At, ry = 0, rz = 0, k = 1, pin = 0x9a2f24) {
    const p = PAGES[id],
      s = 0.003 + p.h * k * 0.02,
      g = this.page(id, { k, bend: (u, v) => 0.0015 + s * v * v + 0.0012 * Math.sin(u * 5 + v * 3) * v });
    this.put(g, { at, ry, rz });
    this.put(this.solid(new THREE.CylinderGeometry(0.0042, 0.0046, 0.003, 10).rotateX(Math.PI / 2), pin, 0.8), { at: [0, p.h * k * 0.478, 0.004] }, g);
    return g;
  }
  /** Предмет, который качается вокруг точки at по оси axis. Все такие вещи лежат в одной сетке: двигаются только их вершины. Возвращает толчок. */
  mover(o: THREE.Object3D, at: At, axis: At, s: { stiff?: number; drag?: number; max?: number } = {}) {
    const m: Mover = { from: this.moverCount, n: 0, pivot: new THREE.Vector3(...at), axis: new THREE.Vector3(...axis).normalize(), a: 0, v: 0, shown: 0, stiff: s.stiff ?? 60, drag: s.drag ?? 1.6, max: s.max ?? 0.5 };
    o.removeFromParent();
    o.updateWorldMatrix(true, true);
    o.traverse(q => {
      const c = q as THREE.Mesh;
      if (!c.isMesh || c.material !== this.sheet) return;
      const g = plain(c).applyMatrix4(c.matrixWorld);
      this.moverGeo.push(g);
      m.n += g.attributes.position.count;
    });
    this.moverCount += m.n;
    this.movers.push(m);
    return {
      push: (v: number) => void (m.v += v),
      /** Поставить угол сразу, без пружины. */
      set: (a: number) => void ((m.a = a), (m.v = 0), this.pose(m)),
    };
  }
  private pose(m: Mover) {
    const mesh = this.moving;
    if (!mesh || m.a === m.shown) return;
    m.shown = m.a;
    const p = mesh.geometry.attributes.position as THREE.BufferAttribute,
      n = mesh.geometry.attributes.normal as THREE.BufferAttribute,
      { x, y, z } = m.axis,
      { x: cx, y: cy, z: cz } = m.pivot,
      c = Math.cos(m.a),
      s = Math.sin(m.a),
      turn = (from: Float32Array, to: Float32Array, i: number, ox: number, oy: number, oz: number) => {
        const a = from[i] - ox,
          b = from[i + 1] - oy,
          d = from[i + 2] - oz,
          k = (a * x + b * y + d * z) * (1 - c);
        to[i] = ox + a * c + (y * d - z * b) * s + x * k;
        to[i + 1] = oy + b * c + (z * a - x * d) * s + y * k;
        to[i + 2] = oz + d * c + (x * b - y * a) * s + z * k;
      };
    for (let i = m.from * 3, e = i + m.n * 3; i < e; i += 3) {
      turn(this.rest.p, p.array as Float32Array, i, cx, cy, cz);
      turn(this.rest.n, n.array as Float32Array, i, 0, 0, 0);
    }
    p.addUpdateRange(m.from * 3, m.n * 3);
    n.addUpdateRange(m.from * 3, m.n * 3);
    p.needsUpdate = n.needsUpdate = true;
  }
  swing(dt: number) {
    const h = Math.min(dt, 0.04);
    for (const m of this.movers) {
      if (Math.abs(m.v) < 2e-3 && Math.abs(m.a) < 4e-4) continue;
      if (m.stiff <= 0) continue;
      m.v += (-m.a * m.stiff - m.v * m.drag) * h;
      m.a = Math.max(-m.max, Math.min(m.max, m.a + m.v * h));
      this.pose(m);
    }
  }
  /** Верх предмета под точкой: чужие модели могут сдвинуться, вещи останутся на них. */
  top(x: number, z: number, from: number, fallback: number, depth = 0.4) {
    const r = new THREE.Raycaster(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0), 0, depth);
    let y = -1;
    for (const q of [this.ctx.fixed, this.ctx.live]) {
      q.updateWorldMatrix(true, true);
      const h = r.intersectObject(q, true).find(i => i.object.visible && (i.object as THREE.Mesh).isMesh);
      if (h) y = Math.max(y, h.point.y);
    }
    return y < 0 ? fallback : y;
  }
  /** Реплика по касанию; несколько идут по кругу. */
  tap(id: string, label: string, say: string | string[], size: At, at: At, o: { sound?: SoundName; fx?: () => void } = {}) {
    const L = typeof say === 'string' ? [say] : say,
      pos = new THREE.Vector3(...at);
    let n = -1;
    this.ctx.taps.add({
      id: 'decor:lab-' + id,
      label,
      obj: tapBox(this.ctx.live, [...size], [...at]),
      say: () => L[(n = (n + 1) % L.length)],
      onTap: () => {
        if (o.sound) this.ctx.audio.play(o.sound, { pos, gain: 0.6 });
        o.fx?.();
      },
    });
    this.taps++;
  }
  finish() {
    this.paper.tex.needsUpdate = this.ink.tex.needsUpdate = true;
    for (const m of fuse([this.room], [2.8, 0, -1.8], 'labDecor')) this.ctx.fixed.add(m);
    const g = this.moverGeo.length ? mergeGeometries(this.moverGeo) : null;
    if (!g) return;
    this.rest = { p: (g.attributes.position.array as Float32Array).slice(), n: (g.attributes.normal.array as Float32Array).slice() };
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += 0.1;
    const m = (this.moving = new THREE.Mesh(g, this.sheet));
    m.name = 'labMovers';
    m.receiveShadow = true;
    m.userData.dynamic = true;
    this.ctx.live.add(m);
    this.moverGeo = [];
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
function fuse(roots: THREE.Object3D[], at: At, name: string) {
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
