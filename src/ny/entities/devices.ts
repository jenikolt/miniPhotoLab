import type { Ctx, Devices } from '../types';
/** Заглушка: аниматор устройств заменит целиком. */
export const createDevices = (ctx: Ctx): { api: Devices; update(dt: number, t: number): void } => ({ api: ctx.entities.dev, update() {} });
