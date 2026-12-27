// Синтез в чистом JS: шум через управляемый фильтр, затухающие моды, тоны, зёрна. Без Web Audio, поэтому работает и в node-тестах.
import { rng } from '../core/anim';
export type Rnd = () => number;
export type Samples = Float32Array<ArrayBuffer>;
/** Заготовка звука. wrap — петля: хвосты переходят через конец в начало, стык бесшовный. */
export interface Take {
  d: Samples;
  r: Rnd;
  sr: number;
  wrap: boolean;
}
/** Мода: частота Гц, время спада на 60 дБ, сила. */
export type Mode = [f: number, t60: number, a: number];
const TAU = Math.PI * 2;
export const take = (sec: number, seed: number, sr = 32000, wrap = false): Take => ({
  d: new Float32Array(Math.round(sec * sr)),
  r: rng(seed),
  sr,
  wrap,
});
/** v ± доля k. */
export const jit = (r: Rnd, v: number, k: number) => v * (1 + (r() * 2 - 1) * k);
export const span = (r: Rnd, a: number, b: number) => a + (b - a) * r();
export const db = (x: number) => 10 ** (x / 20);

export interface Hiss {
  at?: number;
  /** Длина целиком; без неё — шесть постоянных спада. */
  dur?: number;
  /** Нарастание, с. */
  a?: number;
  /** Постоянная спада, с; без неё звук держится до конца dur. */
  d?: number;
  /** Плавный конец, с. */
  rel?: number;
  /** Сила — среднеквадратичная, от полосы не зависит. */
  g: number;
  t?: 'bp' | 'lp' | 'hp';
  f: number;
  /** Частота в конце. */
  to?: number;
  q?: number;
  /** Дрожание громкости во времени. */
  mod?: (t: number) => number;
}
/** Шум через фильтр переменного состояния: частота может плыть. */
export function hiss(s: Take, o: Hiss) {
  const { d, r, sr, wrap } = s,
    dur = o.dur ?? (o.a ?? 0.001) + (o.d ?? 0.1) * 6,
    n = Math.round(dur * sr),
    i0 = Math.round((o.at ?? 0) * sr),
    type = o.t ?? 'bp',
    k = 1 / (o.q ?? 0.7),
    top = sr * 0.45,
    fm = Math.min(top, Math.sqrt(o.f * (o.to ?? o.f))),
    ny = sr / 2,
    band = type === 'bp' ? Math.min(0.9, (1.57 * fm * k) / ny) : type === 'lp' ? Math.min(1, (1.2 * fm) / ny) : Math.max(0.1, 1 - fm / ny),
    g = o.g / (0.577 * Math.sqrt(band)),
    na = Math.max(1, (o.a ?? 0.001) * sr),
    nr = Math.max(1, (o.rel ?? Math.min(0.02, dur * 0.3)) * sr),
    fall = o.d ? Math.exp(-1 / (o.d * sr)) : 1,
    step = o.to ? Math.log(o.to / o.f) / n : 0,
    mod = o.mod;
  let e = 1,
    m = 1,
    s1 = 0,
    s2 = 0,
    a1 = 0,
    a2 = 0,
    a3 = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      if (i === 0 || step) {
        const w = Math.tan((Math.PI * Math.min(top, o.f * Math.exp(step * i))) / sr);
        a1 = 1 / (1 + w * (w + k));
        a2 = w * a1;
        a3 = w * a2;
      }
      if (mod) m = mod(i / sr);
    }
    let j = i0 + i;
    if (j >= d.length) {
      if (!wrap) break;
      j %= d.length;
    }
    const x = r() * 2 - 1,
      v3 = x - s2,
      v1 = a1 * s1 + a2 * v3,
      v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    const y = type === 'bp' ? v1 * k : type === 'lp' ? v2 : x - k * v1 - v2,
      up = i < na ? i / na : 1,
      dn = n - i < nr ? (n - i) / nr : 1;
    d[j] += y * g * e * m * up * dn;
    e *= fall;
  }
}
/** Длинные слои пишутся кусками по столько отсчётов. */
const PART = 10000;
/** Ровный шум на всю петлю: шум периодический, фильтр прогрет концом круга — стыка нет. */
export function* bed(
  s: Take,
  o: { g: number; t?: 'bp' | 'lp' | 'hp'; f: number; q?: number; mod?: (t: number) => number },
): Generator<void> {
  const { d, r, sr } = s,
    n = d.length,
    x = new Float32Array(n),
    k = 1 / (o.q ?? 0.7),
    type = o.t ?? 'bp',
    ny = sr / 2,
    f = Math.min(o.f, sr * 0.45),
    band = type === 'bp' ? Math.min(0.9, (1.57 * f * k) / ny) : type === 'lp' ? Math.min(1, (1.2 * f) / ny) : Math.max(0.1, 1 - f / ny),
    g = o.g / (0.577 * Math.sqrt(band)),
    w = Math.tan((Math.PI * f) / sr),
    a1 = 1 / (1 + w * (w + k)),
    a2 = w * a1,
    a3 = w * a2;
  for (let i = 0; i < n; i++) {
    if (i % 60000 === 59999) yield;
    x[i] = r() * 2 - 1;
  }
  yield;
  let s1 = 0,
    s2 = 0,
    m = 1;
  for (let i = -Math.min(n, 12000); i < n; i++) {
    const v = x[i < 0 ? i + n : i],
      v3 = v - s2,
      v1 = a1 * s1 + a2 * v3,
      v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    if (i < 0) continue;
    if (i % PART === PART - 1) yield;
    if (o.mod && (i & 15) === 0) m = o.mod(i / sr);
    d[i] += (type === 'bp' ? v1 * k : type === 'lp' ? v2 : v - k * v1 - v2) * g * m;
  }
}
/** Плавная случайная кривая −1..1, hz узлов в секунду, периодична на длине sec. */
export function wob(r: Rnd, hz: number, sec: number) {
  const n = Math.max(2, Math.round(hz * sec)),
    v = Array.from({ length: n }, () => r() * 2 - 1);
  return (t: number) => {
    const p = ((t / sec) * n) % n,
      i = p | 0,
      k = p - i,
      c = k * k * (3 - 2 * k);
    return v[i] * (1 - c) + v[(i + 1) % n] * c;
  };
}
/** Удар по телу с набором мод. ms — время контакта: мягкая колотушка не возбуждает верх. */
export function modes(s: Take, list: Mode[], g: number, at = 0, ms = 0.05) {
  const { d, sr, wrap } = s,
    i0 = Math.round(at * sr),
    len = d.length;
  for (const [f, t60, a] of list) {
    if (f > sr * 0.42 || f < 15) continue;
    const amp = a * g * Math.exp(-((f * ms * 0.0016) ** 2));
    if (Math.abs(amp) < 1e-5) continue;
    const w = (TAU * f) / sr,
      q = Math.exp(-6.9 / (t60 * sr)),
      c = 2 * q * Math.cos(w),
      qq = q * q;
    let n = Math.round(t60 * 1.25 * sr),
      y1 = 0,
      y0 = amp * Math.sin(w) * q,
      j = wrap ? i0 % len : i0;
    if (!wrap) n = Math.min(n, len - i0);
    for (let i = 0; i < n; i++) {
      d[j] += y1;
      if (++j >= len) j = 0;
      const y = c * y0 - qq * y1;
      y1 = y0;
      y0 = y;
    }
  }
}
/** Моды прямоугольной пластины: частоты ~ m²/a² + n²/b² — негармоничный «железный» ряд. */
export function plate(r: Rnd, f0: number, n: number, t60: number, o: { ab?: number; damp?: number; tilt?: number } = {}): Mode[] {
  const ab = o.ab ?? 1.43,
    base = 1 + ab * ab,
    x = span(r, 0.18, 0.42),
    y = span(r, 0.15, 0.45),
    all: Mode[] = [];
  for (let a = 1; a < 9; a++)
    for (let b = 1; b < 7; b++) {
      const f = jit(r, (f0 * (a * a + b * b * ab * ab)) / base, 0.018),
        hit = Math.abs(Math.sin(Math.PI * a * x) * Math.sin(Math.PI * b * y));
      all.push([f, t60 / (1 + f / (o.damp ?? 3200)), (0.25 + hit) * (f0 / f) ** (o.tilt ?? 0.35)]);
    }
  return all.sort((p, q) => p[0] - q[0]).slice(0, n);
}
/** Моды свободного стержня: пруток, линейка, пружина. */
export const bar = (f0: number, t60: number, tilt = 0.6): Mode[] =>
  [1, 2.756, 5.404, 8.933, 13.34].map((k, i) => [f0 * k, t60 / (1 + i * 0.7), k ** -tilt] as Mode);

