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
/** Один вдох непоседы: сначала сидит, потом вертится. Всплеск нарастает и гаснет плавно. */
const CYCLE = 8.5;
/** Затишье в начале круга, секунды. У каждого круга своё. */
export const calmOf = (seed: number, i: number) => 4.4 + 1.3 * hash(seed, i, 1);
function restless(t: number, seed: number) {
  const i = Math.floor(t / CYCLE),
    x = t - i * CYCLE,
    calm = calmOf(seed, i),
    top = 0.72 + 0.28 * hash(seed, i, 2);
  return step(calm, calm + 0.7, x) * (1 - step(CYCLE - 0.6, CYCLE, x)) * top;
}
/** Птичка: полсекунды узнавания, около четырёх секунд покоя, потом восторг. */
export const BIRD = { on: 0.4, off: 4.3, end: 6.4 };
function withBird(base: number, bird: number | null, still: number, joy: number) {
  if (bird === null || bird < 0 || bird > BIRD.end) return base;
  const hold = step(0, BIRD.on, bird) * (1 - step(BIRD.off, BIRD.off + 0.5, bird)),
    after = step(BIRD.off, BIRD.off + 0.5, bird) * (1 - step(BIRD.end - 0.7, BIRD.end, bird));
  return (base * (1 - after) + joy * after) * (1 - hold) + still * hold;
}
export function fidget(order: OrderId, who: SitterId, t: number, bird: number | null, seed: number): number {
  const u = Math.max(0, t),
    sway = 0.5 + 0.5 * Math.sin(u * 0.9 + hash(seed, 7) * 6.28),
    emile = () => withBird(0.06 + restless(u, seed), bird, 0.03, 0.95);
  let k: number;
  switch (who) {
    case 'emile':
      k = emile();
      break;
    case 'cat':
      // хвост живёт сам по себе; птичку кот принимает всерьёз
      k = withBird(0.16 + 0.1 * sway + 0.8 * restless(u + 1.5, seed + 31), bird, 0.05, 1);
      break;
    case 'mother':
      // сидит ровно, но оборачивается на сына
      k = 0.07 + 0.05 * sway + (order === 'family' ? 0.16 * restless(Math.max(0, u - 0.4), seed) : 0);
      break;
    case 'father':
      k = 0.05 + 0.03 * sway;
      break;
    default:
      k = 0.08 + 0.1 * sway;
  }
  return Math.min(1, Math.max(0, k));
}
