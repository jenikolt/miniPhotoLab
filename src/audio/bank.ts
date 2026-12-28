// Кладовая записей. Наборы mp3 грузятся по одному после появления сцены; из раскодированного набора дубли вырезаются
// понемногу между кадрами. Набор не пришёл или не раскодировался — его звуки молчат, игра идёт дальше.
/** Дубль в файле: начало от метки, длина, множитель громкости. */
type Cut = number[];
interface Pack {
  rate: number;
  takes: Record<string, Cut[]>;
}
/** Раскодированный звук, один канал. */
export interface Pcm {
  d: Float32Array;
  sr: number;
}
export type Grab = (name: string, rate: number) => Promise<Pcm>;
/** Наборы города: порядок — как загружаем, сначала меню и фон, потом музыка, потом руки. */
export interface Catalog {
  /** Папка в assets/audio. */
  dir: string;
  packs: Record<string, Pack>;
  /** Сколько дублей у звука. */
  takes: Record<string, number>;
}
export function catalog(dir: string, list: unknown): Catalog {
  const packs = list as Record<string, Pack>,
    takes: Record<string, number> = {};
  for (const p in packs) for (const n in packs[p].takes) takes[n] = packs[p].takes[n].length;
  return { dir, packs, takes };
}
/** Метка — короткий удар в самом начале набора: кодек и браузер добавляют тишину каждый по-своему. */
export function mark({ d, sr }: Pcm) {
  const end = Math.min(d.length, sr * 0.5);
  for (let i = 0; i < end; i++) if (Math.abs(d[i]) > 0.3) return i;
  return -1;
}
/** Вырезать дубль: громкость на место, края без щелчка. Петле (loop) края не трогаем — там шов. */
export function slice({ d, sr }: Pcm, from: number, [at, len, gain]: Cut, loop: boolean) {
  const a = from + Math.round(at * sr),
    o = new Float32Array(Math.round(len * sr)),
    n = o.length,
    up = loop ? 0 : Math.round(sr * 0.001),
    down = loop ? 0 : Math.round(sr * 0.004);
  for (let i = 0; i < n; i++) o[i] = (d[a + i] ?? 0) * gain;
  for (let i = 0; i < up; i++) o[i] *= i / up;
  for (let i = 0; i < down; i++) o[n - 1 - i] *= i / down;
  return o;
}
/** Скачать и раскодировать. Своя частота набора вместо частоты телефона — памяти вдвое меньше. */
export const grabber =
  (url: (p: string) => string, dir: string): Grab =>
  async (name, rate) => {
    const res = await fetch(url(`audio/${dir}/${name}.mp3`));
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.arrayBuffer(),
      copy = data.slice(0),
      decode = (r: number, b: ArrayBuffer) => new OfflineAudioContext(1, 1, r).decodeAudioData(b);
    let b: AudioBuffer;
    try {
      b = await decode(rate, data);
    } catch {
      b = await decode(44100, copy);
    }
    return { d: b.getChannelData(0), sr: b.sampleRate };
  };
export class Bank {
  private queue: string[];
  private busy = false;
  /** Набор, из которого сейчас режем. */
  private open: { pcm: Pcm; from: number; left: string[] } | null = null;
  private cuts = new Map<string, Pcm>();
  private bufs = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  constructor(
    readonly list: Catalog,
    public grab: Grab,
  ) {
    this.queue = Object.keys(list.packs);
  }
  /** Сколько наборов ещё не разобрано. */
  get left() {
    return this.queue.length + +this.busy + +!!this.open;
  }
  /** Память под звук, байт. */
  get bytes() {
    let n = 0;
    for (const c of this.cuts.values()) n += c.d.length;
    for (const b of this.bufs.values()) n += b.length;
    return n * 4;
  }
  /** Поработать не дольше ms: заказать следующий набор или нарезать пришедший. */
  work(ms: number) {
    if (this.busy) return;
    if (!this.open) {
      const n = this.queue.shift();
      if (n) void this.fetch(n);
      return;
    }
    const end = performance.now() + ms,
      { left } = this.open;
    while (left.length && performance.now() < end) this.cut(left[0]);
    if (!left.length) this.open = null;
  }
  private async fetch(name: string) {
    this.busy = true;
    try {
      const { rate, takes } = this.list.packs[name],
        pcm = await this.grab(name, rate),
        from = mark(pcm);
      if (from < 0) throw new Error('нет метки');
      this.open = { pcm, from, left: Object.keys(takes).flatMap(n => takes[n].map((_, i) => `${n}:${i}`)) };
      this.takes = takes;
    } catch (e) {
      console.warn('Набор звуков недоступен:', name, (e as Error)?.message);
    }
    this.busy = false;
  }
  private takes: Pack['takes'] = {};
  private cut(key: string) {
    const o = this.open!,
      [n, i] = key.split(':');
    this.cuts.set(key, { d: slice(o.pcm, o.from, this.takes[n][+i], this.takes === this.list.packs.beds.takes), sr: o.pcm.sr });
    o.left.splice(o.left.indexOf(key), 1);
  }
  private has(key: string) {
    if (this.bufs.has(key) || this.cuts.has(key)) return true;
    // набор уже здесь, а очередь не дошла: вырезаем сейчас
    if (!this.open?.left.includes(key)) return false;
    this.cut(key);
    return true;
  }
  /** Все ли записи на месте. */
  ready(names: string[]) {
    return names.every(n => this.has(n + ':0'));
  }
  private buffer(ac: BaseAudioContext, key: string) {
    if (!this.has(key)) return null;
    let b = this.bufs.get(key);
    if (!b) {
      const { d, sr } = this.cuts.get(key)!;
      b = ac.createBuffer(1, d.length, sr);
      b.copyToChannel(d as Float32Array<ArrayBuffer>, 0);
      this.bufs.set(key, b);
      this.cuts.delete(key);
    }
    return b;
  }
  /** Петля или нота; null — ещё не загружена. */
  bed(ac: BaseAudioContext, name: string) {
    return this.buffer(ac, name + ':0');
  }
  /** Случайный дубль, не тот же, что в прошлый раз; null — ещё не загружен. */
  shot(ac: BaseAudioContext, name: string) {
    const n = this.list.takes[name] ?? 0,
      prev = this.last.get(name) ?? -1;
    if (!n) return null;
    let i = (Math.random() * (prev < 0 || n < 2 ? n : n - 1)) | 0;
    if (n > 1 && prev >= 0 && i >= prev) i++;
    this.last.set(name, i);
    return this.buffer(ac, `${name}:${i}`);
  }
}
