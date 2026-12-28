// Непрерывные звуки Нью-Йорка: какие слои, где стоят, как меняются от силы k и обстановки.
import type { Env, LoopName } from '../types';
import { AT, SLIT, WINDOW } from '../layout';
import { at3, type P3 } from '../../audio/engine';
import type { Base, LayerDef } from '../../audio/loops';
import type { Hear, Place } from './places';
/** За окном: проспект, рельсы, вывеска. */
export const OUT: P3 = { x: (WINDOW.x0 + WINDOW.x1) / 2, y: 1.7, z: WINDOW.z - 1.5 };
const CRACK: P3 = { x: SLIT.x, y: 2.1, z: SLIT.z };
/** Поезд и вывеска идут сами по обстановке, игра их не просит. */
export type Own = 'train' | 'sign';
export const LOOPS: Record<LoopName | Own, LayerDef<Env, Hear>[]> = {
  loft: [
    { bed: 'clock', bus: 'amb', pos: { x: 0.3, y: 2.4, z: -2.1 }, tau: 0.6, mix: (k, _e, m) => void (m.g = k) },
    {
      bed: 'city',
      bus: 'far',
      pos: OUT,
      tau: 0.8,
      mix(k, _e, m, at) {
        m.g = k * (0.6 + 0.8 * at.win);
        m.lp = 1300 + 4500 * at.win;
      },
    },
    { bed: 'steam', bus: 'amb', pos: at3(AT.radiator), tau: 1.2, mix: (k, _e, m) => void (m.g = k * k) },
  ],
  lab: [
    { bed: 'stream', bus: 'amb', pos: at3(AT.wash), tau: 0.5, mix: (k, _e, m) => void (m.g = k * 0.8) },
    { bed: 'fan', bus: 'amb', pos: null, tau: 0.8, mix: (k, _e, m) => void (m.g = k) },
    { bed: 'hum', bus: 'amb', pos: at3(AT.lampA), tau: 0.2, mix: (k, e, m) => void (m.g = k * Math.max(e.amber, 0.6 * e.white)) },
    {
      bed: 'city',
      bus: 'far',
      pos: CRACK,
      tau: 0.8,
      mix(k, _e, m) {
        m.g = k * 0.6;
        m.lp = 420;
      },
    },
  ],
  // лампа увеличителя: трансформатор гудит, пока луч горит
  beam: [
    { bed: 'beam', bus: 'room', pos: at3(AT.enlarger), tau: 0.05, mix: (k, _e, m) => void ((m.g = k * 0.8), (m.rate = 0.94 + 0.06 * k)) },
  ],
  // шорох эфира; сам джаз играет music.ts в динамик
  radio: [{ bed: 'static', bus: 'amb', pos: at3(AT.radio), tau: 0.4, mix: (k, _e, m) => void ((m.g = k * 0.6), (m.lp = 3200)) }],
  // под рукой: быстрее качаем — громче, выше и светлее. Накаты о борт добавляет hand.ts
  liquid: [
    {
      bed: 'wash',
      bus: 'room',
      pos: null,
      tau: 0.09,
      mix(k, _e, m) {
        m.g = 0.72 * k ** 1.15;
        m.rate = 0.84 + 0.26 * k;
        m.lp = 900 + 8000 * k * k;
      },
    },
  ],
  // надземка: издали низкий гул, у самого окна — колёса и железо. В тёмной комнате остаётся гул в полу
  train: [
    {
      bed: 'rails',
      bus: 'far',
      pos: OUT,
      tau: 0.35,
      mix(k, _e, m, at) {
        m.g = k ** 1.5 * (0.75 + 0.5 * at.win) * (1 - 0.55 * at.deep);
        m.rate = 0.93 + 0.07 * k;
        m.lp = (500 + 6000 * k * (0.5 + 0.5 * at.win)) * (1 - 0.8 * at.deep);
      },
    },
    { bed: 'rumble', bus: 'far', pos: null, tau: 0.5, mix: (k, _e, m, at) => void (m.g = k * (0.7 + 0.45 * at.deep)) },
  ],
  sign: [
    {
      bed: 'tube',
      bus: 'far',
      pos: OUT,
      tau: 0.04,
      mix(k, _e, m, at) {
        m.g = k * (0.1 + 0.6 * at.win) * (1 - at.deep);
        m.lp = 900 + 5000 * at.win;
      },
    },
    { bed: 'tube', bus: 'far', pos: CRACK, tau: 0.04, mix: (k, _e, m, at) => void ((m.g = k * 0.16 * at.deep), (m.lp = 700)) },
  ],
};
/** null — петлю ведёт только игра. */
export const BASE: Base<Env, Hear> = (n, at, env) =>
  n === 'train' || n === 'sign' ? (env?.[n] ?? 0) : n === 'loft' || n === 'lab' ? at[n as Place] : null;
