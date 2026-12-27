// Твины на часах сцены: в проверках время можно прокрутить без рендера. tick() зовёт ядро.
interface Tween {
  t: number;
  d: number;
  fn(k: number): void;
  e(k: number): number;
  ok(): void;
}
const live = new Set<Tween>();
export const ease = {
  io: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k: number) => 1 - Math.pow(1 - k, 3),
  in: (k: number) => k * k,
  lin: (k: number) => k,
  back: (k: number) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2),
  bounce: (k: number) => {
    const n = 7.5625,
      d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
    return n * (k -= 2.625 / d) * k + 0.984375;
  },
};
/** Анимация d секунд; fn получает 0..1 уже со сглаживанием. */
export const tween = (d: number, fn: (k: number) => void, e: (k: number) => number = ease.io) =>
  new Promise<void>(ok => live.add({ t: 0, d: Math.max(1e-3, d), fn, e, ok }));
export const wait = (d: number) => tween(d, () => {}, ease.lin);
export function tick(dt: number) {
  for (const a of [...live]) {
    a.t += dt;
    const k = Math.min(1, a.t / a.d);
    a.fn(a.e(k));
    if (k >= 1) {
      live.delete(a);
      a.ok();
    }
  }
}
export const active = () => live.size > 0;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Плавное приближение, не зависит от частоты кадров. */
export const damp = (a: number, b: number, speed: number, dt: number) => a + (b - a) * (1 - Math.exp(-speed * dt));
/** Повторяемые случайные числа: расстановка одинакова при каждом запуске. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
