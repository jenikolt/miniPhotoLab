import type { Ctx, People } from '../types';
/** Заглушка: аниматор людей заменит целиком. */
export const createPeople = (ctx: Ctx): { api: People; update(dt: number, t: number): void } => ({ api: ctx.entities.people, update() {} });
