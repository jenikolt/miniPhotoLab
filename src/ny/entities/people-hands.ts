// Руки: позы кисти в системе плеча, стойки каждого, жесты действий. Точки ведут пружины, поэтому любое действие вытекает из предыдущего.
import * as THREE from 'three';
import { clamp, damp } from '../../core/anim';
import type { Act, PersonId } from '../types';
import type { Figure } from './people-build';
import { facing, Limb } from './people-limb';

type T3 = [number, number, number];
/** p — запястье от своего плеча, d — вдоль пальцев, n — тыльная сторона, pole — куда локоть; x везде от тела. idx, fng — сгиб указательного и остальных поверх покоя, радианы. */
export interface Hold { p: T3; d: T3; n: T3; pole: T3; idx: number; fng: number }
const H = (p: T3, d: T3, n: T3, pole: T3, idx = 0, fng = idx): Hold => ({ p, d, n, pole, idx, fng });
const HANG = H([0.05, -0.485, 0.05], [-0.05, -1, 0.18], [1, 0, 0.1], [0.35, 0, -1], 0.1, 0.15),
  BENT = H([0.02, -0.4, 0.2], [-0.15, -0.35, 0.9], [0.95, 0.3, 0], [0.5, -0.3, -1], 0.15, 0.25),
  HIP = H([0.045, -0.385, 0.05], [-0.35, -0.6, 0.7], [0.85, -0.1, 0.5], [1, 0, -0.55], 0.1, 0.3),
  BACK_R = H([-0.12, -0.4, -0.2], [-0.75, -0.6, 0.05], [0.1, 0.1, -1], [0.8, 0, -0.8], 0.4, 0.4),
  BACK_L = H([-0.12, -0.42, -0.225], [-0.75, -0.6, 0.05], [0.1, 0.1, -1], [0.8, 0, -0.8], 0.4, 0.4),
  FOLD_R = H([-0.155, -0.235, 0.205], [-0.95, 0.22, -0.12], [-0.1, 0.25, 1], [0.7, -1, 0.1], 0.15, 0.2),
  FOLD_L = H([-0.12, -0.275, 0.18], [-0.95, 0.05, 0.12], [-0.1, 0.1, 1], [0.7, -1, 0.1], 0.2, 0.3),
  // ладонь у подбородка, другая рука держит локоть
  CHIN = H([-0.095, -0.07, 0.215], [-0.3, 0.93, -0.2], [0.35, 0.2, 0.9], [0.35, -1, 0.35], 0.35, 0.95),
  PROP = H([-0.135, -0.29, 0.17], [-0.95, 0.12, 0.2], [0, 0.05, 1], [0.8, -1, 0], 0.2, 0.35),
  CLASP_R = H([-0.115, -0.4, 0.17], [-0.8, -0.45, 0.3], [0.25, 0.45, 0.85], [0.8, -0.3, -0.7], 0.35, 0.4),
  CLASP_L = H([-0.115, -0.385, 0.185], [-0.8, -0.45, 0.25], [0.25, 0.45, 0.85], [0.8, -0.3, -0.7], 0.35, 0.4),
  // одна рука поперёк держит другую у локтя
  HUG = H([-0.165, -0.255, 0.12], [-0.8, 0.1, -0.55], [-0.45, 0.2, 0.85], [0.6, -1, 0.1], 0.25, 0.35),
  POCKET = H([0.03, -0.43, -0.075], [-0.25, -0.95, -0.1], [0.6, 0, -0.8], [0.9, 0, -0.8], 0.05, 0.05),
  PENCIL = H([-0.075, -0.075, 0.245], [-0.35, 0.72, -0.55], [0.6, 0.35, 0.7], [0.4, -1, 0.35], 0.55, 0.9);
