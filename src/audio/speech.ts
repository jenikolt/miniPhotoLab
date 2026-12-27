// Бормотание: по тексту реплики строится мелодия речи без слов. Гласные — настоящие, согласные упрощены: слышно, что говорят, но не что.
import type { Mood, PersonId } from '../core/types';
import { hiss, take, tone, type Take } from './dsp';
import { vox, type Vowel } from './vox';
export const VSR = 22050;
/** Кот не бормочет: у него мурлыканье и «мяу». */
export type Talker = Exclude<PersonId, 'cat'>;
export interface Timbre {
  /** Средняя высота, Гц. */
  f0: number;
  /** Размах мелодии, полутона. */
  range: number;
  /** Величина головы: формантный сдвиг. */
  size: number;
  /** Слогов в секунду. */
  rate: number;
  breath: number;
  /** Яркость источника, Гц. */
  tilt: number;
  nasal: number;
  /** Открытая фаза: меньше — жёстче. */
  open: number;
  /** Дрожь: доля и частота. */
  shake?: [number, number];
  /** Мелодия слога: плавные волны (0), отбивает каждый слог (1). */
  punch: number;
  /** Общий ход фразы, полутона от начала к концу. */
  fall: number;
  /** Насколько громче общего уровня, дБ; уже учтено в LEVEL. */
  db?: number;
  /** Привычка: чем заканчивает фразу. */
  tail?: 'uptalk' | 'creak' | 'hum' | 'sing';
}
/** Пять голосов: высота, размер, темп и манера не повторяются. */
export const TIMBRES: Record<Talker, Timbre> = {
  // мадам Перрен: низкий тёплый альт, неторопливо, в конце задумчивое «м-м»
  perrin: {
    f0: 172,
    range: 5,
    size: 1.05,
    rate: 4.4,
    breath: 0.12,
    tilt: 2100,
    nasal: 0.12,
    open: 0.62,
    punch: 0.4,
    fall: -3.5,
    tail: 'hum',
  },
  // Клеманс: певица, распевает даже «здравствуйте», лёгкое вибрато
  clemence: {
    f0: 252,
    range: 9.5,
    size: 1.14,
    rate: 4.9,
    breath: 0.06,
    tilt: 3400,
    nasal: 0,
    open: 0.55,
    shake: [0.016, 5.7],
    punch: 0.1,
    fall: 0.5,
    tail: 'sing',
  },
  // отец: низко, в усы, отбивает каждый слог
  father: {
    f0: 98,
    range: 3.2,
    size: 0.9,
    rate: 4.1,
    breath: 0.05,
    tilt: 1600,
    nasal: 0.3,
    open: 0.54,
    punch: 0.85,
    fall: -3,
    tail: 'creak',
  },
  // мать: быстро, вполголоса, с придыханием
  mother: { f0: 214, range: 6, size: 1.1, rate: 6.1, breath: 0.3, tilt: 2400, nasal: 0.05, open: 0.72, punch: 0.3, fall: -1.5 },
  // Эмиль: звонко, скачет, всё похоже на вопрос
  emile: { f0: 322, range: 9, size: 1.34, rate: 6.7, breath: 0.13, tilt: 3600, nasal: 0, open: 0.58, punch: 0.5, fall: 2, tail: 'uptalk' },
};
/** Настроение: сдвиг высоты (полутона), размах, темп, громкость (дБ), придыхание, яркость. */
const MOODS: Record<Mood, { up: number; range: number; rate: number; db: number; breath: number; tilt: number; wob?: number }> = {
  calm: { up: 0, range: 1, rate: 1, db: 0, breath: 0, tilt: 1 },
  smile: { up: 1.3, range: 1.3, rate: 1.03, db: 0.5, breath: 0.03, tilt: 1.12 },
  laugh: { up: 2.8, range: 1.5, rate: 1.12, db: 1.5, breath: 0.12, tilt: 1.2, wob: 0.035 },
  sad: { up: -2, range: 0.55, rate: 0.74, db: -2, breath: 0.12, tilt: 0.7 },
  surprised: { up: 4.5, range: 1.45, rate: 1.12, db: 2, breath: 0.1, tilt: 1.25 },
  cross: { up: 2, range: 1.3, rate: 1.14, db: 2.5, breath: 0, tilt: 1.55 },
  proud: { up: -0.6, range: 1.2, rate: 0.88, db: 1, breath: 0, tilt: 1.15 },
};
const VOW: Record<string, Vowel> = {
  а: 'a',
  я: 'a',
  о: 'o',
  ё: 'o',
  у: 'u',
  ю: 'u',
  э: 'e',
  е: 'e',
  и: 'i',
  ы: 'y',
  a: 'a',
  e: 'e',
  i: 'i',
  o: 'o',
  u: 'u',
  y: 'y',
};
/** Согласные: свист, шип, взрыв, звонкий смык. */
const KIND: Record<string, 's' | 'sh' | 'f' | 't' | 'k' | 'v'> = {};
for (const [k, l] of [
  ['s', 'сзцs'],
  ['sh', 'шщжчj'],
  ['f', 'фхfh'],
  ['t', 'птptc'],
  ['k', 'кгдбkgdbqx'],
] as const)
  for (const c of l) KIND[c] = k;
