// Всё живое и подвижное: люди и устройства. Сломалась одна половина — вторая работает, вместо сломанной остаётся заглушка ядра.
import type { Ctx, Part } from '../core/types';
import { createDevices } from './devices';
import { createPeople } from './people';
export function createEntities(ctx: Ctx): Part {
  const parts: { name: string; update: NonNullable<Part['update']>; bad?: boolean }[] = [],
    build = <T>(name: string, make: () => { api: T; update: NonNullable<Part['update']> }, stub: T): T => {
      try {
        const p = make();
        parts.push({ name, update: p.update });
        return p.api;
      } catch (e) {
        console.error('Не собралось:', name, e);
        return stub;
      }
    },
    was = ctx.entities;
  const dev = build('устройства', () => createDevices(ctx), was.dev);
  ctx.entities = { people: was.people, dev };
  ctx.entities = { people: build('люди', () => createPeople(ctx), was.people), dev };
  return {
    update(dt, t) {
      for (const p of parts) {
        if (p.bad) continue;
        try {
          p.update(dt, t);
        } catch (e) {
          p.bad = true;
          console.error('Остановлено:', p.name, e);
        }
      }
    },
  };
}
