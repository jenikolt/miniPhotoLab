// Простая замена модели: те же кости, тело из шаров и цилиндров. Нужна, пока набор people не загрузился.
import * as THREE from 'three';
import type { Ctx, MatName, PersonId } from '../core/types';

interface Spec {
  /** Высота глаз над полом. */
  eye: number;
  k: number;
  skin: MatName;
  hair: MatName;
  dress: MatName;
  sit: boolean;
  /** Поворот головы к объективу. */
  turn: number;
  puff?: number;
}
const S: Record<Exclude<PersonId, 'cat'>, Spec> = {
  clemence: { eye: 1.31, k: 1, skin: 'skinPale', hair: 'hairBrown', dress: 'silkRed', sit: true, turn: 0.24, puff: 0.1 },
  mother: { eye: 1.26, k: 1, skin: 'skinPale', hair: 'hairDark', dress: 'woolGrey', sit: true, turn: 0, puff: 0.08 },
  father: { eye: 1.62, k: 1.05, skin: 'skin', hair: 'hairDark', dress: 'woolBlack', sit: false, turn: 0 },
  emile: { eye: 1.0, k: 0.92, skin: 'skinPale', hair: 'hairBrown', dress: 'woolNavy', sit: false, turn: 0 },
  perrin: { eye: 1.23, k: 1, skin: 'skinOld', hair: 'hairGrey', dress: 'woolBlack', sit: true, turn: 0, puff: 0.07 },
};
export function rough(ctx: Ctx, id: PersonId | 'cat_nap'): THREE.Group {
  const g = new THREE.Group(),
    node = (n: string, x: number, y: number, z: number, up: THREE.Object3D = g, ry = 0) => {
      const o = new THREE.Object3D();
      o.name = n;
      o.position.set(x, y, z);
      o.rotation.y = ry;
      up.add(o);
      return o;
    },
    ball = (up: THREE.Object3D, m: MatName, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16).scale(rx, ry, rz), ctx.mats.get(m));
      o.position.set(x, y, z);
      up.add(o);
    },
    rod = (up: THREE.Object3D, m: MatName, a: number[], b: number[], ra: number, rb: number) => {
      const A = new THREE.Vector3(...a),
        d = new THREE.Vector3(...b).sub(A),
        o = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, d.length(), 20), ctx.mats.get(m));
      o.position.copy(A).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      up.add(o);
    };
  if (id === 'cat_nap') {
    ball(node('m_torso', 0, 0, 0), 'furTabby', 0, 0.05, -0.02, 0.17, 0.07, 0.12);
    ball(node('head', -0.04, 0.05, 0.08), 'furTabby', 0, 0.02, 0, 0.055, 0.045, 0.05);
    return g;
  }
  if (id === 'cat') {
    node('body', 0, 0.62, -0.05);
    node('neck', 0, 0.82, 0.02);
    const T = node('m_torso', 0, 0, 0),
      h = node('head', 0, 0.86, 0.05);
    ball(T, 'furTabby', 0, 0.73, -0.02, 0.09, 0.13, 0.11);
    ball(h, 'furTabby', 0, 0.03, 0.01, 0.06, 0.05, 0.05);
    for (const s of [-1, 1]) {
      ball(h, 'furTabby', s * 0.035, 0.08, 0, 0.018, 0.03, 0.01);
      ball(node(s > 0 ? 'eyeL' : 'eyeR', s * 0.022, 0.04, 0.05, h), 'eyeDark', 0, 0, 0, 0.009);
    }
    let up: THREE.Object3D = g;
    const P = [[0.05, 0.63, -0.1], [0.12, 0.62, -0.06], [0.16, 0.6, 0], [0.17, 0.53, 0.05], [0.16, 0.45, 0.06], [0.17, 0.38, 0.09]];
    P.forEach((p, i) => {
      const q = i ? P[i - 1] : [0, 0, 0];
      up = node('tail' + i, p[0] - q[0], p[1] - q[1], p[2] - q[2], up);
      ball(up, 'furTabby', 0, 0, 0, 0.022);
    });
    return g;
  }
  const s = S[id],
    e = s.eye,
    k = s.k,
    hip = s.sit ? 0.56 : e - 0.66 * k,
    sh = e - 0.235 * k;
  node('body', 0, hip, 0);
  node('chest', 0, (hip + sh) / 2, 0);
  node('neck', 0, sh + 0.05, -0.005);
  const T = node('m_torso', 0, 0, 0),
    h = node('head', 0, e - 0.045, 0.005, g, s.turn);
  rod(T, s.dress, [0, hip, 0], [0, sh, 0], 0.1 * k, 0.13 * k);
  ball(T, s.dress, 0, sh, 0, 0.17 * k, 0.06 * k, 0.09 * k);
  if (s.sit) {
    rod(g, s.dress, [0, 0.55, 0], [0, 0.5, 0.36], 0.17, 0.16);
    rod(g, s.dress, [0, 0, 0.42], [0, 0.58, 0.32], 0.27, 0.15);
  } else for (const q of [-1, 1]) rod(g, s.dress, [q * 0.08 * k, 0.04, 0], [q * 0.08 * k, hip + 0.02, 0], 0.055 * k, 0.085 * k);
  rod(node('m_head', 0, 0, 0), s.skin, [0, sh, 0], [0, e - 0.03, 0.005], 0.045 * k, 0.045 * k);
  ball(h, s.skin, 0, 0.045 * k, 0.012, 0.078 * k, 0.115 * k, 0.09 * k);
  ball(h, s.skin, 0, 0.01, 0.105 * k, 0.013, 0.018, 0.013);
  ball(h, s.hair, 0, 0.075 * k, -0.02, 0.09 * k, 0.105 * k, 0.098 * k);
  ball(h, 'lips', 0, -0.022 * k, 0.094 * k, 0.02, 0.006, 0.006);
  if (id === 'father') ball(h, s.hair, 0, -0.008, 0.1 * k, 0.035, 0.009, 0.01);
  if (id !== 'emile') ball(h, s.hair, 0, 0.17 * k, -0.03, 0.05, 0.04, 0.05);
  for (const q of [-1, 1]) {
    const n = q > 0 ? 'L' : 'R';
    ball(node('eye' + n, q * 0.031 * k, 0.045 * k, 0.082 * k, h), 'eyeDark', 0, 0, 0, 0.011);
    const A = [q * 0.17 * k, sh - 0.02, 0],
      E = s.sit ? [q * 0.25 * k, sh - 0.27 * k, 0.05] : [q * 0.21 * k, sh - 0.27 * k, -0.01],
      H = s.sit ? [q * 0.07 * k, sh - 0.42 * k, 0.21] : [q * 0.2 * k, sh - 0.52 * k, 0.05];
    const arm = node('arm' + n, A[0], A[1], A[2]),
      fore = node('fore' + n, E[0] - A[0], E[1] - A[1], E[2] - A[2], arm),
      hand = node('hand' + n, H[0] - E[0], H[1] - E[1], H[2] - E[2], fore);
    const m = node('m_arm' + n, 0, 0, 0);
    rod(m, s.dress, A, E, 0.06 * k + (s.puff ?? 0) * 0.5, 0.04 * k);
    rod(m, s.dress, E, H, 0.04 * k, 0.03 * k);
    if (s.puff) ball(m, s.dress, A[0] + q * 0.02, A[1] - 0.05, 0, s.puff);
    ball(hand, s.skin, 0, 0, 0.015, 0.032, 0.03, 0.04);
  }
  return g;
}
