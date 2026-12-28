// Голоса людей: реплику читают глазами, а звучит изредка один живой звук без слов — смешок, «мм», вздох, покашливание.
// Подходящей записи нет — человек молчит. Записи — настоящие люди, у каждого персонажа свой голос.
import type { Mood } from '../core/types';
import type { Bank } from './bank';
import type { Engine, P3 } from './engine';
export type Kind = 'laugh' | 'hum' | 'sigh' | 'oh' | 'ahem';
/** Что подходит настроению и как часто звучит. */
export const MOOD: Record<Mood, { kinds: Kind[]; p: number }> = {
  calm: { kinds: ['hum', 'ahem'], p: 0.12 },
  smile: { kinds: ['hum', 'laugh'], p: 0.4 },
  laugh: { kinds: ['laugh'], p: 1 },
  sad: { kinds: ['sigh'], p: 0.8 },
  surprised: { kinds: ['oh'], p: 0.85 },
  cross: { kinds: ['ahem', 'sigh'], p: 0.6 },
  proud: { kinds: ['hum'], p: 0.5 },
};
/** Звук прямо назван в реплике. */
const SAID: [RegExp, Kind][] = [
  [/ха-ха|хи-хи|хе-хе/i, 'laugh'],
  [/кхм|кхе/i, 'ahem'],
  [/(^|[^а-яё])(х|г|м)м+([^а-яё]|$)|м-м/i, 'hum'],
];
/** Тот же человек тем же звуком — не раньше, с: единственный дубль приедается быстрее. */
const REST = { one: 16, many: 8, said: 5 };
export const nameOf = (who: string, k: Kind) => `${who}-${k}`;
export class Speaker {
  private time = 0;
  private at = new Map<string, number>();
  private until = 0;
  constructor(private moods: Record<Mood, { kinds: Kind[]; p: number }> = MOOD) {}
  say(e: Engine, bank: Bank, who: string, text: string, mood: Mood, pos: P3 | null) {
    if (!text) return null;
    const said = SAID.find(([r]) => r.test(text))?.[1],
      m = this.moods[mood] ?? this.moods.calm;
    if (!said && Math.random() > m.p) return null;
    // двое разом не звучат
    if (this.time < this.until) return null;
    const fits = (said ? [said] : m.kinds).filter(k => {
        const n = nameOf(who, k),
          t = bank.list.takes[n];
        return t && this.time - (this.at.get(n) ?? -99) > (said ? REST.said : t > 1 ? REST.many : REST.one);
      }),
      kind = fits[(Math.random() * fits.length) | 0];
    if (!kind) return null;
    const n = nameOf(who, kind),
      b = bank.shot(e.ac, n);
    if (!b) return null;
    this.at.set(n, this.time);
    this.until = this.time + b.duration + 0.3;
    e.shot(b, { bus: 'room', gain: 0.8 + 0.3 * Math.random(), rate: 0.97 + 0.06 * Math.random(), pos });
    return n;
  }
  /** 0..1: кто-нибудь звучит. */
  get busy() {
    return this.time < this.until ? 1 : 0;
  }
  update(dt: number) {
    this.time += dt;
  }
}
