// Жизнь вокруг: редкие случайные звуки места. Промежутки неровные, подряд одно и то же не звучит.
import type { Bus, P3 } from './engine';
export interface Guest<E, Place extends string> {
  n: string;
  in: Place;
  /** Промежуток, с: от и до. */
  gap: [number, number];
  gain: number;
  bus: Bus;
  /** Где: точка и разброс по x. */
  pos: P3 | null;
  wide?: number;
  /** Сила по обстановке. */
  k?: (e: E) => number;
  /** Скорость: ниже — дальше и крупнее. */
  rate?: number;
  /** Срез, Гц: слышно через стену. */
  lp?: number;
}
export type Sing = (n: string, gain: number, bus: Bus, pos: P3 | null, rate: number, lp?: number) => void;
const span = (a: number, b: number) => a + Math.random() * (b - a);
export class Life<E, Place extends string> {
  private left: number[];
  private p: P3 = { x: 0, y: 0, z: 0 };
  constructor(private guests: Guest<E, Place>[]) {
    this.left = guests.map(g => span(g.gap[0] * 0.4, g.gap[1]));
  }
  /** hush — затаили дыхание: гости ждут. */
  update(dt: number, at: Record<Place, number>, env: E, hush: boolean, sing: Sing) {
    for (let i = 0; i < this.guests.length; i++) {
      const g = this.guests[i],
        k = at[g.in];
      if (k < 0.1) continue;
      if ((this.left[i] -= dt) > 0 || hush) continue;
      this.left[i] = span(g.gap[0], g.gap[1]);
      const gain = g.gain * k * (g.k ? g.k(env) : 1) * span(0.7, 1.05);
      if (gain < 0.03) continue;
      if (!g.pos) sing(g.n, gain, g.bus, null, g.rate ?? 1, g.lp);
      else {
        this.p.x = g.pos.x + span(-1, 1) * (g.wide ?? 0);
        this.p.y = g.pos.y;
        this.p.z = g.pos.z;
        sing(g.n, gain, g.bus, this.p, g.rate ?? 1, g.lp);
      }
    }
  }
}
