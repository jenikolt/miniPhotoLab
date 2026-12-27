import * as THREE from 'three';
import type { Ctx, PoseId, Rig as IRig } from './types';
import { POSES, type Pose, type V3 } from './layout';
import { FOV, type Stage } from './stage';
import { clamp, damp } from './anim';
/** Общий вид: можно подъехать близко и двигать. */
const HALL = new Set<PoseId>(['home', 'title']);
const T2 = 2 * Math.tan((FOV * Math.PI) / 360);
/** Камера макета: вращается вокруг точки позы, приближается, сдвигается. Сама не движется, пока игрок работает. */
export class Rig implements IRig {
  pose: PoseId = 'title';
  /** Игрок покрутил камеру сам: при смене размера экрана вид не сбрасывается. */
  manual = false;
  private cur = { t: new THREE.Vector3(), az: 0, el: 0, d: 40 };
  private goal = { t: new THREE.Vector3(), az: 0, el: 0, d: 30 };
  private base = 30;
  private speed = 3.2;
  private jolt = 0;
  private time = 0;
  private waiters: (() => void)[] = [];
  constructor(
    private ctx: Ctx,
    private stage: Stage,
  ) {
    this.place('title');
  }
  private gap() {
    const { cur: c, goal: g } = this;
    return Math.abs(g.d - c.d) / this.base + Math.abs(g.az - c.az) + Math.abs(g.el - c.el) + c.t.distanceTo(g.t) / this.base;
  }
  get moving() {
    return this.gap() > 0.02;
  }
  get turning() {
    return this.gap() > 0.0006 || this.jolt > 0.01;
  }
  private get tall() {
    // решает экран, а не свободная часть: иначе высота панели меняла бы ракурс
    return innerWidth < innerHeight;
  }
  private center(p: PoseId): V3 {
    const v: Pose = POSES[p];
    return (this.tall && v.tall?.t) || v.t;
  }
  /** Расстояние, с которого поза целиком входит в свободную часть экрана. */
  private fit(p: PoseId) {
    const v: Pose = POSES[p],
      f = this.stage.free,
      tall = this.tall ? v.tall : undefined,
      w = tall?.w ?? (this.tall && v.pw ? v.pw : v.w),
      h = tall?.h ?? v.h;
    return Math.max((w * innerHeight) / (T2 * f.w), (h * innerHeight) / (T2 * f.h));
  }
  private aim(p: PoseId) {
    const v: Pose = POSES[p];
    this.goal.t.set(...this.center(p));
    this.goal.az = v.az;
    this.goal.el = v.el;
    this.goal.d = this.base = this.fit(p);
    this.manual = false;
  }
  place(p: PoseId) {
    this.pose = p;
    this.aim(p);
    Object.assign(this.cur, { az: this.goal.az, el: this.goal.el, d: this.goal.d });
    this.cur.t.copy(this.goal.t);
    this.release();
    this.sync();
  }
  private release() {
    const w = this.waiters;
    this.waiters = [];
    w.forEach(f => f());
  }
  async go(p: PoseId, o: { instant?: boolean } = {}) {
    const from = this.pose;
    this.release();
    if (o.instant) this.place(p);
    else {
      this.pose = p;
      this.aim(p);
      this.speed = 3.2;
      if (p !== from) this.ctx.events.emit('pose', { from, to: p });
      return new Promise<void>(ok => this.waiters.push(ok));
    }
    if (p !== from) this.ctx.events.emit('pose', { from, to: p });
  }
  /** Экран или панель изменились. */
  reframe() {
    this.stage.frame();
    const d = this.fit(this.pose);
    this.goal.d *= d / this.base;
    this.base = d;
  }
  orbit(dx: number, dy: number) {
    const v = POSES[this.pose];
    this.manual = true;
    this.speed = 14;
    this.goal.az = clamp(this.goal.az - dx * 0.005, v.az - v.lim[0], v.az + v.lim[0]);
    this.goal.el = clamp(this.goal.el + dy * 0.004, Math.max(Math.min(0.04, v.el), v.el - v.lim[1]), Math.min(1.45, v.el + v.lim[1]));
  }
  zoom(k: number) {
    this.manual = true;
    this.speed = 12;
    const hall = HALL.has(this.pose);
    this.goal.d = clamp(this.goal.d * k, this.base * (hall ? 0.16 : 0.4), this.base * (hall ? 1.12 : 1.8));
  }
  pan(dx: number, dy: number) {
    this.manual = true;
    this.speed = 14;
    const s = (this.cur.d * T2) / innerHeight,
      c = Math.cos(this.cur.az),
      n = Math.sin(this.cur.az),
      at = this.center(this.pose),
      v = POSES[this.pose],
      rx = v.w * 0.42,
      rz = Math.min(3, v.w * 0.32),
      g = this.goal.t;
    g.x = clamp(g.x - dx * s * c - dy * s * n, at[0] - rx, at[0] + rx);
    g.z = clamp(g.z + dx * s * n - dy * s * c, at[2] - rz, at[2] + rz);
  }
  shake(k: number) {
    this.jolt = Math.max(this.jolt, Math.min(1, k));
  }
  update(dt: number) {
    this.time += dt;
    const { cur: c, goal: g } = this,
      s = this.speed;
    c.t.lerp(g.t, 1 - Math.exp(-s * dt));
    c.az = damp(c.az, g.az, s, dt);
    c.el = damp(c.el, g.el, s, dt);
    c.d = damp(c.d, g.d, s, dt);
    this.jolt *= Math.exp(-dt * 5);
    if (this.waiters.length && !this.moving) this.release();
    this.sync();
  }
  private at = new THREE.Vector3();
  private sync() {
    const { az, el, d } = this.cur,
      cam = this.stage.camera,
      e = Math.cos(el),
      j = this.jolt * d * 0.002,
      t = this.at.copy(this.cur.t);
    cam.position.set(t.x + Math.sin(az) * e * d, t.y + Math.sin(el) * d, t.z + Math.cos(az) * e * d);
    t.x += Math.sin(this.time * 61) * j;
    t.y += Math.sin(this.time * 47) * j;
    cam.lookAt(t);
    const near = Math.max(0.02, d * 0.12),
      far = d + 60;
    if (Math.abs(cam.near - near) > near * 0.05 || Math.abs(cam.far - far) > far * 0.05) {
      cam.near = near;
      cam.far = far;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }
}
