// Партитуры. Своя тема одна на весь город: ночная баллада в соль мажоре. В финале гость привозит парижскую тему, и трио подхватывает её вальсом.
import { type Hit, type Q, type Song } from '../../audio/score';
import type { InstName } from './instruments';
import { brushes, CH, comp, lay, pen, ride, sec, Solo, swing, two, walk, type Section } from './harmony';
export { layer, line, midi, type Hit, type Q, type Song } from '../../audio/score';
export { CH } from './harmony';
/** Ночная тема: AABA по восемь тактов. */
export const THEME: Record<'A' | 'A2' | 'B', Section> = {
  A: sec(
    'G Em Am D7 Bm E7 Am D7',
    'r D5:1.5 B4:.5 D5|G5:3 F#5|E5:1.5 C5:.5 E5:2|F#5 E5 C5:2|D5:3 B4|G#4:1.5 B4:.5 D5:2|C5:1.5 E5:.5 D5 C5|A4:4',
  ),
  A2: sec(
    'G Em Am D7 Bm E7 Am G6',
    'r D5:1.5 B4:.5 D5|G5:3 F#5|E5:1.5 C5:.5 E5:2|F#5 E5 C5:2|D5:3 B4|G#4:1.5 B4:.5 D5:2|C5:1.5 A4:.5 F#4:2|G4:4',
  ),
  B: sec(
    'C Cm6 Bm E7 A7 A7 Am D7b',
    'E5:1.5 G5:.5 B5:2|A5:1.5 G5:.5 Eb5:2|D5:1.5 F#5:.5 A5:2|G#5:1.5 F5:.5 D5:2|C#5:1.5 E5:.5 G5:2|F#5 E5 C#5 B4|C5:3 E5|F#5:1.5 Eb5:.5 C5 A4',
  ),
};
/** Парижская тема, как её помнит старая пластина: мелодия та же нота в ноту, гармония уже здешняя. */
export const PARIS = sec(
  'G Em C D7 Bm Em Am D7 G B7 Em C Am Cm6 G D7',
  'B4:2 D5|G5:2 F#5|E5:2 D5|A4:3|B4:2 D5|E5:1.5 F#5:.5 G5|C5:2 E5|D5:3|B4:2 D5|A5:2 F#5|G5:2 E5|E5 D5 C5|E5:2 C5|Eb5:2 C5|B4 D5 G5|F#5:2 A4',
);
const FORM: ('A' | 'A2' | 'B')[] = ['A', 'A2', 'B', 'A2'];
/** Такт формы: аккорд, следующий аккорд, мелодия. */
export const at32 = (b: number) => {
  const s = THEME[FORM[(b >> 3) % 4]],
    n = b % 8,
    m = (b + 1) % 32;
  return { c: CH[s.ch[n]], next: CH[THEME[FORM[m >> 3]].ch[m % 8]], tune: s.tune[n] };
};
/** Порядок проступания нот темы: сначала длинные опорные, потом связки, как света и тени на листе. */
export const reveal = (bar: number, q: number) =>
  q === 0 ? [0, 0.14, 0.05, 0.22][bar % 4] : q === 1 ? [0.28, 0.4, 0.34, 0.46][bar % 4] : 0.52;
