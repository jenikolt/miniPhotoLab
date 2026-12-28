// Рука и нога из двух костей: по точке кисти (стопы) и направлению локтя (колена) находит повороты. Без выделения памяти.
import * as THREE from 'three';
import type { Bone } from './people-build';

const V = () => new THREE.Vector3(),
  X = V(), Y = V(), Z = V(), dir = V(), perp = V(), elbow = V(),
  M = new THREE.Matrix4(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qt = new THREE.Quaternion();
/** Поворот по двум осям: x — вдоль кости, y — ось сгиба. */
const basis = (out: THREE.Quaternion, u: THREE.Vector3, h: THREE.Vector3) => {
  X.copy(u).normalize();
  Y.copy(h).addScaledVector(X, -h.dot(X)).normalize();
  Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
};
/** Поворот кисти: z — вдоль пальцев, y — тыльная сторона. */
export const facing = (out: THREE.Quaternion, d: THREE.Vector3, n: THREE.Vector3) => {
  Z.copy(d).normalize();
  Y.copy(n).addScaledVector(Z, -n.dot(Z)).normalize();
  X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
};
export class Limb {
  private inv1 = new THREE.Quaternion();
  private inv2 = new THREE.Quaternion();
  private l1: number;
  private l2: number;
  private f0 = V();
  /** Полный поворот второй кости в системе родителя. */
  readonly q2 = new THREE.Quaternion();
  readonly len: number;
  /** a, f, h — корень, сгиб, конец; родитель a в покое не повёрнут. pole — куда смотрит сгиб, если в покое кость прямая. */
  constructor(
    readonly a: Bone,
    readonly f: Bone,
    readonly h: Bone,
    pole: THREE.Vector3,
  ) {
    const u = f.at.clone().sub(a.at),
      w = h.at.clone().sub(f.at),
      d = h.at.clone().sub(a.at).normalize(),
      p = u.clone().addScaledVector(d, -u.dot(d));
    if (p.length() < 0.03) p.copy(pole).addScaledVector(d, -pole.dot(d));
    const hinge = V().crossVectors(p, d).normalize();
    this.l1 = u.length();
    this.l2 = w.length();
    this.len = this.l1 + this.l2;
    this.f0.copy(w).normalize();
    basis(this.inv1, u, hinge).invert();
    basis(this.inv2, w, hinge).invert();
  }
  /** T и pole — в системе покоя родителя, lift — сдвиг корня (пожать плечами). */
  solve(T: THREE.Vector3, pole: THREE.Vector3, lift?: THREE.Vector3) {
    const { a, f } = this;
    X.copy(a.at);
    a.o.position.copy(a.p);
    if (lift) (X.add(lift), a.o.position.add(lift));
    dir.copy(T).sub(X);
    const d = Math.min(Math.max(dir.length(), 0.08), this.len * 0.9985);
    dir.normalize();
    perp.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const c = (this.l1 * this.l1 + d * d - this.l2 * this.l2) / (2 * d),
      s = Math.sqrt(Math.max(1e-6, this.l1 * this.l1 - c * c));
    elbow.copy(dir).multiplyScalar(c).addScaledVector(perp, s);
    const hinge = perp.cross(dir);
    dir.multiplyScalar(d).sub(elbow);
    basis(qa, elbow, hinge).multiply(this.inv1);
    basis(this.q2, dir, hinge).multiply(this.inv2);
    a.o.quaternion.copy(qa).multiply(a.q);
    f.o.quaternion.copy(qa.invert()).multiply(this.q2).multiply(f.q);
  }
  /** Повернуть конец (Q — в системе родителя). Половину кручения вдоль берёт предплечье: запястье не перекручено. */
  orient(Q: THREE.Quaternion, share: number) {
    const { f, h } = this;
    qa.copy(this.q2).invert();
    if (share) {
      qt.copy(qa).multiply(Q).multiply(qb.copy(h.q).invert());
      const t = qt.x * this.f0.x + qt.y * this.f0.y + qt.z * this.f0.z;
      let ang = 2 * Math.atan2(t, qt.w);
      if (ang > Math.PI) ang -= 2 * Math.PI;
      if (ang < -Math.PI) ang += 2 * Math.PI;
      qt.setFromAxisAngle(this.f0, ang * share);
      f.o.quaternion.multiply(qt);
      this.q2.multiply(qt);
      qa.copy(this.q2).invert();
    }
    h.o.quaternion.copy(qa).multiply(Q);
  }
}
