// Непрерывные звуки: слои живут, только пока слышны; места, силу и обстановку описывает город.
import type * as THREE from 'three';
import type { Bank } from './bank';
import { Glide, Spot, clamp, hear, type Bus, type Engine, type Heard, type P3 } from './engine';
/** Что сейчас делать слою: громкость, скорость, срез. */
export interface Mix {
  g: number;
  rate: number;
  lp: number;
}
export interface LayerDef<E, H> {
  /** Запись из набора beds. */
  bed: string;
  bus: Bus;
  /** null — вокруг нас. */
  pos: P3 | null;
  /** Скорость отклика, с. */
  tau: number;
  mix(k: number, env: E, m: Mix, at: H): void;
}
/** Что нужно от сцены: камера и обстановка. */
export interface Stage<E> {
  camera: THREE.PerspectiveCamera;
  env: E;
}
/** Один слой. Источник живёт, только пока слышен. */
class Layer<E, H> {
  private spot: Spot | null = null;
  private s: AudioBufferSourceNode | null = null;
  private g: GainNode | null = null;
  private level!: Glide;
  private rate!: Glide;
  private idle = 0;
  constructor(readonly def: LayerDef<E, H>) {}
  update(e: Engine, bank: Bank, ctx: Stage<E>, k: number, at: H, dt: number, m: Mix, w: Heard) {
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
    def.mix(k, ctx.env, m, at);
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
/** Сила фона по месту; null — петлю ведёт только игра. k — сила другой петли. */
export type Base<E, H> = (n: string, at: H, env: E | undefined, k: (n: string) => number) => number | null;
export class Loops<E, H> {
  /** Сила от игры. Для фона мест не задана (NaN) — значит, как решит место. */
  private asked: Record<string, number> = {};
  private list: { n: string; layers: Layer<E, H>[] }[];
  private m: Mix = { g: 0, rate: 1, lp: 17000 };
  private w: Heard = { gain: 1, pan: 0, lp: 17000 };
  constructor(
    defs: Record<string, LayerDef<E, H>[]>,
    private base: Base<E, H>,
    first: H,
    env?: E,
  ) {
    this.list = Object.keys(defs).map(n => ({ n, layers: defs[n].map(d => new Layer(d)) }));
    for (const n in defs) this.asked[n] = base(n, first, env, () => 1) === null ? 0 : NaN;
  }
  set(n: string, k: number) {
    if (n in this.asked) this.asked[n] = Number.isFinite(k) ? clamp(k, 0, 1) : 0;
  }
  /** Нынешняя сила: фон — место, умноженное на просьбу игры. */
  k(n: string, at: H, env?: E): number {
    const a = this.asked[n],
      place = this.base(n, at, env, q => this.k(q, at, env));
    if (place === null) return a;
    return Number.isNaN(a) ? place : place * a;
  }
  update(e: Engine, bank: Bank, ctx: Stage<E>, at: H, dt: number) {
    for (const l of this.list) {
      const k = this.k(l.n, at, ctx.env);
      for (const q of l.layers) q.update(e, bank, ctx, k, at, dt, this.m, this.w);
    }
  }
}
