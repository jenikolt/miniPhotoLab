// Увеличитель: негатив, луч на листе, карта выдержек, проявка, контактный лист и пробная полоска.
// Свет копится в карте 80×80 на процессоре, поэтому одинаковые движения дают одинаковый снимок; картинки рисует видеокарта, только когда что-то изменилось.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { BLANK, falloff, GRADE, MAP, measure, NEG, secondsFor, sheetRatio, span, type Crop, type Neg, type Paper, type Spot, type Stats } from './paper';
import { PRINT } from './paper-glsl';
import { createPasses } from './passes';
export type { Crop, Neg, Paper, Spot, Stats };
/** Тень над листом. u, v — 0..1 по листу, v вниз; size — радиус в долях высоты листа. */
export type ShadowKind = 'none' | 'wand' | 'hand' | 'hole' | 'edge';
export interface Shadow { kind: ShadowKind; u: number; v: number; size: number }
const KINDS: ShadowKind[] = ['none', 'wand', 'hand', 'hole', 'edge'];
/** Полутень: инструмент держат между объективом и бумагой, край мягкий. */
export const SOFT = 0.055;
const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Сколько света доходит до точки u, v. ratio — ширина листа к высоте. То же считает шейдер. */
export function shadow(s: Shadow, ratio: number, u: number, v: number) {
  if (s.kind === 'none') return 1;
  const x = (u - s.u) * ratio,
    y = v - s.v,
    r = s.size,
    disc = (a: number, b: number, q: number) => 1 - step(q - SOFT, q + SOFT, Math.hypot(a, b));
  if (s.kind === 'wand') return 1 - disc(x, y, r);
  if (s.kind === 'hand') return (1 - disc(x, y * 0.8, r * 1.25)) * (1 - (1 - step(r * 0.55 - SOFT, r * 0.55 + SOFT, Math.abs(x))) * step(-SOFT, SOFT, y));
  if (s.kind === 'hole') return disc(x, y, r);
  return 1 - step(-SOFT, SOFT, y);
}
/** Плёнка на контактном листе, доли листа: 3 полоски по 4 кадра. Те же числа в шейдере. */
export const FILM = { x: 0.0433, y: 0.064, dx: 0.22835, dy: 0.298, fx: 0.028, fy: 0.14, fw: 0.944, fh: 0.6126, cols: 4, rows: 3 };
/** Номер кадра (с нуля) под точкой листа или -1. */
export function frameAt(u: number, v: number) {
  const c = (u - FILM.x) / FILM.dx,
    r = (v - FILM.y) / FILM.dy;
  return c >= 0 && c < FILM.cols && r >= 0 && r - Math.floor(r) < 0.8928 && r < FILM.rows ? Math.floor(r) * FILM.cols + Math.floor(c) : -1;
}
/** Середина и размеры кадра на контактном листе. */
export function frameBox(i: number) {
  const c = i % FILM.cols,
    r = Math.floor(i / FILM.cols),
    w = FILM.dx * FILM.fw,
    h = FILM.dy * FILM.fh;
  return { x: FILM.x + FILM.dx * (c + FILM.fx) + w / 2, y: FILM.y + FILM.dy * (r + FILM.fy) + h / 2, w, h };
}
/** Пробная полоска: пять клеток одного места, у каждой своя выдержка и свой фильтр. */
export interface Band { spot: Spot; steps: number[]; filters: number[]; dev: number }
export interface EnlargerSpec {
  /** Лист лёжа и полоска, метры. */
  sheet: { w: number; h: number };
  strip: { w: number; h: number };
  /** Диаметр увеличенной картинки в лупе и глазка для зерна, метры. */
  lens: number;
  grain: number;
}
const flat = (w: number, h: number, nx = 1, nz = 1) => new THREE.PlaneGeometry(w, h, nx, nz).rotateX(-Math.PI / 2);
export function createEnlarger(ctx: Ctx, spec: EnlargerSpec) {
  const gpu = createPasses(ctx.renderer),
    big = ctx.quality.level > 1,
    H = big ? 1024 : 820,
    W = Math.round(H * 1.25),
    print = gpu.picture(W, H, big ? 8 : 4),
    beam = gpu.picture(big ? 1024 : 640, big ? 820 : 512),
    strip = gpu.picture(big ? 1536 : 1024, big ? 410 : 274),
    contact = gpu.picture(big ? 2048 : 1280, big ? 1640 : 1024, 8),
    lens = gpu.picture(512, 512),
    eye = gpu.picture(512, 512);
  const seconds = new Float32Array(MAP.w * MAP.h),
    halves = new Uint16Array(MAP.w * MAP.h),
    mapT = new THREE.DataTexture(halves, MAP.w, MAP.h, THREE.RedFormat, THREE.HalfFloatType);
  mapT.minFilter = mapT.magFilter = THREE.LinearFilter;
  mapT.needsUpdate = true;
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  none.needsUpdate = true;
  // пометки карандашом на контактном листе
  const marks = document.createElement('canvas');
  marks.width = 1280;
  marks.height = 1024;
  const marksT = new THREE.CanvasTexture(marks);
  marksT.colorSpace = THREE.NoColorSpace;
  const U: Record<string, THREE.IUniform> = {
    tNeg: { value: none }, tMap: { value: mapT }, tMarks: { value: marksT }, uMode: { value: 0 }, uHas: { value: 0 }, uLight: { value: 1 }, uS: { value: GRADE[5] },
    uDev: { value: 0 }, uUneven: { value: 0 }, uFlash: { value: 0 }, uSoft: { value: 0 }, uWet: { value: 0 }, uPunch: { value: 0 }, uNegRatio: { value: 1.5 }, uGlow: { value: 1 }, uFrames: { value: 12 }, uSeed: { value: 0 },
    uCrop: { value: new THREE.Vector4(0.5, 0.5, 1, 1) }, uView: { value: new THREE.Vector4(0.5, 0.5, 1, 1) }, uBand: { value: new THREE.Vector4(0.5, 0.5, 0.2, 0.2) }, uTint: { value: new THREE.Color(1, 0.93, 0.8) },
    uSteps: { value: [0, 0, 0, 0, 0] }, uGrades: { value: [1, 1, 1, 1, 1] }, uTool: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector3(0.5, 0.5, SOFT) }, uRatio: { value: 1.25 },
  },
    mat = gpu.pass(PRINT, U);
  // ——— предметы
  const std = (name: string, o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ name, roughness: 0.7, ...o }),
    group = (name: string, w: number, h: number, front: THREE.MeshStandardMaterial) => {
      const root = new THREE.Group(),
        g = flat(w, h, 12, 10),
        p = g.attributes.position;
      // лист не идеально плоский
      for (let i = 0; i < p.count; i++) p.setY(i, 0.0009 * Math.sin(p.getZ(i) * 31 + p.getX(i) * 22));
      g.computeVertexNormals();
      const a = new THREE.Mesh(g, front),
        b = new THREE.Mesh(g, std(name + 'Back', { color: 0xe9e2d0, roughness: 0.9, side: THREE.BackSide }));
      a.receiveShadow = a.castShadow = b.receiveShadow = true;
      root.name = name;
      root.userData.dynamic = true;
      root.visible = false;
      root.add(a, b);
      ctx.live.add(root);
      return root;
    };
  const sheetM = std('sheetPrint', { map: print.texture, emissive: 0xffffff, emissiveMap: beam.texture, emissiveIntensity: 0 }),
    stripM = std('stripPrint', { map: strip.texture, emissive: 0xffffff, emissiveMap: beam.texture, emissiveIntensity: 0 }),
    sheet = group('sheet', spec.sheet.w, spec.sheet.h, sheetM),
    stripO = group('strip', spec.strip.w, spec.strip.h, stripM),
    contactO = group('contact', spec.sheet.w, spec.sheet.h, std('contactPrint', { map: contact.texture, roughness: 0.4 })),
    disc = (name: string, d: number, t: THREE.Texture) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(d / 2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name, map: t, toneMapped: false }));
      m.name = name;
      m.userData.dynamic = true;
      m.visible = false;
      ctx.live.add(m);
      return m;
    },
    lensO = disc('lens', spec.lens, lens.texture),
    grainO = disc('grain', spec.grain, eye.texture);
  // луч падает и на полоску: она вырезает из картины листа свою середину (второй набор координат)
  beam.texture.channel = 1;
  for (const [o, w, h] of [[sheet, 1, 1], [stripO, spec.strip.w / spec.sheet.w, spec.strip.h / spec.sheet.h]] as const) {
    const g = (o.children[0] as THREE.Mesh).geometry,
      a = g.attributes.uv.clone();
    for (let i = 0; i < a.count; i++) a.setXY(i, 0.5 + (a.getX(i) - 0.5) * w, 0.5 + (a.getY(i) - 0.5) * h);
    g.setAttribute('uv1', a);
  }
  // ——— состояние
  let neg: Neg | null = null,
    tex: THREE.Texture | null = null,
    roll: THREE.Texture | null = null,
    ratio = 1.5,
    light = 1,
    base = 1,
    tool: Shadow = { kind: 'none', u: 0.5, v: 0.5, size: 0.12 },
    band: Band | null = null,
    glow = 0;
  const crop: Crop = { x: 0.5, y: 0.5, zoom: 1, turned: false },
    paper: Paper = { ...BLANK },
    dirty = { print: true, beam: true, strip: false, contact: false, lens: false, grain: false },
    view = { u: 0.5, v: 0.5 };
  const load = (img: CanvasImageSource) => {
      const t = new THREE.Texture(img as HTMLImageElement);
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    },
    size = (img: CanvasImageSource) => [(img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width, (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height] as const;
  const common = () => {
    U.tNeg.value = tex ?? none;
    U.uHas.value = tex ? 1 : 0;
    U.uNegRatio.value = ratio;
    U.uRatio.value = sheetRatio(crop);
    U.uLight.value = light;
    U.uS.value = GRADE[paper.filter];
    U.uDev.value = paper.dev;
    U.uUneven.value = paper.uneven;
    U.uFlash.value = paper.flash;
    U.uSoft.value = paper.soft;
    const [w, h] = span(crop, ratio);
    (U.uCrop.value as THREE.Vector4).set(crop.x, crop.y, w, h);
  };
  const run = (mode: number, to: THREE.WebGLRenderTarget) => {
    U.uMode.value = mode;
    gpu.draw(mat, to);
  };
  const contactPass = (to: THREE.WebGLRenderTarget, u: number, v: number, w: number, h: number) => {
    U.tNeg.value = roll ?? none;
    (U.uView.value as THREE.Vector4).set(u, v, w, h);
    run(3, to);
  };
  const upload = () => {
    for (let i = 0; i < seconds.length; i++) halves[i] = THREE.DataUtils.toHalfFloat(Math.min(6e4, seconds[i]));
    mapT.needsUpdate = true;
    dirty.print = true;
  };
  const lab = {
    /** Лист: слой XZ лицом +Y, верх к -Z. Показывает отпечаток, под лучом — ещё и негатив. */
    sheet,
    strip: stripO,
    contact: contactO,
    /** Круглая картинка в лупе над контактным листом и в глазке для наводки по зерну. */
    lens: lensO,
    grain: grainO,
    /** Мокрый лист 0..1. */
    wet: { sheet: 0 },
    crop: crop as Readonly<Crop>,
    paper: paper as Readonly<Paper>,
    /** Секунды света по клеткам листа. */
    seconds: seconds as ArrayLike<number>,
    get neg() {
      return neg;
    },
    /** Цвет луча: стекло фильтра. */
    get tint(): THREE.Color {
      return U.uTint.value;
    },
    /** Негатив в рамке: яркость — плотность / 2.2. */
    get negative(): THREE.Texture | null {
      return tex;
    },
    get ratio() {
      return ratio;
    },
    /** Яркость луча при нынешнем увеличении. */
    get light() {
      return light;
    },
    /** Негатив: картинка, где яркость — плотность / 2.2. lightBase — яркость лампы и диафрагмы при zoom 1. */
    load(img: CanvasImageSource, lightBase = 0.1) {
      tex?.dispose();
      tex = load(img);
      const [w, h] = size(img);
      ratio = w / h;
      base = lightBase;
      const c = document.createElement('canvas'),
        k = 180 / Math.max(w, h);
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height).data,
        out = new Float32Array(c.width * c.height);
      for (let i = 0; i < out.length; i++) out[i] = (d[i * 4] / 255) * NEG;
      neg = { w: c.width, h: c.height, d: out };
      lab.frame({ x: 0.5, y: 0.5, zoom: 1, turned: ratio < 1 });
    },
    /** Сменить яркость лампы (диафрагму): игра подбирает её так, чтобы выдержка была 7–14 секунд. */
    lamp(k: number) {
      base = k;
      lab.frame({});
    },
    frame(c: Partial<Crop>) {
      Object.assign(crop, c);
      crop.zoom = Math.min(2.6, Math.max(0.82, crop.zoom));
      // лист не уезжает с кадра дальше края
      const [w, h] = span(crop, ratio),
        fit = (v: number, s: number) => (s >= 1 ? 0.5 : Math.min(1 - s / 2, Math.max(s / 2, v)));
      crop.x = fit(crop.x, w);
      crop.y = fit(crop.y, h);
      light = base * falloff(crop.zoom);
      const t = crop.turned;
      sheet.scale.set(t ? spec.sheet.h / spec.sheet.w : 1, 1, t ? spec.sheet.w / spec.sheet.h : 1);
      dirty.print = dirty.beam = dirty.grain = true;
    },
    /** Числа отпечатка: фильтр, проявка, наводка. */
    set(p: Partial<Paper>) {
      if ('soft' in p) dirty.beam = dirty.grain = true;
      Object.assign(paper, p);
      dirty.print = true;
    },
    /** Новый чистый лист: свет на нём ещё не был. Наводка и фильтр остаются. */
    fresh() {
      seconds.fill(0);
      Object.assign(paper, { dev: 0, uneven: 0, fix: 0, flash: 0 });
      upload();
    },
    /** Инструмент в луче: тень видна на листе сразу. */
    hold(s: Shadow | null) {
      tool = s ?? { kind: 'none', u: 0.5, v: 0.5, size: 0.1 };
      dirty.beam = true;
    },
    /** Светить dt секунд сквозь нынешний инструмент. */
    expose(dt: number) {
      const r = sheetRatio(crop);
      for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) seconds[j * MAP.w + i] += dt * shadow(tool, r, (i + 0.5) / MAP.w, (j + 0.5) / MAP.h);
      upload();
    },
    /** Сила луча на листе 0..1 и цвет стекла фильтра. */
    glow(k: number, tint?: number) {
      if (tint !== undefined) {
        (U.uTint.value as THREE.Color).set(tint);
        dirty.beam = dirty.grain = true;
      }
      glow = k;
    },
    /** Пробная полоска. null — убрать. */
    test(b: Band | null) {
      band = b;
      dirty.strip = !!b;
    },
    /** Контактный лист плёнки. */
    roll(img: CanvasImageSource | null) {
      roll?.dispose();
      roll = img ? load(img) : null;
      dirty.contact = dirty.lens = !!img;
    },
    /** Рисовать карандашом по контактному листу: холст 1280×1024, лист целиком. */
    mark(f: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
      f(marks.getContext('2d')!, marks.width, marks.height);
      marksT.needsUpdate = true;
      dirty.contact = dirty.lens = !!roll;
    },
    /** Навести лупу: середина в долях листа. */
    peer(u: number, v: number) {
      view.u = u;
      view.v = v;
      dirty.lens = !!roll;
    },
    stats(at: { main: Spot; dodge: Spot[]; burn: Spot[] }): Stats | null {
      return neg && measure(neg, crop, seconds, light, paper, at);
    },
    /** Каким выйдет отпечаток без ручной работы: числа и картинка. Нынешний лист не трогает. */
    trial(sec: number, filter: number, at: { main: Spot; dodge: Spot[]; burn: Spot[] }, w = 0): { stats: Stats | null; pic: HTMLCanvasElement | null } {
      const keep = seconds.slice(),
        was = { ...paper };
      seconds.fill(sec);
      Object.assign(paper, { filter, dev: 1, uneven: 0, flash: 0, fix: 1 });
      upload();
      const stats = lab.stats(at),
        pic = w ? lab.thumb('print', w) : null;
      seconds.set(keep);
      Object.assign(paper, was);
      upload();
      return { stats, pic };
    },
    /** Секунды, за которые место s отразит r. */
    need: (s: Spot, r: number, filter = paper.filter) => (neg ? secondsFor(neg, crop, light, filter, s, r) : 10),
    /** Карта выдержек для сохранения: 6400 байт, логарифм. */
    export: () => btoa(String.fromCharCode(...Array.from(seconds, s => (s <= 0 ? 0 : Math.max(1, Math.min(255, Math.round((Math.log2(s) + 5) * 20))))))),
    import(s: string) {
      const b = atob(s);
      for (let i = 0; i < seconds.length; i++) seconds[i] = b.charCodeAt(i) ? 2 ** (b.charCodeAt(i) / 20 - 5) : 0;
      upload();
    },
    /** Готовая картинка: отпечаток как он есть или негатив на просвет. */
    thumb(kind: 'print' | 'negative', w: number) {
      const s = sheetRatio(crop),
        t = gpu.picture(w, Math.round(w / s));
      common();
      U.uPunch.value = 0;
      const was = [U.uGlow.value, (U.uTool.value as THREE.Vector3).x];
      U.uGlow.value = 1.3;
      (U.uTool.value as THREE.Vector3).x = 0;
      run(kind === 'print' ? 0 : 1, t);
      [U.uGlow.value, (U.uTool.value as THREE.Vector3).x] = was;
      dirty.beam = true;
      const c = gpu.canvas(t);
      t.dispose();
      return c;
    },
    update(_dt: number) {
      const lit = glow > 0.004 && (sheet.visible || stripO.visible);
      sheetM.emissiveIntensity = stripM.emissiveIntensity = glow * 1.1;
      if (dirty.contact) {
        dirty.contact = false;
        contactPass(contact, 0.5, 0.5, 1, 1);
      }
      if (dirty.lens && lensO.visible) {
        dirty.lens = false;
        // кадр почти на весь глазок
        contactPass(lens, view.u, view.v, 0.27, 0.27 * 1.25);
      }
      common();
      if (dirty.print) {
        dirty.print = false;
        // в янтарном свете глаз сжимает яркости: почернение показываем гуще
        U.uPunch.value = 0.35 * (1 - ctx.env.white);
        run(0, print);
      }
      if (dirty.beam && lit) {
        dirty.beam = false;
        (U.uTool.value as THREE.Vector3).set(KINDS.indexOf(tool.kind), tool.size, 0);
        (U.uAt.value as THREE.Vector3).set(tool.u, tool.v, SOFT);
        U.uGlow.value = 1.15;
        run(1, beam);
      }
      if (dirty.grain && grainO.visible) {
        dirty.grain = false;
        run(2, eye);
      }
      if (dirty.strip && band) {
        dirty.strip = false;
        const { spot, steps, dev, filters } = band,
          w = spec.strip.w / 5 / spec.strip.h,
          // место целиком входит в клетку полоски
          hh = Math.max(spot.ry * 2.5, (spot.rx * 2.5 * ratio) / w);
        (U.uBand.value as THREE.Vector4).set(spot.x, spot.y, (hh * w) / ratio, hh);
        U.uSteps.value = steps;
        U.uGrades.value = filters.map(n => GRADE[n]);
        U.uDev.value = dev;
        U.uFlash.value = 0;
        U.uPunch.value = 0.35 * (1 - ctx.env.white);
        run(4, strip);
      }
      sheetM.roughness = 0.72 - 0.52 * lab.wet.sheet;
    },
  };
  let white = -1;
  const { update } = lab;
  lab.update = dt => {
    // смена света меняет показ отпечатка
    if (Math.abs(ctx.env.white - white) > 0.03) {
      white = ctx.env.white;
      dirty.print = true;
      dirty.strip = !!band;
    }
    update(dt);
  };
  return lab;
}
export type Enlarger = ReturnType<typeof createEnlarger>;
