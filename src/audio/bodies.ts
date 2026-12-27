// Из чего сделана мастерская: дерево, стекло, латунь, фарфор, вода, ткань, бумага. Кирпичики рецептов.
import { bar, hiss, jit, modes, span, tone, type Mode, type Rnd, type Take } from './dsp';
/** Мягкий молоточек: тёплая замена «пищалкам» интерфейса. */
export function mallet(s: Take, f: number, g: number, at = 0, t = 0.5) {
  modes(
    s,
    [
      [f, t, 1],
      [f * 2, t * 0.5, 0.25],
      [f * 3.93, t * 0.25, 0.14],
    ],
    g,
    at,
    0.05,
  );
  hiss(s, { at, d: 0.004, g: g * 0.12, f: 900, q: 0.6 });
}
/** Долгий чистый звон. */
export const vibe = (s: Take, f: number, g: number, at: number, t = 1.1) =>
  modes(
    s,
    [
      [f, t, 1],
      [f * 1.002, t, 0.5],
      [f * 4, t * 0.4, 0.14],
    ],
    g,
    at,
  );
/** Дерево: четыре короткие моды. */
export const wood = (s: Take, f: number, g: number, at: number, t = 0.09, ms = 0.35) =>
  modes(
    s,
    [
      [f, t, 1],
      [jit(s.r, f * 1.72, 0.03), t * 0.8, 0.7],
      [jit(s.r, f * 2.9, 0.03), t * 0.6, 0.5],
      [jit(s.r, f * 4.6, 0.03), t * 0.45, 0.3],
    ],
    g,
    at,
    ms,
  );
/** Стеклянная пластина 13×18: тонкий короткий звон, зажатый пальцами. */
export const pane = (r: Rnd, k = 1, t = 0.12): Mode[] =>
  (
    [
      [1180, 1, 0.5],
      [2240, 0.9, 1],
      [3310, 0.7, 0.8],
      [4870, 0.5, 0.45],
      [6900, 0.35, 0.25],
    ] as const
  ).map(([f, q, a]) => [jit(r, f * k, 0.015), t * q, a]);
/** Фарфоровая ванночка с водой: глуховатый короткий звон. */
export const porcelain = (r: Rnd, k = 1): Mode[] =>
  (
    [
      [870, 0.16, 1],
      [1420, 0.12, 0.7],
      [2380, 0.08, 0.4],
      [3650, 0.05, 0.2],
    ] as Mode[]
  ).map(([f, t, a]) => [jit(r, f * k, 0.015), t, a]);
/** Латунь: защёлка, кольцо, винт. */
export const brass = (s: Take, f: number, g: number, at: number, t = 0.1, ms = 0.08) => modes(s, bar(jit(s.r, f, 0.02), t, 0.5), g, at, ms);
/** Капля: пузырёк с растущей частотой. */
export const drop = (s: Take, at: number, f: number, g: number, len = 0.06) =>
  tone(s, { at, dur: len, f: [f, f * 1.7], g, a: 0.004, d: len * 0.32, rel: len * 0.4 });
/** Мягкий глухой удар. */
export function thud(s: Take, f: number, g: number, at = 0, t = 0.12) {
  tone(s, { at, dur: t * 1.6, f: [f * 1.5, f], g, a: 0.002, d: t * 0.4, rel: t * 0.5 });
  hiss(s, { at, a: 0.001, d: t * 0.12, g: g * 0.45, f: f * 5, t: 'lp' });
}
/** Скрип: дерево или петля цепляется и срывается много раз в секунду. rate — срывов в секунду от начала к концу. */
export function creak(s: Take, at: number, dur: number, f: number, rate: [number, number], g: number, t = 0.03) {
  for (let q = 0; q < dur;) {
    const k = q / dur,
      a = Math.sin(Math.PI * Math.min(1, k * 1.04)) ** 0.7;
    modes(
      s,
      [
        [f * (1 + 0.06 * k), t, 1],
        [f * 1.83, t * 0.8, 0.55],
        [f * 3.1, t * 0.5, 0.3],
      ],
      g * a * span(s.r, 0.6, 1),
      at + q,
      0.12,
    );
    q += jit(s.r, 1 / (rate[0] * (rate[1] / rate[0]) ** k), 0.16);
  }
}
/** Ткань: шорох с несколькими волнами складок. */
export function swish(s: Take, at: number, dur: number, g: number, f: number, folds = 3) {
  const p = s.r() * 6;
  hiss(s, { at, a: dur * 0.35, dur, rel: dur * 0.5, g, f, q: 0.5, mod: t => 0.65 + 0.35 * Math.sin((t / dur) * folds * 6.28 + p) });
  hiss(s, {
    at,
    a: dur * 0.3,
    dur: dur * 0.9,
    rel: dur * 0.5,
    g: g * 0.35,
    f: f * 3.2,
    q: 0.6,
    mod: t => 0.6 + 0.4 * Math.sin((t / dur) * folds * 9 + p),
  });
}
/** Плеск о борт ванночки: набежала волна, откатилась, пузырьки. k — сила 0..1. */
export function lap(s: Take, at: number, k: number, g: number) {
  const { r } = s,
    len = 0.3 + 0.25 * k;
  hiss(s, { at, a: 0.07, dur: len, rel: len * 0.65, g: g * 0.5, f: jit(r, 430, 0.15), to: jit(r, 760 + 500 * k, 0.15), q: 1 });
  hiss(s, { at: at + 0.05, a: 0.05, dur: len * 0.8, rel: len * 0.6, g: g * (0.09 + 0.2 * k), f: jit(r, 1900, 0.15), to: 1300, q: 0.7 });
  const n = 4 + Math.round(9 * k);
  for (let i = 0; i < n; i++)
    drop(s, at + 0.05 + r() * len * 0.85, span(r, 330, 1150), g * 0.55 * (0.2 + r() * 0.8) * (0.5 + 0.5 * k), span(r, 0.03, 0.075));
}
/** Взмахи крыльев: hz ударов в секунду, к концу дальше и тише. */
export function wings(s: Take, at: number, n: number, hz: number, g: number, f = 900) {
  for (let i = 0; i < n; i++) {
    const q = at + i / hz + s.r() * 0.01,
      k = 1 - i / n;
    hiss(s, { at: q, a: 0.012, d: 0.018, g: g * k, f: jit(s.r, f, 0.15), q: 0.6 });
    hiss(s, { at: q + 0.02, a: 0.006, d: 0.01, g: g * 0.35 * k, f: f * 3.4, q: 0.8 });
  }
}