export interface Tone {
  at?: number;
  dur: number;
  g: number;
  /** Частота: число, пара «от — до» или функция времени. */
  f: number | [number, number] | ((t: number) => number);
  /** Силы гармоник, с первой. */
  h?: number[];
  a?: number;
  d?: number;
  rel?: number;
  mod?: (t: number) => number;
}
const TN = 2048,
  tables = new Map<string, Float32Array>();
/** Один период с заданными гармониками. */
function wave(h: number[]) {
  const key = h.join();
  let t = tables.get(key);
  if (!t) {
    t = new Float32Array(TN + 1);
    for (let i = 0; i <= TN; i++) for (let q = 0; q < h.length; q++) t[i] += h[q] * Math.sin((i / TN) * TAU * (q + 1));
    tables.set(key, t);
  }
  return t;
}
/** Тон с гармониками: моторы, сигналы, голос робота. */
export function tone(s: Take, o: Tone) {
  const { d, sr, wrap } = s,
    n = Math.round(o.dur * sr),
    i0 = Math.round((o.at ?? 0) * sr),
    h = wave(o.h ?? [1]),
    na = Math.max(1, (o.a ?? 0.005) * sr),
    nr = Math.max(1, (o.rel ?? Math.min(0.03, o.dur * 0.3)) * sr),
    fall = o.d ? Math.exp(-1 / (o.d * sr)) : 1,
    f = o.f,
    at = typeof f === 'number' ? () => f : typeof f === 'function' ? f : (t: number) => f[0] * (f[1] / f[0]) ** (t / o.dur);
  let ph = 0,
    e = 1,
    m = 1,
    w = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      w = (TN * at(i / sr)) / sr;
      if (o.mod) m = o.mod(i / sr);
    }
    let j = i0 + i;
    if (j >= d.length) {
      if (!wrap) break;
      j %= d.length;
    }
    ph += w;
    if (ph >= TN) ph -= TN;
    const q = ph | 0,
      y = h[q] + (h[q + 1] - h[q]) * (ph - q);
    const up = i < na ? 0.5 - 0.5 * Math.cos((Math.PI * i) / na) : 1,
      dn = n - i < nr ? 0.5 - 0.5 * Math.cos((Math.PI * (n - i)) / nr) : 1;
    d[j] += y * o.g * e * m * up * dn;
    e *= fall;
  }
}
/** Ровный гул петли: частоты подгоняются под целое число периодов. */
export function* drone(s: Take, list: [f: number, a: number][], g: number, mod?: (t: number) => number): Generator<void> {
  const { d, sr } = s,
    sec = d.length / sr;
  for (const [f, a] of list) {
    const w = (TAU * Math.round(f * sec)) / d.length,
      c = 2 * Math.cos(w),
      p = s.r() * TAU;
    let y1 = Math.sin(p - w),
      y0 = Math.sin(p),
      m = 1;
    for (let i = 0; i < d.length; i++) {
      if (i % PART === PART - 1) yield;
      if (mod && (i & 15) === 0) m = mod(i / sr);
      d[i] += y0 * a * g * m;
      const y = c * y0 - y1;
      y1 = y0;
      y0 = y;
    }
  }
}
/** Короткие щелчки-зёрна: треск, крошка, бумага. rate — штук в секунду, shape — плотность 0..1 во времени. */
export function crackle(
  s: Take,
  o: {
    at?: number;
    dur: number;
    rate: number;
    g: number;
    f: [number, number];
    len?: [number, number];
    q?: number;
    pow?: number;
    shape?: (k: number) => number;
  },
) {
  const { r } = s,
    n = Math.round(o.rate * o.dur),
    [l0, l1] = o.len ?? [0.0006, 0.003];
  for (let i = 0; i < n; i++) {
    const k = r();
    if (o.shape && r() > o.shape(k)) continue;
    hiss(s, {
      at: (o.at ?? 0) + k * o.dur,
      a: 0.0002,
      d: span(r, l0, l1),
      g: o.g * (0.08 + r() ** (o.pow ?? 3)),
      f: o.f[0] * (o.f[1] / o.f[0]) ** r(),
      q: o.q ?? 1.2,
    });
  }
}
/** Громкость на слух, дБ: срез низа, подъём верха. Петля — среднее, удар — самое громкое окно 60 мс. */
export function loud(d: Float32Array, sr: number, whole = false) {
  const h = Math.exp((-TAU * 130) / sr),
    l = 1 - Math.exp((-TAU * 1800) / sr),
    win = whole ? d.length : Math.min(d.length, Math.round(sr * 0.06));
  let lo = 0,
    px = 0,
    hp = 0,
    e = 0,
    best = 0;
  for (let i = 0; i < d.length; i++) {
    hp = h * (hp + d[i] - px);
    px = d[i];
    lo += (hp - lo) * l;
    const y = hp + 0.55 * (hp - lo);
    e += y * y;
    if ((i + 1) % win === 0 || i === d.length - 1) {
      best = Math.max(best, e / win);
      e = 0;
    }
  }
  return 10 * Math.log10(best + 1e-12);
}
/** Чистовая обработка: постоянная составляющая долой, громкость к lv, мягкий потолок, края в ноль. */
export function* finish(s: Take, lv: number): Generator<void> {
  const { d, sr, wrap } = s,
    n = d.length,
    h = Math.exp((-TAU * 26) / sr);
  let px = 0,
    y = 0;
  if (wrap)
    for (let i = n - Math.min(n, 9000); i < n; i++) {
      y = h * (y + d[i] - px);
      px = d[i];
    }
  for (let i = 0; i < n; i++) {
    const x = d[i];
    y = h * (y + x - px);
    px = x;
    d[i] = y;
  }
  yield;
  const g = db(lv - loud(d, sr, wrap)),
    a = wrap ? 0 : Math.min(n, Math.round(sr * 0.0004)),
    z = wrap ? 0 : Math.min(n, Math.round(sr * 0.014));
  yield;
  for (let i = 0; i < n; i++) {
    if (i % PART === PART - 1) yield;
    let v = d[i] * g;
    v = v / Math.sqrt(Math.sqrt(1 + (v / 0.92) ** 4));
    if (i < a) v *= i / a;
    if (n - 1 - i < z) v *= 0.5 - 0.5 * Math.cos((Math.PI * (n - 1 - i)) / z);
    d[i] = v;
  }
}
/** Звук и его громкость. make может отдавать управление между слоями: выпечка идёт мелкими порциями. */
export interface Recipe {
  sec: number;
  /** Громкость на слух, дБ. */
  lv: number;
  /** Сколько разных записей. */
  n?: number;
  sr?: number;
  wrap?: boolean;
  make(s: Take, i: number): void | Generator<void>;
}
/** Тишина в хвосте занимает память зря: режем там, где слышать уже нечего. */
function trim(s: Take) {
  const { d, sr } = s;
  let p = 0,
    end = d.length;
  for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
  while (end > 1 && Math.abs(d[end - 1]) < p * 0.0012) end--;
  end += Math.round(sr * 0.02);
  if (end < d.length * 0.94) s.d = d.slice(0, end);
}
export function* cook(o: Recipe, seed: number, i: number): Generator<void, Take> {
  const s = take(o.sec, seed + i * 977, o.sr, o.wrap),
    g = o.make(s, i);
  if (g) yield* g;
  yield;
  if (!o.wrap) trim(s);
  yield* finish(s, o.lv);
  return s;
}
