// Непрерывные звуки Парижа: какие слои, где стоят, как меняются от силы k и обстановки.
import type { Env, LoopName } from '../types';
import { AT } from '../layout';
import { at3 } from '../../audio/engine';
import type { Base, LayerDef } from '../../audio/loops';
import type { Hear, Place } from './places';
export const LOOPS: Record<LoopName, LayerDef<Env, Hear>[]> = {
  studio: [
    { bed: 'clock', bus: 'amb', pos: { x: 0.6, y: 1.9, z: -2.1 }, tau: 0.6, mix: (k, _e, m) => void (m.g = k) },
    {
      bed: 'street',
      bus: 'far',
      pos: { x: -2, y: 1.6, z: -2.4 },
      tau: 0.8,
      // шторы закрыты — улица глуше
      mix(k, e, m) {
        const open = Math.max(e.side, e.roof * 0.8);
        m.g = k * (0.6 + 0.4 * open);
        m.lp = 900 + 4000 * open;
      },
    },
  ],
  lab: [
    { bed: 'lamp', bus: 'amb', pos: at3(AT.lamp), tau: 0.5, mix: (k, e, m) => void (m.g = k * (0.25 + 0.75 * e.ruby)) },
    {
      bed: 'hush',
      bus: 'amb',
      pos: null,
      tau: 0.8,
      // жёлтая занавеска открыта — комната уже не под землёй
      mix(k, e, m) {
        m.g = k * (1.35 - 0.35 * e.ruby);
        m.lp = 500 + 3000 * (1 - e.ruby);
      },
    },
  ],
  balcony: [
    {
      bed: 'air',
      bus: 'far',
      pos: null,
      tau: 0.8,
      mix: (k, e, m) => void ((m.g = k * (1.2 - 0.45 * e.sun)), (m.rate = 1.08 - 0.12 * e.sun)),
    },
    { bed: 'city', bus: 'far', pos: { x: 4.6, y: 0, z: -2 }, tau: 0.8, mix: (k, _e, m) => void (m.g = k) },
  ],
  stove: [{ bed: 'fire', bus: 'amb', pos: at3(AT.stove), tau: 0.6, mix: (k, _e, m) => void ((m.g = k), (m.rate = 0.9 + 0.1 * k)) }],
  // под рукой: быстрее качаем — громче, выше и светлее. Накаты о борт добавляет hand.ts
  liquid: [
    {
      bed: 'wash',
      bus: 'room',
      pos: null,
      tau: 0.09,
      mix(k, _e, m) {
        m.g = 0.72 * k ** 1.15;
        m.rate = 0.86 + 0.26 * k;
        m.lp = 900 + 8000 * k * k;
      },
    },
  ],
};
/** liquid ведёт рука. Печка стоит в ателье: замолчало оно — молчит и печка. */
export const BASE: Base<Env, Hear> = (n, at, _env, k) => (n === 'liquid' ? null : n === 'stove' ? k('studio') * 0.8 : at[n as Place]);