/** Стойки: правая и левая рука. Меняются сами раз в 12–20 с. */
const STAND: Record<PersonId, [Hold, Hold][]> = {
  mae: [[FOLD_R, FOLD_L], [CLASP_R, CLASP_L], [HIP, HANG], [CHIN, PROP]],
  sol: [[BACK_R, BACK_L], [CHIN, PROP], [HIP, HIP]],
  nell: [[HANG, HUG], [POCKET, POCKET], [HIP, HANG], [PENCIL, PROP]],
  guest: [[CLASP_R, CLASP_L]],
};
const LOOK: Record<PersonId, [Hold, Hold]> = { mae: [FOLD_R, FOLD_L], sol: [CHIN, PROP], nell: [PENCIL, PROP], guest: [CHIN, CLASP_L] };
const TAU = Math.PI * 2;
const wob = (t: number, s: number) => (Math.sin(t * TAU * 0.31 + s) + 0.6 * Math.sin(t * TAU * 0.53 + s * 2.3) + 0.35 * Math.sin(t * TAU * 1.07 + s * 4.1)) / 1.95;
/** Взмах жеста: быстро вниз, пауза, плавно назад. */
const beat = (t: number, per: number) => {
  const k = (((t / per) % 1) + 1) % 1;
  return k < 0.18 ? k / 0.18 : k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
};
const E = new THREE.Euler(),
  Q = new THREE.Quaternion(),
  v = new THREE.Vector3(),
  w = new THREE.Vector3();
