import type { Ctx, Part } from '../types';
import { createDevices } from './devices';
import { createPeople } from './people';
/** Аниматоры: люди (people*.ts) и устройства (devices.ts, dev*.ts). */
export function createEntities(ctx: Ctx): Part {
  const people = createPeople(ctx),
    dev = createDevices(ctx);
  ctx.entities = { people: people.api, dev: dev.api };
  return {
    update(dt, t) {
      people.update(dt, t);
      dev.update(dt, t);
    },
  };
}
