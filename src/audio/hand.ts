// Рука качает ванночку: плеск рождается из самого движения, а не из записи с чужим ритмом.
/** Накат: сила 0..1, сторона борта −1 | 1, трясут ли ванночку без остановок. */
export type Lap = (k: number, side: number, shake: boolean) => void;
export class Hand {
  private peak = 0;
  private low = 0;
  /** Рука снова разгоняется: следующий накат возможен. */
  private armed = true;
  private since = 9;
  private side = 1;
  private busy = 0;
  /** Сколько секунд скорость держится у предела: так бывает, только если трясти. */
  private top = 0;
  constructor(private lap: Lap) {}
  /** k — скорость качания 0..1, каждый кадр. Рука проскочила середину и тормозит — волна догоняет и бьёт о борт. */
  update(k: number, dt: number) {
    this.since += dt;
    this.top = k > 0.9 ? this.top + dt : 0;
    if (k > 0.08) this.busy = Math.min(1, this.busy + dt);
    if (!this.armed) {
      this.low = Math.min(this.low, k);
      if (k > this.low * 1.2 + 0.04) {
        this.armed = true;
        this.peak = k;
      }
    } else if (k > this.peak) this.peak = k;
    if (this.armed && this.peak > 0.1 && k < this.peak * 0.7 && this.since > 0.24) return this.hit(this.peak, k);
    // скорость не падает: сглаженная сила или тряска — волна всё равно ходит, тем чаще, чем быстрее рука
    if (k > 0.14 && this.since > (this.top > 0.6 ? 0.6 : 1.55 - 0.7 * k)) return this.hit(k * 0.85, k);
    // остановились: раствор последний раз облизывает борт
    if (k < 0.04 && this.busy > 0.5 && this.since > 0.55) {
      this.busy = 0;
      this.hit(0.12, 0);
    }
  }
  private hit(power: number, k: number) {
    this.lap(power, this.side, this.top > 0.6);
    this.side = -this.side;
    this.since = 0;
    this.low = k;
    this.armed = false;
  }
}
