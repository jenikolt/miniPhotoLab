// Жизнь человека: дыхание, покачивание, моргание, взгляд, настроение и действия. Всё параметрическое, время — только из update(dt).
import * as THREE from 'three';
import { clamp, damp, rng } from '../core/anim';
import { LENS } from '../core/layout';
import type { Act, Mood, PersonId } from '../core/types';
import type { Bone, Figure } from './people-build';

/** Лицо: брови (высота, наклон >0 — сведены), улыбка, рот, веко (>0 прикрыто), щёки, наклон головы (>0 — вниз). */
interface Look {
  brow: number;
  tilt: number;
  smile: number;
  jaw: number;
  lid: number;
  nod: number;
  chest: number;
}
const M = (brow: number, tilt: number, smile: number, jaw: number, lid: number, nod = 0, chest = 0): Look => ({ brow, tilt, smile, jaw, lid, nod, chest });
const MOODS: Record<Mood, Look> = {
  calm: M(0, 0, 0, 0, 0),
  smile: M(0.15, -0.1, 0.8, 0, 0.1),
  laugh: M(0.5, -0.15, 1.15, 0.42, 0.35, -0.07),
  sad: M(0.35, -0.9, -0.55, 0, 0.16, 0.07, -0.02),
  surprised: M(1, -0.1, -0.05, 0.5, -0.3, -0.03),
  cross: M(-0.75, 0.9, -0.5, 0, 0.1, 0.03),
  proud: M(0.4, 0, 0.35, 0, 0.12, -0.05, 0.035),
};
/** Спокойное лицо у каждого своё: прибавка к настроению calm. */
const OWN: Partial<Record<PersonId, Look>> = {
  clemence: M(0.05, 0, 0.18, 0, 0.05),
  mother: M(0, 0.15, 0.35, 0, 0),
  father: M(0.15, 0.1, 0.1, 0, 0, -0.02, 0.015),
  emile: M(0.1, 0.1, 0.25, 0, 0),
  perrin: M(0, 0, 0.3, 0, 0),
};
const KEYS = Object.keys(MOODS.calm) as (keyof Look)[];
/** Куда идут плечо и предплечье в действии: направления в системе человека (правая рука, x — от тела), вес. */
type Reach = [arm: [number, number, number], fore: [number, number, number]];
const REACH: Partial<Record<Act, { R?: Reach; L?: Reach; k?: number }>> = {
  wave: { R: [[0.7, -0.45, 0.45], [0.22, 0.95, 0.25]] },
  shoo: { R: [[0.5, -0.55, 0.6], [0.05, 0.35, 0.93]] },
  look: { R: [[0.25, -0.86, 0.42], [-0.42, 0.42, 0.8]], L: [[0.25, -0.86, 0.42], [-0.42, 0.36, 0.82]] },
  talk: { R: [[0.35, -0.85, 0.35], [0.1, 0.3, 0.95]], k: 0.45 },
};
/** Насколько живёт тело само по себе, без fidget. */
const EASE: Partial<Record<Act, number>> = { still: 0, pose: 0.12, look: 0.12, retouch: 0.12 };
const TAU = Math.PI * 2;
const wob = (t: number, s: number) => (Math.sin(t * TAU * 0.31 + s) + 0.6 * Math.sin(t * TAU * 0.53 + s * 2.3) + 0.35 * Math.sin(t * TAU * 1.07 + s * 4.1)) / 1.5;
/** Медленная ступенька −1..1: замер, повернулся, замер. */
const jerk = (t: number, s: number) => {
  const i = Math.floor(t),
    f = t - i,
    h = (n: number) => ((Math.sin(n * 127.1 + s * 311.7) * 43758.5453) % 1) * 1,
    k = clamp((f - 0.55) / 0.25, 0, 1);
  return h(i) + (h(i + 1) - h(i)) * k * k * (3 - 2 * k);
};
const e = new THREE.Euler(),
  q0 = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  v0 = new THREE.Vector3(),
  v1 = new THREE.Vector3(),
  m0 = new THREE.Matrix4();
export const spin = (b: Bone | undefined, x: number, y: number, z: number) => {
  if (b) b.o.quaternion.copy(b.q).multiply(q0.setFromEuler(e.set(x, y, z, 'YXZ')));
};
const shift = (b: Bone | undefined, x: number, y: number, z: number) => {
  if (b) b.o.position.set(b.p.x + x, b.p.y + y, b.p.z + z);
};

