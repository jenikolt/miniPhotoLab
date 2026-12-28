// Общая часть звука городов: контекст, громкость, лимиты, наборы, музыка. Что где звучит, описывает набор города (Kit).
import type { AudioApi, CityTypes, Ctx, Mood } from '../core/types';
import { Bank, grabber, type Catalog } from './bank';
import { clamp, db, Engine, type Bus, type P3 } from './engine';
import { Hand } from './hand';
import { keyOf, type Players } from './instruments';
import { Life, type Guest } from './life';
import { Loops, type Base, type LayerDef } from './loops';
import { Music } from './music';
import type { Song } from './score';
import { Speaker, type Kind } from './speaker';
type Opts = { pos?: P3; gain?: number; rate?: number };
/** Инструмент, нота, когда, сила. */
export type Chime = [i: string, n: number, at: number, g: number];
export interface Kit<E, H> {
  list: Catalog;
  players: Players;
  songs: Record<string, () => Song>;
  /** Короткие сигналы, сыгранные нотами. */
  chimes: Record<string, Chime[]>;
  loops: Record<string, LayerDef<E, H>[]>;
  base: Base<E, H>;
  places: string[];
  guests: Guest<E, string>[];
  /** Чей фон слышен из этой позы. */
  hear(pose: string | undefined): H;
  /** Интерфейс и награды звучат без отзвука комнаты, если место не указано. */
  dry: ReadonlySet<string>;
  /** Не плывут по высоте: музыкальные и сигнальные звуки. */
  steady: ReadonlySet<string>;
  /** Не чаще, с: одинаковые звуки в один миг сливаются в один. */
  gap: Record<string, number>;
  /** Имена контракта, у которых своей записи нет. */
  alias: Record<string, string>;
  moods?: Record<Mood, { kinds: Kind[]; p: number }>;
}
/** Есть ли у имени звук. */
export const knows = (kit: Pick<Kit<never, never>, 'chimes' | 'alias' | 'list'>, n: string) =>
  n in kit.chimes || (kit.alias[n] ?? n) in kit.list.takes;
/** Первый кадр и кнопка «начать» важнее звука: загрузка ждёт, с. */
const CALM = 0.5;
/** Награды подряд идут вверх по пентатонике, полутона. */
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16];
export const span = (a: number, b: number) => a + Math.random() * (b - a);
export class CitySound<T extends CityTypes, H extends { echo: number }> implements AudioApi<T> {
  readonly bank: Bank;
  readonly loops: Loops<T['env'], H>;
  readonly score: Music;
  readonly speaker: Speaker;
  private life: Life<T['env'], string>;
  private hand = new Hand((k, side, shake) => this.lap(k, side, shake));
  protected engine: Engine | null = null;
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
  /** Сколько ещё держать тишину вокруг, с. */
  protected hold = 0;
  private heard: Record<string, number> = {};
  constructor(
    protected ctx: Ctx<T>,
    readonly kit: Kit<T['env'], H>,
  ) {
    this.bank = new Bank(
      kit.list,
      grabber(p => ctx.assets.url(p), kit.list.dir),
    );
    this.loops = new Loops(kit.loops, kit.base, kit.hear(undefined), ctx.env);
    this.score = new Music(kit.songs, kit.players);
    this.speaker = new Speaker(kit.moods);
    this.life = new Life(kit.guests);
    for (const p of kit.places) this.heard[p] = 0;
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
  protected get awake() {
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
  play(n: T['sound'], o: Opts = {}) {
    if (!knows(this.kit, n)) return;
    const { gain = 1, pos = null } = o,
      since = this.time - (this.at.get(n) ?? -9);
    let rate = o.rate ?? 1;
    if (since < (this.kit.gap[n] ?? 0.03)) return;
    if (n === 'sparkle') {
      // удача за удачей: каждая следующая на ступеньку выше, в тональности темы
      this.rung = since < 4 ? Math.min(LADDER.length - 1, this.rung + 1) : 0;
      rate *= 2 ** (LADDER[this.rung] / 12);
    }
    this.at.set(n, this.time);
    this.cue(n);
    if (!this.awake || !(gain > 0) || !(rate > 0)) return;
    const wide = this.kit.steady.has(n) ? 0 : 0.045;
    this.emit(
      n,
      Math.min(4, gain) * db(span(-1.2, 0.5)),
      this.kit.dry.has(n) && !pos ? 'ui' : 'room',
      pos,
      Math.min(4, Math.max(0.25, rate * span(1 - wide, 1 + wide))),
    );
  }
  /** Звук сыгран: город может затаить дыхание. */
  protected cue(_n: string) {}
  protected emit(n: string, gain: number, bus: Bus, pos: P3 | null, rate: number, lp?: number) {
    const e = this.engine!;
    if (this.kit.chimes[n]) return this.chime(n, gain, bus, pos, rate);
    const b = this.bank.shot(e.ac, this.kit.alias[n] ?? n);
    if (b) e.shot(b, { bus, pos, gain, rate, lp });
  }
  /** Сигнал сыгран нотами: каждой — ближайшая запись. */
  private chime(name: string, gain: number, bus: Bus, pos: P3 | null, rate: number) {
    const e = this.engine!,
      now = e.ac.currentTime;
    for (const [i, n, at, g] of this.kit.chimes[name]) {
      const key = n + 12 * Math.log2(rate),
        base = this.kit.players.nearest(i, key),
        b = this.bank.bed(e.ac, keyOf(i, base));
      if (b) e.shot(b, { bus, pos, gain: gain * g, rate: 2 ** ((key - base) / 12), at: now + at });
    }
  }
  private sing = (n: string, gain: number, bus: Bus, pos: P3 | null, rate: number, lp?: number) => {
    this.emit(n, gain, bus, pos, rate * (this.kit.steady.has(n) ? 1 : span(0.95, 1.05)), lp);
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
  loop(n: T['loop'], k: number) {
    this.loops.set(n, k);
  }
  voice(who: T['person'], text: string, mood: Mood = 'calm') {
    if (this.awake) this.speaker.say(this.engine!, this.bank, who, text, mood, this.head(who));
  }
  /** Где голова говорящего; null — человека нет на сцене. */
  protected head(who: T['person']): P3 | null {
    try {
      const h = this.ctx.entities?.people?.head(who as never);
      if (h && Number.isFinite(h.x + h.y + h.z)) return { x: h.x, y: h.y, z: h.z };
    } catch {
      /* человека нет на сцене */
    }
    return null;
  }
  music(track: T['track'] | null) {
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
      at = this.kit.hear(this.ctx.rig?.pose),
      hush = this.hold > 0;
    this.loops.update(e, this.bank, this.ctx, at, dt);
    this.hand.update(this.loops.k('liquid', at, env), dt);
    // гости приходят туда, где игра не выключила фон
    const { heard } = this;
    for (const n of this.kit.places) heard[n] = this.loops.k(n, at, env);
    this.life.update(dt, heard, env, hush, this.sing);
    this.speaker.update(dt);
    this.place(e, at, dt);
    e.air(hush ? 1 : 0, this.speaker.busy, this.cover, at.echo);
    this.score.update(e, this.bank, g.k);
  }
  /** Накрыто ли всё вокруг, 0..1. */
  protected get cover() {
    return 0;
  }
  /** Особые звуки города, каждый кадр. */
  protected place(_e: Engine, _at: H, _dt: number) {}
}
