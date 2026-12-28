// Короткие сигналы игры: сыграны теми же инструментами, что и музыка, в той же тональности соль мажор.
import type { InstName } from './instruments';
type Chime = [i: InstName, n: number, at: number, g: number];
export const CHIMES: Record<string, Chime[]> = {
  open: [
    ['felt', 67, 0, 0.42],
    ['felt', 74, 0.08, 0.36],
  ],
  back: [['felt', 62, 0, 0.42]],
  good: [
    ['felt', 74, 0, 0.45],
    ['felt', 79, 0.11, 0.45],
    ['bells', 91, 0.12, 0.22],
  ],
  // малая секунда вниз под сурдиной: «э-э…», а не приговор
  bad: [
    ['felt', 58, 0, 0.55],
    ['felt', 57, 0.17, 0.5],
  ],
  tada: [
    ['piano', 55, 0, 0.4],
    ['piano', 67, 0, 0.4],
    ['piano', 71, 0.09, 0.42],
    ['piano', 74, 0.18, 0.45],
    ['piano', 79, 0.3, 0.6],
    ['strings', 62, 0.28, 0.22],
    ['strings', 71, 0.28, 0.22],
    ['bells', 86, 0.42, 0.25],
    ['bells', 91, 0.54, 0.28],
  ],
  // высоту дописывает лесенка удач
  sparkle: [['bells', 79, 0, 0.55]],
};
