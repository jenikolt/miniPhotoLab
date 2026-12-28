// Общее для проверок звука: сборка модуля, настоящие записи из assets/audio (раскодирует ffmpeg), измерения, поддельный Web Audio.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { loud } from '../tools/audio/dsp.mjs';
export { loud };
export const peak = d => d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
/** Сила на частоте f (алгоритм Гёрцеля) с окном Ханна. */
export function power(d, sr, f, at = 0, n = 8192) {
  const c = 2 * Math.cos((2 * Math.PI * f) / sr);
  let a = 0,
    b = 0;
  for (let i = 0; i < n; i++) {
    const y = (d[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + c * a - b;
    b = a;
    a = y;
  }
  return a * a + b * b - c * a * b;
}
/** Доля энергии в полосе по окнам всей записи. */
export function share({ d, sr }, lo, hi) {
  let a = 0,
    b = 0;
  for (let f = 40; f < Math.min(12000, sr * 0.45); f *= 1.06) {
    let e = 0;
    for (let at = 0; at + 4096 < d.length; at += Math.max(4096, d.length >> 4)) e += power(d, sr, f, at, 4096);
    e *= f; // шаг сетки растёт вместе с частотой
    b += e;
    if (f >= lo && f < hi) a += e;
  }
  return a / b;
}
export function fake() {
  const live = new Set();
  let sources = [];
  class Param {
    value = 0;
    setValueAtTime(v) {
      assert.ok(Number.isFinite(v));
      this.value = v;
    }
    cancelScheduledValues() {}
    setTargetAtTime(v, t, k) {
      assert.ok(Number.isFinite(v) && Number.isFinite(t) && k > 0);
      this.value = v;
    }
  }
  class Node {
    constructor(ac) {
      this.ac = ac;
      for (const p of ['gain', 'frequency', 'Q', 'pan', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release'])
        this[p] = new Param();
    }
    connect(n) {
      live.add(this);
      return n;
    }
    disconnect() {
      live.delete(this);
    }
    start(t = 0) {
      this.from = Math.max(t, this.ac.currentTime);
      sources.push(this);
    }
    stop(t = 0) {
      assert.ok(this.from !== undefined, 'stop раньше start');
      this.till = t;
    }
  }
  class AC {
    currentTime = 0;
    sampleRate = 48000;
    state = 'suspended';
    destination = new Node(this);
    calls = [];
    createBuffer(c, n, sr) {
      const ch = Array.from({ length: c }, () => new Float32Array(n));
      return { duration: n / sr, length: n, getChannelData: i => ch[i], copyToChannel: (d, i) => ch[i].set(d) };
    }
    async resume() {
      this.state = 'running';
      this.calls.push('resume');
    }
    async suspend() {
      this.state = 'suspended';
      this.calls.push('suspend');
    }
    go(dt) {
      if (this.state !== 'running') return;
      this.currentTime += dt;
      const end = sources.filter(
        s => Math.min(s.till ?? Infinity, s.loop ? Infinity : s.from + s.buffer.duration / s.playbackRate.value) <= this.currentTime,
      );
      sources = sources.filter(s => !end.includes(s));
      for (const s of end) s.onended?.();
    }
    get playing() {
      return sources.length;
    }
  }
  for (const n of ['Gain', 'BiquadFilter', 'StereoPanner', 'BufferSource', 'Convolver', 'WaveShaper', 'DynamicsCompressor'])
    AC.prototype['create' + n] = function () {
      return new Node(this);
    };
  return { AC, live };
}
/** Когда стартуют ноты: по журналу источников. */
export function starts(ac) {
  const log = [],
    make = ac.createBufferSource;
  ac.createBufferSource = function () {
    const n = make.call(this),
      go = n.start.bind(n);
    n.start = t => (log.push({ at: t, now: this.currentTime }), go(t));
    return n;
  };
  return log;
}
const root = fileURLToPath(new URL('..', import.meta.url));
/** Обстановка и поза, с которых начинаются проверки. */
const FIRST = {
  paris: { env: { roof: 0.5, side: 0.5, ruby: 1, sun: 1, eye: 0, cloth: 0 }, pose: 'home' },
  ny: { env: { amber: 1, white: 0, beam: 0, height: 0.35, hall: 1, show: 0.35, sign: 1, train: 0, eye: 0 }, pose: 'home' },
};
/** Собрать модуль звука города и всё, чем его проверяют. */
export async function open(city) {
  const out = await build({
      stdin: {
        contents:
          ['bank', 'tunes', 'instruments', 'chimes', 'speaker', 'loops', 'sound', 'places', 'life']
            .map(n => `export * from './${city}/audio/${n}';`)
            .join('') +
          `export { Hand } from './audio/hand';export { Emitter } from './core/events';export { POSES } from './${city}/layout';`,
        resolveDir: root + 'src',
      },
      bundle: true,
      write: false,
      format: 'esm',
      logLevel: 'error',
    }),
    types = readFileSync(`${root}src/${city}/types.ts`, 'utf8'),
    names = m => [...m[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
  const A = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')),
    SOUNDS = names(types.match(/SOUNDS = \[([\s\S]*?)\] as/)),
    LOOPS = names(types.match(/type LoopName =([\s\S]*?);/)),
    MOODS = names(readFileSync(root + 'src/core/types.ts', 'utf8').match(/type Mood =([\s\S]*?);/)),
    PEOPLE = A.TALKERS;
  const packs = new Map();
  /** Раскодировать набор: как в игре, но через ffmpeg. */
  function decode(name) {
    if (!packs.has(name)) {
      const { rate } = A.PACKS[name],
        r = spawnSync(
          'ffmpeg',
          ['-v', 'error', '-i', `${root}assets/audio/${city}/${name}.mp3`, '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-'],
          {
            maxBuffer: 1 << 30,
          },
        );
      assert.equal(r.status, 0, `ffmpeg: ${r.error ?? r.stderr}`);
      const u = r.stdout;
      packs.set(name, { d: new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)), sr: rate });
    }
    return packs.get(name);
  }
  /** Дубль звука таким, каким он попадёт в игру. */
  function cook(n, i = 0) {
    const p = Object.keys(A.PACKS).find(k => A.PACKS[k].takes[n]) ?? assert.fail(`нет записи ${n}`),
      pcm = decode(p);
    return { d: A.slice(pcm, A.mark(pcm), A.PACKS[p].takes[n][i], p === 'beds'), sr: pcm.sr };
  }
  /** Загрузить все наборы сразу. */
  async function fill(bank) {
    bank.grab = async n => decode(n);
    while (bank.left) {
      bank.work(100);
      await null;
    }
  }
  async function scene(qa = false, pose = FIRST[city].pose) {
    const { AC, live } = fake(),
      on = {};
    let made = null;
    globalThis.window = {
      AudioContext: class extends AC {
        constructor() {
          super();
          made = this;
        }
      },
    };
    globalThis.document = { hidden: false, addEventListener: (n, f) => (on[n] = f) };
    globalThis.addEventListener = (n, f) => (on[n] = f);
    const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -9, 1],
      ctx = {
        camera: { matrixWorldInverse: { elements: I }, projectionMatrix: { elements: [2.4, 0, 0, 0, 0, 4.3] } },
        env: { ...FIRST[city].env },
        rig: { pose },
        entities: { people: { head: () => ({ x: -1, y: 1.6, z: 0 }) } },
        events: new A.Emitter(),
        quality: { mobile: false },
        assets: { url: p => p },
        qa,
      },
      s = new A.Sound(ctx);
    await fill(s.bank);
    const go = async (sec, f) => {
      for (let i = 0; i < sec * 30; i++) {
        f?.(i);
        s.update(1 / 30);
        made?.go(1 / 30);
        if (i % 30 === 0) await null;
      }
    };
    return { s, ctx, live, on, go, ac: () => made };
  }
  /** Свести партитуру в node: ноты дорожки при ходе проявления k(t). Возвращает звук и число слышных нот. */
  function mix(name, sec, k, seed = 7) {
    const sr = 22050,
      d = new Float32Array(sec * sr),
      song = A.SONGS[name](),
      spb = 60 / song.bpm;
    let r = seed,
      n = 0;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let b = 0; b * song.beats * spb < sec; b++)
      for (const h of song.bar(b, rnd)) {
        const t = (b * song.beats + h.at) * spb,
          // громкость музыки в настройках по умолчанию 0.7
          g = h.g * song.g * 0.7 ** 1.6 * A.layer(k(t), h.from);
        if (g < 0.004) continue;
        n++;
        const base = A.nearest(h.i, h.n),
          buf = cook(A.keyOf(h.i, base)).d,
          rate = A.DRUMS.has(h.i) ? 1 : 2 ** ((h.n - base) / 12),
          off = h.len * spb * sr,
          i0 = Math.round(t * sr);
        for (let i = 0; i * rate < buf.length - 1 && i0 + i < d.length; i++) {
          const p = i * rate,
            q = p | 0;
          d[i0 + i] += (buf[q] + (buf[q + 1] - buf[q]) * (p - q)) * g * (i > off ? Math.exp((off - i) / (0.11 * sr)) : 1);
        }
      }
    return { d, sr, n };
  }
  return { A, SOUNDS, LOOPS, MOODS, PEOPLE, decode, cook, fill, scene, mix };
}
