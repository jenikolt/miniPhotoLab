// Контраст снимка числом: 1 — нормальная проявка и печать на солнце. Считается по той же модели, что и картинка.
import { fog, HARD, shine, sunFor, through, type Process, type Stats } from '../../photo/model';
import type { Shot } from '../schema';
/** Верное отражение лица после растворов. */
export const FACE = 0.42;
const base = (p: Process): Process => ({ ...p, uneven: 0, fix: 1, pfix: 1 });
/** Размах от теней до светов, если напечатать так, чтобы лицо вышло верным. Время печати сюда не входит: ошибка в нём — это «темно» или «бледно». */
export function reach(s: Pick<Stats, 'face' | 'lo' | 'hi'>, p: Process) {
  const q = base(p);
  q.sun = sunFor(s.face, q, FACE);
  return shine(through(s.hi, q)) - shine(through(s.lo, q));
}
/** Останется ли в светах рисунок при верном лице: отражение самого светлого, .92 — почти голая бумага. */
export function whites(s: Pick<Stats, 'face' | 'hi'>, p: Process) {
  const q = base(p);
  q.sun = sunFor(s.face, q, FACE);
  return shine(through(s.hi, q));
}
/** Доля бокового света 0..1: 0 — всё сверху, 1 — всё сбоку. */
export const sideness = (h: Pick<Shot, 'roof' | 'side'>) => (h.side + 0.02) / (h.side + h.roof + 0.04);
/** Верхний свет разглаживает лицо, боковой режет пополам. Между ними запас. */
export function relief(h: Pick<Shot, 'roof' | 'side'>) {
  const k = sideness(h);
  return 1 + 0.55 * Math.min(0, k - 0.42) + 0.6 * Math.max(0, k - 0.75);
}
/** Портрет сравнивается сам с собой при нормальной обработке, чужая пластина — с хорошим пейзажным размахом. */
export function contrast(s: Stats, p: Process, shot: Shot | null) {
  if (!shot) return reach(s, p) / 0.7;
  const ref = reach(s, { ...p, dev: 1, hard: HARD.sun });
  return (reach(s, p) / Math.max(0.05, ref)) * relief(shot);
}
/** Сколько света дали против нужного, log10: 0 — ровно, -0.3 — вдвое меньше. По счёту секунд, а не по пластине: средняя яркость лица у каждого своя. */
export const exposed = (h: Pick<Shot, 'sec' | 'need'>) => Math.log10(Math.max(0.01, h.sec / Math.max(0.1, h.need)));
/** Хватило ли света теням. Долгая проявка возвращает немного. */
export const shadows = (h: Pick<Shot, 'sec' | 'need'>, p: Process) => exposed(h) + (p.dev > 1 ? 0.35 * (1 - 1 / p.dev) : 0);
export const veil = (p: Process) => fog(p.dev);
