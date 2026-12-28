// Жизнь вокруг ателье: кто заглядывает и как часто.
import type { Guest } from '../../audio/life';
import { at3, type P3 } from '../../audio/engine';
import type { Env } from '../types';
import { AT } from '../layout';
import type { Place } from './places';
const ROOF: P3 = { x: -2, y: 3.1, z: -1.4 },
  STREET: P3 = { x: -1, y: -1, z: -5 },
  SKY: P3 = { x: 4.4, y: 1.8, z: -3 };
export const GUESTS: Guest<Env, Place>[] = [
  // ателье: стеклянная крыша, старый дом
  { n: 'pigeon', in: 'studio', gap: [16, 38], gain: 0.55, bus: 'amb', pos: ROOF, wide: 2 },
  { n: 'settle', in: 'studio', gap: [20, 45], gain: 0.8, bus: 'amb', pos: { x: -1.5, y: 0, z: 0 }, wide: 2 },
  { n: 'carriage', in: 'studio', gap: [22, 50], gain: 0.7, bus: 'far', pos: STREET, wide: 3 },
  { n: 'sparrows', in: 'studio', gap: [18, 40], gain: 0.4, bus: 'far', pos: ROOF, wide: 2, k: e => 0.4 + 0.6 * Math.max(e.roof, e.side) },
  // тёмная комната: капля из крана, фитиль, дом далеко
  { n: 'drip', in: 'lab', gap: [2.6, 8.5], gain: 0.62, bus: 'room', pos: at3(AT.sink) },
  { n: 'lampPop', in: 'lab', gap: [6, 19], gain: 0.9, bus: 'amb', pos: at3(AT.lamp), k: e => e.ruby },
  { n: 'settle', in: 'lab', gap: [28, 60], gain: 0.6, bus: 'amb', pos: { x: 1.2, y: 0.4, z: 0.8 } },
  { n: 'church', in: 'lab', gap: [70, 140], gain: 0.16, bus: 'far', pos: { x: 3.4, y: 1, z: 1 }, rate: 0.98 },
  // балкон: крыши, птицы, улица
  { n: 'sparrows', in: 'balcony', gap: [4, 12], gain: 0.8, bus: 'far', pos: SKY, wide: 3, k: e => 0.45 + 0.55 * e.sun },
  { n: 'pigeon', in: 'balcony', gap: [9, 24], gain: 0.75, bus: 'far', pos: SKY, wide: 2 },
  { n: 'carriage', in: 'balcony', gap: [14, 34], gain: 0.9, bus: 'far', pos: { x: 4.5, y: -2, z: 3 }, wide: 3 },
  { n: 'church', in: 'balcony', gap: [38, 80], gain: 0.75, bus: 'far', pos: { x: 6, y: 2, z: -6 } },
  { n: 'wind', in: 'balcony', gap: [12, 28], gain: 0.55, bus: 'far', pos: null, k: e => 1 - 0.4 * e.sun },
];
