// Печатная рамка. Лежит стеклом к небу; чтобы заглянуть, её переворачивают через верх, отпускают планку, откидывают половину спинки
// и отгибают верхнюю половину листа: снимок встаёт к зрителю лицом и не вверх ногами. Нижняя половина прижата, поэтому лист не сдвинется.
import * as THREE from 'three';
import { AT, PLATE } from '../core/layout';
import type { Ctx } from '../core/types';
import { damp, ease, tween } from '../core/anim';
import { dyn, Hinge, meld, node, RAD, smooth, sound, take } from './dev-kit';
const LEAN = 28 * RAD,
  /** Плоскость, где встречаются эмульсия и бумага, от низа рамки. */
  CONTACT = 0.0194,
  /** Верх подставки посередине. */
  REST = 0.877,
  T = 0.03;
type Spot = 'desk' | 'sun' | 'shade';
const SPOT: Record<Spot, { p: THREE.Vector3; lean: number }> = {
  desk: { p: new THREE.Vector3(AT.desk[0] + 0.05, 0.76, AT.desk[2] + 0.12), lean: 0 },
  sun: { p: new THREE.Vector3(AT.sun[0], REST, AT.sun[2]), lean: LEAN },
  shade: { p: new THREE.Vector3(AT.shade[0], REST, AT.shade[2]), lean: LEAN },
};
/** Верхняя половина листа (z < 0) уходит дугой от стекла. Свой изгиб: общий sheet.bend гнёт нижнюю половину лицом внутрь. */
export function createCurl(ctx: Ctx) {
  let p: THREE.BufferAttribute | null = null,
    z0: Float32Array | null = null,
    y0: Float32Array | null = null,
    last = 0;
  return (k: number) => {
    const sheet = ctx.photo?.sheet;
    if (!sheet || (k === 0 && last === 0) || (k > 0 && Math.abs(k - last) < 0.002)) return;
    if (!p) {
      const m = sheet.children.find(o => (o as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
      if (!m) return;
      sheet.bend?.(0);
      p = m.geometry.attributes.position as THREE.BufferAttribute;
      const q = p;
      z0 = Float32Array.from({ length: p.count }, (_, i) => q.getZ(i));
      y0 = Float32Array.from({ length: p.count }, (_, i) => q.getY(i));
    }
    last = k;
    const L = PLATE.h / 2,
      A = k * 140 * RAD,
      /** Дуга у сгиба длиной B, дальше лист почти прямой и чуть отгибается назад. */
      B = L * 0.31,
      BACK = k * 5 * RAD;
    for (let i = 0; i < p.count; i++) {
      const s = -z0![i];
      if (s <= 0) continue;
      let y = 0,
        z = 0;
      const n = 12;
      for (let j = 0; j < n; j++) {
        const q = ((j + 0.5) / n) * s,
          f = q < B ? A * smooth(0, 1, q / B) : A - BACK * ((q - B) / (L - B));
        y -= (Math.sin(f) * s) / n;
        z -= (Math.cos(f) * s) / n;
      }
      p.setY(i, y0![i] + y);
      p.setZ(i, z);
    }
    p.needsUpdate = true;
    const m = sheet.children.find(o => (o as THREE.Mesh).isMesh) as THREE.Mesh;
    m.geometry.computeVertexNormals();
    m.geometry.computeBoundingSphere();
  };
}
export function createFrame(ctx: Ctx) {
  const model = take(ctx, 'print_frame', r => {
      for (const s of [-1, 1]) r.box('walnut', 0.03, T, 0.24, s * 0.08).box('walnut', 0.13, T, 0.03, 0, 0, s * 0.105);
      r.sub('glass', 0, 0.0233, 0, q => q.box('glass', 0.134, 0.0018, 0.184, 0, -0.001));
      for (const [n, s] of [['flapA', -1], ['flapB', 1]] as const) r.sub(n, 0, 0.0077, 0, q => q.box('oak', 0.13, 0.009, 0.089, 0, 0.001, s * 0.045));
      for (const [n, s] of [['spring1', -1], ['spring2', 1]] as const) r.sub(n, -0.0775, 0.0032, s * 0.052, q => q.box('brass', 0.155, 0.002, 0.014, 0.0775, -0.001));
    }),
    root = dyn(new THREE.Group()),
    turn = new THREE.Group(),
    lid = dyn(new THREE.Group()),
    slot = new THREE.Object3D();
  root.name = 'print_frame';
  slot.name = 'slot:frame';
  const flap = [node(model, 'flapA'), node(model, 'flapB')],
    spring = [node(model, 'spring1'), node(model, 'spring2')],
    latch = [node(model, 'catch1'), node(model, 'catch2')],
    glass = node(model, 'glass');
  for (const f of flap) meld(f, ['oak']);
  for (const s of [...spring, ...latch, glass]) meld(s);
  meld(model, ['walnut']);
  // ось переворота — середина толщины
  model.position.y = -T / 2;
  slot.position.y = CONTACT - T / 2;
  turn.add(model, slot);
  turn.position.y = T / 2;
  root.add(turn);
  ctx.live.add(root);
  // спинка снимается целиком: половинки и планки едут вместе
  const inner = flap[0].parent!;
  lid.name = 'back';
  inner.add(lid);
  lid.add(...flap, ...spring);

  const curl = createCurl(ctx),
    open = new Hinge(() => pose());
  let peekTo = 0,
    peek = 0,
    lean = 0,
    job = 0,
    opened = false,
    at: Spot = 'desk',
    kids = 0;
  const pose = () => {
    // раскадровка взгляда: поворот, вертушка с планкой, крышка, лист
    const o = open.k,
      f = Math.max(smooth(0, 0.42, peek), smooth(0, 0.5, o)),
      up = Math.sin(f * Math.PI),
      free = smooth(0.36, 0.52, peek),
      gate = smooth(0.48, 0.78, peek),
      show = smooth(0.6, 1, peek),
      off = smooth(0.5, 1, o);
    turn.rotation.x = Math.PI * f;
    turn.position.y = T / 2 + up * 0.125 + show * 0.125;
    turn.position.z = show * 0.05;
    root.rotation.x = lean - show * 0.66; // рамку берут в руки и поворачивают к глазам: подбородок не прячется в сгибе
    latch[0].rotation.y = 90 * RAD * Math.max(free, smooth(0.45, 0.6, o));
    latch[1].rotation.y = 90 * RAD * smooth(0.45, 0.6, o);
    spring[0].rotation.z = -112 * RAD * free;
    spring[1].rotation.z = 0;
    flap[0].rotation.x = -(172 * RAD) * gate;
    // снятая спинка ложится рядом, слева от рамки
    lid.position.set(-off * 0.215, -Math.sin(off * Math.PI) * 0.07 + off * 0.0105, 0);
    lid.rotation.z = -Math.sin(off * Math.PI) * 0.35;
    // игра кладёт предметы как придётся: здесь они встают слоями — стекло рамки, пластина эмульсией вниз, лист
    const ph = ctx.photo,
      mine = ph?.sheet?.parent === slot;
    if (mine) ph.sheet.position.y = -0.0006;
    if (ph?.plate?.parent === slot) {
      ph.plate.position.y = 0.0011;
      ph.plate.rotation.z = Math.PI;
    }
    curl(mine ? show : 0);
    ctx.shadowsDirty();
  };
  const set = (w: Spot) => {
    root.position.copy(SPOT[w].p);
    lean = SPOT[w].lean;
    at = w;
  };
  // ждёт на балконе, стол свободен
  set('sun');
  pose();
  return {
    slot,
    obj: root as THREE.Object3D,
    api: {
      async place(w: Spot) {
        const me = ++job;
        if (at === w) return;
        const l0 = lean,
          near = at !== 'desk' && w !== 'desk',
          a = root.position.clone(),
          b = SPOT[w].p;
        at = w;
        // между столом и балконом стены: переносят за кадром, сразу
        if (near)
          await tween(0.7, k => {
            if (me !== job) return;
            root.position.lerpVectors(a, b, k);
            root.position.y += Math.sin(k * Math.PI) * 0.14;
            lean = l0 + (SPOT[w].lean - l0) * k;
            pose();
          });
        if (me === job) {
          set(w);
          pose();
        }
      },
      peek(k: number) {
        peekTo = Math.max(0, Math.min(1, k));
      },
      async open(on: boolean) {
        if (on === (open.to > 0.5)) return;
        sound(ctx, on ? 'latch' : 'frameClose', root);
        if (on) void tween(0.45, () => {}).then(() => sound(ctx, 'frameOpen', root));
        await open.go(on ? 1 : 0, on ? 1.1 : 1, ease.io);
        if (!on) sound(ctx, 'latch', root, 0.8);
      },
    },
    update(dt: number) {
      if (slot.children.length !== kids) {
        kids = slot.children.length;
        pose();
      }
      const goal = open.to > 0.5 ? 0 : peekTo;
      if (Math.abs(peek - goal) < 1e-4 && peek === goal) return;
      const was = peek;
      peek = damp(peek, goal, 11, dt);
      if (Math.abs(peek - goal) < 0.0015) peek = goal;
      if (was < 0.4 && peek >= 0.4) sound(ctx, 'latch', root);
      if (!opened && peek > 0.56) ((opened = true), sound(ctx, 'frameOpen', root));
      if (opened && peek < 0.52) ((opened = false), sound(ctx, 'frameClose', root));
      pose();
    },
  };
}
