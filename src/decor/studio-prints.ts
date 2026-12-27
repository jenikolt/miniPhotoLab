// Портреты двадцати лет работы: карточки листа studio-prints в тонах разных лет, паспарту и рамы.
import * as THREE from 'three';
import type { MatName } from '../core/types';
import { type At, type Cell, type G2, type Kit, type Pose } from './kit';
import { serif } from './studio-pages';
/** Порядок карточек в assets/textures/studio-prints.webp, см. tools/textures/studio_prints.py. */
const ORDER = ['perrin', 'dame', 'soldat', 'jumelles', 'baryton', 'grandmere', 'mariee', 'capitaine', 'cuisinier', 'marin', 'lutteur', 'bouge', 'famille', 'noces', 'professeur', 'cycliste', 'fillette', 'colonel', 'poete', 'modiste', 'etudiant', 'commis', 'veuve', 'soeur', 'cheval', 'pigeon', 'chapeau', 'impasse', 'statue', 'cluny'] as const;
export type PrintId = (typeof ORDER)[number];
const W = 208,
  H = 288,
  COLS = 6;
type Rgb = [number, number, number];
/** Тон отпечатка: тени, середина, света. Альбумин желтеет, золото уводит в сливовый. */
const TONES: Record<string, [Rgb, Rgb, Rgb]> = {
  sepia: [[44, 24, 14], [146, 98, 60], [240, 222, 186]],
  plum: [[36, 20, 28], [128, 90, 88], [240, 226, 206]],
  brown: [[34, 22, 16], [122, 88, 66], [236, 220, 194]],
  faded: [[104, 72, 44], [178, 142, 98], [240, 224, 184]],
};
const TONE_OF: Partial<Record<PrintId, keyof typeof TONES>> = { perrin: 'plum', grandmere: 'faded', noces: 'faded', capitaine: 'sepia', impasse: 'faded', statue: 'sepia', cluny: 'brown', dame: 'plum', mariee: 'plum', cycliste: 'plum', soldat: 'sepia', veuve: 'brown', baryton: 'brown', poete: 'plum', famille: 'sepia' };
export class Prints {
  private img: HTMLImageElement | null;
  constructor(private k: Kit) {
    this.img = (k.ctx.assets.texture('studio-prints')?.image as HTMLImageElement) ?? null;
    for (const id of ORDER) this.cell(id);
  }
  cell(id: PrintId): Cell {
    return this.k.cell('p:' + id, W, H, g => this.paint(g, id));
  }
  private paint(g: G2, id: PrintId) {
    const i = ORDER.indexOf(id),
      tone = TONES[TONE_OF[id] ?? (['sepia', 'plum', 'brown'] as const)[i % 3]];
    if (!this.img) {
      g.fillStyle = `rgb(${tone[1].join()})`;
      g.fillRect(0, 0, W, H);
      return;
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const q = c.getContext('2d', { willReadFrequently: true })!;
    q.drawImage(this.img, (i % COLS) * W, Math.floor(i / COLS) * H, W, H, 0, 0, W, H);
    const d = q.getImageData(0, 0, W, H),
      lut = new Uint8ClampedArray(768);
    for (let v = 0; v < 256; v++) {
      const t = v / 255,
        a = t < 0.5 ? tone[0] : tone[1],
        b = t < 0.5 ? tone[1] : tone[2],
        e = t < 0.5 ? t * 2 : t * 2 - 1;
      for (let j = 0; j < 3; j++) lut[v * 3 + j] = a[j] + (b[j] - a[j]) * e;
    }
    for (let p = 0; p < d.data.length; p += 4) {
      const v = d.data[p] * 3;
      d.data[p] = lut[v];
      d.data[p + 1] = lut[v + 1];
      d.data[p + 2] = lut[v + 2];
    }
    q.putImageData(d, 0, 0);
    g.drawImage(c, 0, 0);
  }
  /** Карточка на картоне: снимок h высотой, поля, внизу тиснёная подпись. Лицо к +Z, низ на y = 0. */
  card(id: PrintId, h: number, mount: 'cream' | 'plum' | 'green' | 'black' = 'cream') {
    const k = this.k,
      w = (h * W) / H,
      m = h * 0.07,
      foot = h * 0.17,
      g = new THREE.Group(),
      color = { cream: 0xe9dcc0, plum: 0x57303a, green: 0x3f4d40, black: 0x231f20 }[mount],
      dark = mount !== 'cream',
      B = w + m * 2,
      A = h + m + foot;
    k.put(k.box(B, A, 0.002, color, dark ? 0.15 : 0), { at: [0, A / 2, 0] }, g);
    k.put(k.leaf(w, h, this.cell(id), 0.45), { at: [0, foot + h / 2, 0.0018] }, g);
    const c = k.cell('stamp:' + mount, 150, 30, (q, a, b) => {
      q.fillStyle = '#' + color.toString(16).padStart(6, '0');
      q.fillRect(-4, -4, a + 8, b + 8);
      q.fillStyle = dark ? '#d5ab58' : '#7a5a3a';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = serif(21, 700);
      q.fillText('V VE PERRIN', a / 2, b / 2 + 1);
    });
    k.put(k.leaf(B * 0.7, B * 0.14, c), { at: [0, foot * 0.48, 0.0018] }, g);
    return g;
  }
  /** Снимок в раме: h — высота снимка, mat — поле паспарту. Лицо к +Z, центр в нуле. */
  frame(id: PrintId | Cell, h: number, o: { mat?: number; wood?: MatName | number; bar?: number; oval?: boolean; board?: number; ratio?: number } = {}) {
    const k = this.k,
      w = h * (o.ratio ?? W / H),
      p = o.mat ?? h * 0.12,
      bar = o.bar ?? 0.03,
      g = new THREE.Group(),
      cell = typeof id === 'string' ? this.cell(id) : id,
      B = w + p * 2,
      A = h + p * 2;
    if (o.oval) {
      const e = new THREE.CircleGeometry(0.5, 40).scale(w, h, 1);
      k.put(k.mesh(k.map(e, cell), 0xffffff, 0.45), { at: [0, 0, 0.007] }, g);
      k.put(k.solid(new THREE.CircleGeometry(0.5, 40).scale(B, A, 1), o.board ?? 0xe7dabd), { at: [0, 0, 0.005] }, g);
      g.add(this.bars(ellipse(B, A, 44), bar, o.wood ?? 'walnut', true));
    } else {
      k.put(k.leaf(w, h, cell, 0.45), { at: [0, 0, 0.007] }, g);
      if (p > 0) k.put(k.solid(new THREE.PlaneGeometry(B, A), o.board ?? 0xe7dabd), { at: [0, 0, 0.005] }, g);
      g.add(this.bars([[-B / 2, -A / 2], [B / 2, -A / 2], [B / 2, A / 2], [-B / 2, A / 2]], bar, o.wood ?? 'walnut', false));
    }
    return g;
  }
  /** Багет вдоль контура: стык на ус, волокно по длине рейки. */
  private bars(P: [number, number][], bar: number, wood: MatName | number, smooth: boolean) {
    // профиль: наружу от края снимка и вперёд от стены
    const S: [number, number][] = [[-0.12, 0.009], [0.1, 0.02], [0.45, 0.017], [0.7, 0.025], [1, 0.02], [1, 0]],
      n = P.length,
      pos: number[] = [],
      uv: number[] = [],
      out = P.map((p, i) => {
        const a = P[(i + n - 1) % n],
          b = P[(i + 1) % n],
          u = norm(p[0] - a[0], p[1] - a[1]),
          v = norm(b[0] - p[0], b[1] - p[1]),
          m = [u[1] + v[1], -u[0] - v[0]],
          l = 1 + u[0] * v[0] + u[1] * v[1];
        return [m[0] / l, m[1] / l];
      });
    let len = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        L = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]),
        at = (q: number, s: number) => [P[q][0] + out[q][0] * S[s][0] * bar, P[q][1] + out[q][1] * S[s][0] * bar, S[s][1] * (0.4 + bar * 20)];
      for (let s = 0; s + 1 < S.length; s++) {
        const a = at(i, s), b = at(j, s), c = at(j, s + 1), d = at(i, s + 1);
        pos.push(...a, ...d, ...c, ...a, ...c, ...b);
        const v0 = (s / S.length) * bar * 1.6, v1 = ((s + 1) / S.length) * bar * 1.6;
        uv.push(len, v0, len, v1, len + L, v1, len, v0, len + L, v1, len + L, v0);
      }
      len += L;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    // контур против часовой: лицо к зрителю
    const nz = g.attributes.normal as THREE.BufferAttribute;
    if (nz.getZ(6) < 0) {
      for (let i = 0; i < pos.length; i += 9) for (let j = 0; j < 3; j++) [pos[i + 3 + j], pos[i + 6 + j]] = [pos[i + 6 + j], pos[i + 3 + j]];
      for (let i = 0; i < uv.length; i += 6) for (let j = 0; j < 2; j++) [uv[i + 2 + j], uv[i + 4 + j]] = [uv[i + 4 + j], uv[i + 2 + j]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
    }
    // овал гладкий вдоль контура: нормали соседних реек усредняются, грани профиля остаются
    if (smooth) {
      const q = g.attributes.normal as THREE.BufferAttribute,
        per = (S.length - 1) * 6,
        sum = new Map<string, THREE.Vector3>(),
        key = (i: number) => `${Math.floor((i % per) / 6)}:${pos[i * 3].toFixed(4)}:${pos[i * 3 + 1].toFixed(4)}:${pos[i * 3 + 2].toFixed(4)}`,
        v = new THREE.Vector3();
      for (let i = 0; i < q.count; i++) sum.set(key(i), (sum.get(key(i)) ?? new THREE.Vector3()).add(v.fromBufferAttribute(q, i)));
      for (let i = 0; i < q.count; i++) (v.copy(sum.get(key(i))!).normalize(), q.setXYZ(i, v.x, v.y, v.z));
    }
    return typeof wood === 'number' ? this.k.solid(g, wood, 0.6) : new THREE.Mesh(g, this.k.ctx.mats.get(wood));
  }
  /** Подставка-ножка сзади, чтобы рамка стояла на столе. */
  stand(id: PrintId, h: number, p: Pose, to: THREE.Object3D, o: Parameters<Prints['frame']>[2] = {}) {
    const g = new THREE.Group(),
      f = this.frame(id, h, o),
      low = h / 2 + (o.mat ?? h * 0.12) + (o.bar ?? 0.03);
    f.position.y = low * Math.cos(0.2);
    f.rotation.x = -0.2;
    g.add(f);
    const leg = this.k.box(0.02, low * 1.25, 0.004, 0x3a2a20);
    leg.position.set(0, low * 0.6, -low * 0.42);
    leg.rotation.x = 0.36;
    g.add(leg);
    return this.k.put(g, p, to);
  }
  hang(id: PrintId | Cell, h: number, at: At, ry: number, to: THREE.Object3D, o: Parameters<Prints['frame']>[2] & { rz?: number } = {}) {
    return this.k.put(this.frame(id, h, o), { at, ry, rz: o.rz ?? 0 }, to);
  }
}
const norm = (x: number, y: number) => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
const ellipse = (w: number, h: number, n: number) => Array.from({ length: n }, (_, i) => [(w / 2) * Math.cos((i / n) * 6.28319), (h / 2) * Math.sin((i / n) * 6.28319)] as [number, number]);
