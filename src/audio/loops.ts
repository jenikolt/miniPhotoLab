// Непрерывные звуки: какие слои, где стоят, как меняются от силы k и обстановки.
import type { Ctx, Env, LoopName } from '../core/types';
import { AT } from '../core/layout';
import type { Bank } from './bank';
import type { BedName } from './beds';
import { Glide, Spot, at3, clamp, hear, type Bus, type Engine, type Heard } from './engine';
import type { Hear } from './places';
interface P3 {
  x: number;
  y: number;
  z: number;
}
/** Что сейчас делать слою: громкость, скорость, срез. */
interface Mix {
  g: number;
  rate: number;
  lp: number;
}
interface LayerDef {
  bed: BedName;
  bus: Bus;
  /** null — вокруг нас. */
  pos: P3 | null;
  /** Скорость отклика, с. */
  tau: number;
  mix(k: number, env: Env, m: Mix): void;
}
export const LOOPS: Record<LoopName, LayerDef[]> = {
  studio: [
    { bed: 'clock', bus: 'amb', pos: { x: -0.6, y: 1.9, z: -2.1 }, tau: 0.6, mix: (k, _e, m) => void (m.g = k) },
    {
      bed: 'street',
      bus: 'far',
      pos: { x: -2, y: 1.6, z: -2.4 },
      tau: 0.8,
      // шторы закрыты — улица глуше
      mix(k, e, m) {
        const open = Math.max(e.side, e.roof * 0.8);
        m.g = k * (0.6 + 0.4 * open);
        m.lp = 900 + 4000 * open;
      },
    },
  ],
  lab: [
    { bed: 'lamp', bus: 'amb', pos: at3(AT.lamp), tau: 0.5, mix: (k, e, m) => void (m.g = k * (0.25 + 0.75 * e.ruby)) },
    {
      bed: 'hush',
      bus: 'amb',
      pos: null,
      tau: 0.8,
      // жёлтая занавеска открыта — комната уже не под землёй
      mix(k, e, m) {
        m.g = k * (1.35 - 0.35 * e.ruby);
        m.lp = 500 + 3000 * (1 - e.ruby);
      },
    },
  ],
  balcony: [
    {
      bed: 'air',
      bus: 'far',
      pos: null,
      tau: 0.8,
      mix: (k, e, m) => void ((m.g = k * (1.2 - 0.45 * e.sun)), (m.rate = 1.08 - 0.12 * e.sun)),
    },
    { bed: 'city', bus: 'far', pos: { x: 4.6, y: 0, z: -2 }, tau: 0.8, mix: (k, _e, m) => void (m.g = k) },
  ],
  stove: [{ bed: 'fire', bus: 'amb', pos: at3(AT.stove), tau: 0.6, mix: (k, _e, m) => void ((m.g = k), (m.rate = 0.9 + 0.1 * k)) }],
  // под рукой: быстрее качаем — громче, выше и светлее. Накаты о борт добавляет hand.ts
  liquid: [
    {
      bed: 'wash',
      bus: 'room',
      pos: null,
      tau: 0.09,
      mix(k, _e, m) {
        m.g = 0.72 * k ** 1.15;
        m.rate = 0.86 + 0.26 * k;
        m.lp = 900 + 8000 * k * k;
      },
    },
  ],
};
/** Один слой. Источник живёт, только пока слышен. */
class Layer {
  private spot: Spot | null = null;
  private s: AudioBufferSourceNode | null = null;
  private g: GainNode | null = null;
  private level!: Glide;
  private rate!: Glide;
  private idle = 0;
  constructor(readonly def: LayerDef) {}
  update(e: Engine, bank: Bank, ctx: Ctx, k: number, dt: number, m: Mix, w: Heard) {
    const { def } = this,
      now = e.ac.currentTime;
    if (k <= 0.002 && !this.spot) return;
    if (k > 0.002) {
      this.idle = 0;
      if (!this.spot && !this.start(e, bank)) return;
    } else if ((this.idle += dt) > def.tau * 5 + 0.1) return this.stop(e);
    m.g = 0;
    m.rate = 1;
    m.lp = 17000;
    def.mix(k, ctx.env, m);
    w.gain = 1;
    w.pan = 0;
    w.lp = 17000;
    if (def.pos) hear(ctx.camera, def.pos.x, def.pos.y, def.pos.z, w);
    const s = this.spot!;
    s.gain.to(w.gain, now, 0.12);
    s.pan.to(w.pan, now, 0.12);
    s.lp.to(Math.min(w.lp, m.lp), now, 0.1);
    this.level.to(m.g, now, def.tau);
    this.rate.to(m.rate, now, Math.max(0.1, def.tau));
  }
  private start(e: Engine, bank: Bank) {
    const { ac } = e,
      now = ac.currentTime,
      b = bank.bed(ac, this.def.bed);
    if (!b) return false;
    this.spot = new Spot(ac, e.bus[this.def.bus]);
    const s = (this.s = ac.createBufferSource()),
      g = (this.g = ac.createGain());
    this.level = new Glide(g.gain);
    this.rate = new Glide(s.playbackRate);
    s.buffer = b;
    s.loop = true;
    this.level.to(0, now, 0);
    s.connect(g).connect(this.spot.in);
    s.start(now, Math.random() * b.duration);
    e.held++;
    return true;
  }
  /** Убрать с коротким спадом, узлы отсоединить. */
  private stop(e: Engine) {
    const now = e.ac.currentTime,
      { spot, s, g } = this;
    if (!spot || !s || !g) return;
    e.held--;
    g.gain.setTargetAtTime(0, now, 0.015);
    s.stop(now + 0.1);
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      spot.free();
    };
    this.spot = this.s = this.g = null;
  }
}
export class Loops {
  /** Сила от игры. Для фона мест не задана (NaN) — значит, как решит место. */
  private asked: Record<LoopName, number> = { studio: NaN, lab: NaN, balcony: NaN, stove: NaN, liquid: 0 };
  private list = (Object.keys(LOOPS) as LoopName[]).map(n => ({ n, layers: LOOPS[n].map(d => new Layer(d)) }));
  private m: Mix = { g: 0, rate: 1, lp: 17000 };
  private w: Heard = { gain: 1, pan: 0, lp: 17000 };
  set(n: LoopName, k: number) {
    if (n in this.asked) this.asked[n] = Number.isFinite(k) ? clamp(k, 0, 1) : 0;
  }
  /** Нынешняя сила: фон — место, умноженное на просьбу игры. */
  k(n: LoopName, at: Hear): number {
    const a = this.asked[n];
    if (n === 'liquid') return a;
    // печка стоит в ателье: замолчало оно — молчит и печка
    const place = n === 'stove' ? this.k('studio', at) * 0.8 : at[n];
    return Number.isNaN(a) ? place : place * a;
  }
  update(e: Engine, bank: Bank, ctx: Ctx, at: Hear, dt: number) {
    for (const l of this.list) {
      const k = this.k(l.n, at);
      for (const q of l.layers) q.update(e, bank, ctx, k, dt, this.m, this.w);
    }
  }
}
