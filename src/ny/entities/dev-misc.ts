// Кадрирующая рамка, реле времени, глазок для зерна, лупа, шнур белого света, прищепки, щипцы.
import * as THREE from 'three';
import { clamp, damp, ease, tween } from '../../core/anim';
import { AT, BENCH, RAIL, SHEET, WALLS } from '../layout';
import type { Ctx } from '../types';
import type { Arm } from './dev-hand';
import { dyn, find, hang, Hinge, meld, node, RAD, recolor, sound, Spring, take } from './dev-kit';
/** Рамка: планки сходятся по листу лёжа или стоймя. */
export function createEasel(ctx: Ctx) {
  const root = dyn(new THREE.Group()),
    slot = new THREE.Object3D(),
    model = take(ctx, 'easel', r => {
      r.box('enamelBlack', 0.33, 0.026, 0.3, 0, 0, 0.02).box('enamelWhite', 0.29, 0.004, 0.25, 0, 0.026, 0.02);
      const w = SHEET.w / 2 - 0.003,
        d = SHEET.h / 2 - 0.003;
      r.box('steel', 0.022, 0.0025, 0.29, -w - 0.011, 0.031, 0.02).box('steel', 0.32, 0.0025, 0.022, 0, 0.031, 0.02 - d - 0.011);
      r.sub('barX', w + 0.011, 0.0312, 0.02, q => q.box('steel', 0.022, 0.0025, 0.29).box('chrome', 0.026, 0.006, 0.03, 0, 0, 0.138));
      r.sub('barZ', 0, 0.0314, 0.02 + d + 0.011, q => q.box('steel', 0.32, 0.0025, 0.022).box('chrome', 0.03, 0.006, 0.026, -0.15));
    });
  root.name = 'easel';
  root.position.set(...AT.easel);
  model.position.set(0, -0.0308, -0.02);
  root.add(model);
  // планки ездят парами; у простой формы пар нет, и рамку поворачивают целиком
  const pairs = find(model, 'barX2') && find(model, 'barZ2'),
    bars = pairs ? (['barX', 'barX2', 'barZ', 'barZ2'] as const).map(n => node(model, n)) : [],
    home = bars.map(o => o.position.clone()),
    run = (SHEET.w - SHEET.h) / 2;
  for (const o of ['barX', 'barZ']) if (!pairs) node(model, o).userData.dynamic = false;
  bars.forEach(o => meld(o));
  meld(root);
  ctx.live.add(root);
  slot.name = 'slot:easel';
  slot.position.set(...AT.easel);
  ctx.live.add(slot);
  const h = new Hinge(k => {
    if (pairs) {
      bars[0].position.x = home[0].x - run * k;
      bars[1].position.x = home[1].x + run * k;
      bars[2].position.z = home[2].z + run * k;
      bars[3].position.z = home[3].z - run * k;
    } else root.rotation.y = -k * Math.PI * 0.5;
    ctx.shadowsDirty();
  });
  return { slot, set: (t: boolean) => void h.go(t ? 1 : 0, 0.4) };
}
export function createTimer(ctx: Ctx) {
  const model = take(ctx, 'timer', r => {
      r.box('crinkle', 0.16, 0.17, 0.075, 0, 0.01, -0.005).box('rubberBlack', 0.14, 0.01, 0.07);
      r.add('ivory', new THREE.CylinderGeometry(0.068, 0.068, 0.006, 48), 0, 0.095, 0.034, Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        r.add('enamelBlack', new THREE.BoxGeometry(i % 3 ? 0.002 : 0.004, i % 3 ? 0.009 : 0.014, 0.001), Math.sin(a) * 0.057, 0.095 + Math.cos(a) * 0.057, 0.0374, 0, 0, -a);
      }
      r.sub('hand', 0, 0.095, 0.04, q => q.box('enamelRed', 0.004, 0.056, 0.0015, 0, -0.008).add('enamelBlack', new THREE.CylinderGeometry(0.007, 0.007, 0.005, 16), 0, 0, 0, Math.PI / 2));
      r.sub('lamp', 0.062, 0.168, 0.034, q => q.add('glowAmber', new THREE.SphereGeometry(0.006, 12, 8)));
    }),
    hand = node(model, 'hand'),
    s = new Spring(0, 38, 0.55),
    z0 = hand.rotation.z;
  model.position.set(...AT.timer);
  model.rotation.y = -0.16;
  meld(hand);
  ctx.fixed.add(model);
  let to = 0;
  return {
    set(sec: number) {
      to = clamp(sec / 60, 0, 1);
    },
    update(dt: number) {
      if (s.still(to)) return;
      s.step(to, dt);
      hand.rotation.z = z0 - s.x * Math.PI * 2;
    },
  };
}
/** Переставить предмет дугой из покоя на место. */
function lift(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, up: number, ra = 0, rb = 0) {
  return new Hinge(k => {
    o.position.lerpVectors(a, b, k);
    o.position.y += Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * up;
    o.rotation.y = ra + (rb - ra) * k;
  });
}
export function createScope(ctx: Ctx) {
  const root = dyn(new THREE.Group()),
    model = take(ctx, 'grain_scope', r => {
      const a = Math.PI / 2 - 1,
        tube = (m: 'enamelBlack' | 'chrome', r1: number, r0: number, h: number, back: number) => r.add(m, new THREE.CylinderGeometry(r1, r0, h, 40), 0, 0.098 - Math.cos(a) * back, 0.03 - Math.sin(a) * back, a);
      r.box('bakelite', 0.075, 0.012, 0.09).box('enamelBlack', 0.05, 0.05, 0.04, 0, 0.01);
      tube('enamelBlack', 0.034, 0.028, 0.02, 0.011);
      tube('chrome', 0.022, 0.022, 0.05, 0.045);
      r.sub('eye', 0, 0.098, 0.03, () => {});
    });
  root.name = 'grain_scope';
  root.add(model);
  ctx.live.add(root);
  // глазок встаёт ровно под картинку зерна, кольцо окуляра — вокруг неё
  hang(root, 'eye', [AT.grain[0], AT.grain[1] - 0.0007, AT.grain[2] - 0.0004], [0, 0.098, 0.03]);
  const on = root.position.clone(),
    off = new THREE.Vector3(1.93, BENCH.y, -1.7);
  meld(root);
  root.position.copy(off);
  root.rotation.y = 0.5;
  const h = lift(root, off, on, 0.09, 0.5, 0);
  return async (v: boolean) => {
    if (v === h.to > 0.5) return;
    await h.go(v ? 1 : 0, 0.55);
    if (v) sound(ctx, 'click', root, 0.5, 0.7);
  };
}
export function createLoupe(ctx: Ctx) {
  const root = dyn(new THREE.Group()),
    model = take(ctx, 'loupe', r => {
      r.add('glass', new THREE.CylinderGeometry(0.03, 0.033, 0.03, 40, 1, true), 0, 0.015, 0)
        .add('bakelite', new THREE.CylinderGeometry(0.0335, 0.032, 0.018, 40, 1, true), 0, 0.041, 0)
        .add('bakelite', new THREE.TorusGeometry(0.0322, 0.0016, 8, 40), 0, 0.05, 0, Math.PI / 2);
      r.sub('eye', 0, 0.05, 0, () => {});
    }),
    y = AT.contact[1] + 0.0008,
    rest = new THREE.Vector3(AT.contact[0] + 0.19, 0.762, AT.contact[2] + 0.06),
    from = rest.clone();
  root.name = 'loupe';
  // верхнее стекло закрывает круглая картинка ведущего
  recolor(model, { glass: null });
  root.add(model);
  meld(root);
  root.position.copy(rest);
  ctx.live.add(root);
  let at: { x: number; z: number } | null = null,
    k = 0;
  const px = new Spring(0, 14, 0.5),
    pz = new Spring(0, 14, 0.5);
  let lx = rest.x,
    lz = rest.z;
  return {
    set(p: { x: number; z: number } | null) {
      if (p && !at) from.copy(root.position);
      at = p ? { x: p.x, z: p.z } : null;
    },
    update(dt: number) {
      if (!at && k === 0) return;
      k = damp(k, at ? 1 : 0, 14, dt);
      if (Math.abs(k - (at ? 1 : 0)) < 0.003) k = at ? 1 : 0;
      if (at) {
        lx = at.x;
        lz = at.z;
      }
      // на листе лупа стоит точно под пальцем: картинку в ней рисует ведущий
      const a = at ? from : rest;
      root.position.set(a.x + (lx - a.x) * k, a.y + (y - a.y) * k + Math.sin(k * Math.PI) * 0.03, a.z + (lz - a.z) * k);
      // тяжёлое стекло чуть клонится против хода только в воздухе
      root.rotation.set(px.step(0, dt), 0, pz.step(0, dt) + Math.sin(k * Math.PI) * 0.15);
    },
  };
}
export function createCord(ctx: Ctx) {
  const root = dyn(new THREE.Group()),
    up = 1.3,
    model = take(ctx, 'pull_cord', r => r.sub('cord', 0, 0.5, 0, q => q.cyl('cottonWhite', 0.0022, 0.0022, 0.48, 0, -0.48, 0, 6).cyl('ivory', 0.006, 0.011, 0.03, 0, -0.5, 0, 14))),
    box = new THREE.Box3().setFromObject(model);
  root.name = 'cord';
  // шарик в точке AT.cord, выше — тонкая верёвка к потолочному блоку
  model.position.y = -up - box.min.y;
  root.add(model);
  root.updateWorldMatrix(true, true);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, up - (box.max.y - box.min.y) + 0.02, 6), ctx.mats.get('cottonWhite'));
  line.position.y = -(up - (box.max.y - box.min.y)) / 2;
  root.add(line);
  root.traverse(o => (o.userData.dynamic = false));
  meld(dyn(root));
  root.position.set(AT.cord[0], AT.cord[1] + up, AT.cord[2]);
  ctx.live.add(root);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.03, 20), ctx.mats.get('bakelite'));
  rose.position.copy(root.position);
  ctx.fixed.add(rose);
  const y0 = root.position.y,
    sx = new Spring(0, 2.8, 0.06),
    sz = new Spring(0, 2.8, 0.06),
    sy = new Spring(0, 40, 0.35);
  let busy: Promise<void> | null = null,
    pull = 0;
  return {
    pull() {
      return (busy ??= (async () => {
        await tween(0.17, k => (pull = -0.045 * k), ease.io);
        sound(ctx, 'cord', root);
        // свет щёлкает внизу хода, дальше шнур отпускают
        sy.x = pull;
        pull = 0;
        sx.v += 0.28;
        sz.v -= 0.2;
        busy = null;
      })());
    },
    update(dt: number) {
      if (pull) root.position.y = y0 + pull;
      else if (!sy.still(0)) root.position.y = y0 + sy.step(0, dt);
      if (sx.still(0) && sz.still(0)) return;
      root.rotation.set(sz.step(0, dt), 0, sx.step(0, dt));
    },
  };
}
export function createPegs(ctx: Ctx) {
  /** Щека: губка внизу, ручка вверху, ось у пружины; s 1 — передняя, −1 — задняя. */
  const half = (s: number): THREE.BufferGeometry => {
      const g = new THREE.Shape();
      g.moveTo(0.0004, 0).lineTo(0.0052, 0.003).lineTo(0.0062, 0.03).lineTo(0.0052, 0.06).lineTo(0.0034, 0.06).lineTo(0.0008, 0.036).closePath();
      return new THREE.ExtrudeGeometry(g, { depth: 0.0105, bevelEnabled: false }).translate(0, -PIVOT, -0.00525).rotateY(-s * Math.PI * 0.5);
    },
    PIVOT = 0.034,
    n = WALLS.length * 2,
    make = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const r = new THREE.InstancedMesh(g, m, n);
      r.name = 'pegs';
      r.castShadow = true;
      r.frustumCulled = false;
      ctx.live.add(r);
      return r;
    },
    mesh: THREE.InstancedMesh[] = [];
  let rest: THREE.InstancedMesh | null = null;
  if (ctx.assets.has('peg')) {
    const real = ctx.assets.model('peg'),
      parts = [node(real, 'a'), node(real, 'b')];
    // щёки и пружина: по одной сетке в осях своего узла
    for (const o of [...parts, real]) {
      meld(o, ['maple']);
      const q = o.children.find(c => c.name === 'meld') as THREE.Mesh | undefined;
      if (!q) continue;
      const r = make(q.geometry, q.material as THREE.Material);
      if (o === real) rest = r;
      else mesh.push(r);
    }
  } else for (const s of [1, -1]) mesh.push(make(half(s), ctx.mats.get('maple')));
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    V = new THREE.Vector3(),
    S = new THREE.Vector3(1, 1, 1),
    /** Крючок сидит на проволоке, губки на 6.5 см ниже и держат верх листа. */
    Y0 = RAIL.y - 0.065;
  const put = (i: number, open: number, down: number) => {
    for (const c of [0, 1]) {
      const k = i * 2 + c,
        lean = (((k * 37) % 7) - 3) * 0.014 * (1 - down);
      V.set(WALLS[i][0] + (c ? 0.08 : -0.08), Y0 + PIVOT, WALLS[i][2] + 0.0105);
      mesh.forEach((r, j) => {
        E.set((j ? 1 : -1) * open * 9 * RAD, 0, lean);
        r.setMatrixAt(k, M.compose(V, Q.setFromEuler(E), S));
        r.instanceMatrix.needsUpdate = true;
      });
      if (!rest) continue;
      V.y = Y0;
      E.set(0, 0, lean);
      rest.setMatrixAt(k, M.compose(V, Q.setFromEuler(E), S));
      rest.instanceMatrix.needsUpdate = true;
    }
  };
  const id = WALLS.map(() => 0),
    state = WALLS.map(() => false);
  WALLS.forEach((_, i) => put(i, 0, 0));
  return async (i: number, on: boolean) => {
    if (!WALLS[i] || state[i] === on) return;
    state[i] = on;
    const me = ++id[i],
      a = on ? 0 : 1;
    await tween(0.16, k => me === id[i] && put(i, k, a), ease.out);
    await tween(0.12, k => me === id[i] && put(i, 1, a + (on ? k : -k)), ease.lin);
    if (me === id[i]) ctx.audio?.play('peg', { pos: new THREE.Vector3(...WALLS[i]), gain: on ? 1 : 0.6, rate: on ? 1 : 0.9 });
    await tween(0.1, k => me === id[i] && put(i, 1 - k, on ? 1 : 0), ease.in);
  };
}
/** Щипцы держат мокрый лист за правый ближний угол и едут вместе с ним: крепятся прямо к листу. */
export function createTongs(ctx: Ctx, arm: Arm) {
  const root = dyn(new THREE.Group()),
    // модель лежит кончиками в начале координат, ручками к +Z
    model = take(ctx, 'tongs', r => {
      for (const s of [-1, 1])
        r.sub(s < 0 ? 'a' : 'b', 0, s * 0.012, 0.19, q => q.add('maple', new THREE.BoxGeometry(0.012, 0.003, 0.2), 0, 0, -0.09).add('rubberBlack', new THREE.BoxGeometry(0.014, 0.005, 0.02), 0, -s * 0.002, -0.18));
    }),
    a = node(model, 'a'),
    b = node(model, 'b'),
    bb = new THREE.Box3().setFromObject(model),
    flip = -bb.min.z > bb.max.z,
    // концы модели в покое разведены: сжать на 2.2°
    nip = ctx.assets.has('tongs') ? 2.2 * RAD : 0,
    a0 = a.rotation.x + nip,
    b0 = b.rotation.x - nip,
    hold = new THREE.Group(),
    was = new THREE.Vector3(),
    now = new THREE.Vector3();
  if (flip) model.rotation.y = Math.PI;
  meld(a);
  meld(b);
  root.name = 'tongs';
  root.add(model, hold);
  hold.position.set(0, 0.004, 0.17);
  hold.rotation.set(0.12, 0.1, 0.1);
  let on = false,
    k = 0,
    owns = false,
    side: THREE.Object3D | null = null;
  const spots = () => [ctx.photo.sheet, ctx.photo.strip] as THREE.Object3D[],
    seen = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    set(v: boolean) {
      if (v === on) return;
      on = v;
      side = null;
      if (v) {
        sound(ctx, 'tongs', ctx.photo.sheet, 0.8);
        spots().forEach((o, i) => o.getWorldPosition(seen[i]));
      }
    },
    update(dt: number) {
      if (!on && k < 0.01) {
        if (owns) {
          owns = false;
          k = 0;
          root.removeFromParent();
          if (arm.root.parent === hold) arm.root.removeFromParent();
        }
        return;
      }
      k = damp(k, on ? 1 : 0, 16, dt);
      const [s, t] = spots();
      if (!side) side = s.visible || !t.visible ? s : t;
      // видны оба: несут тот, что сдвинулся
      if (on && s.visible && t.visible) for (const [i, o] of [s, t].entries()) if (o !== side && o.getWorldPosition(now).distanceToSquared(seen[i]) > 1e-4 && side.getWorldPosition(was).distanceToSquared(seen[1 - i]) < 1e-5) side = o;
      if (!owns || (on && arm.root.parent !== hold)) {
        owns = true;
        hold.add(arm.root);
        arm.pose('grip');
        arm.root.position.set(0, 0, 0);
        arm.root.quaternion.identity();
        arm.root.scale.setScalar(1);
      }
      if (root.parent !== side) side.add(root);
      const w = SHEET.w / 2,
        d = (side === t ? 0.068 : SHEET.h) / 2,
        q = side.scale;
      // лист стоймя растянут масштабом: щипцы его не наследуют
      root.scale.set(1 / q.x, 1 / q.y, 1 / q.z);
      const back = (1 - k) * 0.12;
      root.position.set(w - 0.014 / q.x + (back * 0.6) / q.x, back * 0.5, d - 0.012 / q.z + back / q.z);
      root.rotation.set(-0.42, 0.62, 0);
      const open = (1 - k) * 0.1;
      a.rotation.x = a0 - open;
      b.rotation.x = b0 + open;
    },
  };
}
