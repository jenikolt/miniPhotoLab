// Жизнь вокруг лаборатории: что доносится и как часто.
import type { Guest } from '../../audio/life';
import { at3, type P3 } from '../../audio/engine';
import type { Env } from '../types';
import { AT } from '../layout';
import type { Place } from './places';
const STREET: P3 = { x: -3.4, y: 0.2, z: -5 },
  /** Контора за левой стеной. */
  OFFICE: P3 = { x: -6.5, y: 1.4, z: 1.2 },
  RIVER: P3 = { x: -1, y: 1, z: -8 };
export const GUESTS: Guest<Env, Place>[] = [
  { n: 'typewriter', in: 'loft', gap: [14, 38], gain: 0.34, bus: 'far', pos: OFFICE, lp: 1900 },
  { n: 'pipe', in: 'loft', gap: [28, 70], gain: 0.5, bus: 'amb', pos: at3(AT.radiator) },
  { n: 'hiss', in: 'loft', gap: [24, 60], gain: 0.7, bus: 'amb', pos: at3(AT.radiator) },
  { n: 'car', in: 'loft', gap: [22, 55], gain: 0.4, bus: 'far', pos: STREET, wide: 3, lp: 1500 },
  { n: 'horn', in: 'loft', gap: [80, 170], gain: 0.3, bus: 'far', pos: RIVER, lp: 700 },
  { n: 'settle', in: 'loft', gap: [22, 50], gain: 0.8, bus: 'amb', pos: { x: -1.5, y: 0, z: 0 }, wide: 2 },
  // сосед этажом выше ходит по доскам
  { n: 'steps', in: 'loft', gap: [45, 110], gain: 0.25, bus: 'far', pos: { x: -1, y: 3.4, z: 0 }, wide: 2, lp: 700, rate: 0.9 },
  { n: 'drip', in: 'lab', gap: [3.5, 11], gain: 0.5, bus: 'room', pos: at3(AT.wash) },
  { n: 'pipe', in: 'lab', gap: [40, 100], gain: 0.4, bus: 'amb', pos: { x: 4.7, y: 0.5, z: -2.1 }, lp: 900 },
  { n: 'settle', in: 'lab', gap: [30, 65], gain: 0.6, bus: 'amb', pos: { x: 1.4, y: 0, z: 0.6 } },
  { n: 'typewriter', in: 'lab', gap: [45, 110], gain: 0.2, bus: 'far', pos: { x: 0.6, y: 1.2, z: 1.2 }, lp: 650 },
  { n: 'horn', in: 'lab', gap: [110, 220], gain: 0.2, bus: 'far', pos: RIVER, lp: 420 },
];
