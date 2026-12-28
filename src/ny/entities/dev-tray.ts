// Ванночка 30×25 см с раствором. Раствор — настоящая мелкая вода на сетке: наклон гонит её к стенке, волна отражается и затухает.
import * as THREE from 'three';
import { AT, SINK, type TrayId } from '../layout';
import type { Ctx } from '../types';
import { damp } from '../../core/anim';
import { dyn, meld, Spring, take } from './dev-kit';
/** Дно, где лежит лист, и уровень раствора. */
const BED = 0.0123,
  LEVEL = 0.0265,
  NX = 27,
  NZ = 23,
  /** Средняя глубина для волны, м. */
  H = 0.0125,
  /** Наибольший наклон, рад. */
  TILT = 0.068;
export interface Tray {
  root: THREE.Object3D;
  slot: THREE.Object3D;
  rock(k: number): void;
  liquid(color: number, murk: number): void;
  update(dt: number): void;
}
const START: Record<TrayId, [number, number]> = { dev: [0xd8c79c, 0.08], stop: [0xe3d58c, 0.05], fix: [0xdfe6dc, 0.05], wash: [0xcfe0de, 0] };
/** Куда унесло рябь (x, z) и её время. Качают одну ванночку за раз, поэтому числа общие. */
const drift = { value: new THREE.Vector4() };
let shared: THREE.MeshStandardMaterial | null = null;
/** Стекло художника: блик живёт отдельно от прозрачности; цвет и плотность — в вершинах. */
function material(ctx: Ctx) {
  if (shared) return shared;
  const m = (shared = (ctx.mats.get('glass') as THREE.MeshStandardMaterial).clone());
  m.name = 'solution';
  m.color.set(0xffffff);
  m.vertexColors = true;
  m.opacity = 1;
  m.roughness = 0.07;
  m.side = THREE.FrontSide;
  // мелкая рябь и сетка света живут в пикселях: сила — по волнению в этом месте, узор уносит течением
  const base = m.onBeforeCompile;
  m.onBeforeCompile = function (this: THREE.Material, p, r) {
    base.call(m, p, r);
    p.uniforms.uDrift = drift;
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute float aStir; varying vec3 vStir;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStir = vec3(position.xz, aStir);');
    p.fragmentShader = p.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vStir; uniform vec4 uDrift;
/* два слоя изогнутых гребней; x, y — наклон, z — высота */
vec3 stirWave(vec2 p, float t) {
  vec3 s = vec3(0.0); vec2 d = vec2(0.92, 0.39); float k = 130.0, a = 1.0;
  for (int i = 0; i < 4; i++) {
    float w = dot(p, d) * k + t * (1.3 + float(i) * 0.7) + 1.7 * sin(dot(p, vec2(-d.y, d.x)) * k * 0.43 + float(i) * 2.1 + t * 0.6);
    s += vec3(d * cos(w), sin(w)) * a;
    d = mat2(-0.737, 0.676, -0.676, -0.737) * d; k *= 1.31; a *= 0.72;
  }
  return s;
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
vec3 stir = stirWave(vStir.xy - uDrift.xy, uDrift.z);
normal = normalize(normal + (viewMatrix * vec4(stir.x, 0.0, stir.y, 0.0)).xyz * vStir.z * 0.07);
{ /* сетка света на дне: узкие светлые жилки между гребнями */
  vec3 st2 = stirWave(vStir.yx * 0.8 + uDrift.yx * 0.6 + 0.31, uDrift.z * 0.8);
  float web = smoothstep(0.35, 1.5, stir.z) * smoothstep(-0.2, 1.1, st2.z) * vStir.z;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), web * 0.34);
  diffuseColor.a = min(0.85, diffuseColor.a + web * 0.1);
}`,
      );
  };
  m.customProgramCacheKey = () => 'dev-solution';
  m.needsUpdate = true;
  return m;
}
export function createTray(ctx: Ctx, id: TrayId): Tray {
  // зеркало на уровне раствора, край уходит в стенку
  const real = ctx.assets.has('tray'),
    [W, D, R, SLOPE] = real ? [0.3245, 0.2745, 0.04, 0.5] : [0.306, 0.256, 0.022, 0.28],
    model = take(ctx, 'tray', r => {
      r.box('enamelGrey', 0.3, 0.012, 0.25);
      for (const s of [-1, 1])
        r.add('enamelGrey', new THREE.BoxGeometry(0.008, 0.052, 0.27), s * 0.16, 0.03, 0, 0, 0, -s * 0.28).add('enamelGrey', new THREE.BoxGeometry(0.33, 0.052, 0.008), 0, 0.03, s * 0.135, s * 0.28);
      for (const s of [-1, 1]) r.box('enamelBlack', 0.352, 0.004, 0.008, 0, 0.054, s * 0.144).box('enamelBlack', 0.008, 0.004, 0.29, s * 0.17, 0.054, 0);
    }),
    root = dyn(new THREE.Group()),
    slot = new THREE.Object3D();
  root.name = 'tray:' + id;
  // на белом дне белый лист не виден: внутри и снаружи эмаль серая
  model.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.Material).name === 'enamelWhite') m.material = ctx.mats.tint('enamelWhite', 0x7d837f);
  });
  meld(model);
  root.position.set(AT[id][0], SINK.y, AT[id][2]);
  slot.name = 'slot:' + id;
  slot.position.y = BED + 0.0022;
  root.add(model, slot);

  // ── сетка раствора ──
  const N = NX * NZ,
    geo = new THREE.PlaneGeometry(W, D, NX - 1, NZ - 1).rotateX(-Math.PI / 2),
    P = geo.attributes.position as THREE.BufferAttribute,
    Nn = geo.attributes.normal as THREE.BufferAttribute,
    col = new THREE.BufferAttribute(new Float32Array(N * 4), 4),
    X = new Float32Array(N),
    Z = new Float32Array(N),
    h = new Float32Array(N),
    u = new Float32Array(N),
    w = new Float32Array(N),
    dx = W / (NX - 1),
    dz = D / (NZ - 1),
    mesh = new THREE.Mesh(geo, material(ctx));
  const stir = new THREE.BufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('aStir', stir);
  P.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('color', col);
  for (let i = 0; i < N; i++) {
    X[i] = P.getX(i);
    Z[i] = P.getZ(i);
    // угол квадратной сетки ложится на дугу
    const p = Math.max(0, Math.abs(X[i]) - (W / 2 - R)) / R,
      q = Math.max(0, Math.abs(Z[i]) - (D / 2 - R)) / R,
      k = p && q ? Math.max(p, q) / Math.hypot(p, q) : 1;
    if (k < 1) {
      P.setX(i, Math.sign(X[i]) * (W / 2 - R + p * k * R));
      P.setZ(i, Math.sign(Z[i]) * (D / 2 - R + q * k * R));
    }
  }
  const X1 = Float32Array.from({ length: N }, (_, i) => P.getX(i)),
    Z1 = Float32Array.from({ length: N }, (_, i) => P.getZ(i));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.21);
  mesh.position.y = LEVEL;
  mesh.renderOrder = 6;
  mesh.name = 'solution';
  root.add(mesh);

  const to = new THREE.Color(START[id][0]),
    now = to.clone();
  let murkTo = START[id][1],
    murk = murkTo,
    want = 0,
    idle = 9,
    awake = 3,
    paint = true,
    kids = 0;
  const tilt = new Spring(0, 9, 0.85),
    lazy = new Spring(0, 5, 0.5);
  /** Всплеск: кольцо от места, куда лёг лист. */
  const poke = (a: number) => {
    for (let i = 0; i < N; i++) {
      const e = Math.min(1, Math.hypot(X[i] / 0.095, Z[i] / 0.075));
      h[i] += a * (e < 1 ? -1 : 0.9) * (1 + 0.3 * Math.sin(X[i] * 60 + Z[i] * 37));
    }
    awake = 3;
  };
  // с глубиной волна бежит быстрее: гребень догоняет подошву и становится круче
  const deep = (c: number) => Math.max(0.0012, H + h[c] * 0.8),
    next = new Float32Array(N);
  const swim = (dt: number, sx: number, sz: number) => {
    const n = Math.max(1, Math.ceil(dt / 0.006)),
      t = dt / n,
      g = 9.8 * t,
      drag = Math.exp(-t * 1.5);
    for (let s = 0; s < n; s++) {
      // поток между ячейками: разность уровней плюс наклон дна
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NX; i++) {
          const c = j * NX + i;
          u[c] = i < NX - 1 ? (u[c] - g * ((h[c + 1] - h[c]) / dx + sx)) * drag : 0;
          w[c] = j < NZ - 1 ? (w[c] - g * ((h[c + NX] - h[c]) / dz + sz)) * drag : 0;
        }
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NX; i++) {
          const c = j * NX + i;
          let f = i < NX - 1 ? u[c] * deep(u[c] > 0 ? c : c + 1) : 0;
          if (i > 0) f -= u[c - 1] * deep(u[c - 1] > 0 ? c - 1 : c);
          let e = j < NZ - 1 ? w[c] * deep(w[c] > 0 ? c : c + NX) : 0;
          if (j > 0) e -= w[c - NX] * deep(w[c - NX] > 0 ? c - NX : c);
          next[c] = h[c] - t * (f / dx + e / dz);
        }
      let sum = 0;
      for (let c = 0; c < N; c++) sum += h[c] = Math.max(-0.0135, Math.min(0.02, next[c]));
      sum /= N;
      // вязкость гасит сеточную рябь
      for (let j = 0; j < NZ; j++)
        for (let i = 0; i < NX; i++) {
          const c = j * NX + i;
          h[c] += 0.06 * ((h[i ? c - 1 : c] + h[i < NX - 1 ? c + 1 : c] + h[j ? c - NX : c] + h[j < NZ - 1 ? c + NX : c]) * 0.25 - h[c]) - sum;
        }
    }
  };
  const show = () => {
    let a = 0;
    const base = 0.17 + 0.5 * murk;
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const c = j * NX + i,
          l = h[i ? c - 1 : c],
          r = h[i < NX - 1 ? c + 1 : c],
          b = h[j ? c - NX : c],
          d = h[j < NZ - 1 ? c + NX : c],
          e = i === 0 || i === NX - 1 || j === 0 || j === NZ - 1,
          y = h[c] + (e ? 0.0012 : 0);
        a = Math.max(a, Math.abs(h[c]));
        P.setXYZ(c, X1[c] * (1 + (SLOPE * y) / (W / 2)), y, Z1[c] * (1 + (SLOPE * y) / (D / 2)));
        // наклон зеркала преувеличен: блик фонаря должен бежать вместе с волной
        const nx = ((l - r) / (2 * dx)) * 2.6,
          nz = ((b - d) / (2 * dz)) * 2.6,
          s = 1 / Math.sqrt(nx * nx + nz * nz + 1),
          run = Math.min(1, Math.hypot(u[c], w[c]) * 7 + Math.abs(h[c]) * 40);
        Nn.setXYZ(c, nx * s, s, nz * s);
        stir.array[c] += (run - stir.array[c]) * (run > stir.array[c] ? 0.35 : 0.06);
        if (stir.array[c] > 0.02) a = Math.max(a, 0.001);
        // гребень собирает свет, глубокое место темнее, у стенки — кромка
        const lit = Math.min(1, Math.max(0, (4 * h[c] - l - r - b - d) * 420)),
          thick = Math.min(1.8, Math.max(0, (H + h[c] * 1.5) / H)),
          // склон к фонарю светлее, от фонаря темнее: гребень читается и без блика
          tone = Math.max(-0.5, Math.min(0.5, nz * 0.5 - nx * 0.9)),
          k = (e ? 0.45 : 1 - Math.max(0, thick - 1) * 0.25) * (tone < 0 ? 1 + tone * 1.5 : 1);
        col.setXYZW(c, Math.min(1, now.r * k + lit * 0.2 + Math.max(0, tone) * 0.3), Math.min(1, now.g * k + lit * 0.2 + Math.max(0, tone) * 0.3), Math.min(1, now.b * k + lit * 0.2 + Math.max(0, tone) * 0.3), Math.min(0.75, base * thick + (e ? 0.32 : 0) + lit * 0.15 + Math.abs(tone) * 0.55));
      }
    stir.needsUpdate = P.needsUpdate = Nn.needsUpdate = col.needsUpdate = true;
    return a;
  };
  show();
  return {
    root,
    slot,
    rock(k) {
      want = Math.max(-1, Math.min(1, k));
      idle = 0;
      awake = 3;
    },
    liquid(c, m) {
      to.set(c);
      murkTo = Math.max(0, Math.min(1, m));
      paint = true;
    },
    update(dt) {
      if (slot.children.length !== kids) {
        kids = slot.children.length;
        poke(0.0028);
      }
      // палец ушёл — ванночка ложится сама
      idle += dt;
      if (idle > 0.3) want = damp(want, 0, 4, dt);
      if (paint) {
        const q = 1 - Math.exp(-3 * dt);
        now.lerp(to, q);
        murk += (murkTo - murk) * q;
        if (Math.abs(murk - murkTo) < 0.002 && Math.abs(now.r - to.r) + Math.abs(now.g - to.g) + Math.abs(now.b - to.b) < 0.004) paint = false;
      }
      if (awake <= 0 && !paint) return;
      awake -= dt;
      const was = tilt.x,
        a = tilt.step(want, dt),
        z = lazy.step(a, dt);
      // наклон ощущается через перекат по краю: ванночка опирается то на левое, то на правое ребро
      root.rotation.set((z - a) * TILT * 0.35, 0, -a * TILT);
      root.position.y = SINK.y + (Math.sqrt(a * a + 0.004) - 0.0632) * TILT * 0.15;
      // лист чуть скользит по дну
      slot.position.x = z * 0.0035;
      slot.rotation.y = (z - a) * 0.012;
      const left = Math.min(dt, 0.05);
      // вода в наклонённой ванночке стекает вниз: наклон −z опускает правый край
      drift.value.x += u[N >> 1] * left * 0.5;
      drift.value.y += w[N >> 1] * left * 0.5;
      drift.value.z += left * 2.2;
      swim(left, -Math.tan(a * TILT) * 0.6, -Math.tan((z - a) * TILT * 0.35) + (a - was) * 0.02);
      if (show() > 0.0002) awake = Math.max(awake, 0.3);
    },
  };
}
