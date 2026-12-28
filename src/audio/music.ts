// Музыкант: играет партитуру по часам AudioContext с запасом вперёд, поэтому редкие кадры ритму не мешают.
import { rng } from '../core/anim';
import type { Bank } from './bank';
import { Glide, type Engine } from './engine';
import { keyOf, type Players } from './instruments';
import { layer, type Hit, type Song } from './score';
/** На сколько вперёд расставлены ноты, с. Больше самого редкого кадра (12 к/с) с большим запасом. */
const AHEAD = 0.5;
interface Playing {
  s: AudioBufferSourceNode;
  g: GainNode;
}
class Track {
  readonly out: GainNode;
  private lp: BiquadFilterNode;
  private cut: Glide;
  readonly live = new Set<Playing>();
  private queue: Hit[] = [];
  private t0 = 0;
  private bar = 0;
  private head = 0;
  /** Когда убрать совсем; 0 — играет. */
  end = 0;
  private r = rng((Math.random() * 1e9) | 0);
  constructor(
    private e: Engine,
    private song: Song,
    private players: Players,
  ) {
    const { ac } = e;
    this.out = ac.createGain();
    this.out.gain.setValueAtTime(0, ac.currentTime);
    this.out.gain.setTargetAtTime(song.g, ac.currentTime, 0.5);
    this.lp = ac.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.Q.value = 0.5;
    this.cut = new Glide(this.lp.frequency);
    this.out.connect(this.lp).connect(song.to === 'radio' ? e.radio.in : e.music);
    this.t0 = ac.currentTime + 0.12;
  }
  update(bank: Bank, k: number) {
    const { ac } = this.e,
      now = ac.currentTime,
      { song } = this,
      spb = 60 / song.bpm,
      len = song.beats * spb;
    if (this.end) return;
    this.cut.to(song.lp(k), now, 0.5);
    for (let guard = 0; guard < 4; guard++) {
      while (this.head < this.queue.length) {
        const h = this.queue[this.head],
          at = this.t0 + h.at * spb;
        if (at > now + AHEAD) return;
        // кадр завис дольше запаса: сдвигаем такт, а не играем всё разом
        if (at < now - 0.03) this.t0 += now + 0.05 - at;
        this.note(bank, h, Math.max(now, this.t0 + h.at * spb), spb, k);
        this.head++;
      }
      if (this.bar) {
        if (this.t0 + len > now + AHEAD) return;
        this.t0 += len;
      }
      this.queue = song.bar(this.bar++, this.r).sort((p, q) => p.at - q.at);
      this.head = 0;
    }
  }
  private note(bank: Bank, h: Hit, at: number, spb: number, k: number) {
    const level = h.g * layer(k, h.from);
    // непроявленная нота не занимает ничего
    if (level < 0.008) return;
    const { ac } = this.e,
      base = this.players.nearest(h.i, h.n),
      buf = bank.bed(ac, keyOf(h.i, base));
    if (!buf) return;
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      p: Playing = { s, g },
      drum = this.players.drums.has(h.i),
      rate = drum ? 0.98 + 0.04 * this.r() : 2 ** ((h.n - base) / 12);
    s.buffer = buf;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(level, at);
    s.connect(g).connect(this.out);
    s.start(at);
    if (!drum) {
      const off = at + h.len * spb;
      if (off < at + buf.duration / rate) {
        g.gain.setTargetAtTime(0, off, 0.11);
        s.stop(off + 0.75);
      }
    }
    this.live.add(p);
    s.onended = () => {
      this.live.delete(p);
      s.disconnect();
      g.disconnect();
    };
  }
  stop() {
    const now = this.e.ac.currentTime,
      tau = this.song.out;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(0, now, tau);
    this.end = now + tau * 6;
  }
  free() {
    for (const p of this.live) p.s.stop();
    this.out.disconnect();
    this.lp.disconnect();
  }
}
export class Music {
  name: string | null = null;
  private song: Song | null = null;
  private track: Track | null = null;
  private tails: Track[] = [];
  private need: string[] = [];
  constructor(
    private songs: Record<string, () => Song>,
    private players: Players,
  ) {}
  set(n: string | null) {
    if (n === this.name) return;
    this.name = n;
    if (this.track) {
      this.track.stop();
      this.tails.push(this.track);
      this.track = null;
    }
    this.song = n ? (this.songs[n]?.() ?? null) : null;
    this.need = this.song ? this.song.need.flatMap(i => (this.players.inst[i] ?? []).map(q => keyOf(i, q))) : [];
  }
  get playing() {
    return (this.track?.live.size ?? 0) + this.tails.reduce((n, t) => n + t.live.size, 0);
  }
  update(e: Engine, bank: Bank, k: number) {
    const now = e.ac.currentTime;
    for (let i = this.tails.length - 1; i >= 0; i--)
      if (now >= this.tails[i].end) {
        this.tails[i].free();
        this.tails.splice(i, 1);
      }
    if (!this.song) return;
    if (!this.track) {
      if (!bank.ready(this.need)) return;
      this.track = new Track(e, this.song, this.players);
    }
    this.track.update(bank, k);
  }
}
