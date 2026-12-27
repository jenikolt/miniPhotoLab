// Петли: непрерывные слои мест. Каждая бесшовна; силу, скорость и срез ведёт loops.ts.
import { bed, crackle, drone, hiss, jit, modes, span, wob, bar, type Recipe } from './dsp';
import { drop, thud, wood } from './bodies';
const LOW = 22050;
export const BEDS = {
  /** Настенный регулятор: маятник 75 ударов в минуту, чтобы не путать со счётом секунд. */
  clock: {
    sec: 9.6,
    lv: -47,
    sr: LOW,
    wrap: true,
    make(s) {
      for (let i = 0; i < 12; i++) {
        const at = i * 0.8,
          k = i % 2 ? 0.82 : 1;
        wood(s, jit(s.r, 610 * k, 0.01), 0.4, at, 0.05, 0.2);
        modes(s, bar(1640 * k, 0.05, 0.4), 0.09, at, 0.08);
        wood(s, 230 * k, 0.12, at + 0.012, 0.1, 0.6);
      }
    },
  },
  /** Улица пятью этажами ниже сквозь стеклянную крышу. */
  street: {
    sec: 13,
    lv: -47,
    sr: LOW,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 0.35, 13),
        v = wob(s.r, 1.6, 13);
      yield* bed(s, { g: 0.2, t: 'lp', f: 170, mod: t => 1 + 0.35 * w(t) });
      yield* bed(s, { g: 0.07, f: 420, q: 0.7, mod: t => 1 + 0.4 * v(t) });
      yield* bed(s, { g: 0.02, f: 1300, q: 0.5, mod: t => 1 + 0.4 * w(t + 5) });
    },
  },
  /** Чугунная печка: тяга гудит, угли постреливают. */
  fire: {
    sec: 9,
    lv: -44,
    sr: LOW,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 3, 9);
      yield* bed(s, { g: 0.24, t: 'lp', f: 210, q: 0.9, mod: t => 0.9 + 0.35 * w(t) });
      yield* bed(s, { g: 0.05, f: 620, q: 0.6, mod: t => 0.9 + 0.5 * w(t + 2) });
      crackle(s, { dur: 8.9, rate: 7, g: 0.75, f: [700, 3800], len: [0.001, 0.006], pow: 4 });
      for (const at of [2.3, 6.9]) modes(s, bar(930, 0.12, 0.5), 0.04, at, 0.2);
    },
  },
  /** Рубиновый фонарь: шипение фитиля с лёгким трепетом. */
  lamp: {
    sec: 8,
    lv: -43,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 5, 8),
        v = wob(s.r, 0.7, 8);
      yield* bed(s, { g: 0.05, f: 3400, q: 0.6, mod: t => 0.9 + 0.12 * w(t) + 0.18 * v(t) });
      yield* bed(s, { g: 0.035, f: 1500, q: 0.6, mod: t => 0.9 + 0.2 * w(t + 1) });
      yield* bed(s, { g: 0.06, t: 'lp', f: 260, mod: t => 0.8 + 0.4 * w(t + 3) });
      crackle(s, { dur: 7.9, rate: 3, g: 0.1, f: [1500, 5000], len: [0.0006, 0.002] });
    },
  },
  /** Тишина за двойной занавесью: город почти не слышен, трубы, собственная кровь в ушах. */
  hush: {
    sec: 11,
    lv: -52,
    sr: LOW,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 0.3, 11);
      yield* bed(s, { g: 0.15, t: 'lp', f: 130, mod: t => 1 + 0.4 * w(t) });
      yield* bed(s, { g: 0.02, f: 480, q: 0.5, mod: t => 1 + 0.4 * w(t + 4) });
      yield* drone(
        s,
        [
          [61, 1],
          [92, 0.4],
          [183, 0.12],
        ],
        0.02,
        t => 1 + 0.5 * w(t + 2),
      );
      thud(s, 70, 0.05, 6.4, 0.3);
    },
  },
  /** Открытый воздух над крышами. */
  air: {
    sec: 14,
    lv: -43,
    sr: LOW,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 0.5, 14),
        v = wob(s.r, 1.1, 14);
      yield* bed(s, { g: 0.2, f: 300, q: 0.6, mod: t => 0.8 + 0.5 * w(t) + 0.15 * v(t) });
      yield* bed(s, { g: 0.06, f: 900, q: 0.7, mod: t => 0.75 + 0.6 * w(t + 0.5) });
      yield* bed(s, { g: 0.022, f: 2600, q: 0.5, mod: t => 0.7 + 0.6 * w(t + 1) + 0.2 * v(t) });
    },
  },
  /** Большой город внизу: колёса, голоса, мостовые. */
  city: {
    sec: 12,
    lv: -44,
    sr: LOW,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 0.5, 12);
      yield* bed(s, { g: 0.22, t: 'lp', f: 210, mod: t => 1 + 0.25 * w(t) });
      yield* bed(s, { g: 0.06, f: 560, q: 0.6, mod: t => 1 + 0.4 * w(t + 3) });
      yield;
      for (let q = 0; q < 3; q++) {
        let at = 0.6 + q * 4 + s.r();
        for (let i = 0; i < 9; i++) {
          wood(s, jit(s.r, i % 2 ? 640 : 520, 0.05), 0.035 * Math.sin((Math.PI * (i + 1)) / 10), at, 0.05, 0.4);
          at += i % 2 ? 0.21 : 0.17;
        }
      }
    },
  },
  /** Раствор движется под рукой: ровное журчание без своего ритма, ритм даёт рука. */
  wash: {
    sec: 7,
    lv: -37,
    wrap: true,
    *make(s) {
      const w = wob(s.r, 6, 7),
        v = wob(s.r, 2.3, 7);
      yield* bed(s, { g: 0.2, f: 540, q: 1, mod: t => 0.85 + 0.3 * w(t) + 0.15 * v(t) });
      yield* bed(s, { g: 0.07, f: 1350, q: 0.8, mod: t => 0.85 + 0.35 * w(t + 2) });
      yield* bed(s, { g: 0.02, f: 3300, q: 0.6, mod: t => 0.8 + 0.3 * v(t + 1) });
      for (let i = 0; i < 230; i++) {
        drop(s, s.r() * 7, span(s.r, 330, 1200), 0.13 * s.r() ** 2, span(s.r, 0.03, 0.07));
        if (i % 60 === 59) yield;
      }
      for (let i = 0; i < 8; i++) hiss(s, { at: s.r() * 7, a: 0.05, d: 0.05, g: 0.05, f: 800, to: 1300, q: 1.2 });
    },
  },
} satisfies Record<string, Recipe>;
export type BedName = keyof typeof BEDS;
