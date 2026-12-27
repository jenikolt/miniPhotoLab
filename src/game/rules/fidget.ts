// Беспокойство моделей: затишья и всплески. Чистая функция времени, поэтому одинаково при одном зерне.
import type { SitterId } from '../../core/layout';
import type { OrderId } from '../schema';
/** Дробь 0..1 из целых чисел. */
export function hash(a: number, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul((c | 0) + 0x165667b1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Круг непоседы: замер, начинает ёрзать, вертится. По ёрзанью видно, что начинать съёмку уже поздно. */
const CYCLE = 11.5;
/** Сколько секунд от начала круга видно «замер». */
export const FRESH_CALM = 2.6;
/** До этой секунды круга движение ещё не портит снимок. */
export const calmOf = (seed: number, i: number) => 7.6 + 0.9 * hash(seed, i, 1);
function restless(t: number, seed: number) {
  const i = Math.floor(t / CYCLE),
    x = t - i * CYCLE,
    calm = calmOf(seed, i),
    top = 0.72 + 0.25 * hash(seed, i, 2),
    creep = 0.14 * step(FRESH_CALM - 0.3, FRESH_CALM + 0.2, x) + 0.05 * step(FRESH_CALM, calm, x);
  return (creep + (top - creep) * step(calm, calm + 0.7, x)) * (1 - step(CYCLE - 0.6, CYCLE - 0.05, x));
}
/** Птичка: две секунды не дышит, до четырёх следит глазами, к шестой забывает сидеть, потом восторг. */
export const BIRD = { on: 0.4, still: 2.2, off: 4.3, joy: 6.6, end: 8.6 };
function withBird(base: number, bird: number | null) {
  if (bird === null || bird < 0 || bird > BIRD.end) return base;
  const inn = step(0, BIRD.on, bird),
    out = step(BIRD.end - 0.7, BIRD.end, bird),
    k = 0.03 + 0.14 * step(BIRD.still, BIRD.still + 0.4, bird) + 0.07 * step(BIRD.off, BIRD.joy, bird) + 0.7 * step(BIRD.joy, BIRD.joy + 0.5, bird);
  return base * (1 - inn) + (k * (1 - out) + base * out) * inn;
}
export function fidget(order: OrderId, who: SitterId, t: number, bird: number | null, seed: number): number {
  const u = Math.max(0, t),
    sway = 0.5 + 0.5 * Math.sin(u * 0.9 + hash(seed, 7) * 6.28),
    emile = () => withBird(0.04 + restless(u, seed), bird);
  let k: number;
  switch (who) {
    case 'emile':
      k = emile();
      break;
    case 'cat':
      // птичку кот принимает всерьёз
      k = withBird(0.04 + 0.04 * sway + restless(u, seed + 31), bird);
      break;
    case 'mother':
      // сидит ровно, но оборачивается на сына
      k = 0.05 + 0.03 * sway + (order === 'family' ? 0.2 * restless(Math.max(0, u - 0.4), seed) : 0);
      break;
    case 'father':
      k = 0.04 + 0.03 * sway;
      break;
    default:
      k = 0.06 + 0.06 * sway;
  }
  return Math.min(1, Math.max(0, k));
}
