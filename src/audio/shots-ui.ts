// Интерфейс, бумага, награды. Всё в соль мажоре: в тон музыке.
import { crackle, hiss, jit, modes, span, tone, type Recipe, type Take } from './dsp';
import { brass, mallet, thud, vibe, wood } from './bodies';
const G4 = 392,
  B4 = 493.88,
  D5 = 587.33,
  G5 = 783.99,
  B5 = 987.77,
  D6 = 1174.66;
/** Лист бумаги: шорох волокон и редкие хрустинки сгиба. */
function sheet(s: Take, at: number, dur: number, g: number, stiff = 0.5) {
  const p = s.r() * 6;
  hiss(s, {
    at,
    a: dur * 0.3,
    dur,
    rel: dur * 0.5,
    g: g * 0.5,
    f: 2300,
    to: jit(s.r, 3600, 0.2),
    q: 0.5,
    mod: t => 0.6 + 0.4 * Math.sin(t * 34 + p),
  });
  crackle(s, {
    at,
    dur: dur * 0.9,
    rate: 150 + 160 * stiff,
    g: g * 1.1,
    f: [1500, 7000],
    len: [0.0006, 0.003],
    shape: k => Math.sin(Math.PI * k),
  });
}
export const UI_SHOTS = {
  click: {
    sec: 0.14,
    lv: -37,
    n: 3,
    make(s) {
      wood(s, jit(s.r, 820, 0.04), 0.4, 0, 0.04, 0.12);
      brass(s, 2600, 0.05, 0.004, 0.04);
    },
  },
  open: {
    sec: 0.6,
    lv: -33,
    make(s) {
      mallet(s, G4, 0.3, 0, 0.45);
      mallet(s, D5, 0.3, 0.09, 0.5);
    },
  },
  back: {
    sec: 0.5,
    lv: -36,
    make(s) {
      mallet(s, D5, 0.26, 0, 0.3);
      mallet(s, G4, 0.3, 0.08, 0.4);
    },
  },
  good: {
    sec: 1.6,
    lv: -29,
    make(s) {
      [G4, B4, D5, G5].forEach((f, i) => vibe(s, f, 0.3 - i * 0.02, i * 0.1, 1.3));
      mallet(s, G4 / 2, 0.22, 0.3, 0.8);
    },
  },
  /** Не наказание: вздох на полтона вниз. */
  bad: {
    sec: 1,
    lv: -31,
    make(s) {
      mallet(s, 293.66, 0.35, 0, 0.6);
      mallet(s, 277.18, 0.35, 0.2, 0.8);
      mallet(s, 220, 0.2, 0.2, 0.8);
    },
  },
  /** Снимок готов: первые ноты вальса и раскрытый аккорд. */
  tada: {
    sec: 3.4,
    lv: -27,
    *make(s) {
      [
        [B4, 0, 0.3],
        [D5, 0.36, 0.28],
        [G5, 0.54, 0.34],
        [B5, 0.6, 0.2],
        [D6, 0.68, 0.18],
      ].forEach(([f, at, g]) => vibe(s, f, g, at, 2.2));
      yield;
      for (const [f, g] of [
        [98, 0.16],
        [196, 0.12],
        [293.66, 0.08],
        [493.88, 0.05],
      ])
        for (const k of [0.998, 1.0025]) {
          tone(s, {
            at: 0.5,
            dur: 2.7,
            f: t => f * k * (1 + 0.003 * Math.sin(t * 32)),
            h: [1, 0.5, 0.35, 0.2, 0.12, 0.07],
            g,
            a: 0.35,
            rel: 1.9,
          });
          yield;
        }
    },
  },
  paper: { sec: 0.55, lv: -34, n: 4, make: s => sheet(s, 0, span(s.r, 0.3, 0.48), 0.4) },
  page: {
    sec: 0.6,
    lv: -34,
    n: 3,
    make(s) {
      sheet(s, 0, 0.42, 0.4, 0.2);
      hiss(s, { at: 0.36, a: 0.004, d: 0.03, g: 0.18, f: 700, q: 0.6 });
    },
  },
  /** Стальное перо по стеклу и бумаге: штрихи разной длины. */
  pen: {
    sec: 1.1,
    lv: -36,
    n: 3,
    make(s) {
      for (let at = 0.01; at < 0.9;) {
        const l = span(s.r, 0.05, 0.16);
        hiss(s, { at, a: 0.012, dur: l, rel: l * 0.4, g: span(s.r, 0.12, 0.24), f: jit(s.r, 3400, 0.2), to: jit(s.r, 4600, 0.2), q: 1.4 });
        crackle(s, { at, dur: l, rate: 420, g: 0.24, f: [2200, 6500], len: [0.0004, 0.0012] });
        at += l + span(s.r, 0.02, 0.07);
      }
    },
  },
  stamp: {
    sec: 0.4,
    lv: -28,
    n: 3,
    make(s) {
      thud(s, jit(s.r, 120, 0.06), 0.8, 0, 0.09);
      wood(s, 340, 0.3, 0, 0.06, 0.6);
      hiss(s, { at: 0.14, a: 0.01, d: 0.018, g: 0.07, f: 1700 });
    },
  },
  /** Серебряная искра: ступеньку вверх даёт sound.ts. */
  sparkle: {
    sec: 1.2,
    lv: -33,
    make(s) {
      vibe(s, 1046.5, 0.3, 0, 1);
      vibe(s, 1568, 0.14, 0.05, 0.8);
      modes(s, [[4186, 0.25, 0.06]], 1, 0.02);
    },
  },
} satisfies Record<string, Recipe>;
