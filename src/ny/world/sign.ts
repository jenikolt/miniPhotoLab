// Характер вывески: горит, гудит, вздрагивает, раз в несколько секунд запинается. Буква E живёт своей жизнью.
import type { Ctx } from '../types';
import { rng } from '../../core/anim';
import { U } from './city-mat';
/** Один источник: последовательность [яркость, секунды]. */
class Tube {
  v = 1;
  private to = 1;
  private left = 3;
  private queue: [number, number][] = [];
  constructor(private r: () => number, private calm: [number, number], private outs: number) {}
  /** Запнуться: несколько быстрых морганий, иногда с темнотой посередине. */
  trip(out = this.r() < this.outs) {
    const r = this.r,
      n = 2 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) this.queue.push([r() * 0.25, 0.04 + r() * 0.07], [0.6 + r() * 0.5, 0.04 + r() * 0.12]);
    if (out) {
      this.queue.push([0, 1.2 + r() * 2.2]);
      for (let i = 0; i < 4; i++) this.queue.push([0.5 + r() * 0.6, 0.03 + r() * 0.05], [0.04, 0.06 + r() * 0.22]);
    }
    this.left = 0;
  }
  step(dt: number) {
    this.left -= dt;
    if (this.left <= 0) {
      const q = this.queue.shift();
      if (q) [this.to, this.left] = q;
      else if (this.to === 1) this.trip();
      else {
        this.to = 1;
        this.left = this.calm[0] + this.r() * (this.calm[1] - this.calm[0]);
      }
    }
    this.v += (this.to - this.v) * (1 - Math.exp(-dt * (this.to > this.v ? 60 : 28)));
    return this.v;
  }
}
export function createSign(ctx: Ctx) {
  const r = rng(52),
    all = new Tube(r, [6, 13], 0.4),
    bad = new Tube(r, [2.5, 7], 0.7);
  let shaken = false;
  return (dt: number, t: number) => {
    const { env } = ctx;
    // поезд рядом: контакты дребезжат
    if (env.train > 0.97 && !shaken) all.trip(true);
    shaken = env.train > 0.97;
    env.sign = Math.max(0, Math.min(1, all.step(dt) * (0.97 + 0.03 * Math.sin(t * 41))));
    U.uSign.value = env.sign;
    U.uBad.value = bad.step(dt);
    U.uTime.value = t % 3600;
  };
}
