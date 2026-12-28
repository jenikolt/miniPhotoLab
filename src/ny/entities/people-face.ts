// Лицо: настроение, моргание, глаза, речь. Кости бровей, щёк, углов рта и челюсти; спокойное лицо у каждого своё.
import * as THREE from 'three';
import { clamp, damp } from '../../core/anim';
import type { Act, Mood, PersonId } from '../types';
import type { Bone, Figure } from './people-build';

/** brow — высота бровей, tilt > 0 — сведены, lid > 0 — прикрыто, nod > 0 — голова вниз, one — левая бровь выше правой, skew — улыбка на одну сторону, tip — голова набок. */
interface Look { brow: number; tilt: number; smile: number; jaw: number; lid: number; nod: number; chest: number; one: number; skew: number; tip: number }
const M = (brow: number, tilt: number, smile: number, jaw: number, lid: number, nod = 0, chest = 0, one = 0, skew = 0, tip = 0): Look => ({ brow, tilt, smile, jaw, lid, nod, chest, one, skew, tip });
const MOODS: Record<Mood, Look> = {
  calm: M(0, 0, 0, 0, 0),
  smile: M(0.2, -0.1, 0.85, 0, 0.12),
  laugh: M(0.55, -0.15, 1.2, 0.5, 0.4, -0.08),
  sad: M(0.35, -0.95, -0.6, 0, 0.18, 0.09, -0.03),
  surprised: M(1.15, -0.1, -0.05, 0.55, -0.3, -0.04),
  cross: M(-0.85, 0.95, -0.6, 0, 0.14, 0.04),
  proud: M(0.45, 0, 0.4, 0, 0.16, -0.07, 0.04),
};
const OWN: Record<PersonId, Look> = {
  // ирония: одна бровь вверх, полуулыбка в одну сторону, веки тяжелее
  mae: M(0.1, 0, 0.3, 0, 0.2, -0.02, 0, 0.75, 0.55, 0.6),
  sol: M(-0.1, 0.25, 0.05, 0, 0.12, 0.03, -0.02, 0, -0.15),
  nell: M(0.25, -0.1, 0.22, 0, -0.05, 0, 0.01, 0, 0.1, -0.5),
  guest: M(0.2, -0.35, 0.18, 0, 0.12, 0.02, 0),
};
/** Сколько своего остаётся в любом настроении. */
const KEEP = 0.45;
const KEYS = Object.keys(MOODS.calm) as (keyof Look)[];
const e = new THREE.Euler(),
  q0 = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  v0 = new THREE.Vector3(),
  v1 = new THREE.Vector3();
const spin = (b: Bone | undefined, x: number, y: number, z: number) => {
  if (b) b.o.quaternion.copy(b.q).multiply(q0.setFromEuler(e.set(x, y, z, 'YXZ')));
};
const shift = (b: Bone | undefined, x: number, y: number, z: number) => {
  if (b) b.o.position.set(b.p.x + x, b.p.y + y, b.p.z + z);
};
const SIDES = [
  [1, 'L'],
  [-1, 'R'],
] as const;
export class Face {
  mood: Mood = 'calm';
  now: Look = { ...MOODS.calm };
  private t = 0;
  private ex = 0;
  private ey = 0;
  private dart = 0;
  private dx = 0;
  private dy = 0;
  private blinkAt = 1.5;
  private blink = -1;
  private talk = 0;
  constructor(
    private id: PersonId,
    private f: Figure,
    private rnd: () => number,
  ) {
    this.t = id.charCodeAt(0) % 9;
    this.reset();
  }
  reset() {
    this.mood = 'calm';
    Object.assign(this.now, OWN[this.id]);
    this.talk = this.ex = this.ey = 0;
  }
  update(dt: number, target: THREE.Vector3, say: number, act: Act) {
    const { b } = this.f,
      n = this.now,
      own = OWN[this.id],
      m = MOODS[this.mood],
      t = (this.t += dt);
    for (const k of KEYS) n[k] = damp(n[k], this.mood === 'calm' ? own[k] : m[k] + own[k] * KEEP + (act === 'argue' && k === 'tilt' ? 0.2 : 0), 6, dt);
    this.eyes(dt, target);
    // речь: слоги с паузами между фразами
    this.talk = damp(this.talk, say * (Math.sin(t * 1.9) + 0.6 * Math.sin(t * 3.1 + 1) > -0.9 ? 1 : 0.05), 14, dt);
    const syl = Math.max(0, 0.42 + 0.5 * Math.sin(t * 13) * Math.sin(t * 5.3 + 1) + 0.3 * Math.sin(t * 21)) * this.talk,
      jaw = Math.max(n.jaw, syl * 0.75),
      round = 0.35 * syl * Math.sin(t * 7.3);
    spin(b.jaw, jaw * 0.17, 0, 0);
    const act2 = act === 'shrug' ? 0.8 : 0;
    for (const [s, q] of SIDES) {
      const sm = n.smile + s * n.skew * 0.55 - round,
        br = n.brow + act2 + (s > 0 ? n.one : -0.35 * n.one) + this.talk * 0.35 * Math.sin(t * 1.7 + 3);
      shift(b['m' + q], s * (0.0034 * sm - 0.0014 * jaw), 0.0052 * (n.smile + s * n.skew * 0.55) - 0.002 * jaw - (act2 ? 0.0022 : 0), -0.0022 * Math.max(0, sm));
      shift(b['ck' + q], s * 0.0008 * sm, 0.0032 * Math.max(0, sm), 0.0012 * Math.max(0, sm));
      shift(b['brow' + q], -s * 0.001 * Math.max(0, n.tilt), 0.0046 * br, 0);
      spin(b['brow' + q], 0, 0, s * 0.2 * n.tilt);
    }
    this.lids(dt, n.lid * 0.5);
  }
  private eyes(dt: number, T: THREE.Vector3) {
    const { b, root, face } = this.f;
    q1.identity();
    v1.copy(face);
    for (let o: THREE.Object3D | null = b.head.o; o && o !== root.parent; o = o.parent) {
      v1.applyQuaternion(o.quaternion).add(o.position);
      q1.premultiply(o.quaternion);
    }
    v0.copy(T).sub(v1).applyQuaternion(q1.invert());
    // мелкие скачки взгляда: по лицу собеседника, по снимку
    if ((this.dart -= dt) <= 0) {
      this.dart = 0.5 + this.rnd() * 1.6;
      this.dx = (this.rnd() - 0.5) * 0.09;
      this.dy = (this.rnd() - 0.5) * 0.06;
    }
    const y = Math.atan2(v0.x, v0.z) + this.dx,
      x = -Math.atan2(v0.y, Math.hypot(v0.x, v0.z)) + this.dy;
    this.ey = damp(this.ey, clamp(y, -0.52, 0.52), 24, dt);
    this.ex = damp(this.ex, clamp(x, -0.32, 0.4), 24, dt);
    spin(b.eyeL, this.ex, this.ey, 0);
    spin(b.eyeR, this.ex, this.ey, 0);
  }
  private lids(dt: number, base: number) {
    const { b } = this.f;
    if ((this.blinkAt -= dt) <= 0) {
      this.blink = 0;
      this.blinkAt = 1.8 + this.rnd() * 4;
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
}
