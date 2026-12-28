// Увеличитель этой лаборатории и плёнки.
import { createEnlarger, type Enlarger } from '../../photo/enlarger';
import type { Ctx } from '../types';
import { AT, SHEET, STRIP } from '../layout';
import type { Frame, RollId } from './types';
import data from './frames.json';
export const LENS = 0.062, GRAIN = 0.06;
export const ROLLS = Object.fromEntries((data as unknown as { rolls: { id: RollId; frames: Frame[] }[] }).rolls.map(r => [r.id, r.frames])) as Record<RollId, Frame[]>;
export const frameOf = (id: string): Frame | undefined => Object.values(ROLLS).flat().find(f => f.id === id);
export function createPhoto(ctx: Ctx): Enlarger {
  const lab = createEnlarger(ctx, { sheet: SHEET, strip: STRIP, lens: LENS, grain: GRAIN });
  lab.grain.position.set(...AT.grain);
  // глазок смотрит вверх и вперёд, прямо в камеру позы grain
  lab.grain.rotation.x = Math.PI / 2 - 1;
  return lab;
}