export class Life {
  act: Act = 'idle';
  private left = Infinity;
  mood: Mood = 'calm';
  gaze: 'lens' | 'bird' | 'away' = 'lens';
  /** Беспокойство: цель и нынешнее. */
  want = 0.3;
  k = 0.3;
  /** Свой уют: насколько подвижна без указаний. */
  private lively = 0.3;
  private t: number;
  private ph: number;
  private br = 0;
  private now: Look = { ...MOODS.calm };
  private reach = { R: 0, L: 0 };
  private dir = { R: [new THREE.Vector3(), new THREE.Vector3()], L: [new THREE.Vector3(), new THREE.Vector3()] };
  private rest = { R: [new THREE.Vector3(), new THREE.Vector3()], L: [new THREE.Vector3(), new THREE.Vector3()] };
  private yaw = 0;
  private pitch = 0;
  private ey = 0;
  private ex = 0;
  private blinkAt = 1.5;
  private blink = -1;
  private rnd: () => number;
  private seed: number;
  private home = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private seen = new THREE.Vector3();
  constructor(
    readonly id: PersonId,
    readonly f: Figure,
  ) {
    this.seed = id.length * 1.7 + id.charCodeAt(0);
    this.rnd = rng(id.charCodeAt(0) * 97 + id.length);
    this.t = this.seed % 7;
    this.ph = this.seed % 11;
    const b = f.b;
    for (const s of ['R', 'L'] as const)
      if (b['arm' + s] && b['fore' + s] && b['hand' + s]) {
        this.rest[s][0].copy(b['fore' + s].at).sub(b['arm' + s].at).normalize();
        this.rest[s][1].copy(b['hand' + s].at).sub(b['fore' + s].at).normalize();
      }
    this.pose(0, 0, 0);
    this.point(this.home);
  }
  /** Заново: человек вошёл, пока экран тёмный. */
  reset() {
    this.act = 'idle';
    this.left = Infinity;
    this.mood = 'calm';
    this.gaze = 'lens';
    this.k = this.want = this.lively;
    Object.assign(this.now, OWN[this.id] ?? MOODS.calm);
    this.reach.R = this.reach.L = this.yaw = this.pitch = 0;
  }
  play(a: Act, sec = a === 'nod' ? 1.4 : a === 'wave' || a === 'shoo' ? 2.4 : Infinity) {
    this.act = a;
    this.left = sec;
    this.br = a === 'nod' ? 0 : this.br;
    this.nodT = 0;
  }
  private nodT = 0;
  /** Точка лица в системе человека — из нынешних костей. */
  private point(out: THREE.Vector3) {
    const h = this.f.b.head.o;
    out.copy(this.f.face);
    for (let o: THREE.Object3D | null = h; o && o !== this.f.root; o = o.parent) out.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
    return out;
  }
  /** Сдвиг лица от места покоя, поперёк взгляда объектива важнее, поэтому глубина входит слабее. */
  drift() {
    const d = this.point(v0).sub(this.home);
    return Math.hypot(d.x, d.y, d.z * 0.35);
  }
  private last = new THREE.Vector3();
  /** Голова ушла дальше d метров с прошлого раза или работает рука: тени пора обновить. */
  stirred(d: number) {
    if (this.reach.R < 0.02 && this.reach.L < 0.02 && this.point(v0).distanceTo(this.last) < d) return false;
    this.last.copy(this.point(v0));
    return true;
  }
  /** Снимок в руках: карточка между кистями, лицом к хозяину. */
  hold(card: THREE.Object3D) {
    const { b, root } = this.f,
      on = this.act === 'look' && this.reach.R > 0.35,
      one = this.id === 'father';
    card.visible = on;
    if (!on) return;
    b.handR.o.getWorldPosition(v0);
    if (one) v1.copy(v0);
    else b.handL.o.getWorldPosition(v1);
    card.position.copy(v0).add(v1).multiplyScalar(0.5);
    root.worldToLocal(card.position);
    this.point(v0);
    v1.copy(v0).sub(card.position).normalize();
    card.position.y += 0.075;
    card.position.z += 0.035;
    if (one) card.position.x += 0.075;
    card.rotation.x = Math.atan2(-v1.y, v1.z);
  }
  /** Точка в мире, куда смотрит. */
  private target(dt: number) {
    const a = this.aim,
      g = this.gaze;
    if (this.act === 'look' && this.f.b.handR) {
      this.f.b.handR.o.getWorldPosition(a);
      a.y += 0.05;
    } else if (this.id === 'perrin') {
      // мадам: за работой глядит на стол, иначе в комнату
      if (this.act === 'retouch') a.set(0.36, 0.86, -1.3);
      else a.set(-0.6 + 0.8 * jerk(this.t * 0.16, 2), 1.25, 1.6);
    } else if (g === 'bird') a.set(LENS[0] + 0.02, LENS[1] + 0.34 + 0.012 * Math.sin(this.t * 5), LENS[2]);
    else if (g === 'away') a.set(LENS[0] - 0.4, 1.25 + 0.35 * jerk(this.t * 0.45, this.seed), LENS[2] + 1.5 * jerk(this.t * 0.38, this.seed + 3) + (this.id === 'emile' ? -0.5 : 0.7));
    else a.set(LENS[0], LENS[1], LENS[2]);
    this.seen.x = damp(this.seen.x, a.x, 9, dt);
    this.seen.y = damp(this.seen.y, a.y, 9, dt);
    this.seen.z = damp(this.seen.z, a.z, 9, dt);
    return this.seen;
  }
  update(dt: number) {
    this.t += dt;
    this.k = damp(this.k, this.want, 3, dt);
    if ((this.left -= dt) <= 0) {
      this.act = 'idle';
      this.left = Infinity;
    }
    const act = this.act,
      base = EASE[act] ?? 0.3,
      k = clamp(Math.max(base * 0.8, this.k), 0, 1);
    this.ph += dt * (0.45 + 0.9 * k);
    this.br += dt * (0.24 + 0.08 * k);
    const want = (this.mood === 'calm' && OWN[this.id]) || MOODS[this.mood];
    for (const n of KEYS) this.now[n] = damp(this.now[n], want[n], 6, dt);
    for (const s of ['R', 'L'] as const) {
      const r = s === 'L' && this.id === 'father' ? undefined : REACH[act]?.[s]; // у отца в левой котелок
      this.reach[s] = damp(this.reach[s], r ? (REACH[act]!.k ?? 1) : 0, 5, dt);
      if (r) for (const i of [0, 1] as const) this.dir[s][i].set(r[i][0] * (s === 'R' ? -1 : 1), r[i][1], r[i][2]).normalize();
    }
    if (this.id === 'cat') this.cat(dt, k);
    else {
      // место покоя — поза с нынешним настроением: осанка гордого отца сдвигом не считается
      this.pose(0, 0, 0);
      this.point(this.home);
      this.pose(dt, k, 1);
    }
  }
  private pose(dt: number, k: number, live: number) {
    const { b } = this.f,
      n = this.now,
      s = this.seed,
      t = this.t,
      p = this.ph,
      act = this.act,
      a = 0.055 * k * k * live,
      kid = this.id === 'emile' ? 1 : 0.55;
    // тело
    const br = Math.sin(this.br * TAU) * (0.25 + 0.75 * k) * live,
      twist = live && k > 0.45 ? jerk(p * 0.55, s) * (k - 0.45) * 0.55 * kid : 0;
    spin(b.body, a * 0.7 * wob(p, s) + (live && act === 'look' ? 0.02 : 0), a * 0.8 * wob(p * 0.8, s + 2) + twist * 0.45, a * wob(p * 0.9, s + 5));
    spin(b.chest, -n.chest - 0.004 * br + a * 0.3 * wob(p * 1.2, s + 1), 0, -a * 0.35 * wob(p, s + 6));
    if (b.chest) b.chest.o.scale.set(1 + 0.004 * br, 1 + 0.002 * br, 1 + 0.01 * br);
    // голова: тянется к цели, глаза доводят остальное
    const nod = live && act === 'nod' ? 0.13 * Math.sin(Math.min(1, (this.nodT += dt) / 1.3) * TAU * 1.5) * Math.sin(Math.min(1, this.nodT / 1.3) * Math.PI) : 0,
      yaw = this.yaw * live,
      pitch = this.pitch * live,
      say = live && act === 'talk' ? wob(t * 1.6, s) * 0.035 : 0;
    spin(b.neck, 0.35 * pitch + 0.3 * n.nod + say * 0.5, 0.35 * yaw + twist * 0.3, a * 0.5 * wob(p * 1.1, s + 8));
    spin(b.head, 0.65 * pitch + 0.7 * n.nod + nod + say, 0.65 * yaw + twist * 0.5 + a * wob(p * 0.9, s + 9), a * 0.8 * wob(p * 1.3, s + 4) + (say ? 0.03 * wob(t, s + 3) : 0));
    if (!live) return;
    this.arms(k);
    if (!dt) return;
    this.eyes(dt, act === 'look' || (this.id === 'perrin' && act === 'retouch') ? 0.75 : this.gaze === 'lens' && this.id !== 'perrin' ? 0 : 0.55);
    this.face(dt);
  }
  /** Направление на цель в системе головы: голова поворачивается на долю share, остаток — глаза. */
  private eyes(dt: number, share: number) {
    const { b, root } = this.f,
      T = this.target(dt),
      hz = this.id === 'cat';
    // место головы и её оси в мире: кости уже поставлены, матрицы считает общий проход кадра
    m0.identity();
    let o: THREE.Object3D | null = b.head.o;
    q1.identity();
    v1.copy(this.f.face);
    for (; o && o !== root.parent; o = o.parent) {
      v1.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
      q1.premultiply(o.quaternion);
    }
    v0.copy(T).sub(v1).applyQuaternion(q1.invert());
    const y = Math.atan2(v0.x, v0.z),
      x = -Math.atan2(v0.y, Math.hypot(v0.x, v0.z));
    this.yaw = damp(this.yaw, share ? clamp((this.yaw + y) * share, -0.62, 0.62) : 0, 5, dt);
    this.pitch = damp(this.pitch, share ? clamp((this.pitch + x) * share, -0.35, 0.45) : 0, 5, dt);
    this.ey = damp(this.ey, clamp(y, -0.5, 0.5), 22, dt);
    this.ex = damp(this.ex, clamp(x, -0.32, 0.36), 22, dt);
    if (hz) return;
    spin(b.eyeL, this.ex, this.ey, 0);
    spin(b.eyeR, this.ex, this.ey, 0);
  }
  private lids(dt: number, base: number) {
    const { b } = this.f;
    if ((this.blinkAt -= dt) <= 0) {
      this.blink = 0;
      this.blinkAt = (this.act === 'still' ? 5 : 2.2) + this.rnd() * 4;
    }
    let shut = 0;
    if (this.blink >= 0) {
      this.blink += dt;
      shut = Math.sin(Math.min(1, this.blink / 0.19) * Math.PI) ** 0.7;
      if (this.blink > 0.19) this.blink = -1;
    }
    const lid = clamp(base + this.ex * 0.75, -0.25, 0.7),
      x = lid + (0.74 - lid) * shut;
    spin(b.lidL, x, 0, 0);
    spin(b.lidR, x, 0, 0);
  }
  private face(dt: number) {
    const { b } = this.f,
      n = this.now,
      t = this.t,
      talk = this.act === 'talk' ? Math.max(0, 0.35 + 0.5 * Math.sin(t * 13) * Math.sin(t * 5.3 + 1) + 0.3 * Math.sin(t * 21)) : 0,
      jaw = Math.max(n.jaw, talk * 0.55),
      sm = n.smile;
    this.lids(dt, n.lid * 0.5);
    spin(b.jaw, jaw * 0.16, 0, 0);
    for (const [s, q] of SIDES) {
      const c = n.brow + (this.act === 'talk' ? 0.25 * wob(t * 0.7, 3) : 0);
      shift(b['m' + q], s * (0.0034 * sm - 0.0014 * jaw), 0.0052 * sm - 0.002 * jaw, -0.0022 * Math.max(0, sm));
      shift(b['ck' + q], s * 0.0008 * sm, 0.003 * Math.max(0, sm), 0.0012 * Math.max(0, sm));
      shift(b['brow' + q], -s * 0.001 * Math.max(0, n.tilt), 0.0042 * c, 0);
      spin(b['brow' + q], 0, 0, s * 0.2 * n.tilt);
    }
  }
  private arms(k: number) {
    const { b } = this.f,
      t = this.t;
    for (const [s, q] of SIDES) {
      const A = b['arm' + q],
        F = b['fore' + q],
        H = b['hand' + q];
      if (!A || !F || !H) continue;
      const w = this.reach[q],
        R = this.rest[q],
        D = this.dir[q],
        fid = 0.05 * k * k * wob(this.ph * 1.3, s * 3 + 7);
      if (w < 0.003) {
        const work = this.act === 'retouch' && q === 'R' ? 1 : 0;
        spin(A, fid * 0.5 + work * 0.012 * wob(t * 0.8, 1), 0, fid * 0.6);
        spin(F, work * 0.02 * wob(t * 2.1, 2), work * 0.05 * wob(t * 1.3, 4), 0);
        spin(H, fid * 1.5 + work * 0.1 * wob(t * 3.1, 5), work * 0.08 * wob(t * 2.3, 6), 0);
        continue;
      }
      // плечо и предплечье поворачиваются из покоя к направлениям действия
      v0.copy(D[0]);
      v1.copy(D[1]);
      if (this.act === 'wave') v1.x += 0.38 * Math.sin(t * 9);
      if (this.act === 'shoo') v1.y += 0.4 * Math.sin(t * 11);
      if (this.act === 'talk') ((v1.y += 0.35 * wob(t * 1.3, s)), (v1.x += 0.25 * wob(t, s + 2)));
      v1.normalize();
      q0.setFromUnitVectors(R[0], v0);
      A.o.quaternion.copy(A.q).slerp(q1.copy(q0).multiply(A.q), w);
      q0.invert();
      v1.applyQuaternion(q0);
      q0.setFromUnitVectors(R[1], v1);
      F.o.quaternion.copy(F.q).slerp(q1.copy(q0).multiply(F.q), w);
      spin(H, this.act === 'wave' ? 0.2 * Math.cos(t * 9) : 0, 0, 0);
    }
  }
  /** Кот: уши, хвост и голова; спокойным бывает только до пояса. */
  private cat(dt: number, k: number) {
    const { b } = this.f,
      p = this.ph,
      t = this.t,
      s = this.seed,
      g = this.gaze === 'away' ? 1 : this.gaze === 'bird' ? 0.25 : 0.5 * k,
      br = Math.sin(t * TAU * 0.55);
    spin(b.body, 0, 0.05 * k * k * wob(p, s), 0.045 * k * k * wob(p * 0.8, s + 2));
    if (b.chest) b.chest.o.scale.set(1 + 0.007 * br, 1 + 0.002 * br, 1 + 0.009 * br);
    spin(b.neck, 0.1 * k * wob(p * 0.7, s), 0.35 * this.yaw + 0.3 * g * jerk(p * 0.5, s), 0);
    spin(b.head, 0.65 * this.pitch + 0.12 * k * k * wob(p, 1) + 0.1 * g * jerk(p * 0.43, 4), 0.65 * this.yaw + 0.55 * g * jerk(p * 0.5, s), 0.12 * k * jerk(p * 0.37, 8));
    // настроение: сердитый кот прижимает уши, хвост хлещет
    const cross = this.mood === 'cross' ? 1 : 0;
    for (const [q, n] of SIDES) spin(b['ear' + n], -0.5 * cross + 0.25 * Math.max(0, jerk(t * 1.7, q * 5)) * (0.3 + k), q * 0.35 * jerk(t * 0.6, q * 3 + 1), -q * 0.5 * cross);
    const amp = 0.09 + 0.3 * k + 0.3 * cross,
      sp = 2.2 + 3.4 * k + 3 * cross;
    this.tail += dt * sp;
    for (let i = 0; i < 6; i++) spin(b['tail' + i], amp * 0.35 * Math.sin(this.tail * 0.7 - i * 0.8), 0, amp * (0.25 + i * 0.2) * Math.sin(this.tail - i * 0.75));
    this.eyes(dt, this.gaze === 'bird' ? 0.8 : 0.1);
    this.lids(dt, this.now.lid * 0.5 + (this.mood === 'smile' ? 0.35 : 0));
  }
  private tail = 0;
}
const SIDES: readonly (readonly [number, 'L' | 'R'])[] = [
  [1, 'L'],
  [-1, 'R'],
];
