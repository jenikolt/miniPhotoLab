// Голосовой тракт: импульсы связок через цепочку формант. Им бормочут персонажи, смеётся и ахает коллектив.
import { hiss, span, type Take } from './dsp';
/** Гласные: первые три форманты, Гц (взрослый голос средней высоты). */
export const VOWELS = {
  a: [760, 1320, 2600],
  o: [520, 880, 2500],
  u: [330, 680, 2400],
  e: [520, 1800, 2600],
  i: [300, 2300, 3050],
  y: [340, 1500, 2400],
  m: [250, 1050, 2200],
  x: [500, 1450, 2500],
} as const;
export type Vowel = keyof typeof VOWELS;
export interface Vox {
  at: number;
  dur: number;
  /** Высота во времени, Гц. */
  f0: (t: number) => number;
  /** Рот: время и гласная, между ними плавно. */
  mouth: [t: number, v: Vowel][];
  /** Громкость во времени 0..1. */
  amp: (t: number) => number;
  g: number;
  /** Длина тракта: >1 — маленькая голова, <1 — большая. */
  size?: number;
  /** Придыхание 0..1. */
  breath?: number;
  /** Срез источника, Гц: ниже — мягче. */
  tilt?: number;
  /** Носовой призвук 0..1. */
  nasal?: number;
  /** Доля открытой фазы связок: меньше — жёстче голос. */
  open?: number;
}
export function vox(s: Take, o: Vox) {
  const { d, r, sr } = s,
    i0 = Math.round(o.at * sr),
    n = Math.min(Math.round(o.dur * sr), d.length - i0),
    size = o.size ?? 1,
    br = o.breath ?? 0.08,
    oq = o.open ?? 0.62,
    kt = 1 - Math.exp((-2 * Math.PI * (o.tilt ?? 2600)) / sr),
    nas = o.nasal ?? 0,
    top = sr * 0.43,
    B = [90, 110, 170, 260],
    // формантные звенья: коэффициенты и память
    A0 = [0, 0, 0, 0],
    B1 = [0, 0, 0, 0],
    C2 = [0, 0, 0, 0],
    y1 = [0, 0, 0, 0],
    y2 = [0, 0, 0, 0];
  let ph = 0,
    w = 0,
    am = 0,
    to = o.amp(0),
    lp = 0,
    lp2 = 0,
    nb = 0,
    nb2 = 0,
    seg = 0,
    pv = 0,
    jitter = 1;
  const nw = 2 * Math.exp((-Math.PI * 120) / sr) * Math.cos((2 * Math.PI * 270 * size) / sr),
    nc = -Math.exp((-2 * Math.PI * 120) / sr);
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const t = i / sr;
      w = (o.f0(t) * jitter) / sr;
      to = o.amp(t);
      while (seg < o.mouth.length - 2 && t >= o.mouth[seg + 1][0]) seg++;
      const a = o.mouth[seg],
        b = o.mouth[Math.min(seg + 1, o.mouth.length - 1)],
        raw = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0,
        k = raw * raw * (3 - 2 * raw);
      for (let q = 0; q < 4; q++) {
        const f = Math.min(top, (q < 3 ? VOWELS[a[1]][q] + (VOWELS[b[1]][q] - VOWELS[a[1]][q]) * k : 3650) * size),
          e = Math.exp((-Math.PI * B[q]) / sr);
        C2[q] = -e * e;
        B1[q] = 2 * e * Math.cos((2 * Math.PI * f) / sr);
        A0[q] = 1 - B1[q] - C2[q];
      }
    }
    am += (to - am) * 0.012;
    ph += w;
    if (ph >= 1) {
      ph -= 1;
      jitter = 1 + (r() - 0.5) * 0.014;
    }
    // производная воздушного потока: медленно раскрылись, резко сомкнулись
    const x = ph / oq,
      pulse = x < 1 ? 2 * x - 3 * x * x : 0;
    lp += (pulse - lp) * kt;
    lp2 += (lp - lp2) * Math.min(1, kt * 3);
    let v = lp2 + (r() * 2 - 1) * br * (x < 1 ? 1 : 0.45);
    if (nas) {
      const y = v * 0.02 + nw * nb + nc * nb2;
      nb2 = nb;
      nb = y;
      v = v * (1 - nas * 0.4) + y * nas * 0.2;
    }
    for (let q = 0; q < 4; q++) {
      const y = A0[q] * v + B1[q] * y1[q] + C2[q] * y2[q];
      y2[q] = y1[q];
      y1[q] = y;
      v = y;
    }
    // излучение губ поднимает верх: без него голос глухой
    d[i0 + i] += (v + 3.5 * (v - pv)) * am * o.g;
    pv = v;
  }
}
/** Один возглас «ха»: выдох и гласная. */
export function ha(
  s: Take,
  o: { at: number; dur: number; f: [number, number]; v: Vowel; g: number; size?: number; h?: number; breath?: number; tilt?: number },
) {
  const { at, dur, f } = o;
  if (o.h) hiss(s, { at: Math.max(0, at - 0.03), a: 0.02, d: 0.03, dur: 0.1, g: o.h * o.g, f: 1500 * (o.size ?? 1), q: 0.6 });
  vox(s, {
    at,
    dur,
    f0: t => f[0] * (f[1] / f[0]) ** (t / dur),
    mouth: [
      [0, 'x'],
      [dur * 0.25, o.v],
      [dur, 'x'],
    ],
    amp: t => Math.min(1, t / (dur * 0.18)) * Math.max(0, 1 - t / dur) ** 0.7,
    g: o.g,
    size: o.size,
    breath: o.breath ?? 0.14,
    tilt: o.tilt,
  });
}
/** Далёкий разговор: слов не слышно, только мелодия. Для гула офиса и вечеринки; петля-безопасно (хвост в пределах записи). */
export function* chatter(s: Take, sec: number, n: number, g: number, laughs = 0): Generator<void> {
  const { r } = s,
    V: Vowel[] = ['a', 'o', 'u', 'e', 'i', 'y'];
  for (let i = 0; i < n; i++) {
    const fem = r() < 0.5,
      f = fem ? span(r, 180, 250) : span(r, 95, 145),
      size = fem ? span(r, 1.08, 1.2) : span(r, 0.9, 1.02),
      dur = span(r, 0.7, 1.9),
      at = r() * (sec - dur - 0.05),
      rate = span(r, 3.6, 5.6),
      up = span(r, -0.25, 0.3),
      p = r() * 6;
    if (r() < laughs) {
      for (let k = 0; k < 5; k++)
        ha(s, {
          at: at + k * 0.15,
          dur: 0.12,
          f: [f * 1.7 * 0.95 ** k, f * 1.4 * 0.95 ** k],
          v: 'a',
          g: g * 1.2 * 0.85 ** k,
          size,
          h: 0.1,
        });
    } else {
      const mouth = Array.from({ length: Math.ceil(dur * rate) + 1 }, (_, k) => [k / rate, V[(r() * 6) | 0]] as [number, Vowel]);
      vox(s, {
        at,
        dur,
        f0: t => f * (1 + 0.12 * Math.sin(t * 5 + p) + up * (t / dur) ** 2),
        mouth,
        amp: t => Math.min(1, t * 12, (dur - t) * 8) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * rate * t))),
        g: g * span(r, 0.5, 1),
        size,
        tilt: 1500,
      });
    }
    yield;
  }
}
