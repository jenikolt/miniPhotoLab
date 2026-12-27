import type { Ctx, Part } from '../core/types';
import { Sound } from './sound';
/** Звукорежиссёр: живые записи и сэмплированные инструменты на Web Audio. Заполняет ctx.audio. */
export function createAudio(ctx: Ctx): Part {
  const s = new Sound(ctx);
  ctx.audio = s;
  return { update: dt => s.update(dt) };
}
