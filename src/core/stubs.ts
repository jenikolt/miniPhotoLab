// Заглушки: модуль, который ещё не готов, упал или отключён при съёмке, не роняет игру.
import * as THREE from 'three';
import { AT, LAB_TABLE, SEATS, SLOTS, type SlotId } from './layout';
import type { AudioApi, Ctx, Devices, Entities, Fx, PersonId, TrayId } from './types';
const nop = async () => {},
  no = () => {};
export function stubs(ctx: Ctx) {
  const fx: Fx = { burst: no, steam: no },
    ghost = new THREE.Object3D(),
    slots = {} as Record<SlotId, THREE.Object3D>;
  const at: Record<SlotId, readonly [number, number, number]> = {
    holder: [-0.3, 1.2, -0.3],
    dev: [AT.dev[0], AT.dev[1] + 0.02, AT.dev[2]],
    water: [AT.water[0], AT.water[1] + 0.02, AT.water[2]],
    fix: [AT.fix[0], AT.fix[1] + 0.02, AT.fix[2]],
    gold: [AT.gold[0], AT.gold[1] + 0.02, AT.gold[2]],
    lamp: [AT.lamp[0], AT.lamp[1], AT.lamp[2] + 0.16],
    frame: [AT.sun[0], AT.sun[1] + 0.02, AT.sun[2]],
    desk: [AT.desk[0], 0.77, AT.desk[2] + 0.15],
    press: [AT.press[0], 0.82, AT.press[2]],
    easel: [AT.easel[0], AT.easel[1] + 0.14, AT.easel[2]],
    box: [AT.box[0], AT.box[1] + 0.1, AT.box[2]],
  };
  for (const id of SLOTS) {
    const o = (slots[id] = new THREE.Object3D());
    o.position.set(...at[id]);
    if (id === 'lamp' || id === 'easel') o.rotation.x = Math.PI / 2 - (id === 'easel' ? 0.2 : 0);
    ctx.live.add(o);
  }
  const tray = { rock: no, liquid: no, obj: ghost },
    dev: Devices = {
      slot: id => slots[id],
      camera: { cap: nop, focus: no, holder: nop },
      bird: nop,
      curtain: () => ghost,
      tray: (_id: TrayId) => tray,
      frame: {
        place: async w => void slots.frame.position.set(...(w === 'desk' ? at.desk : AT[w])),
        peek: k => ctx.photo.sheet.bend?.(k * 0.9),
        open: nop,
        obj: slots.frame,
      },
      press: { lever: no, obj: slots.press },
      box: nop,
      shutter: no,
    };
  const entities: Entities = {
    people: {
      cast: no, act: no, mood: no, fidget: no, drift: () => 0, look: no,
      head: (id: PersonId) => new THREE.Vector3(SEATS[id].at[0], SEATS[id].sit ? 1.45 : 1.8, SEATS[id].at[1]),
      body: () => ghost,
      nap: { at: null, body: ghost, stir: no },
    },
    dev,
  };
  const audio: AudioApi = { unlock: no, mute: no, volume: no, play: no, loop: no, voice: no, music: no, progress: no };
  void LAB_TABLE;
  return { fx, entities, audio };
}
