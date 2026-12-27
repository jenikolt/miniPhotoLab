// Партитуры. Тема одна на всю игру: в работе её обрывки за стеной, в проявке она проступает нота за нотой, в конце это вальс.
import type { InstName } from './instruments';
type Rnd = () => number;
const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** «Eb5» → 75. */
export const midi = (s: string) => {
  const m = /^([A-G])([b#]?)(\d)$/.exec(s)!;
  return NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1);
};
/** Нота: доля внутри такта, длина в долях, сила. */
export interface Hit {
  i: InstName;
  at: number;
  n: number;
  len: number;
  g: number;
  /** Порог проявления, с которого нота слышна. Сверяется в миг, когда нота ставится: музыка отвечает сразу. */
  from?: number;
}
export interface Q {
  at: number;
  len: number;
  n: number;
}
/** «A4:2 r C5» → ноты такта. */
export const line = (b: string): Q[] => {
  let at = 0;
  return b.split(' ').flatMap(x => {
    const [n, l] = x.split(':'),
      len = l ? +l : 1,
      from = at;
    at += len;
    return n === 'r' ? [] : [{ at: from, len, n: midi(n) }];
  });
};
/** Бас и три голоса середины. */
export const CH = Object.fromEntries(
  Object.entries({
    G: 'G2 B3 D4 G4',
    Em: 'E2 G3 B3 E4',
    C: 'C2 G3 C4 E4',
    D: 'D2 A3 D4 F#4',
    Bm: 'B1 F#3 B3 D4',
    Am: 'A1 A3 C4 E4',
    D7: 'D2 A3 C4 F#4',
    B7: 'B1 A3 B3 D#4',
    Cm6: 'C2 G3 A3 Eb4',
    G7: 'G2 B3 D4 F4',
    E7: 'E2 G#3 B3 D4',
  }).map(([k, v]) => [k, v.split(' ').map(midi)]),
) as Record<string, number[]>;
export interface Section {
  ch: string[];
  tune: Q[][];
}
const sec = (ch: string, t: string): Section => ({ ch: ch.split(' '), tune: t.split('|').map(line) });
export const THEME: Record<'A' | 'B', Section> = {
  A: sec(
    'G Em C D Bm Em Am D7 G B7 Em C Am Cm6 G D7',
    'B4:2 D5|G5:2 F#5|E5:2 D5|A4:3|B4:2 D5|E5:1.5 F#5:.5 G5|C5:2 E5|D5:3|B4:2 D5|A5:2 F#5|G5:2 E5|E5 D5 C5|E5:2 C5|Eb5:2 C5|B4 D5 G5|F#5:2 A4',
  ),
  B: sec(
    'C Cm6 G Em Am D7 G G7 C Cm6 G E7 Am D7 G G',
    'G5:2 E5|G5:2 Eb5|D5:2 G5|B5:3|C6:2 A5|F#5:2 A5|G5:2 D5|F5:3|E5:2 G5|Eb5:2 G5|D5:2 B4|G#5:2 E5|A5:2 C5|F#5:2 D5|G5:3|r:3',
  ),
};
/** В каком порядке проступает тема: сначала опорные доли, потом связки, как света и тени на пластине. */
export const reveal = (bar: number, q: number) =>
  q === 0 ? [0, 0.16, 0.05, 0.24][bar % 4] : q === 1 ? [0.3, 0.42, 0.36, 0.48][bar % 4] : 0.55;
export type TrackName = 'title' | 'work' | 'develop' | 'finale';
export interface Song {
  bpm: number;
  beats: number;
  /** Громкость дорожки. */
  g: number;
  /** Срез, Гц: музыка за стеной; для develop — от хода проявления. */
  lp: (k: number) => number;
  /** Инструменты, без которых не начинаем. */
  need: InstName[];
  /** Угасание при смене дорожки, постоянная времени, с. */
  out: number;
  /** Сочинить такт номер n. */
  bar(n: number, r: Rnd): Hit[];
}
/** Плавное вступление слоя: 0 до порога, 1 через .14. */
export const layer = (k: number, from = 0) => {
  if (from <= 0) return 1;
  const q = Math.min(1, Math.max(0, (k - from) / 0.14));
  return q * q * (3 - 2 * q);
};
export const KEY = 7;
export const SONGS: Record<TrackName, () => Song> = {
  /** Заставка: тему наигрывают не торопясь, струнные едва слышны. */
  title: () => ({
    bpm: 88,
    beats: 3,
    g: 1.2,
    lp: () => 3600,
    need: ['piano', 'strings'],
    out: 0.7,
    bar(n, r) {
      const b = n % 37,
        hits: Hit[] = [];
      if (b >= 32) return hits;
      const s = b < 16 ? THEME.A : THEME.B,
        [root, ...mid] = CH[s.ch[b % 16]],
        add = (i: InstName, at: number, n: number, len: number, g: number) => hits.push({ i, at, n, len, g });
      for (const q of s.tune[b % 16]) add('piano', q.at + 0.02 * r(), q.n, q.len * 1.3, (q.at ? 0.38 : 0.46) * (0.9 + 0.2 * r()));
      add('piano', 0, root + 12 * +(root < 36), 2.8, 0.3);
      mid.forEach((m, i) => add('piano', 1 + i * 0.035 + 0.02 * r(), m, 1.6, 0.13));
      if (b >= 8) for (const m of mid.slice(0, 2)) add('strings', 0, m, 3, b < 16 ? 0.07 : 0.11);
      return hits;
    },
  }),
  /** Работа: сосед разучивает ту же тему. Фраза, долгая тишина, другая фраза. */
  work: () => {
    let left = 0,
      rest = 0,
      from = 0,
      shy = 0.2,
      part: 'A' | 'B' = 'A';
    return {
      bpm: 63,
      beats: 3,
      g: 1,
      lp: () => 1250,
      need: ['piano'],
      out: 0.8,
      bar(n, r) {
        const hits: Hit[] = [],
          add = (i: InstName, at: number, n: number, len: number, g: number) => hits.push({ i, at, n, len, g });
        if (rest > 0) {
          rest--;
          return hits;
        }
        if (!left) {
          part = n && r() < 0.4 ? 'B' : 'A';
          from = r() < 0.6 ? 0 : 8;
          left = 8;
          shy = r() * 0.35;
          if (n) add('stool', 0, 0, 1, 0.35);
        }
        const b = from + 8 - left,
          s = THEME[part],
          [root, ...mid] = CH[s.ch[b]];
        for (const q of s.tune[b]) if (!q.at || r() > shy) add('piano', q.at + 0.05 * r(), q.n, q.len * 1.4, 0.42 * (0.8 + 0.35 * r()));
        add('piano', 0, root + 12 * +(root < 36), 3, 0.32);
        mid.forEach((m, i) => add('piano', 1 + i * 0.03 + 0.03 * r(), m, 2, 0.15));
        // молчит дольше, чем играет: 20–40 секунд
        if (!--left) rest = 7 + ((r() * 8) | 0);
        return hits;
      },
    };
  },
  /** Проявка: одинокие ноты в темноте, из них складывается тема, под конец с басом и струнными. */
  develop: () => ({
    bpm: 72,
    beats: 3,
    g: 1.5,
    lp: k => 1500 * 6 ** k,
    need: ['felt', 'strings'],
    out: 1.3,
    bar(n, r) {
      const b = n % 16,
        hits: Hit[] = [],
        [root, ...mid] = CH[THEME.A.ch[b]],
        low = root + 12,
        add = (i: InstName, at: number, n: number, len: number, g: number, from = 0) => hits.push({ i, at, n, len, g, from });
      THEME.A.tune[b].forEach((q, i) => {
        const from = reveal(b, i);
        add('felt', q.at + 0.03 * r(), q.n, q.len + 2.5, (i ? 0.42 : 0.5) * (0.92 + 0.16 * r()), from);
        // мелодию подхватывают скрипки, сверху ложатся искры
        add('strings', q.at, q.n, q.len * 1.05, 0.15, 0.7);
        if (!i) add('bells', q.at + 0.02, q.n + 12, 3, 0.13, 0.84);
      });
      add('felt', 0, low, 3.2, 0.36, 0.28);
      const arp = [mid[0], mid[1], mid[2], mid[1]];
      arp.forEach((m, i) => add('felt', 1 + i * 0.5 + 0.02 * r(), m, 1.6, 0.2 - i * 0.015, i % 2 ? 0.58 : 0.4));
      for (const m of mid) add('strings', 0, m, 3.1, 0.085, 0.5);
      add('strings', 0, low, 3.1, 0.13, 0.62);
      add('felt', 0, root < 38 ? low : root, 3, 0.2, 0.78);
      return hits;
    },
  }),
  /** Вальс: та же тема в полный рост. Второй круг прозрачнее, третий снова полный. */
  finale: () => ({
    bpm: 144,
    beats: 3,
    g: 1.5,
    lp: () => 12000,
    need: ['piano', 'strings', 'bass', 'bells'],
    out: 1.2,
    bar(n, r) {
      const b = n % 52,
        thin = ((n / 52) | 0) % 2 === 1,
        hits: Hit[] = [],
        add = (i: InstName, at: number, n: number, len: number, g: number) => hits.push({ i, at, n, len, g });
      if (b >= 48) {
        // четыре такта вдоха: аккорд отзвучал
        if (b === 48) for (const m of CH.G) add('piano', 0.03 * (m % 5), m, 8, 0.24);
        return hits;
      }
      const s = b < 16 ? THEME.A : b < 32 ? THEME.B : THEME.A,
        q16 = b % 16,
        // последний такт темы приводит домой
        ch = b === 47 ? 'G' : s.ch[q16],
        tune = b === 47 ? [{ at: 0, len: 3, n: 79 }] : s.tune[q16],
        [root, ...mid] = CH[ch],
        full = b >= 16 && !thin,
        lift = Math.min(1, 0.7 + b / 60);
      add('bass', 0, root, 1.2, 0.5 * lift);
      for (const x of [1, 2]) for (const m of mid) add('piano', x + 0.02 * r(), m, 0.45, (x === 1 ? 0.15 : 0.12) * lift);
      for (const q of tune) {
        const g = (q.at ? 0.36 : 0.44) * (0.9 + 0.2 * r()) * lift;
        if (thin && b < 16) add('bells', q.at, q.n + 12, q.len + 1, g * 0.8);
        else {
          add('piano', q.at + 0.015 * r(), q.n, q.len * 1.2, g);
          if (full) add('piano', q.at, q.n - 12, q.len * 1.2, g * 0.45);
        }
        if (b >= 8) add('strings', q.at, q.n, q.len, (full ? 0.2 : 0.1) * lift);
      }
      if (full) for (const m of mid.slice(0, 2)) add('strings', 0, m, 3, 0.09);
      if (full && b % 4 === 0) add('bells', 0, mid[2] + 24, 3, 0.12);
      return hits;
    },
  }),
};
