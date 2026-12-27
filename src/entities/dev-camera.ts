// Аппарат: крышка объектива, мех и винт наводки, кассета сзади, птичка на пружинке. Модель смотрит в +Z, в сцене повёрнута к −X.
import * as THREE from 'three';
import { GROUND, LENS } from '../core/layout';
import type { Ctx } from '../core/types';
import { damp, ease, tween } from '../core/anim';
import { dyn, find, Hinge, meld, node, Spring, sound, take } from './dev-kit';
/** Ось аппарата и плоскости линзы и матового стекла в осях модели. */
const AXIS = LENS[1],
  LENS_Z = 0.3,
  GLASS_Z = LENS_Z - (GROUND[0] - LENS[0]);
export function createCamera(ctx: Ctx) {
  const model = take(ctx, 'camera', r => {
      // размеры как у модели: матовое стекло z −.27, линза z .30
      for (const [x, z] of [[-0.2, -0.3], [0.2, -0.3], [0, 0.35]] as const) r.add('walnutDark', new THREE.CylinderGeometry(0.014, 0.02, 1.02, 8), x * 0.6, 0.51, z * 0.6, z * 0.25, 0, -x * 0.35);
      r.box('walnut', 0.3, 0.025, 0.47, 0, 0.99, -0.06);
      r.sub('back', 0, AXIS, GLASS_Z, q => {
        for (const s of [-1, 1]) q.box('mahogany', 0.045, 0.29, 0.05, s * 0.0925, -0.145, 0.02).box('mahogany', 0.14, 0.05, 0.05, 0, s * 0.12 - 0.025, 0.02);
        q.sub('holder', 0, 0, -0.018, h => h.box('walnutDark', 0.17, 0.23, 0.018, 0, -0.115, 0));
      });
      r.sub('bellows', 0, AXIS, -0.241, q => {
        for (let i = 0; i < 8; i++) q.box('leatherBellows', 0.2 - i * 0.007 - (i % 2) * 0.02, 0.24 - i * 0.008 - (i % 2) * 0.02, 0.041, 0, -0.12 + i * 0.004, 0.02 + i * 0.041);
      });
      r.sub('front', 0, AXIS, LENS_Z, q => {
        q.box('mahogany', 0.24, 0.25, 0.024, 0, -0.125, -0.2).add('brass', new THREE.CylinderGeometry(0.06, 0.05, 0.2, 28, 1, true), 0, 0, -0.09, Math.PI / 2);
        q.add('eyeDark', new THREE.CircleGeometry(0.052, 28), 0, 0, -0.01);
        q.sub('cap', 0, 0, 0.02, c => c.add('leatherBrown', new THREE.CylinderGeometry(0.068, 0.068, 0.034, 28), 0, 0, 0, Math.PI / 2).box('leatherBrown', 0.018, 0.1, 0.004, 0, 0, 0.019));
        q.sub('bird', 0, 0.134, -0.2, c => {
          c.sub('spring', 0, 0.01, 0, s => s.cyl('steel', 0.008, 0.009, 0.139, 0, 0, 0, 8));
          c.sub('birdie', 0, 0.15, 0, s => {
            s.add('feather', new THREE.SphereGeometry(0.022, 14, 10).scale(1, 0.9, 1.35), 0, 0.03, 0).add('feather', new THREE.SphereGeometry(0.018, 12, 8), 0, 0.06, 0.02);
            for (const [n, k] of [['wingL', -1], ['wingR', 1]] as const) s.sub(n, k * 0.019, 0.038, 0, w => w.add('feather', new THREE.PlaneGeometry(0.045, 0.03), k * 0.024, 0, 0, -Math.PI / 2));
          });
        });
      });
      r.sub('knob', 0.17, 1.003, 0.06, q => q.add('brass', new THREE.CylinderGeometry(0.02, 0.02, 0.02, 14), 0, 0, 0, 0, 0, Math.PI / 2));
      r.sub('cloth', 0, 1.35, -0.12, q => q.box('velvetBlack', 0.34, 0.03, 0.28));
    }),
    root = dyn(new THREE.Group());
  root.name = 'camera';
  root.add(model);
  const front = node(model, 'front'),
    bellows = node(model, 'bellows'),
    knob = node(model, 'knob'),
    cap = node(model, 'cap'),
    holder = node(model, 'holder'),
    bird = node(model, 'bird'),
    coil = node(bird, 'spring'),
    birdie = node(bird, 'birdie'),
    wings = [node(birdie, 'wingL'), node(birdie, 'wingR')],
    slot = new THREE.Object3D();
  // модель смотрит в +Z, аппарат — на модель, в −X
  root.rotation.y = -Math.PI / 2;
  root.position.set(LENS[0] + LENS_Z, 0, LENS[2]);
  ctx.live.add(root);
  root.updateWorldMatrix(true, true);

  // пластина в кассете: эмульсией к объективу, верх снимка вверх
  slot.name = 'slot:holder';
  const seat = find(holder, 'slot');
  if (seat) dyn(seat).add(slot);
  else {
    holder.add(slot);
    slot.position.set(0, 0, 0.0095);
    slot.rotation.x = Math.PI / 2;
  }

  for (const o of [front, bellows, knob, cap, holder, coil, birdie, ...wings]) meld(o, o === front ? ['mahogany', 'walnut', 'brass'] : o === bellows ? ['leatherBellows'] : []);
  meld(bird);
  meld(model, ['walnut', 'mahogany', 'walnutDark', 'brass', 'velvetBlack']);

  // ── наводка ──
  const z0 = front.position.z,
    bz = bellows.position.z,
    bb = new THREE.Box3().setFromObject(bellows),
    // мех закреплён сзади; длина в осях модели (мир повёрнут: z модели = −x мира)
    len = Math.max(0.05, bb.max.x - bb.min.x),
    pivotFar = Math.abs(bz - (root.position.x - bb.max.x)) > len * 0.5;
  const capHome = cap.position.clone(),
    knob0 = knob.rotation.x,
    TRAVEL = 0.05;
  let aim = 0.5,
    ext = 0.5;
  const stretch = () => {
    const d = (ext - 0.5) * TRAVEL;
    front.position.z = z0 + d;
    bellows.scale.z = (len + d) / len;
    bellows.position.z = pivotFar ? bz + d : bz;
    knob.rotation.x = knob0 + ext * 9;
  };

  // ── крышка: свинтить, снять и повесить за кожаный язычок на винт сбоку передней доски, ближе к зрителю ──
  const swing = new Spring(0, 9.5, 0.07),
    STRAP = 0.086,
    hook = new THREE.Vector3(0.166, 0, -0.2),
    mid = new THREE.Vector3();
  cap.rotation.order = 'YXZ';
  const capped = new Hinge(() => poseCap());
  const poseCap = () => {
    const k = capped.k,
      out = Math.min(1, k / 0.35),
      go = Math.max(0, (k - 0.28) / 0.72),
      q = go * go * (3 - 2 * go),
      s = swing.x * q;
    // висит на винте: качается вокруг него, а не вокруг своей середины
    mid.set(hook.x, hook.y - Math.cos(s) * STRAP, hook.z - Math.sin(s) * STRAP);
    cap.position.set(capHome.x + (mid.x - capHome.x) * q + Math.sin(go * Math.PI) * 0.07, capHome.y + (mid.y - capHome.y) * q + Math.sin(go * Math.PI) * 0.03, capHome.z + Math.sin((out * Math.PI) / 2) * 0.055 * (1 - q) + (mid.z - capHome.z) * q);
    cap.rotation.set(0, (Math.PI / 2) * q, (1 - q) * out * 0.5 + s);
  };
  // ── кассета ──
  const hx = holder.position.x,
    hy = holder.position.y,
    hz = holder.position.z;
  const load = new Hinge(k => {
    holder.visible = k > 0.001;
    // приходит сбоку, прижимается к задней раме
    const side = Math.min(1, k / 0.72),
      e = 1 - Math.pow(1 - side, 3),
      push = Math.max(0, (k - 0.72) / 0.28);
    holder.position.set(hx + (1 - e) * 0.34, hy + (1 - e) * 0.05, hz - 0.03 * (1 - push));
    holder.rotation.y = (e - 1) * 0.5;
  });
  holder.visible = false;
  // ── птичка ──
  const by = birdie.position.y,
    cy = coil.position.y,
    up = new Spring(0, 15, 0.16),
    sway = new Spring(0, 11, 0.07);
  let birdOn = false,
    flap = 0,
    time = 0,
    birdAwake = 0;
  const poseBird = () => {
    const k = Math.max(0.04, up.x);
    bird.visible = up.x > 0.02 || birdOn;
    coil.scale.y = k;
    birdie.position.set(Math.sin(sway.x) * 0.05 * k, cy + (by - cy) * k, 0);
    birdie.scale.setScalar(Math.min(1, 0.4 + 0.6 * k));
    birdie.rotation.set(-0.08 + (1 - Math.min(1, k)) * 0.4 - up.v * 0.012, Math.sin(time * 2.1) * 0.35 * Math.min(1, up.x), -sway.x * 0.9);
    coil.rotation.z = -sway.x * 0.45;
    const w = birdOn ? 0.35 + Math.sin(time * 27) * 0.75 * flap : 1.2 * (1 - up.x);
    wings[0].rotation.z = -w;
    wings[1].rotation.z = w;
  };
  poseBird();
  bird.visible = false;
  return {
    root,
    slot,
    api: {
      async cap(off: boolean) {
        if (off === (capped.to > 0.5)) return;
        sound(ctx, off ? 'cap' : 'capOn', front);
        if (off) void tween(0.34, () => {}).then(() => (swing.v = 5));
        await capped.go(off ? 1 : 0, off ? 0.42 : 0.36, off ? ease.out : ease.io);
      },
      focus(k: number) {
        aim = Math.max(0, Math.min(1, k));
      },
      async holder(on: boolean) {
        if (on === (load.to > 0.5)) return;
        if (!on) sound(ctx, 'holder', holder, 0.8, 1.12);
        await load.go(on ? 1 : 0, on ? 0.8 : 0.55);
        if (on) sound(ctx, 'holder', holder);
      },
    },
    async bird(on: boolean) {
      if (on === birdOn) return;
      birdOn = on;
      birdAwake = 3;
      if (on) {
        sound(ctx, 'bird', bird);
        sway.v = 5;
      }
      await tween(on ? 0.45 : 0.3, () => {});
    },
    update(dt: number) {
      if (Math.abs(ext - aim) > 1e-4) {
        ext = damp(ext, aim, 14, dt);
        stretch();
      }
      if (capped.k > 0.3 && !swing.still(0, 1e-3)) {
        swing.step(0, dt);
        poseCap();
      }
      if (birdOn || birdAwake > 0) {
        time += dt;
        birdAwake -= dt;
        up.step(birdOn ? 1 : 0, dt);
        sway.step(birdOn ? Math.sin(time * 3.1) * 0.12 : 0, dt);
        // трепет порывами: замрёт и снова
        flap = damp(flap, birdOn && Math.sin(time * 1.9) > -0.45 ? 1 : 0, 9, dt);
        poseBird();
        if (!birdOn && birdAwake <= 0) bird.visible = false;
      }
    },
  };
}
