// Устройства лаборатории: собирает части и раздаёт слоты. Подробности — в dev-*.ts.
import * as THREE from 'three';
import { AT, SLOTS, TRAYS, WALLS, type SlotId, type TrayId } from '../layout';
import type { Ctx, Devices, Part } from '../types';
import { createEnlarger, createSolEnlarger } from './dev-enlarger';
import { createArm } from './dev-hand';
import { createCord, createEasel, createLoupe, createPegs, createScope, createTimer, createTongs } from './dev-misc';
import { createTools } from './dev-tools';
import { createTray, type Tray } from './dev-tray';
export function createDevices(ctx: Ctx): { api: Devices; update: NonNullable<Part['update']> } {
  const slots = {} as Record<SlotId, THREE.Object3D>,
    trays = {} as Record<TrayId, Tray>;
  // место на стене, доске и столе: неподвижная точка
  for (const id of SLOTS) {
    const wall = id.startsWith('wall') ? WALLS[+id[4]] : null;
    if (!wall && id !== 'board' && id !== 'table') continue;
    const o = (slots[id] = new THREE.Object3D()),
      p = wall ?? (id === 'table' ? AT.contact : AT.board);
    o.name = 'slot:' + id;
    o.position.set(...p);
    if (id !== 'table') {
      o.rotation.x = Math.PI / 2;
      o.position.z += 0.01;
    }
    ctx.live.add(o);
  }
  for (const id of TRAYS) {
    trays[id] = createTray(ctx, id);
    slots[id] = trays[id].slot;
    ctx.live.add(trays[id].root);
  }
  const all = Object.values(trays),
    arm = createArm(ctx),
    enlarger = createEnlarger(ctx),
    sol = createSolEnlarger(ctx),
    easel = createEasel(ctx),
    timer = createTimer(ctx),
    grain = createScope(ctx),
    loupe = createLoupe(ctx),
    cord = createCord(ctx),
    peg = createPegs(ctx),
    tongs = createTongs(ctx, arm),
    tools = createTools(ctx, arm, enlarger.lens),
    trayApi = Object.fromEntries(TRAYS.map(id => [id, { rock: trays[id].rock, liquid: trays[id].liquid, obj: trays[id].root }])) as Record<TrayId, ReturnType<Devices['tray']>>;
  slots.easel = easel.slot;
  return {
    api: {
      slot: id => slots[id],
      enlarger: enlarger.api,
      timer: timer.set,
      easel: easel.set,
      tool: tools.set,
      grain,
      loupe: loupe.set,
      tray: id => trayApi[id],
      tongs: tongs.set,
      cord: cord.pull,
      peg,
    },
    update(dt) {
      enlarger.update(dt);
      sol.update(dt);
      timer.update(dt);
      loupe.update(dt);
      cord.update(dt);
      tongs.update(dt);
      tools.update(dt);
      for (const t of all) t.update(dt);
    },
  };
}
