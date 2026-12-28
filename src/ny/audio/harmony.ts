// Язык маленького джаза: аккорды без баса, шаг контрабаса, свинг, щётки, короткие импровизации.
import { line, midi, type Hit, type Q, type Rnd } from '../../audio/score';
import type { InstName } from './instruments';
/** Бас и три-четыре голоса пианиста: терция, септима, краска. Рядом — ступени для баса и импровизации. */
export interface Chord {
  root: number;
  mid: number[];
  /** Терция и квинта от баса, полутона. */
  third: number;
  fifth: number;
}
const N = (s: string) => s.split(' ').map(midi);
const chord = (s: string, third = 4, fifth = 7): Chord => {
  const [root, ...mid] = N(s);
  return { root, mid, third, fifth };
};
export const CH: Record<string, Chord> = {
  G: chord('G1 B3 D4 F#4 A4'),
  G6: chord('G1 B3 D4 E4 A4'),
  Em: chord('E2 G3 B3 D4 F#4', 3),
  Am: chord('A1 G3 B3 C4 E4', 3),
  D7: chord('D2 F#3 B3 C4 E4'),
  D7b: chord('D2 F#3 A3 C4 Eb4'),
  Bm: chord('B1 A3 D4 F#4', 3),
  B7: chord('B1 A3 D#4 F#4'),
  E7: chord('E2 G#3 D4 F4'),
  C: chord('C2 G3 B3 D4 E4'),
  Cm6: chord('C2 G3 A3 Eb4', 3),
  A7: chord('A1 G3 C#4 F#4'),
};
export interface Section {
  ch: string[];
  tune: Q[][];
}
export const sec = (ch: string, t: string): Section => ({ ch: ch.split(' '), tune: t.split('|').map(line) });
/** Свинг: слабая восьмая опаздывает. k — насколько, 0..1. */
export const swing = (at: number, k = 1) => (at % 1 === 0.5 ? Math.floor(at) + 0.5 + 0.15 * k : at);
export type Add = (i: InstName, at: number, n: number, len: number, g: number, from?: number) => void;
export const pen =
  (hits: Hit[]): Add =>
  (i, at, n, len, g, from) =>
    void hits.push({ i, at: Math.max(0, at), n, len, g, from });
const span = (r: Rnd, a: number, b: number) => a + r() * (b - a);
/** Держать бас в удобном низком регистре: ми большой октавы и выше. */
const low = (n: number) => (n < 28 ? n + 12 : n > 47 ? n - 12 : n);
/** Бас на две половинные: основа тихих тем. */
export function two(add: Add, c: Chord, beats: number, r: Rnd, g: number, from?: number) {
  add('bass', 0, low(c.root), beats === 3 ? 1.9 : 1.8, g * span(r, 0.92, 1.08), from);
  if (beats === 3) {
    if (r() < 0.55) add('bass', 2, low(c.root + c.fifth), 0.8, g * 0.7, from);
  } else add('bass', 2 + 0.02 * r(), low(c.root + (r() < 0.7 ? c.fifth : c.third)), 1.6, g * 0.82 * span(r, 0.92, 1.08), from);
}
/** Шагающий бас: последняя доля подводит к следующему аккорду на полутон. */
export function walk(add: Add, c: Chord, next: Chord, beats: number, r: Rnd, g: number) {
  const up = r() < 0.5,
    to = low(next.root),
    line = [c.root, c.root + c.third, c.root + c.fifth],
    path = beats === 3 ? [line[0], line[r() < 0.5 ? 1 : 2]] : up ? line : [line[0], line[2], line[1]];
  path.forEach((n, i) => add('bass', i + 0.015 * r(), low(n), 0.95, g * (i ? 0.86 : 1) * span(r, 0.92, 1.06)));
  add('bass', beats - 1 + 0.015 * r(), low(to + (r() < 0.5 ? 1 : -1)), 0.9, g * 0.86);
  // изредка проскок восьмой
  if (r() < 0.12) add('bass', swing(beats - 0.5), low(c.root + c.fifth), 0.35, g * 0.5);
}
/** Аккомпанемент: короткие аккорды в неожиданных местах, иногда такт молчит. busy 0..1. */
export function comp(add: Add, i: InstName, c: Chord, beats: number, r: Rnd, g: number, busy: number) {
  if (r() > 0.45 + busy * 0.5) return;
  const spots = beats === 3 ? [0, 1.5, 1] : [0, 1.5, 2.5, 3.5],
    at = swing(spots[(r() * spots.length) | 0]),
    len = r() < 0.4 ? 1.6 : 0.5,
    hit = (t: number, l: number, v: number) =>
      c.mid.forEach((n, q) => add(i, t + q * 0.012 + 0.01 * r(), n, l, g * v * (q === c.mid.length - 1 ? 1.15 : 0.9)));
  hit(at, len, 1);
  if (r() < busy * 0.5 && at < beats - 2) hit(swing(at + 1.5), 0.4, 0.8);
}
/** Лежащий аккорд, чуть разбитый: баллада. */
export const lay = (add: Add, i: InstName, c: Chord, beats: number, r: Rnd, g: number, from?: number) =>
  c.mid.forEach((n, q) => add(i, q * 0.05 + 0.03 * r(), n, beats * 0.95, g, from));
