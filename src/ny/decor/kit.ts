// Набор декораторов Нью-Йорка: атлас бумаг и мелкой краски одним материалом, модели, касания, слияние. Каждый заводит свой Kit.
//   const k = new Kit(ctx, 'lab');            // свой атлас 2048
//   k.model('nb_bottle', { at: [3, 1.2, -2] }, k.root);
//   k.put(k.leaf(0.2, 0.15, k.cell('rules', 400, 300, draw)), { at, ry: -90 }, k.root);
//   k.tap('bottle', 'Бутыль', ['Реплика.'], [0.2, 0.3, 0.2], [3, 1.3, -2], { sound: 'tap' });
//   k.finish();                               // слить неподвижное; подвижное — k.loose()
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dress, setLook } from '../../art/shade';
import { tapBox } from '../../core/taps';
import type { Ctx, SoundName } from '../types';
export type At = readonly [number, number, number];
export type G2 = CanvasRenderingContext2D;
export type Draw = (g: G2, w: number, h: number) => void;
export type Color = THREE.ColorRepresentation;
export interface Cell { u0: number; v0: number; u1: number; v1: number }
interface Slot extends Cell { x: number; y: number; w: number; h: number }
/** Место: углы в градусах, порядок поворота YXZ; k — масштаб. */
export interface Place { at?: At; ry?: number; rx?: number; rz?: number; k?: number }
export interface Paint { /** имя материала → цвет краски; названное стекло станет глухим: минус вызов */ tint?: Record<string, number>; /** перекрасить и дерево: одна сетка */ all?: boolean }
export const RAD = Math.PI / 180;
const PAD = 4,
  /** Эти материалы остаются библиотечными и склеиваются с мебелью; прочее красится в атласе вершинным цветом. */
  KEEP = /^(maple|oak|walnut|steelDark|brass|glass.*|glow.*|liquid.*)$/,
  /** Блеск краски 0..1: металл, эмаль, лак. */
  GLOSS: Record<string, number> = {
    porcelain: 1, enamelWhite: 0.9, enamelBlack: 0.8, enamelGrey: 0.65, enamelGreen: 0.65, enamelRed: 0.7, bakelite: 0.8, chrome: 1, steel: 0.7, galvan: 0.5, aluminium: 0.6,
    zinc: 0.5, copper: 0.7, castIron: 0.35, iron: 0.45, crinkle: 0.25, ivory: 0.6, eyeDark: 1, leatherBrown: 0.45, leatherBellows: 0.35, filmBase: 0.8, wax: 0.4, gold: 0.8, brassOld: 0.7, silkRed: 0.4, silkCream: 0.3, card: 0.05,
  };
