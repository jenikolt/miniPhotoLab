import type { Ctx, Part } from '../core/types';
import { Sound } from './sound';
/** Звукорежиссёр: весь звук на Web Audio, без файлов. Заполняет ctx.audio. */
export function createAudio(ctx: Ctx): Part {
  const s = new Sound(ctx);
  ctx.audio = s;
  return { update: dt => s.update(dt) };
}