const SIDES = [
  ['R', -1],
  ['L', 1],
] as const;
export interface Scene {
  act: Act;
  /** Время действия и время жизни, секунды. */
  t: number;
  age: number;
  sit: boolean;
  /** На что показывает, в системе покоя груди. */
  aim: THREE.Vector3;
  /** Из системы человека в систему покоя груди. */
  toChest(p: THREE.Vector3): THREE.Vector3;
  /** Из мира в систему человека. */
  toRoot(p: THREE.Vector3): THREE.Vector3;
}
class Arm {
  p = new THREE.Vector3();
  vel = new THREE.Vector3();
  d = new THREE.Vector3();
  n = new THREE.Vector3();
  pole = new THREE.Vector3();
  idx = 0;
  fng = 0;
  limb: Limb;
  /** Цель этого кадра. */
  goal = { p: new THREE.Vector3(), d: new THREE.Vector3(), n: new THREE.Vector3(), pole: new THREE.Vector3(), idx: 0, fng: 0 };
  constructor(
    readonly f: Figure,
    readonly q: 'R' | 'L',
    readonly s: number,
    readonly k: number,
  ) {
    const b = f.b;
    this.limb = new Limb(b['arm' + q], b['fore' + q], b['hand' + q], new THREE.Vector3(s, 0, -1));
  }
  put(h: Hold) {
    const g = this.goal,
      { s, k } = this,
      a = this.limb.a.at;
    g.p.set(a.x + h.p[0] * s * k, a.y + h.p[1] * k, a.z + h.p[2] * k);
    g.d.set(h.d[0] * s, h.d[1], h.d[2]);
    g.n.set(h.n[0] * s, h.n[1], h.n[2]);
    g.pole.set(h.pole[0] * s, h.pole[1], h.pole[2]);
    g.idx = h.idx;
    g.fng = h.fng;
  }
  /** Точка запястья в системе человека; направления — там же. */
  at(sc: Scene, p: T3, d: T3, n: T3, pole: T3, idx = 0, fng = idx) {
    const g = this.goal;
    sc.toChest(g.p.set(...p));
    g.d.set(...d);
    g.n.set(...n);
    g.pole.set(pole[0] * this.s, pole[1], pole[2]);
    g.idx = idx;
    g.fng = fng;
  }
}
export class Hands {
  private R: Arm;
  private L: Arm;
  /** Плечи вверх, метры. */
  private lift = 0;
  private up = new THREE.Vector3();
  private pick = 0;
  private pickAt = 9;
  constructor(
    private id: PersonId,
    private f: Figure,
    private rnd: () => number,
  ) {
    const len = f.b.foreL.at.distanceTo(f.b.armL.at) + f.b.handL.at.distanceTo(f.b.foreL.at),
      k = len / 0.52;
    this.R = new Arm(f, 'R', -1, k);
    this.L = new Arm(f, 'L', 1, k);
  }
  /** Сразу в позу, без хода. */
  snap(sc: Scene) {
    this.pick = 0;
    this.pickAt = 8 + this.rnd() * 8;
    this.plan(sc);
    for (const a of [this.R, this.L]) {
      const g = a.goal;
      a.p.copy(g.p);
      a.vel.set(0, 0, 0);
      a.d.copy(g.d).normalize();
      a.n.copy(g.n).normalize();
      a.pole.copy(g.pole).normalize();
      a.idx = g.idx;
      a.fng = g.fng;
    }
    this.lift = 0;
  }
  private pair(p: readonly [Hold, Hold]) {
    this.R.put(p[0]);
    this.L.put(p[1]);
  }
  private rest(sc: Scene) {
    if (!sc.sit) return this.pair(STAND[this.id][this.pick % STAND[this.id].length]);
    // сидя: ладони на коленях
    const y = this.f.b.hips.at.y + (this.f.sat ? 0 : this.f.drop) + 0.115,
      hat = this.id === 'guest';
    this.R.at(sc, [-0.1, y, 0.26], [0.25, -0.12, 0.95], [-0.15, 1, 0.1], [0.8, 0, -0.6], 0.2, 0.25);
    if (hat) this.L.at(sc, [0.15, y + 0.05, 0.27], [-0.35, -0.35, 0.86], [0.6, 0.8, 0.1], [0.9, 0, -0.5], 0.25, 0.3);
    else this.L.at(sc, [0.09, y, 0.27], [-0.3, -0.1, 0.95], [0.1, 1, 0.1], [0.8, 0, -0.6], 0.2, 0.25);
  }
  private plan(sc: Scene) {
    const { R, L, id } = this,
      { act, t, age } = sc,
      hat = id === 'guest';
    this.rest(sc);
    let g = R.goal;
    if (act === 'work') return this.work(sc);
    if (act === 'look') {
      if (sc.sit) R.put(CHIN);
      else this.pair(LOOK[id]);
    } else if (act === 'talk') {
      const b = beat(age + wob(age, 2) * 0.3, 1.7);
      R.put(H([0.02 + 0.05 * wob(age * 1.1, 1), -0.24 - 0.05 * b, 0.27 + 0.02 * b], [0.1, 0.12 - 0.3 * b, 0.95], [0.75, -0.45 + 0.5 * wob(age * 0.6, 4), -0.1], [0.6, -1, -0.5], 0.05, 0.12));
      if (!sc.sit) L.put(id === 'nell' ? HUG : id === 'sol' ? HIP : FOLD_L);
    } else if (act === 'argue') {
      // три фразы по кругу: ладони врозь — палец вверх — рукой к снимку
      const ph = Math.floor(age / 2.3 + (id === 'nell' ? 1 : 0)) % 3,
        b = beat(age, 0.76),
        wide = H([0.075 + 0.03 * wob(age, 3), -0.21 - 0.055 * b, 0.27], [0.35, 0.2 - 0.25 * b, 0.9], [0.25, -0.95, 0.15], [0.7, -1, -0.4], 0.05, 0.12);
      R.put(wide);
      L.put(hat ? BENT : wide);
      L.goal.p.y += 0.02;
      if (ph === 1) {
        R.put(H([0.01, -0.03 - 0.05 * b, 0.25 + 0.03 * b], [-0.05, 0.95, 0.35 + 0.3 * b], [0.2, -0.35, -0.95], [0.6, -1, 0], -0.25, 1.25));
        if (!hat) L.put(id === 'sol' ? HIP : BENT);
      } else if (ph === 2) {
        this.reach(sc, 0.8, 0.12, 0.05);
        const o = g === this.active.goal ? L : R;
        if (!(hat && o === L)) o.put(BENT);
      }
    } else if (act === 'point') {
      this.pair(sc.sit ? [BENT, BENT] : id === 'mae' ? [FOLD_R, FOLD_L] : [HIP, HIP]);
      if (hat) this.rest(sc);
      this.reach(sc, 1, -0.22, 1.25);
      // постукивает пальцем в воздухе
      const b = Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 1.1) > 0.2 ? 1 : 0);
      this.active.goal.p.addScaledVector(this.active.goal.d, 0.022 * b);
    } else if (act === 'shrug') {
      const o = H([0.1, -0.2, 0.2], [0.72, 0.18, 0.66], [0.15, -0.97, 0.2], [0.5, -1, -0.3], 0, 0.08);
      R.put(o);
      if (!hat) L.put(o);
    } else if (act === 'clap') {
      const c = Math.abs(Math.sin(age * 10.2 + id.length)),
        x = -0.135 + 0.075 * c;
      R.put(H([x, -0.17, 0.27], [-0.15 - c * 0.3, 0.72, 0.65], [1, 0.1, -0.1], [0.9, -1, -0.2], 0, 0));
      L.put(H([x, -0.185, 0.27], [-0.15 - c * 0.3, 0.6, 0.75], [1, 0.1, -0.1], [0.9, -1, -0.2], 0, 0));
    }
    // руки не каменные
    for (const a of [R, L]) {
      a.goal.p.x += 0.006 * wob(age * 0.5, a.s * 3);
      a.goal.p.y += 0.005 * wob(age * 0.4, a.s * 5 + 1);
    }
    g = R.goal;
  }
  private active: Arm = null!;
  /** Вытянуть руку к цели: берётся та, что ближе. straight — насколько выпрямлена. */
  private reach(sc: Scene, straight: number, idx: number, fng: number) {
    const { f } = this,
      mid = f.b.chest.at;
    // смена руки с запасом, чтобы не дёргалась на середине
    const x = sc.aim.x - mid.x,
      left = this.id !== 'guest' && (this.active === this.L ? x > -0.12 : x > 0.12),
      a = (this.active = left ? this.L : this.R),
      S = a.limb.a.at,
      g = a.goal;
    v.copy(sc.aim).sub(S);
    const d = v.length();
    v.normalize();
    // до снимка не дотрагивается: палец останавливается в 5 см
    g.p.copy(S).addScaledVector(v, Math.min(a.limb.len * 0.965 * (0.8 + 0.2 * straight), Math.max(0.16, d - 0.24)));
    g.d.copy(v);
    // тыльная сторона вверх и наружу
    g.n.set(a.s * 0.55, 0.85, 0);
    if (straight < 1) g.n.set(a.s * 0.6, -0.75, 0.2);
    g.pole.set(a.s * 0.5, -1, -0.35);
    g.idx = idx;
    g.fng = fng;
  }
  private work(sc: Scene) {
    const { R, L, id } = this,
      t = sc.age;
    if (id === 'sol') {
      // под лучом: в правой кружок на проволоке, левая ладонь прикрывает край; иногда обе ладони складываются в щель
      const k = clamp(1.6 * Math.sin(t * 0.36) + 0.4, 0, 1),
        x = 0.05 + 0.035 * wob(t * 1.3, 1),
        z = 0.018 * wob(t * 1.7, 2);
      R.at(sc, [x - 0.155 + 0.02 * k, 1.035 + 0.014 * wob(t * 0.9, 3), 0.43 + z], [0.5, -0.12, 0.85], [-0.35, 0.93, 0.1], [0.8, -0.8, -0.2], 0.35, 0.55);
      L.at(sc, [x + 0.2 - 0.045 * k, 1.045 + 0.016 * wob(t * 1.1, 5), 0.46 - 0.6 * z], [-0.62 - 0.3 * k, -0.1, 0.75], [0.12, 1, 0.05], [0.9, -0.7, -0.2], -0.12, -0.1);
      return;
    }
    if (id === 'mae') {
      // стойка: пишет в журнале, левая придерживает лист; закончив строку — подпирает щёку и думает
      const idle = Math.sin(t * 0.42) > 0.72;
      const line = (t * 0.22) % 1;
      R.at(sc, [-0.13 + 0.07 * line + 0.004 * Math.sin(t * 21), 1.1 + 0.002 * Math.sin(t * 17), 0.29], [0.42, -0.3, 0.86], [-0.65, 0.7, 0.2], [0.9, -0.5, -0.4], 0.45, 0.7);
      L.at(sc, [0.14, 1.082, 0.25], [-0.42, -0.12, 0.9], [0.1, 1, 0.1], [0.9, -0.4, -0.3], 0.02, 0.05);
      if (idle) R.at(sc, [-0.17, 1.13, 0.27], [0.2, 0.75, 0.6], [-0.9, 0.2, 0.3], [0.8, -1, 0], 0.45, 0.8);
      return;
    }
    if (id === 'nell') {
      // общий стол: пишет на обороте пробы, время от времени грызёт карандаш
      const think = Math.sin(t * 0.38 + 1) > 0.55,
        line = (t * 0.3) % 1;
      const P = (a: Arm, x: number, y: number, z: number): T3 => {
        sc.toRoot(v.set(x, y, z));
        return [v.x, v.y, v.z];
      };
      L.at(sc, P(L, -1.27, 0.797, 0.57), [-0.45, -0.1, 0.9], [0.1, 1, 0.1], [0.9, -0.5, -0.3], 0.02, 0.05);
      if (think) R.put(PENCIL);
      else R.at(sc, P(R, -1.5 + 0.06 * line + 0.004 * Math.sin(t * 23), 0.812 + 0.002 * Math.sin(t * 19), 0.6), [0.35, -0.3, 0.88], [-0.65, 0.7, 0.2], [0.9, -0.6, -0.3], 0.45, 0.7);
      return;
    }
    this.rest(sc);
  }
  update(dt: number, sc: Scene) {
    if ((this.pickAt -= dt) <= 0) {
      this.pickAt = 11 + this.rnd() * 9;
      this.pick = Math.floor(this.rnd() * 97);
    }
    this.plan(sc);
    this.lift = damp(this.lift, sc.act === 'shrug' ? 0.042 * clamp(sc.t < 0.9 ? 1 : 2 - sc.t, 0.25, 1) : sc.act === 'argue' ? 0.008 : 0, 9, dt);
    const om = sc.act === 'clap' ? 26 : sc.act === 'work' ? 8 : 9.5,
      ex = Math.exp(-om * dt),
      r = 1 - Math.exp(-8 * dt),
      { b } = this.f;
    for (const a of [this.R, this.L]) {
      const g = a.goal;
      // пружина без перелёта: рука трогается мягко и мягко встаёт
      v.copy(a.p).sub(g.p);
      w.copy(a.vel).addScaledVector(v, om).multiplyScalar(dt);
      a.vel.addScaledVector(w, -om).multiplyScalar(ex);
      a.p.copy(g.p).add(v.add(w).multiplyScalar(ex));
      this.clear(a);
      a.d.lerp(g.d.normalize(), r).normalize();
      a.n.lerp(g.n.normalize(), r).normalize();
      a.pole.lerp(g.pole.normalize(), r).normalize();
      a.idx = damp(a.idx, g.idx, 9, dt);
      a.fng = damp(a.fng, g.fng, 9, dt);
      a.limb.solve(a.p, a.pole, this.up.set(0, this.lift, 0));
      a.limb.orient(facing(Q, a.d, a.n), 0.5);
      const I = b['idx' + a.q],
        F = b['fng' + a.q];
      if (I) I.o.quaternion.copy(I.q).multiply(Q.setFromEuler(E.set(a.idx, 0, 0)));
      if (F) F.o.quaternion.copy(F.q).multiply(Q.setFromEuler(E.set(a.fng, 0, 0)));
    }
  }
  /** Путь кисти не проходит сквозь туловище: выталкивает из овала вокруг груди. */
  private clear(a: Arm) {
    const c = this.f.b.chest.at,
      top = a.limb.a.at.y;
    if (a.p.y > top - 0.02) return;
    const x = a.p.x / 0.185,
      z = (a.p.z - c.z) / 0.145,
      r = Math.hypot(x, z);
    if (r < 1 && r > 1e-3) {
      a.p.x += (x / r - x) * 0.185;
      a.p.z += (z / r - z) * 0.145;
    }
  }
  moving() {
    return this.R.vel.lengthSq() + this.L.vel.lengthSq() > 0.0016;
  }
}
export { SIDES };
