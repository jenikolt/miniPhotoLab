// Короткие сигналы игры: вибрафон и пианино, в той же тональности соль мажор, что и музыка.
import type { InstName } from './instruments';
type Chime = [i: InstName, n: number, at: number, g: number];
export const CHIMES: Record<string, Chime[]> = {
  open: [
    ['vibes', 67, 0, 0.32],
    ['vibes', 74, 0.09, 0.28],
  ],
  back: [['vibes', 64, 0, 0.34]],
  good: [
    ['vibes', 74, 0, 0.36],
    ['vibes', 78, 0.1, 0.34],
    ['vibes', 83, 0.2, 0.36],
  ],
  // соль с секстой и ноной: так заканчивают пластинки
  tada: [
    ['bass', 43, 0, 0.6],
    ['piano', 59, 0.02, 0.4],
    ['piano', 64, 0.05, 0.4],
    ['piano', 69, 0.08, 0.42],
    ['piano', 74, 0.12, 0.5],
    ['vibes', 79, 0.3, 0.42],
    ['vibes', 83, 0.42, 0.4],
    ['vibes', 88, 0.54, 0.42],
    ['ride', 0, 0.02, 0.5],
  ],
  // высоту дописывает лесенка удач
  sparkle: [['vibes', 74, 0, 0.4]],
};
