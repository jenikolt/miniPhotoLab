// Люди лаборатории: кто где стоит по SPOTS, что делает, куда смотрит. Владелец — аниматор людей.
import * as THREE from 'three';
import { tapBox } from '../../core/taps';
import { PEOPLE, SPOTS, WALLS, type PersonId, type SceneId, type Spot } from '../layout';
import type { Act, Ctx, People } from '../types';
import { figure, type Figure } from './people-build';
import { Life, type Stage } from './people-life';

interface Person {
  id: PersonId;
  f: Figure;
  life: Life;
  body: THREE.Object3D;
}
/** Чем занят без указаний. Сол у стола увеличителей всегда печатает. */
const BASE: Record<SceneId, Partial<Record<PersonId, Act>>> = {
  work: { mae: 'work', sol: 'work', nell: 'work' },
  crit: {},
  show: {},
  guest: { sol: 'work' },
};
/** У стола Сол стоит сбоку от своего увеличителя: зрителю видны и руки, и луч. */
const ASIDE: Spot = { at: [2.64, -1.2], ry: 205 };
export function createPeople(ctx: Ctx): { api: People; update(dt: number, t: number): void } {
  const map = {} as Record<PersonId, Person>,
    list: Person[] = [],
    stage: Stage = { speaker: null, photo: null, all: [] },
    wall = new THREE.Vector3(...WALLS[2]),
    size = new THREE.Vector3(),
    mid = new THREE.Vector3(),
    door = new THREE.Vector3(-4.6, 1.75, -1.05);
  for (const id of PEOPLE) {
    const f = figure(ctx, id);
    f.size.getSize(size);
    f.size.getCenter(mid);
    const body = tapBox(f.root, [Math.min(size.x, 0.6), size.y * 0.97, 0.5], [0, mid.y, f.sat ? 0.1 : 0]),
      life = new Life(id, f, stage);
    f.root.visible = false;
    ctx.live.add(f.root);
    list.push((map[id] = { id, f, life, body }));
    stage.all.push(life);
  }
  let scene: SceneId = 'work';
  const api: People = {
    scene(s) {
      scene = s;
      stage.speaker = null;
      stage.photo = s === 'crit' || s === 'show' ? wall : null;
      for (const p of list) {
        const spot = SPOTS[s][p.id];
        p.f.root.visible = !!spot;
        if (!spot) continue;
        p.life.place(p.id === 'sol' && BASE[s].sol === 'work' ? ASIDE : spot, BASE[s][p.id] ?? 'idle');
        const low = !p.f.sat && spot.sit ? 0.3 : 0;
        p.body.scale.y = 1 - low * 0.55;
        p.body.position.y = (p.f.size.max.y / 2) * (1 - low * 0.55) + low * 0.05;
      }
      // два прохода: взгляды друг на друга зависят от того, где встали остальные
      for (let i = 0; i < 2; i++) for (const p of list) if (p.f.root.visible) p.life.update(1 / 60);
      ctx.shadowsDirty();
    },
    act: (id, act, sec) => map[id]?.life.play(act, sec),
    mood: (id, m) => void (map[id] && (map[id].life.face.mood = m)),
    look: (id, at) => void (map[id] && (map[id].life.gaze = at ? at.clone() : null)),
    head(id) {
      const p = map[id];
      if (!p?.f.root.visible) return door.clone();
      const v = p.life.headAt.clone();
      v.y += 0.21;
      return v;
    },
    body: id => map[id].body,
    here: id => !!SPOTS[scene][id],
  };
  if (ctx.qa) Object.assign(api, { spots: SPOTS });
  api.scene('work');
  const frustum = new THREE.Frustum(),
    pm = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), 1.1);
  let since = 0;
  return {
    api,
    update(dt) {
      let moved = false;
      since += dt;
      stage.speaker = null;
      for (const p of list) if (p.f.root.visible && p.life.speaking) stage.speaker = p.life;
      frustum.setFromProjectionMatrix(pm.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse));
      for (const p of list) {
        if (!p.f.root.visible) continue;
        // вне кадра не считается; говорящий нужен остальным
        ball.center.set(p.f.root.position.x, 0.9, p.f.root.position.z);
        if (!frustum.intersectsSphere(ball) && !p.life.speaking) {
          p.life.skip(dt);
          continue;
        }
        p.life.update(dt);
        // карту теней обновлять, только когда сдвиг заметен глазу
        if (p.life.stirred(since > 0.5 ? 0.0006 : 0.003)) moved = true;
      }
      if (moved) {
        since = 0;
        ctx.shadowsDirty();
      }
    },
  };
}
