// Звук Парижа: что где звучит, кот, снятая крышка. Общая часть — src/audio/sound.ts.
import { knows, span, CitySound, type Kit } from '../../audio/sound';
import type { Ctx, Env, Mood, Paris, PersonId } from '../types';
import { CATALOG } from './bank';
import { CHIMES } from './chimes';
import { PLAYERS } from './instruments';
import { GUESTS } from './life';
import { BASE, LOOPS } from './loops';
import { hearAt, type Hear } from './places';
import { SONGS } from './tunes';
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
export const KIT: Kit<Env, Hear> = {
  list: CATALOG,
  players: PLAYERS,
  songs: SONGS,
  chimes: CHIMES,
  loops: LOOPS,
  base: BASE,
  places: ['studio', 'lab', 'balcony'],
  guests: GUESTS,
  hear: p => hearAt(p as never),
  dry: DRY,
  steady: STEADY,
  gap: GAP,
  alias: ALIAS,
};
export const known = (n: string) => knows(KIT, n);
export class Sound extends CitySound<Paris, Hear> {
  constructor(ctx: Ctx) {
    super(ctx, KIT);
  }
  /** Пока открыт объектив, всё вокруг затихает: слышны секунды. */
  protected cue(n: string) {
    if (n === 'cap') this.hold = 3;
    else if (n === 'tick') this.hold = Math.max(this.hold, 1.7);
    else if (n === 'capOn') this.hold = 0;
  }
  protected get cover() {
    return this.ctx.env.cloth;
  }
  voice(who: PersonId, text: string, mood: Mood = 'calm') {
    if (who !== 'cat') return super.voice(who, text, mood);
    if (!this.awake) return;
    // кот словами не говорит: спокоен — мурлычет, иначе мяукает
    const purr = !/[!?]|мя/i.test(text) && (mood === 'calm' || mood === 'smile' || mood === 'proud');
    this.emit(
      purr ? 'purr' : 'meow',
      purr ? 1.1 : 0.9,
      'room',
      this.head(who),
      (mood === 'cross' ? 0.86 : mood === 'surprised' ? 1.12 : 1) * span(0.96, 1.04),
    );
  }
}
