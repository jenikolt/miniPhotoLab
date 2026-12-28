// Общее для партитур: ноты, такты, слои. Сами темы — в <город>/audio/tunes.ts.
export type Rnd = () => number;
const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** «Eb5» → 75. */
export const midi = (s: string) => {
  const m = /^([A-G])([b#]?)(\d)$/.exec(s)!;
  return NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1);
};
/** Нота: доля внутри такта, длина в долях, сила. */
export interface Hit {
  i: string;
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
export interface Song {
  bpm: number;
  beats: number;
  /** Громкость дорожки. */
  g: number;
  /** Срез, Гц: музыка за стеной; для develop — от хода проявления. */
  lp: (k: number) => number;
  /** Инструменты, без которых не начинаем. */
  need: string[];
  /** Угасание при смене дорожки, постоянная времени, с. */
  out: number;
  /** Куда играть: по умолчанию общая музыка, radio — динамик приёмника. */
  to?: 'radio';
  /** Сочинить такт номер n. */
  bar(n: number, r: Rnd): Hit[];
}
/** Плавное вступление слоя: 0 до порога, 1 через .14. */
export const layer = (k: number, from = 0) => {
  if (from <= 0) return 1;
  const q = Math.min(1, Math.max(0, (k - from) / 0.14));
  return q * q * (3 - 2 * q);
};
