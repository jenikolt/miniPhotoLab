// Звук Нью-Йорка: что где звучит, приёмник, секунды реле. Общая часть — src/audio/sound.ts.
import { hear, type Engine, type Heard } from '../../audio/engine';
import { knows, CitySound, type Kit } from '../../audio/sound';
import type { Ctx, Env, LoopName, NewYork } from '../types';
import { AT } from '../layout';
import { CATALOG } from './bank';
import { CHIMES } from './chimes';
import { PLAYERS } from './instruments';
import { GUESTS } from './life';
import { BASE, LOOPS, OUT } from './loops';
import { hearAt, type Hear } from './places';
import { SONGS } from './tunes';
/** Интерфейс и награды звучат без отзвука комнаты, если место не указано. */
const DRY = new Set<string>(['click', 'open', 'back', 'good', 'tada', 'paper', 'page', 'pen', 'sparkle']);
/** Разброс скорости: музыкальные и сигнальные звуки не плывут. */
const STEADY = new Set<string>(['good', 'tada', 'open', 'back', 'sparkle', 'timerTick', 'timerBell', 'bell', 'phone', 'horn', 'clap']);
/** Не чаще, с: одинаковые звуки в один миг сливаются в один. Голова увеличителя и наводка зовут звук каждый шаг жеста. */
const GAP: Record<string, number> = {
  tada: 1,
  laugh: 0.6,
  gasp: 0.6,
  clap: 1,
  steps: 0.5,
  sparkle: 0.06,
  crank: 0.16,
  focusTick: 0.05,
  slosh: 0.25,
  bell: 0.8,
  timerBell: 0.6,
  phone: 1,
  horn: 2,
  train: 3,
  tap: 0.8,
  typewriter: 0.8,
  press: 0.4,
  curtain: 0.3,
  neon: 0.15,
};
export const KIT: Kit<Env, Hear> = {
  list: CATALOG,
  players: PLAYERS,
  songs: SONGS,
  chimes: CHIMES,
  loops: LOOPS,
  base: BASE,
  places: ['loft', 'lab'],
  guests: GUESTS,
  hear: p => hearAt(p as never),
  dry: DRY,
  steady: STEADY,
  gap: GAP,
  alias: {},
};
export const known = (n: string) => knows(KIT, n);
type Track = NewYork['track'];
export class Sound extends CitySound<NewYork, Hear> {
  private want: Track | null = null;
  private on = false;
  /** Вывеска горела в прошлый кадр; сколько молчит пускатель, с. */
  private lit = true;
  private wait = 0;
  private w: Heard = { gain: 1, pan: 0, lp: 17000 };
  constructor(ctx: Ctx) {
    super(ctx, KIT);
  }
  /** Реле отсчитывает секунды: музыка и комната затихают, пока горит луч. */
  protected cue(n: string) {
    if (n === 'timerTick') this.hold = Math.max(this.hold, 1.6);
    else if (n === 'timerBell' || n === 'lampOff') this.hold = Math.min(this.hold, 0.4);
  }
  music(track: Track | null) {
    this.want = track;
    this.tune();
  }
  loop(n: LoopName, k: number) {
    super.loop(n, k);
    if (n !== 'radio' || this.on === k > 0.02) return;
    this.on = k > 0.02;
    this.tune();
  }
  /** Двух мелодий разом не бывает: включённый приёмник играет вместо тихой рабочей темы. */
  private tune() {
    super.music(this.on && (this.want === 'work' || !this.want) ? ('radio' as Track) : this.want);
  }
  /** Вывеска зажглась: щёлкнул пускатель. Моргает она часто, поэтому не чаще раза в шесть секунд. */
  private starter(at: Hear, dt: number) {
    const k = this.ctx.env.sign;
    this.wait -= dt;
    if (k < 0.2) this.lit = false;
    else if (k > 0.6 && !this.lit) {
      this.lit = true;
      if (this.wait > 0) return;
      this.wait = 6;
      this.emit('neon', (0.12 + 0.4 * at.win) * (1 - 0.6 * at.deep), 'far', OUT, 1, at.deep > 0.5 ? 700 : 5000);
    }
  }
  protected place(e: Engine, at: Hear, dt: number) {
    this.starter(at, dt);
    if (this.score.name !== 'radio') return;
    const { w } = this,
      now = e.ac.currentTime,
      [x, y, z] = AT.radio,
      { spot } = e.radio;
    hear(this.ctx.camera, x, y, z, w);
    spot.gain.to(w.gain * this.loops.k('radio', at, this.ctx.env), now, 0.2);
    spot.lp.to(w.lp, now, 0.2);
    spot.pan.to(w.pan, now, 0.2);
  }
}
