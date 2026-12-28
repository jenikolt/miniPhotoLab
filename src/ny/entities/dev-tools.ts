// Инструменты в луче. Тень на листе рисует ведущий в точке (u, v); предмет висит на луче от объектива к этой точке
// и меньше своей тени во столько раз, во сколько ближе к лампе.
import * as THREE from 'three';
import { damp, clamp } from '../../core/anim';
import { AT, SHEET, STRIP } from '../layout';
import type { Ctx, ToolId } from '../types';
import type { Enlarger } from '../photo/types';
import type { Arm } from './dev-hand';
import { dyn, meld, Spring } from './dev-kit';
/** Радиус кружка и ладони в натуре, м. */
const DISC = 0.02,
  PALM = 0.046,
  WIRE = 0.232,
  /** Наклон камеры над листом: предмет на высоте h закрывает лист на h·SEE дальше своей тени. */
  SEE = 0.7,
  N = 48;
/** Картон с дыркой: размеры меняются на ходу, поэтому форма своя. Начало — середина дырки. */
function holeCard(m: THREE.Material) {
  const g = new THREE.BufferGeometry(),
    P = new THREE.BufferAttribute(new Float32Array(N * 4 * 3), 3),
    uv = new THREE.BufferAttribute(new Float32Array(N * 4 * 2), 2),
    nor = new Float32Array(N * 4 * 3),
    idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N,
      q = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
    // 0 дырка верх, 1 край верх, 2 дырка низ, 3 край низ
    q(i, j, N + j, N + i);
    q(2 * N + i, 3 * N + i, 3 * N + j, 2 * N + j);
    q(i, 2 * N + i, 2 * N + j, j);
    q(N + i, N + j, 3 * N + j, 3 * N + i);
    for (const r of [0, 1]) ((nor[(r * N + i) * 3 + 1] = 1), (nor[((r + 2) * N + i) * 3 + 1] = -1));
  }
  g.setAttribute('position', P);
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', uv);
  g.setIndex(idx);
  const o = new THREE.Mesh(g, m);
  let was = '';
  return {
    o,
    size(r: number, hx: number, hz: number) {
      const key = `${(r * 5e3) | 0},${(hx * 2e3) | 0},${(hz * 2e3) | 0}`;
      if (key === was) return;
      was = key;
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * Math.PI * 2,
          c = Math.cos(a),
          s = -Math.sin(a),
          // луч из середины до прямоугольного края; углы — на своих местах
          k = Math.min(hx / Math.abs(c), hz / Math.abs(s)),
          put = (n: number, x: number, z: number) => {
            for (const [q, y] of [[n, 0.0007], [n + 2, -0.0007]]) {
              P.setXYZ(q * N + i, x, y, z);
              uv.setXY(q * N + i, x, z);
            }
          };
        put(0, c * r, s * r);
        put(1, c * k, s * k);
      }
      // четыре точки края встают точно в углы
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = (Math.atan2(-z * hz, x * hx) + Math.PI * 2) % (Math.PI * 2),
          i = Math.round((a / (Math.PI * 2)) * N - 0.5 + N) % N;
        P.setXYZ(N + i, x * hx, 0.0007, z * hz);
        P.setXYZ(3 * N + i, x * hx, -0.0007, z * hz);
      }
      P.needsUpdate = uv.needsUpdate = true;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(hx, hz));
    },
  };
}
export function createTools(ctx: Ctx, arm: Arm, lens: () => number) {
  const root = dyn(new THREE.Group()),
    wand = dyn(new THREE.Group()),
    // кружок растёт вместе с тенью, проволока остаётся той же длины
    disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC, DISC, 0.0014, 48), ctx.mats.get('cardboard')),
    wire = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.0012, -0.008], [0, 0.0012, 0.02], [0.002, 0.004, 0.12], [-0.001, 0.002, 0.22], [0, 0.002, 0.32]].map(p => new THREE.Vector3(...p))), 24, 0.0011, 6),
      ctx.mats.get('steelDark'),
    ),
    board = ctx.mats.get('cardboard'),
    hole = holeCard(board),
    edge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.0014, 1), board);
  root.name = 'tool';
  // у модели кружок картонный, остальное — проволока с ручкой
  const real = ctx.assets.has('wand') ? ctx.assets.model('wand') : null,
    round = new THREE.Group();
  if (real) {
    const stick = new THREE.Group(),
      list: THREE.Mesh[] = [];
    real.traverse(o => void ((o as THREE.Mesh).isMesh && list.push(o as THREE.Mesh)));
    for (const m of list) (['cardboard', 'linen'].includes((m.material as THREE.Material).name) ? round : stick).add(m);
    wand.add(meld(round), meld(stick));
  } else wand.add(round.add(disc), wire);
  root.add(wand, hole.o, edge);
  root.visible = false;
  ctx.live.add(root);
  let kind: ToolId | null = null,
    last: ToolId | null = null,
    // 0 — убран, 1 — в луче
    near = 0,
    u = 0.5,
    v = 0.5,
    size = 0.12,
    owns = false,
    t = 0;
  const su = new Spring(0.5, 42, 0.95),
    sv = new Spring(0.5, 42, 0.95),
    lagX = new Spring(0, 11, 0.6),
    lagZ = new Spring(0, 11, 0.6),
    at = new THREE.Vector3(),
    pin = new THREE.Vector3(),
    out = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    eul = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    root,
    set(k: ToolId | null, a = u, b = v, s = size) {
      if (k) {
        if (k !== last || near < 0.02) {
          su.x = a;
          sv.x = b;
          su.v = sv.v = lagX.x = lagX.v = lagZ.x = lagZ.v = 0;
          near = Math.min(near, 0.3);
          last = k;
          for (const [o, n] of [[wand, 'wand'], [hole.o, 'hole']] as const) o.visible = k === n;
          edge.visible = k === 'edge' || k === 'strip';
          arm.pose(k === 'hand' ? 'palm' : 'grip');
        }
        u = a;
        v = b;
        size = s;
      }
      kind = k;
    },
    update(dt: number) {
      if (!kind && near < 0.004) {
        if (owns) {
          owns = false;
          root.visible = false;
          if (arm.root.parent === ctx.live) arm.root.removeFromParent();
        }
        return;
      }
      if (!owns) {
        owns = true;
        root.visible = true;
      }
      // рука одна: пока инструмент уходит из луча, щипцы могут её забрать
      if (kind && arm.root.parent !== ctx.live) {
        ctx.live.add(arm.root);
        arm.pose(last === 'hand' ? 'palm' : 'grip');
      }
      const mine = arm.root.parent === ctx.live;
      t += dt;
      near = damp(near, kind ? 1 : 0, kind ? 11 : 9, dt);
      const k = last!,
        turned = (ctx.photo as Enlarger).crop.turned && k !== 'strip',
        W = turned ? SHEET.h : SHEET.w,
        D = k === 'strip' ? STRIP.h : turned ? SHEET.w : SHEET.h,
        H = lens(),
        vx = su.v,
        vz = sv.v;
      su.step(u, dt);
      sv.step(v, dt);
      const px = (su.x - 0.5) * W,
        pz = (sv.x - 0.5) * D,
        r = Math.max(0.03, size) * D;
      // высота: большая тень — ближе к лампе
      let h: number;
      if (k === 'wand') h = clamp(H * (1 - DISC / r), 0.045, 0.085);
      else if (k === 'hand') h = clamp(H * (1 - PALM / (r * 1.25)), 0.05, 0.08);
      else if (k === 'hole') h = Math.min((D + 0.04) / (SEE + D / H), H * 0.72);
      else h = 0.03;
      const f = h / H,
        s = 1 - f;
      at.set(AT.easel[0] + px * s, AT.easel[1] + h, AT.easel[2] + pz * s);
      // рука приходит спереди сбоку; у полоски — слева, чтобы не закрыть открытую часть
      const side = k === 'strip' ? -1 : 1;
      if (k === 'hand') out.set(0.17 - px * s * 0.5, 0.1, 0.62);
      else out.set(AT.easel[0] + side * 0.36 - at.x, AT.easel[1] + 0.2 - at.y, AT.easel[2] + 0.6 - at.z);
      out.normalize();
      const away = (1 - near) * (1 - near) * 0.42;
      at.addScaledVector(out, away);
      at.y += away * 0.25;
      const yaw = Math.atan2(out.x, out.z),
        rise = Math.asin(out.y),
        lx = lagX.step(clamp(vx * W, -0.9, 0.9), dt),
        lz = lagZ.step(clamp(vz * D, -0.9, 0.9), dt),
        breath = Math.sin(t * 1.7) * 0.004;
      root.position.copy(at);
      if (k === 'wand') {
        const z = (r * s) / DISC;
        eul.set(-rise + lz * 0.16, yaw - lx * 0.1, -lx * 0.3);
        root.quaternion.setFromEuler(eul);
        round.scale.set(z, 1, z);
        pin.set(0, 0.002, WIRE).applyQuaternion(root.quaternion).add(at);
      } else if (k === 'hand') {
        root.quaternion.identity();
        pin.copy(at);
      } else {
        eul.set(lz * 0.1, -lx * 0.05, -lx * 0.12);
        root.quaternion.setFromEuler(eul);
        const hx = W * s + 0.012,
          hz = D * s + 0.012;
        if (k === 'hole') {
          hole.size(r * s, hx, hz);
          pin.set(hx - 0.012, 0, hz * 0.45);
        } else if (k === 'edge') {
          edge.scale.set(hx * 2, 1, hz);
          edge.position.set(0, 0, hz / 2);
          pin.set(hx - 0.014, 0, hz * 0.6);
        } else {
          edge.scale.set(hx, 1, hz + 0.05);
          edge.position.set(-hx / 2, 0, 0.012);
          pin.set(-hx * 0.86, 0, hz / 2 + 0.02);
        }
        pin.applyQuaternion(root.quaternion).add(at);
      }
      // рука: кисть доворачивается за движением, локоть остаётся сзади
      if (!mine) return;
      const g = arm.root;
      if (k === 'hand') {
        const z = (r * 1.25 * s) / PALM;
        eul.set(-rise * 0.9 + lz * 0.12 + breath, yaw - lx * 0.25, -lx * 0.25);
        g.scale.setScalar(clamp(z, 0.45, 1.4));
      } else {
        eul.set(-rise - 0.05 + lz * 0.12 + breath, yaw - lx * 0.35, side * 0.12 - lx * 0.2);
        g.scale.set(side, 1, 1);
      }
      q.setFromEuler(eul);
      if (near < 0.35) g.quaternion.copy(q);
      else g.quaternion.slerp(q, 1 - Math.exp(-22 * dt));
      g.position.copy(pin);
    },
  };
}
