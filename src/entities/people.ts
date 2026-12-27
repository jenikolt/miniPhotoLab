// Люди ателье и кот: кто на месте, что делает, насколько сдвинулся. Владелец — аниматор людей.
import * as THREE from 'three';
import { SEATS, SITTERS, type PersonId } from '../core/layout';
import { tapBox } from '../core/taps';
import type { Ctx, People } from '../core/types';
import { figure, type Figure } from './people-build';
import { Life } from './people-life';
import { Nap } from './people-nap';

const ALL: PersonId[] = ['perrin', ...SITTERS];
interface Person {
  id: PersonId;
  f: Figure;
  life: Life;
  body: THREE.Object3D;
  card: THREE.Mesh | null;
}
const CARD = new THREE.BoxGeometry(0.135, 0.19, 0.003);
export function createPeople(ctx: Ctx): { api: People; update(dt: number, t: number): void } {
  const map = {} as Record<PersonId, Person>,
    list: Person[] = [],
    size = new THREE.Vector3(),
    mid = new THREE.Vector3(),
    ghost = new THREE.Object3D();
  for (const id of ALL) {
    const f = figure(ctx, id),
      seat = SEATS[id];
    f.root.position.set(seat.at[0], 0, seat.at[1]);
    f.root.rotation.y = (seat.ry * Math.PI) / 180;
    f.root.visible = id === 'perrin';
    f.size.getSize(size);
    f.size.getCenter(mid);
    const body = tapBox(f.root, [size.x * 0.8, size.y * 0.96, size.z * 0.8], [mid.x, mid.y, mid.z]),
      life = new Life(id, f);
    ctx.live.add(f.root);
    if (id === 'cat' && ctx.assets.has('music_books')) {
      // стопка нот под котом: сиденье стула на .46
      const books = ctx.assets.model('music_books');
      books.position.y = 0.46;
      f.root.add(books);
    }
    map[id] = { id, f, life, body, card: null };
    if (id !== 'cat' && id !== 'perrin') {
      // что рассматривают в «look»: снимок на картоне, зрителю видна изнанка
      const card = (map[id].card = new THREE.Mesh(CARD, ctx.mats.get('cardboard')));
      card.visible = false;
      f.root.add(card);
    }
    list.push(map[id]);
  }
  map.perrin.life.play('retouch');
  // клиентов ещё нет: стул кота
  const nap = new Nap(ctx);
  nap.place('chair');
  const api: People = {
    nap,
    cast(ids) {
      nap.place(ids.includes('cat') ? null : ids.length ? 'bed' : 'chair');
      for (const p of list) {
        if (p.id === 'perrin') continue;
        const on = ids.includes(p.id);
        if (on && !p.f.root.visible) {
          p.life.reset();
        }
        if (p.f.root.visible !== on) ctx.shadowsDirty();
        p.f.root.visible = on;
      }
    },
    act: (id, act, sec) => map[id]?.life.play(act, sec),
    mood: (id, m) => void (map[id] && (map[id].life.mood = m)),
    fidget: (id, k) => void (map[id] && (map[id].life.want = Math.min(1, Math.max(0, k)))),
    drift() {
      let d = 0;
      for (const p of list) if (p.f.root.visible && p.id !== 'perrin') d = Math.max(d, p.life.drift());
      return d;
    },
    look: (id, at) => void (map[id] && (map[id].life.gaze = at)),
    head(id) {
      const p = map[id],
        v = new THREE.Vector3();
      p.f.root.updateWorldMatrix(true, false);
      p.f.b.head.o.updateWorldMatrix(true, false);
      v.setFromMatrixPosition(p.f.b.head.o.matrixWorld);
      v.y += p.f.top - p.f.b.head.at.y + 0.06;
      return v;
    },
    body: id => map[id]?.body ?? ghost,
  };
  let since = 0;
  return {
    api,
    update(dt) {
      let moved = false;
      since += dt;
      nap.update(dt);
      for (const p of list)
        if (p.f.root.visible) {
          p.life.update(dt);
          if (p.card) p.life.hold(p.card);
          // карту теней обновлять, только когда сдвиг заметен глазу
          if (p.life.stirred(since > 0.5 ? 0.0004 : 0.002)) moved = true;
        }
      if (moved) {
        since = 0;
        ctx.shadowsDirty();
      }
    },
  };
}
