import type { Ctx, Part } from '../types';
import { createLoftDecor } from './loft';
import { createLabDecor } from './lab';
export function createDecor(ctx: Ctx): Part {
  const parts = [createLoftDecor(ctx), createLabDecor(ctx)];
  return { update: (dt, t) => parts.forEach(p => p.update?.(dt, t)) };
}
