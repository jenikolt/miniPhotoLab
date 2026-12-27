// Модель снимка: чистые функции. Те же формулы повторяет шейдер (glsl.ts), совпадение проверяет qa/photo.test.mjs.
// Всё считается от одного «скрытого изображения» L — десятичного логарифма освещённости, 0 = верно экспонированное лицо, — и чисел процесса.
/** Скрытое изображение хранится в 8 битах: v = (L + LO) / SPAN. */
export const LO = 2.4, SPAN = 4;
export const enc = (L: number) => Math.min(1, Math.max(0, (L + LO) / SPAN));
export const dec = (v: number) => v * SPAN - LO;
/** Чувствительность пластины 1896 года к красному, зелёному, синему: красное платье выходит почти чёрным. */
export const PLATE_RGB = [0.04, 0.2, 0.76] as const;
/** Числа процесса: всё, что решил игрок. Вместе с L целиком определяют пластину и отпечаток. */
export interface Process {
  /** Проявка: 1 — нормальная (около 18 секунд игры). */
  dev: number;
  /** Неровность проявки 0..1: не качали. */
  uneven: number;
  /** Закрепление пластины 0..1: муть ушла. */
  fix: number;
  /** Печать: 1 — нормальная. */
  sun: number;
  /** Жёсткость копировального света: 1 на солнце, больше в тени. */
  hard: number;
  /** Золото: 0 нет, .5 коричневый, 1 сливовый, 1.5 холодный. */
  tone: number;
  /** Закрепление отпечатка 0..1: светлеет и теплеет. */
  pfix: number;
}
export const FRESH: Process = { dev: 0, uneven: 0, fix: 0, sun: 0, hard: 1, tone: 0, pfix: 0 };
export const HARD = { sun: 1, shade: 1.45 } as const;
/** Плотность, вокруг которой меняется жёсткость: средний тон лица. */
const PIVOT = 1;
export const fog = (t: number) => 0.05 * Math.min(1, t) + 0.05 * t * t;
/** Плотность серебра на пластине. Света появляются первыми, тени позже; контраст растёт со временем. */
export function density(L: number, t: number) {
  if (t <= 0) return 0;
  const gamma = 1.9 * (1 - Math.exp(-1.1 * t)),
    max = 3.2 * (1 - Math.exp(-1.6 * t)),
    toe = -0.9 + 0.35 * (1 / Math.max(t, 0.12) - 1),
    k = 0.22,
    s = gamma * k * Math.log(1 + Math.exp((L - toe) / k));
  return fog(t) + max * (1 - Math.exp(-s / max));
}
/** Плотность отпечатка на бумаге дневной печати. Потемневшее серебро само заслоняет слой, поэтому рост логарифмический. */
export function printed(D: number, p: Pick<Process, 'sun' | 'hard'>) {
  const d = PIVOT + (D - PIVOT) * p.hard;
  return 1.05 * Math.log(1 + 7.8 * p.sun * Math.pow(10, -d));
}
/** После растворов: отпечаток светлеет почти на четверть. */
export const finished = (P: number, p: Pick<Process, 'pfix' | 'tone'>) => Math.max(0, P * (1 - 0.2 * p.pfix) - 0.09 * p.pfix) * (1 - 0.04 * Math.min(1.5, p.tone));
/** Отражение 0..1 (серое, без оттенка). */
export const shine = (P: number) => Math.pow(10, -P);
/** Весь путь: скрытое изображение → плотность готового отпечатка. */
export const through = (L: number, p: Process) => finished(printed(density(L, p.dev), p), p);

/** Сколько печатать, чтобы место с освещённостью L после растворов отражало target. */
export function sunFor(L: number, p: Process, target: number) {
  let a = 0.01, b = 12;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (shine(through(L, { ...p, sun: m, pfix: 1 })) > target) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** Числа о снимке, по которым игра объясняет результат. Считаются по уменьшенной копии. */
export interface Stats {
  /** Скрытое изображение: лицо, тёмные 5%, светлые 5% (L). */
  face: number;
  lo: number;
  hi: number;
  /** Негатив: плотность лица, теней и светов, размах, вуаль. */
  nFace: number;
  nLo: number;
  nHi: number;
  fog: number;
  /** Отпечаток: отражение лица, теней и светов 0..1, размах (светлое минус тёмное). */
  pFace: number;
  pLo: number;
  pHi: number;
  range: number;
  /** Доля листа без деталей: чёрное и белое, 0..1. */
  black: number;
  white: number;
  /** Смаз от движения и ошибка наводки: 0 — чисто, 1 — лица не узнать. Записывает игра при съёмке. */
  blur: number;
  soft: number;
}
/** px — значения 0..1 скрытого изображения; face — индексы области лица. */
export function measure(px: ArrayLike<number>, face: ArrayLike<number>, p: Process, blur = 0, soft = 0): Stats {
  const s = Array.from(px).sort((a, b) => a - b),
    q = (k: number) => dec(s[Math.min(s.length - 1, Math.floor(k * s.length))]),
    lo = q(0.05),
    hi = q(0.95);
  let f = 0;
  for (let i = 0; i < face.length; i++) f += px[face[i]];
  const fl = dec(face.length ? f / face.length : s[s.length >> 1]);
  let black = 0,
    white = 0;
  for (const v of s) {
    const r = shine(through(dec(v), p));
    if (r < 0.045) black++;
    if (r > 0.78) white++;
  }
  const pr = (L: number) => shine(through(L, p));
  return {
    face: fl, lo, hi,
    nFace: density(fl, p.dev), nLo: density(lo, p.dev), nHi: density(hi, p.dev), fog: fog(p.dev),
    pFace: pr(fl), pLo: pr(lo), pHi: pr(hi), range: pr(hi) - pr(lo),
    black: black / s.length, white: white / s.length,
    blur, soft,
  };
}
