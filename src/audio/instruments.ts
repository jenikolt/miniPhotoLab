// Маленький оркестр: по нескольку нот каждого инструмента, остальные сдвигом скорости.
import { hiss, modes, tone, type Mode, type Recipe, type Take } from './dsp';
import { creak, wood } from './bodies';
export const SR = 22050;
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Рояльная струна: гармоники чуть растянуты жёсткостью, верхние гаснут раньше. pair — разлад второй струны. */
function string(f: number, n: number, t: number, bright: number, pair: number): Mode[] {
  const out: Mode[] = [];
  for (let i = 1; i <= n; i++) {
    const q = i * f * Math.sqrt(1 + 0.00035 * i * i),
      a = bright ** (i - 1) * (i % 7 ? 1 : 0.4),
      l = t / (1 + 0.42 * (i - 1));
    out.push([q, l, a], [q * pair, l * 0.8, a * 0.45]);
  }
  return out;
}
const vib =
  (f: number, k: number, hzv = 5.2) =>
  (t: number) =>
    f * (1 + k * Math.sin(2 * Math.PI * hzv * t) * Math.min(1, t / 0.5));
interface Inst {
  sec: number;
  notes: number[];
  make(s: Take, f: number, n: number): void | Generator<void>;
}
/** Громкость у всех одна: баланс — в партитуре. */
export const INST = {
  /** Старое пианино за стеной: струны в паре чуть врозь, молоточек стучит. */
  piano: {
    sec: 2.4,
    notes: [37, 43, 49, 55, 61, 67, 73, 79, 85],
    make(s, f, n) {
      modes(s, string(f, 9, 2.9 - (n - 37) * 0.032, 0.66, 1.0032), 0.3, 0, 0.12);
      wood(s, 310, 0.05, 0, 0.05, 0.4);
      hiss(s, { d: 0.006, g: 0.03, f: 1500 });
    },
  },
  /** То же пианино совсем близко, под сурдиной: одинокие ноты проявки. */
  felt: {
    sec: 3.4,
    notes: [43, 49, 55, 61, 67, 73, 79, 85, 91],
    make(s, f, n) {
      modes(s, string(f, 5, 3.9 - (n - 43) * 0.03, 0.36, 1.0011), 0.3, 0, 0.3);
      hiss(s, { a: 0.004, d: 0.018, g: 0.012, f: 480 });
    },
  },
  strings: {
    sec: 3.4,
    notes: [43, 49, 55, 61, 67, 73, 79],
    *make(s, f) {
      for (const [k, v] of [
        [0.997, 4.9],
        [1.0004, 5.4],
        [1.0036, 5.8],
      ]) {
        tone(s, { dur: 3.4, f: vib(f * k, 0.004, v), h: [1, 0.6, 0.42, 0.26, 0.2, 0.12, 0.09, 0.05], g: 0.2, a: 0.45, rel: 1.1 });
        yield;
      }
      hiss(s, { a: 0.4, dur: 3.3, rel: 1.1, g: 0.004, f: 2600, q: 0.7 });
    },
  },
  /** Контрабас щипком: только в вальсе. */
  bass: {
    sec: 1.1,
    notes: [31, 36, 41, 46],
    make(s, f) {
      tone(s, {
        dur: 1.1,
        f: t => f * (1 + 0.02 * Math.exp(-t * 40)),
        h: [1, 0.62, 0.3, 0.16, 0.08, 0.04],
        g: 0.5,
        a: 0.005,
        d: 0.3,
        rel: 0.35,
      });
      hiss(s, { d: 0.012, g: 0.05, f: 500, t: 'lp' });
    },
  },
  /** Искры сверху: челеста. */
  bells: {
    sec: 1.9,
    notes: [73, 79, 85, 91],
    make(s, f) {
      modes(
        s,
        [
          [f, 1.9, 1],
          [f * 1.0012, 1.6, 0.4],
          [f * 3.01, 0.6, 0.1],
          [f * 5.8, 0.16, 0.05],
        ],
        0.4,
      );
    },
  },
  /** Табурет под пианистом. */
  stool: { sec: 0.6, notes: [0], make: s => creak(s, 0, 0.4, 410, [30, 56], 0.1, 0.035) },
} satisfies Record<string, Inst>;
export type InstName = keyof typeof INST;
/** Без высоты: частоту не сдвигаем. */
export const DRUMS = new Set<InstName>(['stool']);
export const keyOf = (i: InstName, n: number) => `i-${i}-${n}`;
/** Рецепты для кладовой: по записи на каждую ноту. */
export const INSTRUMENTS: Record<string, Recipe> = Object.fromEntries(
  Object.entries(INST as Record<string, Inst>).flatMap(([k, v]) =>
    v.notes.map(n => [keyOf(k as InstName, n), { sec: v.sec, lv: -30, sr: SR, make: s => v.make(s, hz(n), n) } satisfies Recipe]),
  ),
);
/** Ближайшая записанная нота. */
export function nearest(i: InstName, n: number) {
  const list: readonly number[] = INST[i].notes;
  let best = list[0];
  for (const q of list) if (Math.abs(q - n) < Math.abs(best - n)) best = q;
  return best;
}