export interface Syl {
  v: Vowel;
  c: 's' | 'sh' | 'f' | 't' | 'k' | 'v' | '';
  stress: boolean;
}
export interface Word {
  syl: Syl[];
  /** Знак после слова. */
  end: '' | ',' | '.' | '!' | '?' | '…';
  /** Место во фразе 0..1 — в начале и в конце слова. */
  k0: number;
  k1: number;
  /** Чем кончится фраза: от этого зависит вся её мелодия. */
  mark: '.' | '!' | '?' | '…';
  loud: boolean;
}
/** Разобрать текст. Длинная реплика обрывается: бормотание — не дольше max слогов. */
export function parse(text: string, max = 16): Word[] {
  const out: Word[] = [];
  let left = max;
  for (const m of text.matchAll(/([\p{L}\d-]+)([^\p{L}\d]*)/gu)) {
    const low = m[1].toLowerCase(),
      syl: Syl[] = [];
    let c: Syl['c'] = '';
    for (const ch of low) {
      const v = /\d/.test(ch) ? 'i' : VOW[ch];
      if (v) {
        if (left-- > 0) syl.push({ v, c, stress: ch === 'ё' });
        c = '';
      } else if (ch !== 'ь' && ch !== 'ъ' && ch !== '-') c = KIND[ch] ?? 'v';
    }
    const p = m[2],
      end = /\?/.test(p) ? '?' : /!/.test(p) ? '!' : /…|\.\.\./.test(p) ? '…' : /[.;]/.test(p) ? '.' : /[,:—–)]/.test(p) ? ',' : '';
    if (syl.length) {
      // по-французски: ударение на последний слог
      if (!syl.some(x => x.stress)) syl[syl.length - 1].stress = true;
      out.push({ syl, end, k0: 0, k1: 1, mark: '.', loud: m[1].length > 2 && m[1] === m[1].toUpperCase() && /\p{L}/u.test(m[1]) });
    } else if (out.length && end) out[out.length - 1].end = end;
    if (left <= 0) {
      // обрыв: последнее слово получает знак настоящего конца реплики
      const last = /([?!…])[^\p{L}]*$/u.exec(text);
      out[out.length - 1].end = last ? (last[1] as Word['end']) : '.';
      break;
    }
  }
  if (!out.length)
    out.push({
      syl: [{ v: 'm', c: '', stress: true }],
      end: /\?/.test(text) ? '?' : /!/.test(text) ? '!' : '…',
      k0: 0,
      k1: 1,
      mark: '.',
      loud: false,
    });
  // место каждого слова в своей фразе
  for (let a = 0; a < out.length;) {
    let b = a;
    while (b < out.length - 1 && (out[b].end === '' || out[b].end === ',')) b++;
    const n = out.slice(a, b + 1).reduce((x, w) => x + w.syl.length, 0),
      mark = out[b].end === '' || out[b].end === ',' ? '.' : (out[b].end as Word['mark']);
    let at = 0;
    for (let i = a; i <= b; i++) {
      out[i].k0 = at / n;
      at += out[i].syl.length;
      out[i].k1 = at / n;
      out[i].mark = mark;
    }
    a = b + 1;
  }
  return out;
}
const PAUSE = { '': 0.012, ',': 0.12, '.': 0.24, '!': 0.22, '?': 0.24, '…': 0.38 };
/** Мелодия фразы, полутона: k — место во фразе. */
function melody(t: Timbre, mark: Word['mark'], k: number, range: number, comma: boolean) {
  const base = t.fall * (k - 0.35),
    end = Math.max(0, (k - 0.62) / 0.38);
  if (mark === '?') return base * 0.2 + range * (0.95 * end ** 1.5 - 0.1);
  if (mark === '!') return base + range * (0.55 * Math.sin(Math.PI * Math.min(1, k * 1.25)) - 0.35 * end);
  if (mark === '…') return base * 1.1 - range * 0.12 * k;
  // запятая приподнимает конец отрезка, точка роняет
  return comma ? base * 0.4 + range * 0.4 * end : base - range * 0.22 * end;
}
/** Одно слово целиком. pause — тишина после него. */
export function utter(who: Talker, w: Word, mood: Mood, seed: number): { s: Take; pause: number } {
  const t = TIMBRES[who] ?? TIMBRES.perrin,
    m = MOODS[mood] ?? MOODS.calm,
    hot = w.mark === '!' || w.loud,
    slow = w.mark === '…' ? 0.8 : 1,
    step = 1 / (t.rate * m.rate * slow * (hot ? 1.05 : 1)),
    last = w.end !== '' && w.end !== ',',
    // последний слог фразы тянется
    lens = w.syl.map((x, i) => step * (x.stress ? 1.16 : 0.9) * (last && i === w.syl.length - 1 ? (w.end === '…' ? 1.9 : 1.4) : 1)),
    total = lens.reduce((a, b) => a + b, 0),
    s = take(total + 0.05, seed, VSR),
    { r } = s,
    range = t.range * m.range * (hot ? 1.25 : 1),
    base = t.f0 * 2 ** ((m.up + (hot ? 1 : 0)) / 12),
    bend = w.syl.map(x => (x.stress ? 0.3 : -0.08) * range + (r() - 0.5) * range * 0.3),
    starts: number[] = [],
    mouth: [number, Vowel][] = [],
    hold: number[] = [];
  let at = 0.012;
  w.syl.forEach((x, i) => {
    starts.push(at);
    const c = x.c === 's' || x.c === 'sh' || x.c === 'f' ? 0.06 : x.c === 't' ? 0.045 : x.c === 'k' ? 0.035 : x.c === 'v' ? 0.03 : 0.006;
    hold.push(Math.min(c, lens[i] * 0.4));
    mouth.push([at, x.c === 'v' ? 'm' : 'x'], [at + hold[i] + lens[i] * 0.22, x.v], [at + lens[i] * 0.82, x.v]);
    at += lens[i];
  });
  const find = (q: number) => {
      let i = starts.length - 1;
      while (i > 0 && q < starts[i]) i--;
      return i;
    },
    crack = t.tail === 'uptalk' && last && r() < 0.6 ? total * 0.78 : 9,
    p0 = r() * 6;
  vox(s, {
    at: 0,
    dur: total + 0.04,
    f0: q => {
      const i = find(q),
        k = Math.min(1, (q - starts[i]) / lens[i]),
        ph = w.k0 + (w.k1 - w.k0) * Math.min(1, q / total),
        // плавные волны или отбитый слог
        wave = bend[i] * (t.punch * (1 - 0.8 * k) + (1 - t.punch) * Math.sin(Math.PI * Math.min(1, k * 1.05)));
      let n = melody(t, w.mark, w.end === ',' ? Math.max(ph, (q / total) * 0.9) : ph, range, w.end === ',') + wave;
      if (last && t.tail === 'uptalk' && (w.mark === '.' || w.mark === '…')) n += 3.5 * Math.max(0, ph - 0.7) * 3;
      if (last && t.tail === 'sing') n += 1.8 * Math.sin(q * 13);
      let f = base * 2 ** (n / 12);
      if (q > crack) f *= 1.42;
      if (t.shake) f *= 1 + t.shake[0] * Math.sin(2 * Math.PI * t.shake[1] * q + p0);
      if (m.wob) f *= 1 + m.wob * Math.sin(q * 21 + p0);
      if (last && t.tail === 'creak' && (w.mark === '.' || w.mark === '…') && ph > 0.86) f *= 0.72;
      return Math.max(55, Math.min(720, f));
    },
    mouth,
    amp: q => {
      if (q > total) return 0;
      const i = find(q),
        x = q - starts[i],
        c = w.syl[i].c,
        open = Math.min(1, Math.max(0, (x - hold[i]) / 0.025)),
        shut = c === '' ? 1 : c === 'v' ? 0.45 : c === 'k' ? 0.16 : 0.03,
        k = x / lens[i],
        tailOff = i === starts.length - 1 ? Math.min(1, (total - q) / Math.min(0.09, lens[i] * 0.4)) : 1;
      return (shut + (1 - shut) * open) * (w.syl[i].stress ? 1 : 0.74) * (1 - 0.32 * k) * Math.max(0, tailOff);
    },
    g: LEVEL[who] ?? 0.05,
    size: t.size * (mood === 'smile' || mood === 'laugh' ? 1.03 : 1),
    breath: t.breath + m.breath,
    tilt: t.tilt * m.tilt * (hot ? 1.3 : 1),
    nasal: t.nasal,
    open: t.open,
  });
  // согласные: шум и щелчки
  w.syl.forEach((x, i) => {
    const q = starts[i],
      z = t.size;
    if (x.c === 's') hiss(s, { at: q, a: 0.015, dur: hold[i] + 0.02, rel: 0.025, g: 0.021, f: 5600 * z, q: 1.1 });
    else if (x.c === 'sh') hiss(s, { at: q, a: 0.015, dur: hold[i] + 0.02, rel: 0.025, g: 0.025, f: 2900 * z, q: 1.2 });
    else if (x.c === 'f') hiss(s, { at: q, a: 0.015, dur: hold[i] + 0.02, rel: 0.025, g: 0.014, f: 1700 * z, q: 0.6 });
    else if (x.c === 't') hiss(s, { at: q + hold[i] * 0.7, a: 0.0006, d: 0.007, g: 0.045, f: 3300 * z, q: 0.7 });
    else if (x.c === 'k') hiss(s, { at: q + hold[i] * 0.7, a: 0.0006, d: 0.007, g: 0.04, f: 1500 * z, q: 0.9 });
  });
  if (last && t.tail === 'hum' && w.end === '…')
    tone(s, { at: Math.max(0, total - 0.12), dur: 0.12, f: base * 0.9, h: [1, 0.3], g: 0.02, a: 0.03, rel: 0.06 });
  // громкость: словам — общий уровень, без нормировки каждого, иначе пропадут ударения
  const { d } = s,
    lvl = 10 ** ((m.db + (hot ? 1.5 : 0)) / 20),
    n = d.length,
    z = Math.round(VSR * 0.012);
  let px = 0,
    y = 0;
  for (let i = 0; i < n; i++) {
    y = 0.988 * (y + d[i] - px);
    px = d[i];
    let v = y * lvl;
    v = v / Math.sqrt(1 + (v / 0.8) ** 2);
    d[i] = v * Math.min(1, i / 40) * (n - 1 - i < z ? (n - 1 - i) / z : 1);
  }
  return { s, pause: PAUSE[w.end] * (0.8 + 0.4 * r()) * (m.rate < 0.9 ? 1.25 : 1) };
}
/** Сила источника у каждого: подобрана замером, чтобы голоса были вровень, −29 дБ (qa/audio.test.mjs). */
export const LEVEL: Record<Talker, number> = { perrin: 0.053, clemence: 0.037, father: 0.075, mother: 0.043, emile: 0.028 };
