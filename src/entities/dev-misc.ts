// Пресс для тиснения, коробка негативов, мольбертик, фонарь, шторы и заслонка жёлтого окна.
import * as THREE from 'three';
import { AT, GLASS } from '../core/layout';
import type { Ctx } from '../core/types';
import { damp } from '../core/anim';
import { dyn, find, Hinge, meld, node, RAD, sound, Spring, take } from './dev-kit';
/** Слот модели, если моделлер его поставил; иначе место на глаз. */
function seat(model: THREE.Object3D, root: THREE.Object3D, slot: THREE.Object3D, name: string, fallback: () => void) {
  const o = find(model, 'slot');
  slot.name = 'slot:' + name;
  if (o) dyn(o).add(slot);
  else {
    root.add(slot);
    fallback();
  }
  return !!o;
}
export function createPress(ctx: Ctx) {
  const model = take(ctx, 'mount_press', r => {
      r.box('castIron', 0.26, 0.03, 0.28).box('steel', 0.2, 0.012, 0.22, 0, 0.03, 0.01);
      for (const s of [-1, 1]) r.box('castIron', 0.03, 0.3, 0.05, s * 0.115, 0.03, -0.06);
      r.box('castIron', 0.26, 0.04, 0.06, 0, 0.3, -0.06);
      r.sub('plate', 0, 0.16, 0.01, q => q.box('steel', 0.19, 0.016, 0.21).cyl('steel', 0.014, 0.014, 0.18, 0, 0.016, -0.06));
      r.sub('lever', 0, 0.36, -0.06, q => q.add('iron', new THREE.CylinderGeometry(0.008, 0.01, 0.3, 10), 0, 0.02, 0.14, Math.PI / 2).add('walnut', new THREE.SphereGeometry(0.02, 14, 10), 0, 0.02, 0.29));
    }),
    root = dyn(new THREE.Group()),
    slot = new THREE.Object3D(),
    lever = node(model, 'lever'),
    plate = node(model, 'plate');
  root.name = 'mount_press';
  root.position.set(...AT.press);
  root.add(model);
  ctx.live.add(root);
  root.updateWorldMatrix(true, true);
  const y0 = plate.position.y,
    low = new THREE.Box3().setFromObject(plate).min.y - AT.press[1],
    /** Верх стола пресса: лист с паспарту толщиной 3 мм. */
    bed = Math.min(0.042, low - 0.03);
  const real = seat(model, root, slot, 'press', () => slot.position.set(0, bed + 0.001, 0.01));
  for (const o of [lever, plate]) meld(o, o === plate ? ['castIron'] : []);
  meld(model, ['castIron', 'walnut']);
  // под плитой остаётся картон со снимком
  const drop = real ? 0.0592 : Math.max(0, low - bed - 0.0035),
    l0 = lever.rotation.x;
  let to = 0,
    k = 0,
    moving = false,
    hit = false;
  const heavy = new Spring(0, 16, 0.75);
  return {
    slot,
    obj: root as THREE.Object3D,
    lever(v: number) {
      to = Math.max(0, Math.min(1, v));
      if (!moving && to > 0.03) ((moving = true), sound(ctx, 'lever', root));
      if (to < 0.01) moving = false;
    },
    update(dt: number) {
      if (heavy.still(to) && k === to) return;
      k = heavy.step(to, dt);
      if (heavy.still(to)) k = heavy.x = to;
      if (!hit && k > 0.95) ((hit = true), sound(ctx, 'press', root), ctx.rig?.shake(0.12));
      if (k < 0.7) hit = false;
      const q = Math.min(1.02, Math.max(-0.02, k));
      lever.rotation.x = l0 + q * 34 * RAD;
      // винт и рычаг: сначала быстро опускается, в конце жмёт
      plate.position.y = y0 - drop * Math.min(1, 1 - Math.pow(1 - Math.min(1, Math.max(0, q)), 1.8));
      ctx.shadowsDirty();
    },
  };
}
export function createBox(ctx: Ctx) {
  const model = take(ctx, 'negative_box', r => {
      r.box('walnut', 0.24, 0.012, 0.2);
      for (const s of [-1, 1]) r.box('walnut', 0.012, 0.115, 0.2, s * 0.114).box('walnut', 0.24, 0.115, 0.012, 0, 0, s * 0.094);
      for (let i = 0; i < 6; i++) r.box('glassFrost', 0.002, 0.11, 0.17, -0.08 + i * 0.018, 0.012, 0);
      r.sub('lid', 0, 0.115, -0.1, q => q.box('walnut', 0.24, 0.025, 0.2, 0, 0, 0.1).box('brass', 0.03, 0.02, 0.004, 0, -0.008, 0.202));
    }),
    root = dyn(new THREE.Group()),
    slot = new THREE.Object3D(),
    lid = node(model, 'lid');
  root.name = 'negative_box';
  root.position.set(...AT.box);
  root.add(model);
  ctx.live.add(root);
  // пластина стоит на длинном ребре в пазах: эмульсией вправо
  seat(model, root, slot, 'box', () => {
    slot.position.set(0.045, 0.079, 0);
    slot.rotation.z = -Math.PI / 2;
  });
  meld(lid, ['walnut']);
  meld(model, ['walnut']);
  const l0 = lid.rotation.x,
    h = new Hinge(k => {
      lid.rotation.x = l0 - 106 * RAD * k;
      ctx.shadowsDirty();
    }),
    // крышка откидывается и чуть отскакивает на шарнире; закрываясь, хлопает
    over = (k: number) => (k < 0.75 ? 1.04 * Math.sin((k / 0.75) * (Math.PI / 2)) : 1.04 - 0.04 * Math.sin(((k - 0.75) / 0.25) * (Math.PI / 2))),
    fall = (k: number) => (k < 0.8 ? Math.pow(k / 0.8, 2) : 1 - Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.03);
  return {
    slot,
    obj: root as THREE.Object3D,
    async open(on: boolean) {
      if (on === (h.to > 0.5)) return;
      if (on) sound(ctx, 'boxOpen', root);
      await h.go(on ? 1 : 0, on ? 0.7 : 0.55, on ? over : fall);
      if (!on) sound(ctx, 'boxClose', root);
    },
  };
}
export function createEasel(ctx: Ctx) {
  const LEAN = 0.2,
    model = take(ctx, 'easel_small', r => {
      for (const s of [-1, 1]) r.add('walnut', new THREE.CylinderGeometry(0.006, 0.007, 0.3, 8), s * 0.05, 0.145, -0.02, -LEAN, 0, s * 0.16);
      r.add('walnut', new THREE.CylinderGeometry(0.006, 0.006, 0.27, 8), 0, 0.13, -0.075, 0.28).box('walnut', 0.18, 0.012, 0.03, 0, 0.042, 0.022);
    }),
    root = dyn(new THREE.Group()),
    slot = new THREE.Object3D();
  root.name = 'easel_small';
  root.position.set(...AT.easel);
  root.add(model);
  ctx.live.add(root);
  seat(model, root, slot, 'easel', () => {
    slot.position.set(0, 0.145, 0.012);
    slot.rotation.x = Math.PI / 2 - LEAN;
  });
  meld(model, ['walnut']);
  return { slot, root };
}
export function createLamp(ctx: Ctx) {
  const model = take(ctx, 'ruby_lamp', r => {
      r.box('iron', 0.24, 0.32, 0.12, 0, 0, -0.02).cyl('iron', 0.035, 0.035, 0.1, 0, 0.32, -0.02).sub('glass', 0, 0.19, 0.045, q => q.box('glowRuby', 0.2, 0.26, 0.006, 0, -0.13, 0));
    }),
    slot = new THREE.Object3D(),
    glass = find(model, 'glass'),
    root = dyn(new THREE.Group());
  root.name = 'ruby_lamp';
  root.add(model);
  root.position.set(AT.lamp[0], AT.lamp[1] - (glass?.position.y ?? 0.19), AT.lamp[2] - (glass?.position.z ?? 0.05));
  meld(model);
  ctx.live.add(root);
  slot.name = 'slot:lamp';
  // пластину держат на весу перед стеклом: верх вверх, эмульсией к зрителю
  slot.position.set(AT.lamp[0], AT.lamp[1], AT.lamp[2] + 0.16);
  slot.rotation.x = Math.PI / 2;
  ctx.live.add(slot);
  let t = 0;
  return {
    slot,
    update(dt: number) {
      if (!slot.children.length) return;
      // рука дышит
      t += dt;
      slot.position.y = AT.lamp[1] + Math.sin(t * 1.3) * 0.0012;
      slot.rotation.set(Math.PI / 2 + Math.sin(t * 0.9) * 0.008, 0, Math.sin(t * 0.7) * 0.007);
    },
  };
}
/** Шторы и заслонка принадлежат архитектору: ищем его узлы в сцене, пока их нет — невидимые зоны на тех же местах. */
export function createCurtains(ctx: Ctx) {
  const seen = new Map<string, THREE.Object3D>(),
    zone = (w: number, h: number, x: number, y: number, z: number, rx: number) => {
      const m = dyn(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), new THREE.MeshBasicMaterial({ name: 'пусто' })));
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.visible = false;
      ctx.live.add(m);
      return m;
    },
    G = GLASS,
    cx = (G.x0 + G.x1) / 2,
    spare = {
      roof: zone(G.x1 - G.x0, 1.75, cx, (G.y1 + G.y2) / 2, (G.z1 + G.z2) / 2, Math.atan2(G.z2 - G.z1, G.y2 - G.y1)),
      side: zone(G.x1 - G.x0, G.y1 - G.y0, cx, (G.y0 + G.y1) / 2, G.z1 + 0.06, 0),
    };
  let shut: THREE.Object3D | null = null,
    s0 = 0,
    looked = 0,
    to = 0,
    k = 0;
  return {
    curtain(which: 'roof' | 'side') {
      const n = 'curtain_' + which,
        o = seen.get(n) ?? ctx.scene.getObjectByName(n);
      if (o) seen.set(n, o);
      return o ?? spare[which];
    },
    shutter(open: boolean) {
      to = open ? 1 : 0;
    },
    update(dt: number) {
      if (k === to) return;
      if (!shut && looked < 3) {
        looked++;
        const w = ctx.scene.getObjectByName('yellow_window');
        shut = w ? find(w, 'shutter') : null;
        s0 = shut?.scale.x ?? 1;
      }
      k = damp(k, to, 5, dt);
      if (Math.abs(k - to) < 0.002) k = to;
      // занавеска собирается к левому краю прутка
      if (shut) shut.scale.x = s0 * (1 - 0.78 * k);
    },
  };
}
