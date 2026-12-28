// Простая замена модели: те же кости и рост, тело из шаров и цилиндров. Нужна, пока набор ny-people не загрузился.
import * as THREE from 'three';
import type { Ctx, MatName, PersonId } from '../types';

interface Spec {
  /** Высота глаз над полом (гость вылеплен сидя). */
  eye: number;
  k: number;
  skin: MatName;
  hair: MatName;
  top: MatName;
  low: MatName;
  skirt?: boolean;
  sit?: number;
}
const S: Record<PersonId, Spec> = {
  mae: { eye: 1.555, k: 1, skin: 'skinBrown', hair: 'hairBlack', top: 'knitGreen', low: 'woolNavy', skirt: true },
  sol: { eye: 1.58, k: 1.06, skin: 'skinOlive', hair: 'hairGrey', top: 'shirtBlue', low: 'woolGrey' },
  nell: { eye: 1.5, k: 0.97, skin: 'skinPale', hair: 'hairRed', top: 'knitMustard', low: 'denim' },
  guest: { eye: 1.235, k: 1.03, skin: 'skin', hair: 'hairBrown', top: 'woolBlack', low: 'woolGrey', sit: 0.46 },
};
export function rough(ctx: Ctx, id: PersonId): THREE.Group {
  const g = new THREE.Group(),
    s = S[id],
    k = s.k,
    e = s.eye,
    V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const node = (n: string, x: number, y: number, z: number, up: THREE.Object3D = g) => {
    const o = new THREE.Object3D();
    o.name = n;
    o.position.set(x, y, z);
    up.add(o);
    return o;
  };
  const ball = (up: THREE.Object3D, m: MatName, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).scale(rx, ry, rz), ctx.mats.get(m));
    o.position.set(x, y, z);
    up.add(o);
  };
  const rod = (up: THREE.Object3D, m: MatName, a: number[], b: number[], ra: number, rb: number) => {
    const A = V(a),
      d = V(b).sub(A),
      o = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, d.length(), 16, 8), ctx.mats.get(m));
    o.position.copy(A).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    up.add(o);
  };
  const sh = e - 0.235 * k,
    hip = s.sit ? s.sit + 0.1 : e * 0.565,
    waist = hip + 0.13;
  node('hips', 0, hip, -0.01);
  node('body', 0, waist, 0);
  node('chest', 0, (waist + sh) / 2 + 0.03, 0);
  node('neck', 0, sh + 0.055, -0.02);
  const T = node('m_torso', 0, 0, 0),
    h = node('head', 0, e - 0.045 * k, 0);
  rod(T, s.top, [0, hip - 0.03, 0], [0, sh, 0], 0.135 * k, 0.135 * k);
  ball(T, s.top, 0, sh - 0.01, 0, 0.17 * k, 0.06 * k, 0.09 * k);
  if (s.sit) {
    rod(g, s.low, [0, hip, 0], [0, hip - 0.02, 0.38], 0.15, 0.13);
    rod(g, s.low, [0, 0, 0.42], [0, hip, 0.38], 0.13, 0.12);
  } else {
    const L = node(s.skirt ? 'm_skirt' : 'm_legs', 0, 0, 0),
      knee = hip * 0.53;
    for (const q of [-1, 1]) {
      const n = q > 0 ? 'L' : 'R',
        t = node('thigh' + n, q * 0.085, hip - 0.03, -0.005),
        c = node('shin' + n, 0, knee - hip + 0.03, 0.01, t),
        f = node('foot' + n, 0, 0.08 - knee, -0.02, c);
      if (!s.skirt) rod(L, s.low, [q * 0.085, 0.08, -0.01], [q * 0.085, hip + 0.02, 0], 0.055, 0.085);
      else rod(L, s.skin, [q * 0.085, 0.08, -0.01], [q * 0.085, 0.4, 0], 0.035, 0.05);
      ball(f, 'leatherBrown', 0, -0.045, 0.05, 0.042, 0.035, 0.125);
    }
    if (s.skirt) rod(L, s.low, [0, 0.36, 0], [0, hip + 0.05, 0], 0.2, 0.14);
  }
  rod(node('m_head', 0, 0, 0), s.skin, [0, sh, 0], [0, e - 0.03, 0.005], 0.045 * k, 0.045 * k);
  ball(h, s.skin, 0, 0.045 * k, 0.012, 0.075 * k, 0.115 * k, 0.09 * k);
  ball(h, s.skin, 0, 0.01, 0.105 * k, 0.013, 0.018, 0.013);
  ball(h, s.hair, 0, (id === 'sol' ? 0.045 : 0.075) * k, -0.02, 0.09 * k, (id === 'sol' ? 0.08 : 0.105) * k, 0.095 * k);
  ball(h, 'lips', 0, -0.022 * k, 0.094 * k, 0.02, 0.006, 0.006);
  if (id === 'nell') ball(h, s.hair, 0, 0.17, -0.05, 0.05, 0.045, 0.05);
  const q0 = new THREE.Matrix4();
  for (const q of [-1, 1]) {
    const n = q > 0 ? 'L' : 'R';
    ball(node('eye' + n, q * 0.031 * k, 0.045 * k, 0.082 * k, h), 'eyeDark', 0, 0, 0, 0.011);
    const A = [q * 0.165 * k, sh - 0.015, -0.01],
      E = [q * 0.235 * k, sh - 0.27 * k, -0.02],
      H = [q * 0.215 * k, sh - 0.4 * k, 0.18];
    const arm = node('arm' + n, A[0], A[1], A[2]),
      fore = node('fore' + n, E[0] - A[0], E[1] - A[1], E[2] - A[2], arm),
      hand = node('hand' + n, H[0] - E[0], H[1] - E[1], H[2] - E[2], fore);
    // кисть: z — вдоль пальцев, y — тыльная сторона
    const d = V(H).sub(V(E)).normalize(),
      y = new THREE.Vector3(q * 0.5, 0.85, 0).addScaledVector(d, -0.85 * d.y - q * 0.5 * d.x).normalize();
    hand.quaternion.setFromRotationMatrix(q0.makeBasis(new THREE.Vector3().crossVectors(y, d), y, d));
    const m = node('m_arm' + n, 0, 0, 0);
    rod(m, s.top, A, E, 0.058 * k, 0.043 * k);
    rod(m, id === 'sol' ? s.skin : s.top, E, H, 0.042 * k, 0.03 * k);
    ball(hand, s.skin, 0, -0.005, 0.045, 0.04, 0.018, 0.05);
    ball(node('fng' + n, q * 0.01, 0, 0.085, hand), s.skin, 0, -0.01, 0.03, 0.025, 0.01, 0.045);
    ball(node('idx' + n, -q * 0.0275, 0, 0.085, hand), s.skin, 0, -0.005, 0.035, 0.009, 0.009, 0.04);
  }
  return g;
}
