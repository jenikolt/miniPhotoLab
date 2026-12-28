// Жизнь человека: внимание, поворот с переступанием, посадка, дыхание, взгляд, лицо. Всё параметрическое, время — только из update(dt).
// Порядок кадра: куда смотрит → ноги и таз → грудь, шея, голова → руки (people-hands.ts) → глаза и лицо (people-face.ts).
import * as THREE from 'three';
import { clamp, damp, rng } from '../../core/anim';
import type { Spot } from '../layout';
import type { Act, PersonId } from '../types';
import type { Bone, Figure } from './people-build';
import { Face } from './people-face';
import { Hands, type Scene } from './people-hands';
import { Limb } from './people-limb';

const TAU = Math.PI * 2;
export const wob = (t: number, s: number) => (Math.sin(t * TAU * 0.31 + s) + 0.6 * Math.sin(t * TAU * 0.53 + s * 2.3) + 0.35 * Math.sin(t * TAU * 1.07 + s * 4.1)) / 1.95;
const e = new THREE.Euler(),
  q0 = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  qChest = new THREE.Quaternion(),
  qHips = new THREE.Quaternion(),
  v0 = new THREE.Vector3(),
  v1 = new THREE.Vector3(),
  pole = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
export const spin = (b: Bone | undefined, x: number, y: number, z: number) => {
  if (b) b.o.quaternion.copy(b.q).multiply(q0.setFromEuler(e.set(x, y, z, 'YXZ')));
};
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
/** Что общего у всех на сцене. */
export interface Stage {
  /** Кто сейчас говорит или показывает. */
  speaker: Life | null;
  /** Снимок, о котором речь: точка мира. null — снимка нет. */
  photo: THREE.Vector3 | null;
  all: Life[];
}
/** Сколько секунд длится действие, если не сказано. */
const SPAN: Partial<Record<Act, number>> = { nod: 1.5, shrug: 1.9, clap: 4 };
const VOICE = new Set<Act>(['talk', 'argue', 'point']);
/** На какой угол цель может уйти вбок, пока человек не переступает. */
const SECTOR: Partial<Record<Act, number>> = { point: 0.85, argue: 0.45, talk: 0.55, look: 0.5, idle: 0.95 };
interface Foot {
  limb: Limb;
  s: number;
  x: number;
  z: number;
  yaw: number;
  fx: number;
  fz: number;
  fy: number;
  k: number;
}
export class Life {
  act: Act = 'idle';
  /** Чем занят, когда ничего не велено. */
  base: Act = 'idle';
  /** Куда велено смотреть. */
  gaze: THREE.Vector3 | null = null;
  readonly face: Face;
  private hands: Hands;
  private left = Infinity;
  /** Секунд в этом действии. */
  private since = 0;
  private t: number;
  private spot: Spot | null = null;
  private yaw0 = 0;
  /** Поворот всего тела сверх места, радианы. */
  private turn = 0;
  private yaw = 0;
  private vy = 0;
  private pitch = 0;
  private vp = 0;
  private lean = 0;
  private side = 0;
  private pose = 0;
  private poseTo = 1;
  private poseAt = 6;
  private feet: Foot[] = [];
  /** Голова в мире: на неё смотрят другие. */
  readonly headAt = new THREE.Vector3();
  private target = new THREE.Vector3();
  private aimAt = new THREE.Vector3();
  private idleAt = new THREE.Vector3();
  private who: Life | 'photo' | 'free' = 'free';
  private whoFor = 0;
  private rnd: () => number;
  private seed: number;
  private sc: Scene;
  private hipP = new THREE.Vector3();
  private chestP = new THREE.Vector3();
  constructor(
    readonly id: PersonId,
    readonly f: Figure,
    private stage: Stage,
  ) {
    this.seed = id.length * 1.7 + id.charCodeAt(0);
    this.rnd = rng(id.charCodeAt(0) * 97 + id.length);
    this.t = this.seed % 7;
    this.face = new Face(id, f, this.rnd);
    this.hands = new Hands(id, f, this.rnd);
    const b = f.b;
    if (!f.sat)
      for (const [q, s] of [['L', 1], ['R', -1]] as const)
        this.feet.push({ limb: new Limb(b['thigh' + q], b['shin' + q], b['foot' + q], new THREE.Vector3(0, 0, 1)), s, x: 0, z: 0, yaw: 0, fx: 0, fz: 0, fy: 0, k: 1 });
    this.sc = {
      act: 'idle', t: 0, age: 0, sit: false, aim: new THREE.Vector3(),
      toChest: p => p.sub(this.chestP).applyQuaternion(q1.copy(qChest).invert()).add(b.chest.at),
      toRoot: p => this.toRoot(p),
    };
  }
  /** Поставить на место мгновенно. */
  place(spot: Spot, base: Act) {
    this.spot = spot;
    this.base = this.act = base;
    this.left = Infinity;
    this.gaze = null;
    this.since = this.turn = this.vy = this.vp = this.yaw = this.pitch = this.lean = this.side = 0;
    this.yaw0 = (spot.ry * Math.PI) / 180;
    this.who = 'free';
    this.whoFor = 0;
    const r = this.f.root;
    r.position.set(spot.at[0], 0, spot.at[1]);
    r.rotation.set(0, this.yaw0, 0);
    for (const f of this.feet) (this.home(f, v0), (f.x = v0.x), (f.z = v0.z), (f.yaw = this.yaw0), (f.k = 1));
    this.face.reset();
    this.fresh = true;
  }
  /** Первый кадр после перестановки: без хода рук и головы. */
  private fresh = true;
  play(a: Act, sec = SPAN[a] ?? Infinity) {
    this.act = a;
    this.left = sec;
    this.since = 0;
    this.whoFor = 0;
  }
  get speaking() {
    return VOICE.has(this.act);
  }
  private toRoot(p: THREE.Vector3) {
    return p.sub(this.f.root.position).applyQuaternion(q1.copy(this.f.root.quaternion).invert());
  }
  /** Где должна стоять стопа: точка мира под нынешним поворотом. */
  private home(f: Foot, out: THREE.Vector3) {
    const a = f.limb.h.at,
      y = this.yaw0 + this.turn;
    return out.set(a.x * 1.12, 0, a.z + (f.s > 0 ? 0.035 : -0.02)).applyAxisAngle(UP, y).add(this.f.root.position);
  }
  private photo() {
    return this.stage.photo ?? this.idleAt.set(0, 1.5, 0);
  }
  /** Выбор цели взгляда: велено → по делу → само. */
  private attend(dt: number) {
    const { stage, act, target } = this,
      other = stage.speaker && stage.speaker !== this ? stage.speaker : null;
    if (act === 'point') {
      // рука держит снимок, а лицо то к снимку, то к собеседнику
      this.aimAt.copy(this.gaze ?? this.photo());
      const k = this.since % 3.4,
        o = this.near();
      if (k > 1.5 && k < 3 && o && !(this.gaze && o.headAt.distanceTo(this.gaze) < 0.5)) return target.copy(o.headAt);
      return target.copy(this.aimAt);
    }
    if (act === 'argue') {
      this.aimAt.copy(this.gaze && !this.person(this.gaze) ? this.gaze : this.photo());
      const o = this.gaze && this.person(this.gaze) ? this.gaze : (this.near()?.headAt ?? this.gaze);
      // третья фраза — к снимку, см. people-hands.ts
      if (o && this.since % 6.9 < 5.6) return target.copy(o);
      return target.copy(this.aimAt);
    }
    if (this.gaze) return target.copy(this.gaze);
    if (act === 'look') return target.copy(this.photo());
    if (act === 'work' && this.workLook()) return target;
    if ((this.whoFor -= dt) <= 0) {
      this.whoFor = 1.8 + this.rnd() * 3.6;
      const r = this.rnd(),
        crowd = stage.all.filter(p => p !== this && p.f.root.visible && p.headAt.distanceTo(this.headAt) < 2.6);
      if (other && other.headAt.distanceTo(this.headAt) < 3.2 && r < 0.72) this.who = other;
      else if (stage.photo && r < 0.8) this.who = 'photo';
      else if (crowd.length && r < 0.92) this.who = crowd[Math.floor(this.rnd() * crowd.length)];
      else this.who = 'free';
      // блуждающая точка — впереди, на уровне глаз и чуть ниже
      this.idleAt.set((this.rnd() - 0.5) * 1.6, -0.25 + this.rnd() * 0.3, 2).applyAxisAngle(UP, this.yaw0 + this.turn).add(this.headAt);
    }
    if (this.who === 'photo') return target.copy(this.photo());
    if (this.who !== 'free') return target.copy(this.who.headAt);
    return target.copy(this.idleAt);
  }
  /** За делом смотрит на руки. false — поднял глаза. */
  private workLook() {
    const t = this.sc.age,
      { target, id } = this;
    if (id === 'sol') return (target.set(2.34 + 0.03 * wob(t * 0.5, 1), 0.86, -1.76), true);
    if (id === 'mae') return Math.sin(t * 0.42) > 0.72 ? false : (target.set(-4.24, 1.06, 1.24), true);
    if (id === 'nell') return Math.sin(t * 0.38 + 1) > 0.55 ? false : (target.set(-1.44, 0.77, 0.7), true);
    return false;
  }
  private person(p: THREE.Vector3) {
    return this.stage.all.some(o => o !== this && o.f.root.visible && o.headAt.distanceTo(p) < 0.4);
  }
  /** Собеседник: кто говорит, иначе ближайший. */
  private near(): Life | null {
    let best: Life | null = null,
      d = 4;
    for (const p of this.stage.all) {
      if (p === this || !p.f.root.visible) continue;
      const q = p.headAt.distanceTo(this.headAt) - (p.speaking ? 2.5 : 0);
      if (q < d) ((d = q), (best = p));
    }
    return best;
  }
  private last = new THREE.Vector3();
  /** Голова ушла дальше d метров с прошлого раза или работают руки: тени пора обновить. */
  stirred(d: number) {
    if (this.headAt.distanceTo(this.last) < d && !this.hands.moving()) return false;
    this.last.copy(this.headAt);
    return true;
  }
  /** За кадром идёт только счёт времени действия: вернётся в кадр уже свободным. */
  skip(dt: number) {
    if ((this.left -= dt) > 0) return;
    this.act = this.base;
    this.left = Infinity;
  }
  update(dt: number) {
    if (!this.spot) return;
    const { f, act, sc } = this,
      { b } = f,
      root = f.root,
      sit = !!this.spot.sit,
      s = this.seed;
    this.t += dt;
    this.since += dt;
    if ((this.left -= dt) <= 0) {
      this.act = this.base;
      this.left = Infinity;
      this.since = 0;
      this.whoFor = 0;
    }
    const t = this.t,
      fresh = this.fresh;
    if (fresh) this.poseHead();
    this.attend(dt);
    // цель взгляда в системе человека
    v0.copy(this.target).sub(this.headAt).applyQuaternion(q1.copy(root.quaternion).invert());
    const flat = Math.hypot(v0.x, v0.z),
      ty = flat < 0.08 ? 0 : Math.atan2(v0.x, v0.z),
      tp = -Math.atan2(v0.y, Math.max(flat, 0.15));
    // всё тело: доворачивается, когда шее уже неудобно
    if (!sit && act !== 'work') {
      const abs = wrap(ty + this.turn),
        lim = SECTOR[act] ?? 0.7,
        home = this.gaze || VOICE.has(act) || act === 'look' ? this.turn : 0,
        near = Math.abs(abs - home) <= lim;
      let want = near ? home : clamp(abs - Math.sign(abs - home) * lim, -1.7, 1.7);
      // спиной к зрителю не встаёт: лица спорящих должны быть видны
      const back = Math.max(1.75, Math.abs(wrap(this.yaw0))),
        face = wrap(this.yaw0 + want);
      if (Math.abs(face) > back) want += Math.sign(face) * back - face;
      const to = fresh ? want : damp(this.turn, want, 2.6, dt);
      this.turn += clamp(to - this.turn, fresh ? -9 : -1.9 * dt, fresh ? 9 : 1.9 * dt);
      root.rotation.y = this.yaw0 + this.turn;
    }
    // голова с грудью: пружина с лёгким разгоном
    const yy = clamp(ty, -1.35, 1.35),
      pp = clamp(tp, -0.5, 0.95);
    if (fresh) ((this.yaw = yy), (this.pitch = pp));
    else {
      const w = 6.5;
      this.vy += (w * w * (yy - this.yaw) - 2 * w * this.vy) * Math.min(dt, 0.05);
      this.vp += (w * w * (pp - this.pitch) - 2 * w * this.vp) * Math.min(dt, 0.05);
      this.yaw += this.vy * Math.min(dt, 0.05);
      this.pitch += this.vp * Math.min(dt, 0.05);
    }
    const lean = act === 'work' ? (this.id === 'sol' ? 0.16 : this.id === 'nell' ? 0.13 : 0.06) : act === 'look' ? 0.09 : act === 'point' ? 0.05 : act === 'argue' ? 0.07 + 0.035 * wob(t * 0.8, 2) : act === 'clap' ? -0.02 : 0;
    this.lean = fresh ? lean : damp(this.lean, lean, 4, dt);
    // стойка: вес с ноги на ногу
    if ((this.poseAt -= dt) <= 0) {
      this.poseAt = 7 + this.rnd() * 8;
      this.poseTo = this.poseTo > 0 ? -0.6 - this.rnd() * 0.4 : 0.6 + this.rnd() * 0.4;
    }
    this.pose = damp(this.pose, act === 'work' && this.id === 'sol' ? 0.25 * this.poseTo : this.poseTo, 1.6, dt);
    this.lower(dt, sit, fresh);
    const br = Math.sin(t * TAU * 0.25 + s),
      amp = VOICE.has(act) ? 1.6 : 1,
      cy = clamp(this.yaw * 0.24, -0.34, 0.34),
      say = this.speaking ? 1 : 0;
    this.side = damp(this.side, act === 'shrug' ? 0.13 : 0, 6, dt);
    if (b.body) spin(b.body, this.lean + 0.008 * amp * wob(t * 0.5, s), cy * 0.4 + 0.012 * amp * wob(t * 0.4, s + 2), -0.045 * this.pose * (sit ? 0.3 : 1) + 0.008 * amp * wob(t * 0.45, s + 5));
    spin(b.chest, -this.face.now.chest - 0.006 * br + this.lean * 0.3, cy * 0.6, -0.02 * this.pose + 0.012 * say * wob(t * 1.2, s));
    b.chest.o.scale.set(1 + 0.003 * br, 1 + 0.002 * br, 1 + 0.009 * br);
    const nod = act === 'nod' ? 0.17 * Math.sin(Math.min(1, this.since / 1.4) * TAU * 1.5) * Math.sin(Math.min(1, this.since / 1.4) * Math.PI) : 0,
      no = act === 'argue' ? 0.055 * Math.sin(this.since * 6.5) * clamp(Math.sin(this.since * 0.9) * 3, 0, 1) : 0,
      ny = clamp(this.yaw * 0.86 - cy, -1.05, 1.05) + no,
      np = clamp(this.pitch * (act === 'work' && this.id !== 'sol' ? 0.62 : 0.82) - this.lean * 1.3, -0.45, 0.62) + 0.7 * this.face.now.nod;
    spin(b.neck, 0.4 * np + 0.02 * say * wob(t * 1.6, s), 0.38 * ny, -0.35 * this.side + 0.012 * wob(t * 0.5, s + 8));
    spin(b.head, 0.6 * np + nod + 0.035 * say * wob(t * 1.7, s + 1), 0.62 * ny, -0.65 * this.side + 0.02 * wob(t * 0.42, s + 4) + this.face.now.tip * 0.09 + 0.035 * say * wob(t * 0.9, s + 3));
    // руки — в системе покоя груди
    this.chain(b.chest, this.chestP, qChest);
    sc.act = act;
    sc.t = this.since;
    sc.age += dt;
    sc.sit = sit;
    if (act === 'point' || act === 'argue') sc.toChest(this.toRoot(sc.aim.copy(this.aimAt)));
    if (b.tool) b.tool.o.scale.setScalar(act === 'work' ? 1 : 0.0001);
    if (fresh) this.hands.snap(sc);
    this.hands.update(dt, sc);
    this.poseHead();
    this.face.update(dt, this.target, this.speaking ? (act === 'point' && this.since > 4 ? 0 : 1) : 0, act);
    this.fresh = false;
  }
  /** Место и поворот кости в системе человека. */
  private chain(b: Bone, p: THREE.Vector3, q: THREE.Quaternion) {
    p.set(0, 0, 0);
    q.identity();
    for (let o: THREE.Object3D | null = b.o; o && o !== this.f.root; o = o.parent) {
      p.applyQuaternion(o.quaternion).add(o.position);
      q.premultiply(o.quaternion);
    }
  }
  private poseHead() {
    const { b, root, face } = this.f;
    this.chain(b.head, v0, q1);
    this.headAt.copy(face).applyQuaternion(q1).add(v0).applyQuaternion(root.quaternion).add(root.position);
  }
  /** Таз и ноги. Стопы стоят в мире и переступают, когда тело ушло. */
  private lower(dt: number, sit: boolean, fresh: boolean) {
    const { f, t, seed: s } = this,
      { b, root } = f,
      H = b.hips;
    if (!H) return;
    if (!this.feet.length) {
      spin(H, 0, 0, 0.006 * wob(t * 0.3, s));
      return;
    }
    const seat = this.spot!.sit ?? 0,
      step = this.feet.find(q => q.k < 1);
    f.drop = sit ? seat + 0.085 - H.at.y : -0.004 - 0.002 * Math.abs(this.pose);
    const bob = step ? -0.012 * Math.sin(step.k * Math.PI) : 0;
    H.o.position.set(H.p.x + (sit ? 0 : 0.026 * this.pose + 0.004 * wob(t * 0.35, s)), H.p.y + f.drop + bob, H.p.z + (sit ? -0.05 : 0));
    spin(H, sit ? -0.06 : 0, sit ? 0 : 0.05 * this.pose, sit ? 0 : 0.05 * this.pose);
    this.hipP.copy(H.o.position);
    qHips.copy(H.o.quaternion).multiply(q0.copy(H.q).invert());
    for (const q of this.feet) {
      const A = q.limb.h.at;
      let yaw = 0,
        up = 0;
      if (sit) {
        // высокий табурет: стопы на перекладине
        const high = seat > 0.55;
        v0.set(A.x * (high ? 0.7 : 1.05), high ? 0.27 : A.y, high ? 0.3 : 0.34 + (q.s > 0 ? 0.05 : -0.07));
      } else {
        this.home(q, v1);
        const y1 = this.yaw0 + this.turn,
          off = Math.hypot(v1.x - q.x, v1.z - q.z);
        if (fresh) ((q.x = v1.x), (q.z = v1.z), (q.yaw = y1), (q.k = 1));
        else if (q.k >= 1 && (!step || step === q) && (Math.abs(wrap(y1 - q.yaw)) > 0.26 || off > 0.06)) ((q.k = 0), (q.fx = q.x), (q.fz = q.z), (q.fy = q.yaw));
        let k = 1;
        if (q.k < 1) {
          q.k = Math.min(1, q.k + dt / 0.34);
          k = q.k * q.k * (3 - 2 * q.k);
          q.x = q.fx + (v1.x - q.fx) * k;
          q.z = q.fz + (v1.z - q.fz) * k;
          q.yaw = q.fy + wrap(y1 - q.fy) * k;
          up = 0.045 * Math.sin(q.k * Math.PI);
        }
        v0.set(q.x, A.y + up, q.z);
        this.toRoot(v0);
        v0.y = A.y + up;
        yaw = wrap(q.yaw - root.rotation.y) + q.s * 0.06;
      }
      // в систему покоя таза
      v0.sub(this.hipP).applyQuaternion(q1.copy(qHips).invert()).add(H.at);
      pole.set(q.s * (sit ? 0.12 : 0.1), sit ? 0.3 : 0, 1);
      q.limb.solve(v0, pole);
      q0.setFromEuler(e.set(up * 5 + (sit && seat > 0.55 ? 0.25 : 0), yaw, 0, 'YXZ')).premultiply(q1.copy(qHips).invert());
      q.limb.orient(q0, 0);
    }
  }
}
