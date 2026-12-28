// Печать увеличителем: чистые функции. Те же формулы повторяет шейдер (paper-glsl.ts), совпадение проверяет qa/paper.test.mjs.
// Плотность негатива D → логарифм освещённости бумаги x → плотность отпечатка P. Общая для всех лабораторий с увеличителем.
/** Негатив хранится в 8 битах: v = D / NEG. */
export const NEG = 2.2;
/** Половинная плотность: верная выдержка ставит на неё средний тон. Экспозиция 1 при D = MID даёт x = 0. */
export const MID = 0.85;
/** Крутизна кривой по номеру фильтра: настоящий набор 1948 года, от жёлтого № 1 (мягко) до синего № 10 (жёстко). */
export const GRADE: Record<number, number> = { 1: 3.4, 3: 4.4, 5: 5.6, 7: 7.2, 10: 9.4 };
/** Во сколько раз фильтр удлиняет выдержку: № 1–8 времени не меняют, № 9 и 10 удваивают. */
export const FILTER_TIME: Record<number, number> = { 1: 1, 3: 1, 5: 1, 7: 1, 10: 2 };
const PMIN = 0.04, PSPAN = 1.86, C0 = 0.842;
/** Сила проявления 0..1+: чёрное набирается дольше серого. */
const grow = (t: number) => Math.min(1.04, (1 - Math.exp(-2.6 * t)) / (1 - Math.exp(-2.6)));
/** Отставание бледных мест в начале проявки, логарифм экспозиции. */
const lag = (t: number) => (t < 1 ? 0.42 * Math.log10(Math.max(t, 0.02)) : Math.min(0.05, 0.05 * (t - 1)));
/** Вуаль: от лишнего времени в проявителе и от раннего белого света (flash 0..1). */
export const veil = (t: number, flash: number) => 0.03 * Math.max(0, t - 1.6) + 1.7 * flash;
/** Плотность отпечатка. x — lg экспозиции относительно верной, t — проявка (1 — полная), s — крутизна фильтра. */
export function density(x: number, s: number, t: number, flash = 0) {
  if (t <= 0) return PMIN;
  const p = (PSPAN * grow(t)) / (1 + Math.exp(C0 - s * (x + lag(t))));
  return PMIN + p + veil(t, flash) * (1 - p / (PSPAN * 1.05));
}
/** Отражение 0..1. */
export const shine = (P: number) => Math.pow(10, -P);
/** Какая экспозиция (lg) даёт отражение r при полной проявке. */
export function exposureFor(r: number, s: number) {
  let a = -1.5, b = 1.8;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (shine(density(m, s, 1)) > r) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** Кадрировка: середина листа в долях кадра (y вниз), увеличение (1 — кадр ровно накрывает лист), лист стоймя. */
export interface Crop { x: number; y: number; zoom: number; turned: boolean }
/** Сторона листа, ширина к высоте. */
export const sheetRatio = (c: Pick<Crop, 'turned'>) => (c.turned ? 0.8 : 1.25);
/** Сколько кадра помещается на листе: доли ширины и высоты. ratio — стороны кадра. */
export function span(c: Crop, ratio: number): [number, number] {
  const s = sheetRatio(c);
  // zoom 1: меньшая сторона впритык
  return s > ratio ? [1 / c.zoom, ratio / s / c.zoom] : [s / ratio / c.zoom, 1 / c.zoom];
}
/** Точка листа → точка кадра (0..1, y вниз). */
export function toFrame(c: Crop, ratio: number, u: number, v: number): [number, number] {
  const [w, h] = span(c, ratio);
  return [c.x + (u - 0.5) * w, c.y + (v - 0.5) * h];
}
export function toSheet(c: Crop, ratio: number, x: number, y: number): [number, number] {
  const [w, h] = span(c, ratio);
  return [(x - c.x) / w + 0.5, (y - c.y) / h + 0.5];
}
/** Свет слабеет с увеличением: вдвое больше картинка — вчетверо меньше света. */
export const falloff = (zoom: number) => 1 / (zoom * zoom);
/** Числа отпечатка. */
export interface Paper {
  /** Номер фильтра. */
  filter: number;
  /** Проявка: 1 — полная (около 15 секунд игры). */
  dev: number;
  /** Неровность проявки 0..1: не качали. */
  uneven: number;
  /** Закрепление 0..1. */
  fix: number;
  /** Засветка ранним белым светом 0..1. */
  flash: number;
  /** Ошибка наводки 0..1. */
  soft: number;
}
export const BLANK: Paper = { filter: 5, dev: 0, uneven: 0, fix: 0, flash: 0, soft: 0 };
/** Карта выдержек листа: секунды света в каждой клетке. Строки сверху вниз. */
export const MAP = { w: 80, h: 80 };
export interface Spot { x: number; y: number; rx: number; ry: number }
/** Место на отпечатке: среднее отражение, размах внутри, самое тёмное и светлое, доля места, попавшая на лист. */
export interface Patch { mean: number; lo: number; hi: number; on: number }
/** Маленькая копия негатива для расчётов: плотности, строки сверху вниз. */
export interface Neg { w: number; h: number; d: ArrayLike<number> }
export function sample(n: Neg, x: number, y: number) {
  if (x < 0 || y < 0 || x > 1 || y > 1) return Infinity;
  const fx = Math.min(n.w - 1.001, Math.max(0, x * n.w - 0.5)), fy = Math.min(n.h - 1.001, Math.max(0, y * n.h - 0.5)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, o = j * n.w + i;
  return (n.d[o] * (1 - a) + n.d[o + 1] * a) * (1 - b) + (n.d[o + n.w] * (1 - a) + n.d[o + n.w + 1] * a) * b;
}
const mapAt = (m: ArrayLike<number>, u: number, v: number) => m[Math.min(MAP.h - 1, Math.max(0, Math.floor(v * MAP.h))) * MAP.w + Math.min(MAP.w - 1, Math.max(0, Math.floor(u * MAP.w)))];
/** Отражение точки листа u, v (0..1, v вниз). */
export function printAt(n: Neg, c: Crop, map: ArrayLike<number>, light: number, p: Paper, u: number, v: number) {
  const D = sample(n, ...toFrame(c, n.w / n.h, u, v)), T = mapAt(map, u, v);
  if (D === Infinity || T <= 0) return shine(density(-9, GRADE[p.filter], p.dev, p.flash));
  return shine(density(Math.log10(T * light) + MID - D, GRADE[p.filter], p.dev, p.flash));
}
/** Замер места, заданного в долях кадра. */
export function patch(n: Neg, c: Crop, map: ArrayLike<number>, light: number, p: Paper, s: Spot): Patch {
  const all: number[] = [];
  let out = 0;
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 12; j++) {
      const a = ((i + 0.5) / 12) * 2 - 1, b = ((j + 0.5) / 12) * 2 - 1;
      if (a * a + b * b > 1) continue;
      const [u, v] = toSheet(c, n.w / n.h, s.x + a * s.rx, s.y + b * s.ry);
      if (u < 0 || v < 0 || u > 1 || v > 1) { out++; continue; }
      all.push(printAt(n, c, map, light, p, u, v));
    }
  if (!all.length) return { mean: 0, lo: 0, hi: 0, on: 0 };
  all.sort((a, b) => a - b);
  const q = (k: number) => all[Math.min(all.length - 1, Math.floor(k * all.length))];
  return { mean: all.reduce((a, b) => a + b, 0) / all.length, lo: q(0.08), hi: q(0.92), on: all.length / (all.length + out) };
}
/** Числа об отпечатке, по которым игра объясняет результат. */
export interface Stats {
  /** Главное место: лицо или то, ради чего снято. */
  main: Patch;
  /** Места, где просится придержать свет и где — добавить. */
  dodge: Patch[];
  burn: Patch[];
  /** Весь лист: доля чёрного и белого без деталей, размах от тёмных 5% до светлых 5%. */
  black: number;
  white: number;
  range: number;
  mean: number;
  /** Белое поле от края кадра на листе: доля площади без изображения. */
  empty: number;
}
export function measure(n: Neg, c: Crop, map: ArrayLike<number>, light: number, p: Paper, at: { main: Spot; dodge: Spot[]; burn: Spot[] }): Stats {
  const all: number[] = [], N = 28;
  let empty = 0;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const u = (i + 0.5) / N, v = (j + 0.5) / N, [x, y] = toFrame(c, n.w / n.h, u, v);
      if (x < 0 || y < 0 || x > 1 || y > 1) { empty++; continue; }
      all.push(printAt(n, c, map, light, p, u, v));
    }
  all.sort((a, b) => a - b);
  const q = (k: number) => all[Math.min(all.length - 1, Math.floor(k * all.length))] ?? 0,
    of = (s: Spot) => patch(n, c, map, light, p, s);
  return {
    main: of(at.main), dodge: at.dodge.map(of), burn: at.burn.map(of),
    black: all.filter(r => r < 0.022).length / Math.max(1, all.length), white: all.filter(r => r > 0.84).length / Math.max(1, all.length),
    range: q(0.95) - q(0.05), mean: all.reduce((a, b) => a + b, 0) / Math.max(1, all.length), empty: empty / (N * N),
  };
}
/** Сколько секунд светить, чтобы место s после полной проявки отражало r. */
export function secondsFor(n: Neg, c: Crop, light: number, filter: number, s: Spot, r: number) {
  let sum = 0, k = 0;
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 10; j++) {
      const a = (i + 0.5) / 5 - 1, b = (j + 0.5) / 5 - 1, D = a * a + b * b > 1 ? Infinity : sample(n, s.x + a * s.rx, s.y + b * s.ry);
      if (D !== Infinity) { sum += D; k++; }
    }
  return Math.pow(10, exposureFor(r, GRADE[filter]) - MID + (k ? sum / k : MID)) / light;
}