/** Холст с полками: лист встаёт на самую подходящую по высоте. Высокое добавлять первым. */
class Atlas {
  private rows: { x: number; y: number; h: number }[] = [{ x: 12, y: 0, h: 40 }];
  private g: G2;
  readonly tex: THREE.CanvasTexture;
  readonly white: [number, number];
  constructor(ctx: Ctx, private name: string, readonly size: number) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    this.g = c.getContext('2d')!;
    this.g.fillStyle = '#fff';
    this.g.fillRect(0, 0, size, size);
    this.white = [4 / size, 1 - 4 / size];
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = ctx.quality.mobile ? 4 : 8;
  }
  add(w: number, h: number, draw: Draw): Slot {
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
      console.warn(`Атлас декора «${this.name}» полон`, w, h);
      return { u0: 0, v0: 0.999, u1: 0.001, v1: 1, x: 0, y: 0, w: 1, h: 1 };
    }
    const x = row.x + PAD / 2,
      y = row.y + PAD / 2,
      c = { u0: x / s, v0: 1 - (y + h) / s, u1: (x + w) / s, v1: 1 - y / s, x, y, w, h };
    row.x += W;
    this.paint(c, draw);
    return c;
  }
  paint(c: Slot, draw: Draw) {
    const g = this.g;
    g.save();
    g.beginPath();
    g.rect(c.x - PAD / 2, c.y - PAD / 2, c.w + PAD, c.h + PAD);
    g.clip();
    g.translate(c.x, c.y);
    draw(g, c.w, c.h);
    g.restore();
    this.tex.needsUpdate = true;
  }
  get used() {
    const r = this.rows[this.rows.length - 1];
    return (r.y + r.h) / this.size;
  }
}
export class Kit {
  readonly atlas: Atlas;
  /** Непрозрачный лист: цвет в вершинах, блеск в их альфе. Программа у обоих декораторов одна. */
  readonly sheet: THREE.MeshStandardMaterial;
  /** Сюда складывать неподвижное: finish() сливает его по материалам. */
  readonly root = new THREE.Group();
  private cells = new Map<string, Slot>();
  taps = 0;
  constructor(readonly ctx: Ctx, readonly id: string, size = 2048) {
    this.atlas = new Atlas(ctx, id, size);
    this.sheet = dress(new THREE.MeshStandardMaterial({ name: id + 'Paper', map: this.atlas.tex, roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), { grime: 0.06, fiber: 1, fiberK: 0.05, fiberT: 0.25, thin: 0.12 }, ctx.quality.level > 0);
    this.sheet.onBeforeCompile = function (this: THREE.Material, s: THREE.WebGLProgramParametersWithUniforms) {
      setLook.call(this, s);
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.16, vColor.a );\ndiffuseColor.a = 1.0;');
    } as never;
    this.sheet.customProgramCacheKey = () => 'ny-decor-paper';
  }
  /** Ячейка с рисунком w×h пикселей, один раз на имя. */
  cell(key: string, w: number, h: number, draw: Draw): Cell {
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = this.atlas.add(w, h, draw)));
    return c;
  }
  /** Перерисовать готовую ячейку: картинка догрузилась позже. */
  repaint(key: string, draw: Draw) {
    const c = this.cells.get(key);
    if (c) this.atlas.paint(c, draw);
  }
  map(g: THREE.BufferGeometry, c: Cell) {
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c.u0 + (c.u1 - c.u0) * uv.getX(i), c.v0 + (c.v1 - c.v0) * uv.getY(i));
    return g;
  }
  mesh(g: THREE.BufferGeometry, color: Color = 0xffffff, gloss = 0) {
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, gloss], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(a, 4));
    return new THREE.Mesh(g, this.sheet);
  }
  /** Одноцветное тело: вся развёртка в белом углу атласа. */
  solid(g: THREE.BufferGeometry, color: Color, gloss = 0) {
    const n = g.attributes.position.count,
      uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set(this.atlas.white, i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return this.mesh(g, color, gloss);
  }
  box(w: number, h: number, d: number, color: Color, gloss = 0) {
    return this.solid(new THREE.BoxGeometry(w, h, d), color, gloss);
  }
  /** Лист w×h метров лицом к +Z, середина в нуле; bend(u, v сверху) → z: загнутый угол, прогиб. */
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
  /** Модель набора: краска переносится в вершинный цвет, стекло и дерево остаются библиотечными. */
  model(name: string, p: Place, to?: THREE.Object3D | null, o: Paint = {}) {
    const g = this.place(this.paint(this.ctx.assets.model(name), o), p);
    if (to) to.add(g);
    return g;
  }
  paint<T extends THREE.Object3D>(root: T, o: Paint = {}): T {
    root.traverse(q => {
      const m = q as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material === this.sheet) return;
      const mat = m.material as THREE.MeshStandardMaterial,
        n = mat.name,
        t = o.tint?.[n];
      if (t === undefined && (mat.transparent || /^glow/.test(n) || (!o.all && KEEP.test(n)))) return;
      // у дерева цвет материала поднят под карту
      const gain = (mat.userData.gain as number) ?? 1,
        s = this.solid(m.geometry.clone(), t ?? mat.color.clone().multiplyScalar(1 / gain), GLOSS[n] ?? (n.startsWith('glass') ? 1 : n === 'brass' || n === 'steelDark' ? 0.7 : 0));
      m.geometry = s.geometry;
      m.material = this.sheet;
    });
    return root;
  }
  place<T extends THREE.Object3D>(g: T, p: Place) {
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    g.rotation.set((p.rx ?? 0) * RAD, (p.ry ?? 0) * RAD, (p.rz ?? 0) * RAD, 'YXZ');
    if (p.k) g.scale.setScalar(p.k);
    return g;
  }
  put<T extends THREE.Object3D>(g: T, p: Place, to: THREE.Object3D = this.root) {
    to.add(this.place(g, p));
    return g;
  }
  /** Подвижное: слить группу в одну сетку на материал и отдать живым. Дочерние узлы names остаются отдельными, ось у них своя. */
  loose(src: THREE.Object3D, names: string[] = [], cast = false) {
    const node = new THREE.Group(),
      kids: Record<string, THREE.Object3D> = {};
    node.position.copy(src.position);
    node.quaternion.copy(src.quaternion);
    node.scale.copy(src.scale);
    src.removeFromParent();
    src.position.set(0, 0, 0);
    src.quaternion.identity();
    src.scale.setScalar(1);
    src.updateMatrixWorld(true);
    for (const n of names) {
      const q = src.getObjectByName(n);
      if (!q) continue;
      const g = new THREE.Group(),
        o = q.getWorldPosition(new THREE.Vector3());
      g.name = n;
      g.position.copy(o);
      q.removeFromParent();
      q.position.copy(o);
      q.updateMatrixWorld(true);
      for (const m of fuse([q], [o.x, o.y, o.z], n)) {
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
  /** Касание: коробка size с серединой at, реплики по кругу. Держать подальше от предметов текущей работы. */
  tap(id: string, label: string, say: string | string[], size: At, at: At, o: { sound?: SoundName; fx?: () => void; ry?: number } = {}) {
    const L = typeof say === 'string' ? [say] : say,
      pos = new THREE.Vector3(...at),
      obj = tapBox(this.ctx.live, [...size], [...at]);
    let n = -1;
    if (o.ry) obj.rotation.y = o.ry * RAD;
    this.ctx.taps.add({
      id: `decor:${this.id}:${id}`,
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
  /** Слить неподвижное по материалам и отдать миру. */
  finish(at: At = [0, 0, 0]) {
    for (const m of fuse([this.root], at, this.id + 'Decor')) this.ctx.fixed.add(m);
    if (this.ctx.qa) this.ctx.scene.userData[this.id + 'Decor'] = { atlas: this.atlas.used, taps: this.taps };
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
      console.warn('Декор: не слилось', mat.name);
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
// ───── рисование бумаг: шрифты и простые приёмы ─────
/** Записки от руки. */
export const hand = (px: number) => `400 ${px}px "Neucha", cursive`;
/** Плакатный узкий. */
export const caps = (px: number, w: 500 | 600 = 600) => `${w} ${px}px "Oswald", sans-serif`;
/** Мелкий печатный. */
export const sans = (px: number) => `500 ${px}px "Alegreya Sans", sans-serif`;
/** Бумага: заливка с запасом за край ячейки и чуть потемневшие края. */
export function sheetOf(g: G2, w: number, h: number, c = '#efe8d6', edge = 'rgba(90,70,40,.22)') {
  g.fillStyle = c;
  g.fillRect(-4, -4, w + 8, h + 8);
  const r = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  r.addColorStop(0, 'rgba(0,0,0,0)');
  r.addColorStop(1, edge);
  g.fillStyle = r;
  g.fillRect(-4, -4, w + 8, h + 8);
}
export function text(g: G2, s: string, x: number, y: number, font: string, color = '#2a2622', align: CanvasTextAlign = 'center') {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
export function rule(g: G2, x0: number, x1: number, y: number, c = '#8a7a62', t = 1.5) {
  g.fillStyle = c;
  g.fillRect(x0, y - t / 2, x1 - x0, t);
}