/** Щётки: взмахи по кругу, шлепок на слабых долях. */
export function brushes(add: Add, beats: number, r: Rnd, g: number, from?: number) {
  for (let q = 0; q < beats; q++) {
    const weak = beats === 3 ? q > 0 : q % 2 === 1;
    add('stir', q - 0.12 + 0.02 * r(), (r() * 2) | 0, 1, g * (weak ? 0.75 : 1) * span(r, 0.85, 1.1), from);
    if (weak) add('tap', q + 0.01 * r(), (r() * 2) | 0, 0.5, g * 0.7 * span(r, 0.75, 1.1), from);
  }
  if (r() < 0.3) add('stir', swing(beats - 0.5) - 0.05, 2 + ((r() * 2) | 0), 0.5, g * 0.7, from);
}
/** Тарелка «динь, динь-да» и педаль хай-хэта: для зала, где много людей. */
export function ride(add: Add, r: Rnd, g: number) {
  for (const t of [0, 1, 1.5, 2, 3, 3.5]) {
    if (t % 1 && r() < 0.25) continue;
    add('ride', swing(t) + 0.01 * r(), t % 2 === 1 ? 2 : (r() * 2) | 0, 1, g * (t % 1 ? 0.55 : t % 2 ? 1 : 0.8) * span(r, 0.85, 1.1));
  }
  for (const t of [1, 3]) add('hat', t, (r() * 2) | 0, 0.3, g * 0.75);
  if (r() < 0.7) add('kick', 0, (r() * 2) | 0, 0.4, g * 0.5);
}
/** Соло: идёт по звукам аккорда и ладу, держится рядом с прошлой нотой, дышит. */
export class Solo {
  private n = 74;
  private left = 0;
  private rest = 0;
  bar(add: Add, i: InstName, c: Chord, beats: number, r: Rnd, g: number) {
    // труба под сурдиной поёт ниже остальных
    const [lo, hi] = i === 'horn' ? [58, 80] : [64, 86];
    this.n = Math.min(hi, Math.max(lo, this.n));
    // соль-мажорный лад; ноты аккорда важнее на сильных долях
    const tones = c.mid.map(n => n % 12),
      scale = [7, 9, 11, 0, 2, 4, 6],
      step = (strong: boolean, dir: number) => {
        const set = strong ? tones : scale;
        for (let q = 1; q < 13; q++) if (set.includes((this.n + dir * q + 120) % 12)) return this.n + dir * q;
        return this.n;
      };
    let at = 0,
      dir = r() < 0.5 ? 1 : -1;
    while (at < beats) {
      if (this.rest > 0) {
        this.rest -= 0.5;
        at += 0.5;
        continue;
      }
      if (this.left <= 0) {
        this.left = 4 + ((r() * 7) | 0);
        this.rest = 1.5 + ((r() * 5) | 0) * 0.5;
        continue;
      }
      const len = r() < 0.62 ? 0.5 : r() < 0.7 ? 1 : 1.5;
      if (r() < 0.24) dir = -dir;
      let n = step(at % 1 === 0, dir);
      if (n > hi || n < lo) n = step(at % 1 === 0, (dir = -dir));
      this.n = n;
      add(i, swing(at) + 0.02 * r(), n, len * 1.05, g * (at % 1 ? 0.82 : 1) * span(r, 0.85, 1.12));
      this.left--;
      at += len;
    }
  }
}
