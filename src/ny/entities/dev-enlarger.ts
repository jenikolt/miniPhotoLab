// Рабочий увеличитель: голова на колонне, мех, рамка негатива, держатель и цветные стёкла. Рядом — старый увеличитель Сола со своим тусклым лучом.
import * as THREE from 'three';
import { clamp, damp } from '../../core/anim';
import { AT, BENCH, HEAD } from '../layout';
import type { Ctx, FilterId } from '../types';
import { dyn, find, Hinge, meld, node, recolor, sound, Spring, take } from './dev-kit';
/** Цвет стёкол: от жёлтого к синему. */
export const TINT: Record<FilterId, number> = { 1: 0xf0b414, 3: 0xf2d674, 5: 0xdfe0c4, 7: 0x86a4e0, 10: 0x2f4fd0 };
const OUT = 0.12;
export function createEnlarger(ctx: Ctx) {
  const lensY = AT.easel[1] - AT.enlarger[1] + HEAD.low,
    ax = AT.easel[2] - AT.enlarger[2];
  const model = take(ctx, 'enlarger', r => {
    r.box('maple', 0.5, 0.026, 0.62).cyl('castIron', 0.045, 0.055, 0.04, 0, 0.026, -0.25).cyl('chrome', 0.017, 0.017, 1.38, 0, 0.04, -0.25, 24).cyl('enamelBlack', 0.02, 0.02, 0.03, 0, 1.42, -0.25);
    r.sub('head', 0, 0, 0, h => {
      h.box('enamelGrey', 0.09, 0.14, 0.09, 0, 0.5, -0.25).box('enamelGrey', 0.05, 0.05, 0.2, 0, 0.545, -0.12);
      h.cyl('enamelGrey', 0.085, 0.085, 0.022, 0, 0.545, ax, 32).cyl('enamelGrey', 0.085, 0.085, 0.02, 0, 0.576, ax, 32);
      h.sub('lamp', 0, 0.596, ax, q => q.cyl('enamelGrey', 0.078, 0.088, 0.1, 0, 0, 0, 32).cyl('enamelGrey', 0.05, 0.078, 0.07, 0, 0.1, 0, 32).cyl('enamelBlack', 0.03, 0.03, 0.03, 0, 0.17, 0, 20));
      h.sub('carrier', 0, 0.567, ax, q => q.box('steelDark', 0.17, 0.008, 0.11, 0.01).box('bakelite', 0.05, 0.012, 0.03, 0.115, -0.002, 0).box('filmBase', 0.036, 0.001, 0.026, 0, 0.0085));
      h.sub('bellows', 0, 0.545, ax, q => {
        for (let i = 0; i < 7; i++) q.cyl('leatherBellows', 0.045 - i * 0.002, 0.052 - i * 0.002, 0.0075, 0, -0.015 - i * 0.015, 0, 4).cyl('leatherBellows', 0.052 - i * 0.002, 0.045 - i * 0.002, 0.0075, 0, -0.0075 - i * 0.015, 0, 4);
      });
      h.sub('lens', 0, lensY, ax, q => q.box('enamelBlack', 0.08, 0.006, 0.08, 0, 0.034, 0).cyl('chrome', 0.022, 0.022, 0.022, 0, 0.012, 0, 28).cyl('enamelBlack', 0.02, 0.024, 0.014, 0, 0, 0, 28));
      h.sub('knob', 0.05, 0.47, -0.21, q => q.add('bakelite', new THREE.CylinderGeometry(0.018, 0.018, 0.018, 12), 0.012, 0, 0, 0, 0, Math.PI / 2));
      h.sub('holder', 0, lensY - 0.012, ax, q => q.box('steelDark', 0.004, 0.006, 0.09, -0.042).box('steelDark', 0.004, 0.006, 0.09, 0.042));
      h.sub('crank', 0.045, 0.56, -0.25, q =>
        q.add('chrome', new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10), 0.012, 0, 0, 0, 0, Math.PI / 2).add('chrome', new THREE.CylinderGeometry(0.004, 0.004, 0.07, 8), 0.026, 0.03, 0).add('bakelite', new THREE.CylinderGeometry(0.009, 0.008, 0.032, 12), 0.044, 0.064, 0, 0, 0, Math.PI / 2),
      );
    });
  });
  // стёкла внутри головы не просвечивают: непрозрачный блик вместо отдельного вызова
  recolor(model, { glass: null, glassBlue: ctx.mats.get('chrome') });
  model.position.set(...AT.enlarger);
  ctx.fixed.add(model);
  const head = node(model, 'head'),
    part = (n: string) => {
      const o = node(head, n);
      return o;
    },
    lamp = part('lamp'),
    carrier = part('carrier'),
    bellows = part('bellows'),
    lens = part('lens'),
    knob = part('knob'),
    holder = part('holder'),
    crank = part('crank');
  // кожух и держатель неподвижны внутри головы: одна сетка с ней
  lamp.userData.dynamic = holder.userData.dynamic = false;
  // мех крепится сверху, тянется нижний край
  const bb = new THREE.Box3().setFromObject(bellows),
    b0 = bellows.getWorldPosition(new THREE.Vector3()).y,
    down = b0 - bb.min.y,
    up = bb.max.y - b0,
    hung = down >= up,
    len = Math.max(0.02, down, up),
    by = bellows.position.y,
    bs = bellows.scale.y,
    ly = lens.position.y,
    cx = carrier.position.x,
    hy = head.position.y;
  const seat = lens.worldToLocal(holder.getWorldPosition(new THREE.Vector3()));
  for (const o of [carrier, bellows, lens, knob, crank]) meld(o);
  meld(head);
  head.name = 'enlarger-head';
  // ── фильтр: картонная рамка со стеклом ──
  const glassM = (ctx.mats.get('glass') as THREE.MeshStandardMaterial).clone(),
    makeCard = () => {
      const real = ctx.assets.has('filter_card'),
        w = new THREE.Group(),
        o = take(ctx, 'filter_card', r => {
        for (const s of [-1, 1]) r.box('card', 0.0125, 0.0016, 0.1, s * 0.03125).box('card', 0.05, 0.0016, 0.025, 0, 0, s * 0.0375);
        r.sub('glass', 0, 0.0008, 0, q => q.box('glass', 0.05, 0.0004, 0.05));
      });
      const g = find(o, 'glass');
      if (g) {
        dyn(g);
        g.traverse(q => {
          if ((q as THREE.Mesh).isMesh) (q as THREE.Mesh).material = glassM;
        });
      }
      // модель стоит лицом к зрителю, окно на высоте .042; в пазах рамка лежит ярлыком к зрителю
      if (real) {
        o.rotation.x = Math.PI / 2;
        o.position.z = -(g?.position.y ?? 0.042);
      }
      w.add(o);
      return meld(w);
    },
    card = dyn(makeCard());
  glassM.opacity = 0.72;
  glassM.name = 'filterGlass';
  card.visible = false;
  lens.add(card);
  const box = take(ctx, 'filter_box', r => r.box('cardboard', 0.09, 0.05, 0.12).box('card', 0.08, 0.02, 0.1, 0, 0.045));
  box.position.set(1.765, BENCH.y, -1.93);
  box.rotation.y = 0.12;
  ctx.fixed.add(box);
  const placeCard = (k: number) => {
      // снизу спереди к держателю, потом ровно назад в пазы
      const a = clamp(k / 0.55, 0, 1),
        b = clamp((k - 0.5) / 0.5, 0, 1),
        e = a * a * (3 - 2 * a),
        s = 1 - (1 - b) * (1 - b);
      card.position.set(seat.x + 0.16 * (1 - e), seat.y - 0.07 * (1 - e), seat.z + 0.02 + 0.1 * (1 - s) + 0.1 * (1 - e));
      card.rotation.set(0.5 * (1 - e), 0.5 * (1 - e), -0.35 * (1 - e));
      card.visible = k > 0.01;
    },
    slide = new Hinge(placeCard),
    gate = new Hinge(k => {
      carrier.position.x = cx + OUT * (1 - k);
    });
  gate.k = gate.to = 1;
  let k = ctx.env.height,
    fk = 0.5,
    inside: FilterId | null = null,
    turn = 0;
  const focus = new Spring(0.5, 26, 0.9),
    nod = new Spring(0, 34, 0.3),
    c0 = crank.rotation.x,
    n0 = knob.rotation.x;
  const seatHead = () => {
      head.position.y = hy + (HEAD.high - HEAD.low) * k;
      crank.rotation.x = c0 - k * Math.PI * 9;
    },
    seatLens = () => {
      const d = (focus.x - 0.5) * 0.016;
      lens.position.y = ly + d;
      bellows.scale.y = bs * (hung ? (len - d) / len : (len + d) / len);
      if (!hung) bellows.position.y = by + d;
      knob.rotation.x = n0 + focus.x * Math.PI * 5;
    };
  seatHead();
  seatLens();
  /** Каждая смена фильтра ждёт предыдущую. */
  let queue = Promise.resolve();
  const swap = async (n: FilterId | null) => {
    if (n === inside) return;
    if (inside !== null) {
      sound(ctx, 'filter', head, 0.7, 0.92);
      await slide.go(0, 0.32);
    }
    inside = n;
    if (n === null) return;
    glassM.color.set(TINT[n]);
    sound(ctx, 'filter', head);
    await slide.go(1, 0.5);
    nod.v += 0.25;
  };
  return {
    obj: head,
    /** Высота объектива над листом, м. */
    lens: () => HEAD.low + (HEAD.high - HEAD.low) * k,
    api: {
      height(v: number) {
        v = clamp(v, 0, 1);
        if (v === k) return;
        turn = 0.2;
        k = v;
        seatHead();
        ctx.shadowsDirty();
      },
      focus(v: number) {
        fk = clamp(v, 0, 1);
      },
      async carrier(on: boolean) {
        if (on === gate.to > 0.5) return;
        sound(ctx, 'carrier', carrier, 1, on ? 1 : 0.94);
        await gate.go(on ? 1 : 0, 0.45);
        if (on) nod.v += 0.5;
      },
      filter(n: FilterId | null) {
        return (queue = queue.then(() => swap(n)));
      },
      obj: head as THREE.Object3D,
    },
    update(dt: number) {
      if (!focus.still(fk)) {
        focus.step(fk, dt);
        seatLens();
      }
      // голова чуть вздрагивает от толчка и дрожит на ходу
      if (turn > 0) {
        turn -= dt;
        nod.v += Math.sin(k * 900) * 0.02;
      }
      if (!nod.still(0)) head.rotation.x = clamp(nod.step(0, dt), -0.05, 0.05) * 0.12;
    },
  };
}
/** Негатив Сола на белом поле: силуэты в дверях, тёмное и светлое наоборот. */
function solPicture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 102;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b655a';
  g.fillRect(0, 0, 128, 102);
  g.filter = 'blur(2px)';
  g.fillStyle = '#2a2722';
  g.fillRect(8, 0, 34, 70);
  g.fillRect(90, 10, 26, 48);
  g.fillStyle = '#d9d2c0';
  for (const [x, y, s] of [[56, 40, 1], [76, 46, 0.85]]) {
    g.beginPath();
    g.ellipse(x, y, 6 * s, 8 * s, 0, 0, 7);
    g.ellipse(x, y + 34 * s, 13 * s, 26 * s, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#a69e8d';
  g.fillRect(0, 84, 128, 18);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function createSolEnlarger(ctx: Ctx) {
  const at = AT.enlarger2,
    top = 0.4,
    W = 0.2,
    D = 0.16,
    z = 0.04,
    paperY = 0.031,
    model = take(ctx, 'enlarger_old', r => {
      r.box('oak', 0.46, 0.024, 0.52).cyl('brassOld', 0.016, 0.016, 1.05, 0, 0.024, -0.2, 16);
      r.sub('head', 0, 0, 0, h =>
        h.box('castIron', 0.07, 0.07, 0.08, 0, 0.55, -0.2).box('castIron', 0.03, 0.03, 0.2, 0, 0.57, -0.1).cyl('enamelBlack', 0.03, 0.075, 0.11, 0, 0.45, z, 24).cyl('brassOld', 0.02, 0.022, 0.05, 0, top, z, 20).cyl('enamelBlack', 0.08, 0.08, 0.05, 0, 0.56, z, 28)
          .add('enamelBlack', new THREE.SphereGeometry(0.085, 24, 14), 0, 0.66, z).cyl('enamelBlack', 0.025, 0.03, 0.05, 0, 0.73, z, 16),
      );
    });
  model.position.set(...at);
  ctx.fixed.add(model);
  // лист лежит на своей доске
  const pad = new THREE.Mesh(new THREE.BoxGeometry(W + 0.03, 0.005, D + 0.03), ctx.mats.get('enamelWhite'));
  pad.position.set(at[0], at[1] + paperY - 0.0035, at[2] + z);
  pad.receiveShadow = true;
  ctx.fixed.add(pad);
  // луч: четыре грани пирамиды и картинка на листе, сложением; источников света нет
  const tint = new THREE.Color(1, 0.88, 0.68),
    beamM = new THREE.ShaderMaterial({
      name: 'solBeam',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      uniforms: { uK: { value: 0 }, uTint: { value: tint } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'varying vec2 vUv; uniform float uK; uniform vec3 uTint; void main() { float e = sin( vUv.x * 3.1416 ); gl_FragColor = vec4( uTint * uK * e * mix( 0.06, 0.012, vUv.y ), 1.0 ); }',
    }),
    pos: number[] = [],
    uv: number[] = [],
    h = top - paperY;
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // боковые грани и две диагональные плоскости: воздух внутри не пустой
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) {
    const p = (i: number, k: number) => [(corner[i][0] * (0.012 + k * (W / 2 - 0.012))), paperY + h * (1 - k), z + corner[i][1] * (0.012 + k * (D / 2 - 0.012))],
      [A, B, C, E] = [p(a, 0), p(b, 0), p(b, 1), p(a, 1)];
    pos.push(...A, ...B, ...C, ...A, ...C, ...E);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const cone = dyn(new THREE.Mesh(g, beamM)),
    spotM = new THREE.MeshBasicMaterial({ name: 'solSpot', map: solPicture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    spot = dyn(new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), spotM));
  spot.position.set(0, paperY + 0.0012, z);
  cone.renderOrder = 8;
  spot.renderOrder = 2;
  const light = dyn(new THREE.Group());
  light.name = 'sol-beam';
  light.visible = false;
  light.position.set(...at);
  light.add(cone, spot);
  ctx.live.add(light);
  let left = 3,
    on = false,
    k = 0,
    n = 0;
  return {
    update(dt: number) {
      left -= dt;
      if (left < 0) {
        n++;
        // светит, пока Сол у своего увеличителя: выдержка 9–14 с, потом возится с листом
        const P = ctx.entities.people;
        on = !on && P.here('sol') && P.head('sol').x > 1.5;
        left = on ? 9 + ((n * 7) % 5) : 6 + ((n * 5) % 7);
      }
      const to = on ? 1 - 0.75 * ctx.env.white : 0;
      if (k === to) return;
      k = damp(k, to, 14, dt);
      if (Math.abs(k - to) < 0.004) k = to;
      light.visible = k > 0;
      beamM.uniforms.uK.value = k;
      spotM.color.copy(tint).multiplyScalar(k * 0.75);
    },
  };
}
