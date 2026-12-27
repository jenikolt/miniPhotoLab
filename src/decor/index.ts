// Обстановка: собирает две половины. Ателье и балкон — декоратор А (studio*), тёмная комната и столы — декоратор Б (lab*).
import type { Ctx, Part } from '../core/types';
import { createStudioDecor } from './studio';
import { createLabDecor } from './lab';
export function createDecor(ctx: Ctx): Part {
  const parts = [createStudioDecor(ctx), createLabDecor(ctx)];
  return {
    update(dt, t) {
      for (const p of parts) p.update?.(dt, t);
    },
  };
}
