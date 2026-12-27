// Ателье: аппарат, шторы, гости, кот, птицы, улица внизу.
import { bar, crackle, hiss, jit, modes, span, tone, type Recipe, type Take } from './dsp';
import { brass, creak, swish, thud, wings, wood } from './bodies';
import { ha, vox } from './vox';
/** Голубь: «гру-у-у» с дрожью. */
function coo(s: Take, at: number, f: number, dur: number, g: number) {
  tone(s, {
    at,
    dur,
    f: t => f * (1 + 0.13 * Math.sin((Math.PI * t) / dur) + 0.02 * Math.sin(t * 150)),
    h: [1, 0.16, 0.05],
    g,
    a: dur * 0.25,
    rel: dur * 0.4,
    mod: t => 0.62 + 0.38 * Math.sin(2 * Math.PI * 23 * t),
  });
  hiss(s, { at, a: dur * 0.2, dur, rel: dur * 0.5, g: g * 0.12, f: f * 1.5, q: 1.2 });
}
/** Воробьиное «чив». */
const chirp = (s: Take, at: number, f: number, g: number, len = 0.07) =>
  tone(s, {
    at,
    dur: len,
    f: t => f * (1 + 0.35 * Math.sin((Math.PI * t) / len) - (0.3 * t) / len),
    h: [1, 0.12],
    g,
    a: 0.008,
    rel: len * 0.5,
  });
