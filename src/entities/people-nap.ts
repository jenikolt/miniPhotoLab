// Спящий кот: пока клиентов нет — на их стуле, при клиентах — в лежанке. Дышит, поводит ухом и кончиком хвоста; если тронуть — приоткроет глаз.
import * as THREE from 'three';
import { clamp, rng } from '../core/anim';
import { SEATS } from '../core/layout';
import { tapBox } from '../core/taps';
import type { Ctx, People } from '../core/types';
import { figure } from './people-build';
import { spin } from './people-life';

type Place = NonNullable<People['nap']['at']>;
const rad = Math.PI / 180;
/** Сиденье стула — .46. Подушка лежанки у бортов поднимается до .075, кот вдавлен в неё. */
const SPOT: Record<Place, { at: [number, number, number]; ry: number }> = {
  chair: { at: [SEATS.cat.at[0] + 0.02, 0.459, SEATS.cat.at[1]], ry: 12 },
  bed: { at: [-3.42, 0.06, 1.36], ry: -12 },
};
/** Всплеск 0→1→0 за время len. */
const hump = (t: number, len: number) => (t < 0 || t > len ? 0 : Math.sin((t / len) * Math.PI));
const ease = (a: number, b: number, t: number) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
export class Nap {
  at: Place | null = null;
  readonly body: THREE.Object3D;
  private f;
  private rnd = rng(1896);
  private t = 0;
  /** Время с начала движения ухом, хвостом и с последнего касания. */
  private ear = 99;
  private tail = 99;
  private woke = 99;
  private earAt = 3;
  private tailAt = 6;
  private side: 'L' | 'R' = 'L';
  constructor(private ctx: Ctx) {
    this.f = figure(ctx, 'cat_nap');
    this.f.root.visible = false;
    this.body = tapBox(this.f.root, [0.38, 0.17, 0.32], [0, 0.08, 0]);
    ctx.live.add(this.f.root);
  }
  place(at: Place | null) {
    if (at === this.at) return;
    this.at = at;
    const r = this.f.root;
    r.visible = !!at;
    if (at) {
      r.position.set(...SPOT[at].at);
      r.rotation.y = SPOT[at].ry * rad;
      this.woke = 99;
    }
    this.ctx.shadowsDirty();
  }
  /** Тронули: поднимет ухо, приоткроет глаз и уляжется снова. */
  stir() {
    if (this.woke > 0.5) this.woke = 0;
  }
  update(dt: number) {
    if (!this.at) return;
    const { b } = this.f;
    this.t += dt;
    this.ear += dt;
    this.tail += dt;
    this.woke += dt;
    if ((this.earAt -= dt) < 0) {
      this.ear = 0;
      this.earAt = 5 + this.rnd() * 9;
      this.side = this.rnd() < 0.5 ? 'L' : 'R';
    }
    if ((this.tailAt -= dt) < 0) {
      this.tail = 0;
      this.tailAt = 7 + this.rnd() * 10;
    }
    const br = Math.sin(this.t * Math.PI * 2 * 0.36),
      w = this.woke,
      up = ease(0, 0.18, w) * (1 - ease(1.9, 3, w)),
      eye = ease(0.25, 0.6, w) * (1 - ease(1.5, 2.6, w));
    b.chest?.o.scale.set(1 + 0.012 * br, 1 + 0.03 * br, 1 + 0.014 * br);
    spin(b.head, -0.07 * up, 0.05 * up, 0);
    // ухо дёргается дважды, как от мухи
    const flick = hump(this.ear, 0.16) + 0.7 * hump(this.ear - 0.24, 0.16);
    spin(b.earL, 0.16 * up, (this.side === 'L' ? 0.5 * flick : 0) - 0.3 * up, this.side === 'L' ? -0.22 * flick : 0);
    spin(b.earR, 0.16 * up, (this.side === 'R' ? -0.5 * flick : 0) + 0.45 * up, this.side === 'R' ? 0.22 * flick : 0);
    // к зрителю ближе левый глаз: он и открывается, правый — чуть
    spin(b.lidL, -0.62 * eye, 0, 0);
    spin(b.lidR, -0.3 * eye, 0, 0);
    const tip = hump(this.tail, 0.7) + 0.5 * hump(this.tail - 0.8, 0.5) + 0.6 * hump(w - 0.3, 0.8);
    spin(b.tail4, 0, 0.16 * tip, 0);
    spin(b.tail5, 0, 0.42 * tip, 0);
  }
}
