// Заглушки: модуль, который ещё не готов, упал или отключён при съёмке, не роняет игру.
import * as THREE from 'three';
import { AT, SLOTS, SPOTS, WALLS, type SceneId, type SlotId } from './layout';
import type { AudioApi, Ctx, Devices, Entities, Fx, PersonId } from './types';
const nop = async () => {},
  no = () => {};
export function stubs(ctx: Ctx) {
  const fx: Fx = { burst: no, steam: no },
    ghost = new THREE.Object3D(),
    slots = {} as Record<SlotId, THREE.Object3D>;
  let scene: SceneId = 'work';
  for (const id of SLOTS) {
    const o = (slots[id] = new THREE.Object3D()),
      wall = id.startsWith('wall') ? WALLS[+id[4]] : null,
      p = wall ?? (id === 'table' ? AT.contact : AT[id as 'easel' | 'dev' | 'stop' | 'fix' | 'wash' | 'board']);
    o.position.set(p[0], p[1] + (wall || id === 'board' || id === 'table' || id === 'easel' ? 0 : 0.02), p[2]);
    // на стене и доске лист стоит лицом к зрителю
    if (wall || id === 'board') {
      o.rotation.x = Math.PI / 2;
      o.position.z += 0.01;
    }
    ctx.live.add(o);
  }
  const tray = { rock: no, liquid: no, obj: ghost },
    dev: Devices = {
      slot: id => slots[id],
      enlarger: { height: no, focus: no, carrier: nop, filter: nop, obj: ghost },
      timer: no, easel: no, tool: no, grain: nop, loupe: no, tray: () => tray, tongs: no, cord: nop, peg: nop,
    };
  const entities: Entities = {
    people: {
      scene: s => void (scene = s),
      act: no, mood: no, look: no,
      head(id: PersonId) {
        const s = SPOTS[scene][id];
        return s ? new THREE.Vector3(s.at[0], s.sit ? 1.4 : 1.75, s.at[1]) : new THREE.Vector3(-4.6, 1.7, -1.05);
      },
      body: () => ghost,
      here: id => !!SPOTS[scene][id],
    },
    dev,
  };
  const audio: AudioApi = { unlock: no, mute: no, volume: no, play: no, loop: no, voice: no, music: no, progress: no };
  return { fx, entities, audio };
}