export const STUDIO_SHOTS = {
  /** Кольца бегут по штанге, за ними ткань. */
  curtain: {
    sec: 1.1,
    lv: -31,
    n: 4,
    make(s) {
      swish(s, 0, 0.95, 0.24, 700, 3);
      for (let i = 0, at = 0.03; i < 9; i++) {
        brass(s, jit(s.r, 2300, 0.12), span(s.r, 0.03, 0.07) * (1 - i * 0.07), at, 0.07);
        hiss(s, { at, a: 0.008, d: 0.014, g: 0.05, f: 3000, q: 1.4 });
        at += span(s.r, 0.05, 0.11);
      }
    },
  },
  /** Чёрная накидка на голову: тяжёлый мягкий взмах. */
  cloth: {
    sec: 0.9,
    lv: -31,
    n: 3,
    make(s) {
      swish(s, 0, 0.75, 0.42, 380, 2);
      hiss(s, { at: 0.3, a: 0.05, d: 0.07, g: 0.35, f: 150, t: 'lp' });
    },
  },
  /** Кремальера: один зубец. */
  focusTick: {
    sec: 0.07,
    lv: -41,
    n: 5,
    make(s) {
      brass(s, jit(s.r, 2900, 0.06), 0.16, 0, 0.025);
      wood(s, jit(s.r, 760, 0.06), 0.2, 0.001, 0.02, 0.1);
    },
  },
  /** Крышка снята: кожа скользнула по латуни, тихий «чпок», и воздух замер. */
  cap: {
    sec: 0.7,
    lv: -28,
    n: 3,
    make(s) {
      hiss(s, { a: 0.09, dur: 0.17, rel: 0.05, g: 0.17, f: 900, to: 1900, q: 1.5 });
      creak(s, 0.02, 0.13, 640, [90, 190], 0.045, 0.014);
      const f = jit(s.r, 290, 0.05);
      tone(s, { at: 0.165, dur: 0.09, f: [f, f * 2], g: 0.6, a: 0.002, d: 0.022, rel: 0.04 });
      hiss(s, { at: 0.165, d: 0.006, g: 0.3, f: 1300 });
      brass(s, 1540, 0.06, 0.17, 0.4, 0.06);
    },
  },
  /** Крышка на месте: мягкий плотный удар и щелчок ободка. */
  capOn: {
    sec: 0.45,
    lv: -27,
    n: 3,
    make(s) {
      hiss(s, { a: 0.05, dur: 0.08, rel: 0.02, g: 0.12, f: 1500, to: 800, q: 1.2 });
      thud(s, jit(s.r, 165, 0.05), 0.8, 0.075, 0.08);
      wood(s, 520, 0.3, 0.076, 0.05, 0.3);
      brass(s, 1540, 0.09, 0.08, 0.13, 0.06);
    },
  },
  /** Карманные часы в ладони: каждая секунда — «тик» с эхом колеса. */
  tick: {
    sec: 0.2,
    lv: -28,
    n: 2,
    make(s, i) {
      const k = i ? 0.84 : 1;
      modes(s, bar(2380 * k, 0.05, 0.35), 0.3, 0, 0.03);
      wood(s, 940 * k, 0.5, 0, 0.045, 0.1);
      thud(s, 210 * k, 0.24, 0, 0.04);
      modes(s, bar(3100 * k, 0.03, 0.4), 0.08, 0.035, 0.03);
    },
  },
  /** Кассета едет в паз и встаёт. */
  holder: {
    sec: 0.75,
    lv: -29,
    n: 3,
    make(s) {
      hiss(s, { a: 0.1, dur: 0.33, rel: 0.05, g: 0.2, f: 620, to: 1150, q: 0.8, mod: t => 0.75 + 0.25 * Math.sin(t * 130) });
      creak(s, 0.05, 0.24, 420, [60, 110], 0.05, 0.02);
      wood(s, 270, 0.7, 0.34, 0.09, 0.5);
      thud(s, 130, 0.4, 0.34, 0.07);
      brass(s, 1900, 0.12, 0.43, 0.08);
      wood(s, 600, 0.2, 0.43, 0.04);
    },
  },
  /** Птичка: щелчок крышечки, пружина и механическая трель из свистка. */
  bird: {
    sec: 1.5,
    lv: -28,
    n: 3,
    make(s, i) {
      wood(s, 700, 0.35, 0, 0.04, 0.1);
      const f = [150, 168, 140][i];
      tone(s, {
        at: 0.01,
        dur: 0.9,
        f: t => f * (1 + 0.22 * Math.exp(-t * 5) * Math.sin(t * 75)),
        h: [0.6, 1, 0.7, 0.8, 0.4, 0.5, 0.2, 0.3],
        g: 0.09,
        a: 0.003,
        d: 0.2,
        rel: 0.2,
      });
      modes(s, bar(910, 0.5, 0.2), 0.05, 0.01, 0.05);
      let at = 0.22;
      const n = [6, 5, 8][i];
      for (let q = 0; q < n; q++) {
        const last = q === n - 1,
          len = last ? 0.26 : 0.085,
          p = [2350, 2600, 2150][i] * (1 + 0.07 * (q % 3));
        tone(s, {
          at,
          dur: len,
          f: t => p * (1 + 0.14 * Math.sin((Math.PI * t) / len) + (last ? 0.05 * Math.sin(t * 170) : 0)),
          h: [1, 0.1, 0.05],
          g: 0.2,
          a: 0.012,
          rel: len * 0.45,
        });
        hiss(s, { at, a: 0.01, dur: len, rel: len * 0.5, g: 0.03, f: p, q: 2 });
        at += len + 0.03;
      }
      wings(s, 0.12, 14, 17, 0.07, 1400);
    },
  },
  /** Ящичный затвор: пружина и две шторки. */
  shutterBox: {
    sec: 0.35,
    lv: -29,
    n: 2,
    make(s) {
      brass(s, 1700, 0.2, 0, 0.07);
      hiss(s, { at: 0.008, a: 0.01, dur: 0.06, rel: 0.02, g: 0.16, f: 1500 });
      wood(s, 430, 0.6, 0.065, 0.06, 0.25);
      brass(s, 2400, 0.12, 0.07, 0.12);
    },
  },
  /** Колокольчик на пружине над дверью. */
  bell: {
    sec: 2,
    lv: -28,
    n: 3,
    make(s) {
      const f = jit(s.r, 1870, 0.006);
      [0, 0.13, 0.25, 0.4, 0.52, 0.71].forEach((at, i) =>
        modes(
          s,
          [
            [f, 1.2, 1],
            [f * 1.007, 1, 0.5],
            [f * 2.41, 0.6, 0.5],
            [f * 3.9, 0.3, 0.25],
          ],
          0.26 * 0.74 ** i * span(s.r, 0.8, 1.1),
          at + s.r() * 0.02,
          0.05,
        ),
      );
    },
  },
  doorOpen: {
    sec: 1.3,
    lv: -30,
    n: 2,
    make(s) {
      brass(s, 1300, 0.16, 0, 0.09);
      wood(s, 380, 0.4, 0.03, 0.06);
      creak(s, 0.14, 0.62, 330, [34, 68], 0.13, 0.035);
      hiss(s, { at: 0.12, a: 0.25, dur: 0.7, rel: 0.35, g: 0.06, f: 400 });
      thud(s, 95, 0.6, 0.92, 0.12);
      wood(s, 190, 0.3, 0.92, 0.1, 0.9);
    },
  },
  /** Трое-четверо шагов по старому паркету. */
  steps: {
    sec: 1.9,
    lv: -33,
    n: 4,
    make(s, i) {
      const n = 3 + (i % 2);
      for (let q = 0; q < n; q++) {
        const at = q * 0.46 + s.r() * 0.03,
          k = 1 - q * 0.12;
        thud(s, jit(s.r, 92, 0.08), 0.5 * k, at, 0.07);
        wood(s, jit(s.r, 230, 0.12), 0.3 * k, at, 0.05, 0.5);
        wood(s, jit(s.r, 480, 0.12), 0.2 * k, at + 0.09, 0.035, 0.3);
        if (q === 1) creak(s, at + 0.05, 0.22, 520, [50, 85], 0.035);
      }
    },
  },
  chair: {
    sec: 0.8,
    lv: -31,
    n: 3,
    make(s) {
      creak(s, 0, 0.42, jit(s.r, 450, 0.1), [38, 74], 0.13, 0.03);
      hiss(s, { at: 0.1, a: 0.1, dur: 0.35, rel: 0.2, g: 0.08, f: 520 });
      wood(s, 210, 0.4, 0.46, 0.08, 0.6);
    },
  },
  match: {
    sec: 1.2,
    lv: -30,
    n: 2,
    make(s) {
      hiss(s, { a: 0.05, dur: 0.16, rel: 0.03, g: 0.24, f: 2700, to: 4200, q: 0.8, mod: t => 0.7 + 0.3 * Math.sin(t * 260) });
      hiss(s, { at: 0.15, a: 0.02, d: 0.16, g: 0.5, f: 1500, to: 700, q: 0.4 });
      hiss(s, { at: 0.16, a: 0.03, d: 0.22, g: 0.12, f: 5200, q: 0.5 });
      crackle(s, { at: 0.18, dur: 0.8, rate: 45, g: 0.3, f: [1200, 5000], shape: k => 1 - k });
    },
  },
  meow: {
    sec: 1,
    lv: -29,
    n: 4,
    make(s, i) {
      const f = [560, 640, 500, 720][i],
        dur = [0.72, 0.5, 0.85, 0.32][i];
      vox(s, {
        at: 0,
        dur,
        f0: t =>
          f * (0.82 + 0.42 * Math.sin(Math.PI * Math.min(1, (t / dur) * 0.92) ** 0.8) - (0.1 * t) / dur) * (1 + 0.012 * Math.sin(t * 48)),
        mouth: [
          [0, 'm'],
          [dur * 0.22, 'i'],
          [dur * 0.55, 'a'],
          [dur, 'u'],
        ],
        amp: t => Math.min(1, t * 16) * Math.min(1, ((dur - t) / dur) * 2.6) ** 1.2,
        g: 0.3,
        size: 1.45,
        breath: 0.12,
        nasal: 0.3,
        tilt: 4200,
      });
    },
  },
  /** Мурлыканье: вдох и выдох чуть разной высоты. */
  purr: {
    sec: 2.9,
    lv: -34,
    n: 2,
    *make(s) {
      for (const [at, hz, l, g] of [
        [0, 25, 1.3, 1],
        [1.42, 22.5, 1.4, 0.8],
      ]) {
        const beat = (t: number) => Math.max(0, Math.sin(2 * Math.PI * hz * t)) ** 2.2 + 0.06;
        hiss(s, { at, a: 0.2, dur: l, rel: 0.3, g: 0.6 * g, f: 210, q: 0.8, mod: beat });
        yield;
        hiss(s, { at, a: 0.2, dur: l, rel: 0.3, g: 0.2 * g, f: 640, q: 0.7, mod: beat });
        yield;
        hiss(s, { at, a: 0.3, dur: l, rel: 0.4, g: 0.03 * g, f: 2100, q: 0.6 });
      }
    },
  },
  pigeon: {
    sec: 1.9,
    lv: -34,
    n: 4,
    make(s, i) {
      const f = [330, 360, 310, 345][i];
      if (i === 3) return wings(s, 0, 13, 9, 0.4);
      coo(s, 0, f, 0.24, 0.24);
      coo(s, 0.36, f * 1.1, 0.62, 0.4);
      coo(s, 1.1, f * 0.94, 0.4, 0.26);
      if (i === 1) wings(s, 1.35, 5, 10, 0.16);
    },
  },
  wind: {
    sec: 3.2,
    lv: -32,
    n: 3,
    *make(s) {
      const p = s.r() * 6,
        gust = (t: number) => 0.7 + 0.3 * Math.sin(t * 3.1 + p) * Math.sin(t * 7.3 + p);
      hiss(s, { a: 1.1, dur: 3.1, rel: 1.7, g: 0.4, f: 300, to: 470, q: 0.8, mod: gust });
      yield;
      hiss(s, { a: 1.2, dur: 3, rel: 1.6, g: 0.05, f: 900, to: 1250, q: 3, mod: gust });
      yield;
      hiss(s, { at: 0.6, a: 0.8, dur: 2.2, rel: 1.2, g: 0.05, f: 2600, q: 0.5, mod: gust });
    },
  },
  laugh: {
    sec: 1.5,
    lv: -31,
    n: 4,
    *make(s, i) {
      const cast = [
        { f: 285, z: 1.13, v: 'a' as const, d: 0.15, n: 6 },
        { f: 128, z: 0.92, v: 'o' as const, d: 0.2, n: 5 },
        { f: 400, z: 1.34, v: 'i' as const, d: 0.12, n: 7 },
        { f: 235, z: 1.1, v: 'e' as const, d: 0.16, n: 5 },
      ];
      for (const [q, k, at0] of [
        [i, 1, 0],
        [(i + 1) % 4, i % 2 ? 0.5 : 0, 0.18],
      ]) {
        const c = cast[q];
        if (k)
          for (let n = 0; n < c.n; n++) {
            const f = c.f * (1.25 - n * 0.07) * jit(s.r, 1, 0.04);
            ha(s, {
              at: at0 + 0.03 + n * c.d * jit(s.r, 1, 0.05),
              dur: c.d * 0.78,
              f: [f * 1.1, f * 0.86],
              v: c.v,
              g: 0.36 * k * 0.9 ** n,
              size: c.z,
              h: 0.2,
            });
          }
        yield;
      }
    },
  },
  gasp: {
    sec: 0.95,
    lv: -32,
    n: 3,
    make(s, i) {
      hiss(s, { a: 0.16, dur: 0.26, rel: 0.06, g: 0.2, f: 1100, to: 2500, q: 0.9 });
      const f = [250, 320, 205][i];
      ha(s, { at: 0.28, dur: 0.55, f: [f * 1.35, f * 0.92], v: i === 1 ? 'a' : 'o', g: 0.34, size: [1.13, 1.3, 1.05][i], breath: 0.25 });
    },
  },
} satisfies Record<string, Recipe>;
/** Жизнь вокруг: сама собой, редко и негромко (life.ts). */
export const LIFE_SHOTS = {
  sparrows: {
    sec: 1.5,
    lv: -38,
    n: 4,
    make(s) {
      const f = span(s.r, 3300, 4200);
      for (let at = 0; at < 1.1;) {
        chirp(s, at, jit(s.r, f, 0.1), span(s.r, 0.12, 0.3), span(s.r, 0.05, 0.09));
        at += span(s.r, 0.12, 0.36);
      }
    },
  },
  /** Далёкий церковный колокол: гул, основной тон, малая терция. */
  church: {
    sec: 6,
    lv: -36,
    sr: 22050,
    n: 2,
    make(s, i) {
      const f = [294, 220][i];
      modes(
        s,
        [
          [f / 2, 7, 0.6],
          [f, 4.5, 1],
          [f * 1.19, 4, 0.8],
          [f * 1.5, 2.4, 0.3],
          [f * 2.003, 2.8, 0.8],
          [f * 2.51, 1.4, 0.25],
          [f * 3.01, 1.1, 0.2],
        ],
        0.3,
        0,
        0.3,
      );
    },
  },
  /** Фиакр по брусчатке пятью этажами ниже: приехал и уехал. */
  carriage: {
    sec: 6.5,
    lv: -38,
    sr: 22050,
    n: 2,
    *make(s) {
      const pass = (t: number) => Math.exp(-(((t - 3.1) / 1.45) ** 2)),
        p = s.r() * 6;
      hiss(s, {
        a: 0.3,
        dur: 6.3,
        rel: 0.6,
        g: 0.3,
        f: 190,
        q: 0.6,
        mod: t => pass(t) * (0.7 + 0.3 * Math.sin(t * 61 + p) * Math.sin(t * 23)),
      });
      yield;
      hiss(s, { a: 0.3, dur: 6.3, rel: 0.6, g: 0.07, f: 900, q: 0.6, mod: t => pass(t) * (0.6 + 0.4 * Math.sin(t * 87 + p)) });
      yield;
      for (let at = 0.3, i = 0; at < 6; i++) {
        wood(s, jit(s.r, i % 2 ? 690 : 560, 0.05), 0.42 * pass(at), at, 0.05, 0.25);
        at += i % 2 ? 0.2 : 0.17;
      }
    },
  },
  /** Уличный торговец нараспев, без слов. */
  vendor: {
    sec: 2.6,
    lv: -39,
    sr: 22050,
    n: 2,
    make(s, i) {
      const f = [196, 262][i];
      vox(s, {
        at: 0,
        dur: 2.4,
        f0: t => f * (t < 0.5 ? 1 : t < 0.95 ? 1.26 : t < 1.7 ? 1.5 : 1.26) * (1 + 0.012 * Math.sin(t * 34)),
        mouth: [
          [0, 'a'],
          [0.45, 'o'],
          [0.95, 'e'],
          [1.5, 'a'],
          [2.4, 'o'],
        ],
        amp: t => Math.min(1, t * 9) * Math.min(1, (2.4 - t) * 2.2) * (Math.abs(t - 0.5) < 0.05 || Math.abs(t - 0.95) < 0.05 ? 0.25 : 1),
        g: 0.3,
        size: [0.96, 1.1][i],
        tilt: 3200,
      });
    },
  },
  /** Половица или стул сами по себе. */
  settle: {
    sec: 0.6,
    lv: -43,
    n: 3,
    make(s, i) {
      if (i === 2) return thud(s, 105, 0.5, 0, 0.1);
      creak(s, 0, 0.36, jit(s.r, 380, 0.15), [26, 48], 0.1, 0.035);
    },
  },
} satisfies Record<string, Recipe>;