export type TrackName = 'title' | 'work' | 'develop' | 'show' | 'finale' | 'radio';
const say = (add: ReturnType<typeof pen>, i: InstName, tune: Q[], r: () => number, g: number, up = 0, legato = 1.1) => {
  for (const q of tune) add(i, swing(q.at) + 0.025 * r(), q.n + up, q.len * legato, (q.at ? g * 0.86 : g) * (0.9 + 0.2 * r()));
};
export const SONGS: Record<TrackName, () => Song> = {
  /** Заставка: поздний вечер, пианино не торопится, щётки, бас на две. На втором круге отвечает вибрафон. */
  title: () => ({
    bpm: 76,
    beats: 4,
    g: 1.3,
    lp: () => 4200,
    need: ['soft', 'bass', 'stir'],
    out: 0.8,
    bar(n, r) {
      const b = n % 70,
        hits: Hit[] = [],
        add = pen(hits);
      // круг, четыре такта тишины, второй круг, долгая пауза
      if ((b >= 32 && b < 34) || b >= 66) return hits;
      const second = b >= 34,
        q = second ? b - 34 : b,
        { c, tune } = at32(q);
      say(add, second && q >= 16 && q < 24 ? 'vibes' : 'soft', tune, r, 0.44);
      lay(add, 'soft', c, 4, r, 0.15);
      if (q >= 4 || second) two(add, c, 4, r, 0.42);
      if (q >= 8 || second) brushes(add, 4, r, 0.24);
      return hits;
    },
  }),
  /** Работа: где-то за занавесью трио наигрывает фразу и надолго замолкает. */
  work: () => {
    let left = 0,
      rest = 0,
      from = 0,
      shy = 0.2,
      full = false;
    return {
      bpm: 66,
      beats: 4,
      g: 1.05,
      lp: () => 1500,
      need: ['soft', 'bass'],
      out: 0.8,
      bar(_n, r) {
        const hits: Hit[] = [],
          add = pen(hits);
        if (rest > 0) {
          rest--;
          return hits;
        }
        if (!left) {
          from = 8 * ((r() * 4) | 0);
          left = 8;
          shy = r() * 0.45;
          full = r() < 0.5;
        }
        const b = from + 8 - left,
          { c, tune } = at32(b);
        for (const q of tune) if (!q.at || r() > shy) add('soft', swing(q.at) + 0.04 * r(), q.n, q.len * 1.3, 0.42 * (0.8 + 0.35 * r()));
        lay(add, 'soft', c, 4, r, 0.13);
        two(add, c, 4, r, 0.4);
        if (full) brushes(add, 4, r, 0.2);
        // молчит дольше, чем играет: 25–50 секунд
        if (!--left) rest = 7 + ((r() * 7) | 0);
        return hits;
      },
    };
  },
  /** Проявка: одинокие ноты вибрафона в темноте; с изображением входят пианино, бас, щётки, под конец труба под сурдиной. */
  develop: () => ({
    bpm: 72,
    beats: 4,
    g: 1.5,
    lp: k => 1600 * 5.5 ** k,
    need: ['vibes', 'soft', 'bass'],
    out: 1.3,
    bar(n, r) {
      const hits: Hit[] = [],
        add = pen(hits),
        // круг по первым шестнадцати тактам: тема узнаётся быстрее
        b = n % 16,
        { c, tune } = at32(b);
      tune.forEach((q, i) => {
        const from = reveal(b, i);
        add('vibes', swing(q.at) + 0.02 * r(), q.n, q.len + 2, (i ? 0.36 : 0.42) * (0.92 + 0.16 * r()), from);
        add('horn', swing(q.at) + 0.03, q.n - 12, q.len * 1.02, 0.17, 0.8);
      });
      c.mid.forEach((m, i) => add('soft', i * 0.05 + 0.02 * r(), m, 3.8, 0.17, i === 1 || i === 2 ? 0.3 : 0.44));
      const top = c.mid[c.mid.length - 1];
      add('soft', swing(2.5), top, 1.4, 0.16, 0.56);
      two(add, c, 4, r, 0.44, 0.36);
      brushes(add, 4, r, 0.25, 0.62);
      return hits;
    },
  }),
  /** Открытие выставки: тот же мотив бодро, бас шагает, тарелка звенит. Квадраты: тема, вибрафон, пианино, труба. */
  show: () => {
    const solo = new Solo();
    return {
      bpm: 138,
      beats: 4,
      g: 1.05,
      lp: () => 9000,
      need: ['piano', 'bass', 'ride', 'hat'],
      out: 1.2,
      bar(n, r) {
        const hits: Hit[] = [],
          add = pen(hits),
          round = (n >> 5) % 5,
          b = n % 32,
          { c, next, tune } = at32(b);
        walk(add, c, next, 4, r, 0.42);
        ride(add, r, 0.32);
        if (round === 0 || round === 4) {
          say(add, 'piano', tune, r, 0.4, 0, 0.9);
          if (round === 4) say(add, 'horn', tune, r, 0.2, -12, 0.95);
          comp(add, 'piano', c, 4, r, 0.11, 0.3);
        } else {
          solo.bar(add, round === 1 ? 'vibes' : round === 2 ? 'piano' : 'horn', c, 4, r, round === 1 ? 0.32 : round === 2 ? 0.34 : 0.2);
          comp(add, 'piano', c, 4, r, 0.12, round === 2 ? 0.2 : 0.7);
        }
        return hits;
      },
    };
  },
  /** Финал: пианино одно играет вальс из парижского ателье, потом его подхватывает нью-йоркское трио. */
  finale: () => ({
    bpm: 104,
    beats: 3,
    g: 1.45,
    lp: () => 10000,
    need: ['soft', 'piano', 'bass', 'vibes', 'stir'],
    out: 1.2,
    bar(n, r) {
      const b = n % 70,
        hits: Hit[] = [],
        add = pen(hits);
      if (b >= 64) {
        // последний аккорд отзвучал
        if (b === 64) {
          lay(add, 'soft', CH.G6, 8, r, 0.26);
          add('bass', 0, 31, 6, 0.42);
          add('vibes', 0.5, 83, 6, 0.2);
        }
        return hits;
      }
      const q = b % 16,
        c = CH[PARIS.ch[q]],
        next = CH[PARIS.ch[(q + 1) % 16]],
        tune = b === 63 ? [{ at: 0, len: 3, n: 79 }] : PARIS.tune[q],
        turn = b >> 4;
      if (turn === 0) {
        // как в Париже: бас на раз, аккорды на два и три, без щёток
        for (const x of tune) add('soft', x.at + 0.02 * r(), x.n, x.len * 1.3, (x.at ? 0.4 : 0.48) * (0.9 + 0.2 * r()));
        add('soft', 0, c.root + (c.root < 40 ? 12 : 0), 2.8, 0.3);
        if (q >= 8) c.mid.slice(0, 3).forEach((m, i) => add('soft', 1 + i * 0.03, m, 1.6, 0.13));
        if (q >= 12) brushes(add, 3, r, 0.14 + 0.03 * (q - 12));
        return hits;
      }
      if (turn === 2) walk(add, c, next, 3, r, 0.44);
      else two(add, c, 3, r, 0.46);
      brushes(add, 3, r, 0.28);
      comp(add, 'piano', c, 3, r, 0.12, 0.6);
      if (turn === 1) say(add, 'vibes', tune, r, 0.38);
      else if (turn === 2) {
        say(add, 'horn', tune, r, 0.2, -12);
        if (q % 4 === 3) add('vibes', 1, c.mid[2] + 24, 2, 0.16);
      } else {
        say(add, 'piano', tune, r, 0.4);
        say(add, 'vibes', tune.slice(0, 1), r, 0.2, 12);
      }
      return hits;
    },
  }),
  /** Приёмник в лофте: то же трио из маленького динамика. Квадрат, соло, квадрат, короткий эфир без музыки; каждый раз немного другое. */
  radio: () => {
    const solo = new Solo();
    let who: InstName = 'vibes',
      lead: InstName = 'piano';
    return {
      bpm: 100,
      beats: 4,
      g: 1.5,
      lp: () => 9000,
      need: ['piano', 'bass', 'stir', 'tap'],
      out: 0.5,
      to: 'radio',
      bar(n, r) {
        const hits: Hit[] = [],
          add = pen(hits),
          b = n % 106;
        // между номерами 24 секунды тишины в эфире
        if (b >= 96) return hits;
        if (b === 0) {
          lead = r() < 0.6 ? 'piano' : 'horn';
          who = r() < 0.55 ? 'vibes' : 'piano';
        }
        const { c, next, tune } = at32(b % 32),
          part = b >> 5;
        if (part === 1) {
          walk(add, c, next, 4, r, 0.4);
          solo.bar(add, who, c, 4, r, 0.3);
        } else {
          two(add, c, 4, r, 0.42);
          say(add, lead, tune, r, lead === 'horn' ? 0.24 : 0.38, lead === 'horn' ? -12 : 0, 1);
        }
        comp(add, 'soft', c, 4, r, 0.17, part === 1 ? 0.6 : 0.4);
        brushes(add, 4, r, 0.28);
        return hits;
      },
    };
  },
};
