// Звук игры целиком: реализация ctx.audio.
import type { AudioApi, Ctx, LoopName, Mood, PersonId, SoundName } from '../core/types';
import { Bank, grabber, TAKES } from './bank';
import { CHIMES } from './chimes';
import { clamp, db, Engine, type Bus } from './engine';
import { Hand } from './hand';
import { keyOf, nearest } from './instruments';
import { Life } from './life';
import { Loops } from './loops';
import { Music } from './music';
import { hearAt } from './places';
import { Speaker } from './speaker';
import type { TrackName } from './tunes';
interface P3 {
  x: number;
  y: number;
  z: number;
}
type Opts = { pos?: P3; gain?: number; rate?: number };
/** Интерфейс и награды звучат без отзвука комнаты, если место не указано. */
const DRY = new Set<string>(['click', 'open', 'back', 'good', 'bad', 'tada', 'paper', 'page', 'pen', 'sparkle']);
/** Разброс скорости: музыкальные и сигнальные звуки не плывут. */
const STEADY = new Set<string>(['good', 'bad', 'tada', 'open', 'back', 'sparkle', 'tick', 'bell', 'print', 'church']);
/** Не чаще, с: одинаковые звуки в один миг сливаются в один. */
const GAP: Record<string, number> = {
  tada: 1,
  laugh: 0.25,
  gasp: 0.3,
  steps: 0.4,
  sparkle: 0.06,
  slosh: 0.25,
  bell: 0.8,
  purr: 1.5,
  wind: 1,
  pour: 0.5,
  press: 0.3,
  lever: 0.35,
  curtain: 0.3,
};
/** Имена контракта, у которых своей записи нет: звучит голос персонажа. */
const ALIAS: Record<string, string> = { laugh: 'emile-laugh', gasp: 'emile-oh' };
/** Есть ли у имени звук. */
export const known = (n: string) => n in CHIMES || (ALIAS[n] ?? n) in TAKES;
/** Первый кадр и кнопка «начать» важнее звука: загрузка ждёт, с. */
const CALM = 0.5;
/** Награды подряд идут вверх по пентатонике, полутона. */
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16];
const span = (a: number, b: number) => a + Math.random() * (b - a);
export class Sound implements AudioApi {
  readonly bank: Bank;
  readonly loops = new Loops();
  readonly score = new Music();
  readonly speaker = new Speaker();
  private life = new Life();
  private hand = new Hand((k, side, shake) => this.lap(k, side, shake));
  private engine: Engine | null = null;
  private live: AudioContext | null = null;
  private muted = false;
  private vol = { all: 1, music: 0.7 };
  private time = 0;
  /** Сколько ещё дать громкости угаснуть, прежде чем остановить контекст. */
  private fade = 0;
  private asked = -9e3;
  private at = new Map<string, number>();
  private rung = 0;
  /** Ход проявления: k — слышимый, to — от игры. */
  private grow = { k: 0, to: 0 };
  /** Крышка снята, идёт счёт: сколько ещё держать тишину, с. */
  private hold = 0;
  private heard = { studio: 0, lab: 0, balcony: 0, echo: 0 };
  constructor(private ctx: Ctx) {
    this.bank = new Bank(grabber(p => ctx.assets.url(p)));
  }
  // ——— ctx.audio
  unlock() {
    // в проверках звука нет совсем
    if (this.ctx.qa) return;
    if (!this.engine) {
      const A = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!A) return;
      // «ambient»: не прерывает музыку игрока и слушается бокового выключателя телефона
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session)
        try {
          session.type = 'ambient';
        } catch {
          /* старый Safari */
        }
      try {
        this.live = new A({ latencyHint: 'interactive' });
        this.attach(this.live);
      } catch (e) {
        console.warn('Звук недоступен', e);
        this.engine = null;
        this.live = null;
        return;
      }
      document.addEventListener('visibilitychange', () => this.sync());
      // после звонка или сна контекст оживает только по касанию
      for (const n of ['pointerup', 'keydown'] as const) addEventListener(n, () => this.sync(), { passive: true });
    }
    this.sync();
  }
  /** Подключить контекст; для проверки — офлайновый. */
  attach(ac: BaseAudioContext) {
    const { mobile } = this.ctx.quality;
    this.engine = new Engine(ac, this.ctx.camera, mobile ? 16 : 24, mobile);
    this.engine.volume('all', this.vol.all);
    this.engine.volume('music', this.vol.music);
    this.engine.open(!this.muted);
  }
  /** Контекст работает, только когда вкладка видна и звук включён. */
  private sync() {
    const ac = this.live;
    if (!ac) return;
    const want = !document.hidden && (!this.muted || this.fade > 0);
    if (want && ac.state !== 'running') {
      this.asked = performance.now();
      ac.resume().catch(() => {});
    } else if (!want && ac.state === 'running') ac.suspend().catch(() => {});
  }
  /** Слышно ли сейчас: иначе звуки не копим. */
  private get awake() {
    if (!this.engine || this.muted) return false;
    const ac = this.live;
    return !ac || ac.state === 'running' || (!document.hidden && performance.now() - this.asked < 500);
  }
  mute(on: boolean) {
    if (on === this.muted) return;
    this.muted = on;
    this.fade = on ? 0.15 : 0;
    this.sync();
    this.engine?.open(!on);
  }
  volume(kind: 'all' | 'music', v: number) {
    if (!Number.isFinite(v)) return;
    this.vol[kind] = v;
    this.engine?.volume(kind, v);
  }
  play(n: SoundName, o: Opts = {}) {
    if (!known(n)) return;
    const { gain = 1, pos = null } = o,
      since = this.time - (this.at.get(n) ?? -9);
    let rate = o.rate ?? 1;
    if (since < (GAP[n] ?? 0.03)) return;
    if (n === 'sparkle') {
      // удача за удачей: каждая следующая на ступеньку выше, в тональности темы
      this.rung = since < 4 ? Math.min(LADDER.length - 1, this.rung + 1) : 0;
      rate *= 2 ** (LADDER[this.rung] / 12);
    }
    this.at.set(n, this.time);
    // пока открыт объектив, всё вокруг затихает: слышны секунды
    if (n === 'cap') this.hold = 3;
    else if (n === 'tick') this.hold = Math.max(this.hold, 1.7);
    else if (n === 'capOn') this.hold = 0;
    if (!this.awake || !(gain > 0) || !(rate > 0)) return;
    const wide = STEADY.has(n) ? 0 : 0.045;
    this.emit(
      n,
      Math.min(4, gain) * db(span(-1.2, 0.5)),
      DRY.has(n) && !pos ? 'ui' : 'room',
      pos,
      Math.min(4, Math.max(0.25, rate * span(1 - wide, 1 + wide))),
    );
  }
  private emit(n: string, gain: number, bus: Bus, pos: P3 | null, rate: number) {
    const e = this.engine!;
    if (CHIMES[n]) return this.chime(n, gain, bus, pos, rate);
    const b = this.bank.shot(e.ac, ALIAS[n] ?? n);
    if (b) e.shot(b, { bus, pos, gain, rate });
  }
  /** Сигнал сыгран нотами: каждой — ближайшая запись. */
  private chime(name: string, gain: number, bus: Bus, pos: P3 | null, rate: number) {
    const e = this.engine!,
      now = e.ac.currentTime;
    for (const [i, n, at, g] of CHIMES[name]) {
      const key = n + 12 * Math.log2(rate),
        base = nearest(i, key),
        b = this.bank.bed(e.ac, keyOf(i, base));
      if (b) e.shot(b, { bus, pos, gain: gain * g, rate: 2 ** ((key - base) / 12), at: now + at });
    }
  }
  private sing = (n: string, gain: number, bus: Bus, pos: P3 | null, rate: number) => {
    this.emit(n, gain, bus, pos, rate * (STEADY.has(n) ? 1 : span(0.95, 1.05)));
  };
  /** Волна ударила о борт ванночки. */
  private lap(k: number, side: number, shake: boolean) {
    const e = this.engine!,
      b = this.bank.shot(e.ac, shake ? 'lapHard' : k > 0.45 ? 'lapMid' : 'lapSoft');
    if (b)
      e.shot(b, {
        bus: 'room',
        gain: (shake ? 0.75 : k > 0.45 ? 0.3 + 0.65 * k : 0.4 + k) * db(span(-1.5, 1)),
        rate: (0.9 + 0.18 * k) * span(0.94, 1.06),
        pan: 0.3 * side,
        lp: 1600 + 9000 * k,
      });
  }
  loop(n: LoopName, k: number) {
    this.loops.set(n, k);
  }
  voice(who: PersonId, text: string, mood: Mood = 'calm') {
    if (!this.awake) return;
    let pos: P3 | null = null;
    try {
      const h = this.ctx.entities?.people?.head(who);
      if (h && Number.isFinite(h.x + h.y + h.z)) pos = { x: h.x, y: h.y, z: h.z };
    } catch {
      /* человека нет на сцене */
    }
    if (who === 'cat') {
      // кот словами не говорит: спокоен — мурлычет, иначе мяукает
      const purr = !/[!?]|мя/i.test(text) && (mood === 'calm' || mood === 'smile' || mood === 'proud');
      this.emit(
        purr ? 'purr' : 'meow',
        purr ? 1.1 : 0.9,
        'room',
        pos,
        (mood === 'cross' ? 0.86 : mood === 'surprised' ? 1.12 : 1) * span(0.96, 1.04),
      );
    } else this.speaker.say(this.engine!, this.bank, who, text, mood, pos);
  }
  music(track: TrackName | null) {
    if (track === 'develop' && this.score.name !== 'develop') this.grow.k = this.grow.to = 0;
    this.score.set(track);
  }
  progress(k: number) {
    this.grow.to = Number.isFinite(k) ? clamp(k, 0, 1) : 0;
  }
  // ——— каждый кадр
  update(dt: number) {
    this.time += dt;
    if (this.ctx.qa && !this.engine) return;
    const e = this.engine;
    // режем наборы понемногу; в покое кадры редкие — времени больше
    if (this.bank.left && this.time > CALM) this.bank.work(dt > 0.03 ? 5 : 2);
    if (!e) return;
    if (this.fade > 0 && (this.fade -= dt) <= 0) this.sync();
    if (this.hold > 0) this.hold -= dt;
    // вперёд — почти сразу, назад — плавно
    const g = this.grow;
    g.k += (g.to - g.k) * Math.min(1, dt * (g.to > g.k ? 4 : 1.5));
    if (!this.awake) return;
    const { env } = this.ctx,
      at = hearAt(this.ctx.rig?.pose),
      hush = this.hold > 0;
    this.loops.update(e, this.bank, this.ctx, at, dt);
    this.hand.update(this.loops.k('liquid', at), dt);
    // гости приходят туда, где игра не выключила фон
    const { heard } = this;
    for (const n of ['studio', 'lab', 'balcony'] as const) heard[n] = this.loops.k(n, at);
    this.life.update(dt, heard, env, hush, this.sing);
    this.speaker.update(dt);
    e.air(hush ? 1 : 0, this.speaker.busy, env.cloth, at.echo);
    this.score.update(e, this.bank, g.k);
  }
}
