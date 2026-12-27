// Говорящие: слова синтезируются по одному, прямо перед тем как прозвучать, и идут встык по часам AudioContext.
import type { Mood } from '../core/types';
import type { Engine, Voice } from './engine';
import { parse, utter, VSR, type Talker, type Word } from './speech';
interface Talk {
  who: Talker;
  mood: Mood;
  words: Word[];
  i: number;
  seed: number;
  /** Когда начинать следующее слово. */
  at: number;
  pos: { x: number; y: number; z: number } | null;
  live: Voice[];
}
const AHEAD = 0.3;
/** Больше двоих сразу — каша. */
const MAX = 2;
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);
export class Speaker {
  private talks: Talk[] = [];
  say(e: Engine, who: Talker, text: string, mood: Mood, pos: { x: number; y: number; z: number } | null) {
    if (!text) return;
    // тот же человек перебивает себя, третий вытесняет самого давнего
    for (let i = this.talks.length - 1; i >= 0; i--) if (this.talks[i].who === who || this.talks.length >= MAX) this.drop(e, i);
    this.talks.push({ who, mood, words: parse(text), i: 0, seed: hash(who + text), at: e.ac.currentTime + 0.03, pos, live: [] });
  }
  private drop(e: Engine, i: number) {
    for (const v of this.talks[i].live) e.hush(v);
    this.talks.splice(i, 1);
  }
  /** 0..1: кто-нибудь говорит. */
  get busy() {
    return this.talks.length ? 1 : 0;
  }
  update(e: Engine) {
    const now = e.ac.currentTime;
    for (let i = this.talks.length - 1; i >= 0; i--) {
      const t = this.talks[i];
      // не больше одного слова за кадр: это около миллисекунды
      if (t.i < t.words.length) {
        if (t.at > now + AHEAD) continue;
        const { s, pause } = utter(t.who, t.words[t.i], t.mood, t.seed + t.i * 131),
          b = e.ac.createBuffer(1, s.d.length, VSR);
        b.copyToChannel(s.d, 0);
        t.i++;
        const at = Math.max(t.at, now + 0.005),
          v = e.shot(b, { bus: 'room', gain: 0.65, rate: 1, pos: t.pos, at });
        if (v) {
          t.live = t.live.filter(x => x.end > now);
          t.live.push(v);
        }
        t.at = at + b.duration - 0.05 + pause;
      } else if (now > t.at) this.talks.splice(i, 1);
    }
  }
}
