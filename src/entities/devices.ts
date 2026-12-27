// Устройства ателье: собирает части и раздаёт слоты. Подробности — в dev-*.ts.
// В слоте 'frame' высоту и поворот листа и пластины ставит сама рамка (dev-frame.ts).
import * as THREE from 'three';
import { AT, SLOTS, type SlotId, type TrayId } from '../core/layout';
import type { Ctx, Devices, Part } from '../core/types';
import { createCamera } from './dev-camera';
import { createFrame } from './dev-frame';
import { createBox, createCurtains, createEasel, createLamp, createPress } from './dev-misc';
import { createTray, type Tray } from './dev-tray';
export function createDevices(ctx: Ctx): { api: Devices; update: NonNullable<Part['update']> } {
  const camera = createCamera(ctx),
    trays = {} as Record<TrayId, Tray>;
  for (const id of ['dev', 'water', 'fix', 'gold'] as const) {
    trays[id] = createTray(ctx, id);
    ctx.live.add(trays[id].root);
  }
  const frame = createFrame(ctx),
    press = createPress(ctx),
    box = createBox(ctx),
    easel = createEasel(ctx),
    lamp = createLamp(ctx),
    drapes = createCurtains(ctx),
    desk = new THREE.Object3D();
  desk.name = 'slot:desk';
  desk.position.set(AT.desk[0] - 0.18, 0.7635, AT.desk[2] + 0.13);
  ctx.live.add(desk);
  const slots: Record<SlotId, THREE.Object3D> = {
    holder: camera.slot, dev: trays.dev.slot, water: trays.water.slot, fix: trays.fix.slot, gold: trays.gold.slot,
    lamp: lamp.slot, frame: frame.slot, desk, press: press.slot, easel: easel.slot, box: box.slot,
  };
  for (const id of SLOTS) if (!slots[id]) console.warn('Нет слота', id);
  const all = Object.values(trays);
  return {
    api: {
      slot: id => slots[id],
      camera: camera.api,
      bird: camera.bird,
      curtain: drapes.curtain,
      tray: id => ({ rock: trays[id].rock, liquid: trays[id].liquid, obj: trays[id].root }),
      frame: { ...frame.api, obj: frame.obj },
      press: { lever: press.lever, obj: press.obj },
      box: box.open,
      shutter: drapes.shutter,
    },
    update(dt) {
      camera.update(dt);
      for (const t of all) t.update(dt);
      frame.update(dt);
      press.update(dt);
      lamp.update(dt);
      drapes.update(dt);
    },
  };
}
