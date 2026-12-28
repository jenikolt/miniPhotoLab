// Поезд надземки: раз в 60–100 с три вагона идут мимо окна. Ведёт env.train, свет окон бежит по левой стене и полу.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { LOFT, WINDOW as W } from '../layout';
import { clamp, rng } from '../../core/anim';
import { EL } from './base';
import { City } from './city-kit';
import { KIND, U } from './city-mat';
import { absorb } from './absorb';
const CARS = 3,
  LEN = 6.12,
  HALF = (CARS * LEN) / 2,
  SPEED = 4.2,
  /** Путь виртуального поезда: гул слышен раньше, чем виден первый вагон. */
  FAR = 27,
  MID = (W.x0 + W.x1) / 2;
export function createTrain(ctx: Ctx, city: THREE.Object3D) {
  const obj = new THREE.Group(),
    k = new City(ctx, obj, 5);
  obj.name = 'train';
  obj.userData.dynamic = true;
  for (let i = 0; i < CARS; i++) {
    k.at((i - (CARS - 1) / 2) * LEN, 0, 0);
    if (ctx.assets.has('el_car')) absorb(ctx, k, 'el_car', i + 1);
    else car(k, i + 1);
  }
  k.done('train', { dynamic: true });
  obj.position.set(99, EL.y, EL.z);
  obj.visible = false;
  city.add(obj);
  const glow = createRunningLight(ctx),
    r = rng(1948),
    at = new THREE.Vector3();
  let x = 0,
    dir = -1,
    run = false,
    next = 14,
    spark = 0;
  /** Пустить поезд сейчас. from — где середина состава (для съёмки). */
  const go = (from?: number, way?: number) => {
    dir = way ?? -dir;
    x = from ?? MID - dir * FAR;
    run = true;
  };
  ctx.scene.userData.train = { go, get x() { return x; } };
  return (dt: number) => {
    const { env } = ctx;
    if (!run) {
      env.train = 0;
      next -= dt;
      if (next <= 0) go();
      else return;
    }
    x += dir * SPEED * dt;
    const d = Math.max(0, Math.abs(x - MID) - HALF),
      q = clamp(1 - d / (FAR - HALF), 0, 1);
    env.train = q * q * (3 - 2 * q);
    if ((x - MID) * dir > FAR) {
      run = false;
      next = 60 + r() * 40;
      env.train = 0;
    }
    const seen = run && Math.abs(x) < EL.end + HALF;
    obj.visible = glow.mesh.visible = seen;
    U.uTrain.value.set(x, HALF, 0);
    if (!seen) return;
    obj.position.x = x;
    // вагоны чуть раскачиваются на стыках
    obj.position.y = EL.y + Math.abs(Math.sin(x * 1.64)) * 0.006;
    obj.rotation.x = Math.sin(x * 1.1) * 0.006;
    U.uTrain.value.z = clamp((EL.end + HALF - Math.abs(x)) / 3, 0, 1);
    glow.uX.value = x;
    // токоприёмник искрит на стыках контактного рельса
    spark -= dt;
    if (spark <= 0) {
      spark = 0.5 + r() * 1.3;
      const sx = x + (Math.floor(r() * CARS) - 1) * LEN + (r() < 0.5 ? -1.9 : 1.9);
      if (Math.abs(sx) < EL.end) ctx.fx.burst('spark', at.set(sx, EL.y + 0.03, EL.z + 0.66), 7);
    }
  };
}
/** Вагон 1900-х годов, ещё ходивший в 1948: клёпаный борт, фонарь на крыше, площадки. Низ y = 0 — головка рельса. */
function car(k: City, seed: number) {
  const m = k.m,
    L = 2.94,
    w = 0.52,
    body = 0x3c3a28,
    y0 = 0.2,
    y1 = 1.02;
  k.paint(body, KIND.plain, -1);
  k.box(m, -L, y0, -w, L, 0.5, w);
  k.box(m, -L, 0.86, -w, L, y1, w);
  for (const s of [-1, 1]) {
    // простенки между окнами
    k.paint(body, KIND.plain, -1);
    for (let i = 0; i <= 13; i++) {
      const x = -L + 0.5 + (i * (2 * L - 1)) / 13;
      k.box(m, x - 0.04, 0.5, s * w - 0.02, x + 0.04, 0.86, s * w + 0.004);
    }
    for (const e of [-1, 1]) k.box(m, e < 0 ? -L : L - 0.46, 0.5, s * w - 0.02, e < 0 ? -L + 0.1 : L, 0.86, s * w);
    // двери на концах
    k.paint(0x2c2b20, KIND.plain, -1);
    for (const e of [-1, 1]) k.box(m, e * (L - 0.28) - 0.17, 0.24, s * w - 0.01, e * (L - 0.28) + 0.17, 0.55, s * w + 0.008);
    k.paint(0xffffff, KIND.car, 2.1, seed + (s > 0 ? 0 : 5));
    const a = -L + 0.1,
      b = L - 0.1,
      z = s * (w - 0.012);
    k.quad(m, [s * a, 0.5, z], [s * b, 0.5, z], [s * b, 0.86, z], [s * a, 0.86, z], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    k.paint(0xb99a4a, KIND.plain, -1);
    k.box(m, -L + 0.3, 0.47, s * w, L - 0.3, 0.482, s * w + 0.006);
    k.box(m, -0.5, 0.9, s * w, 0.5, 0.96, s * w + 0.005);
  }
  // крыша с фонарём верхнего света
  k.paint(0x4a4a48, KIND.plain, -1);
  k.box(m, -L - 0.08, y1, -w - 0.03, L + 0.08, y1 + 0.05, w + 0.03);
  k.box(m, -L + 0.2, y1 + 0.05, -0.27, L - 0.2, y1 + 0.2, 0.27);
  k.box(m, -L + 0.12, y1 + 0.2, -0.32, L - 0.12, y1 + 0.235, 0.32);
  k.paint(0xffc476, KIND.glow, -1.1);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const x = -L + 0.45 + (i * (2 * L - 0.9)) / 11;
    k.box(m, x - 0.13, y1 + 0.085, s * 0.272 - 0.003, x + 0.13, y1 + 0.17, s * 0.272 + 0.003);
  }
  // торцы: дверь, фонари
  for (const e of [-1, 1]) {
    k.paint(0xffcf8a, KIND.glow, -1.3);
    k.box(m, e * L - 0.004, 0.52, -0.1, e * L + 0.004, 0.86, 0.1);
    k.paint(0xfff2cf, KIND.glow, -3.5);
    k.rod(m, [e * L, 0.96, -0.3], [e * (L + 0.03), 0.96, -0.3], 0.04, 0.04, 8);
    k.paint(0x15171a, KIND.plain, -1);
    k.box(m, e * (L + 0.05) - 0.06, 0.2, -0.12, e * (L + 0.05) + 0.06, 0.28, 0.12);
    // тележка
    k.box(m, e * 1.9 - 0.42, 0.1, -0.36, e * 1.9 + 0.42, 0.2, 0.36);
    for (const u of [-0.27, 0.27]) for (const s of [-1, 1]) k.rod(m, [e * 1.9 + u, 0.1, s * 0.25], [e * 1.9 + u, 0.1, s * 0.31], 0.1, 0.1, 12);
  }
}
/** Свет окон поезда в комнате: точка стены или пола ищет окна вагона сквозь переплёт. Накладка поверх стены и пола. */
function createRunningLight(ctx: Ctx) {
  const uX = { value: 99 },
    f = (v: number) => v.toFixed(3),
    m = new THREE.ShaderMaterial({
      name: 'свет поезда',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uX },
      vertexShader: 'varying vec3 p, n; void main() { p = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `
uniform float uX; varying vec3 p, n;
void main() {
  float s = 0.0;
  for ( int i = 0; i < 5; i ++ ) {
    vec3 L = vec3( uX - ${f(HALF)} + 1.8 + float( i ) * ${f((2 * HALF - 3.6) / 4)}, 2.35, ${f(EL.z)} ) - p;
    float t = ( ${f(W.z)} - p.z ) / L.z; vec2 q = p.xy + L.xy * t;
    vec2 u = ( q - vec2( ${f(W.x0)}, ${f(W.y0)} ) ) / vec2( ${f(W.x1 - W.x0)}, ${f(W.y1 - W.y0)} );
    vec2 e = smoothstep( vec2( -0.03 ), vec2( 0.03 ), u ) * smoothstep( vec2( 1.03 ), vec2( 0.97 ), u ), g = abs( fract( u * vec2( 5.0 ) + 0.5 ) - 0.5 );
    float d = dot( L, L );
    s += e.x * e.y * smoothstep( 0.02, 0.11, min( g.x, g.y ) ) * max( dot( n, L ), 0.0 ) / sqrt( d ) * 26.0 / ( 6.0 + d );
  }
  gl_FragColor = vec4( vec3( 1.0, 0.70, 0.36 ) * s * ( n.y > 0.5 ? 0.95 : 0.34 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
    g = new THREE.BufferGeometry(),
    x = LOFT.x0 + 0.02,
    e = 0.005,
    V: number[] = [],
    N: number[] = [],
    quad = (a: number[][], n: number[]) => [0, 1, 2, 0, 2, 3].forEach(i => (V.push(...a[i]), N.push(...n)));
  quad([[x, 0.14, 1.3], [x, 0.14, -2.18], [x, 3.25, -2.18], [x, 3.25, 0.1]], [1, 0, 0]);
  quad([[LOFT.x0 + 0.03, e, 2.18], [LOFT.x1 - 0.03, e, 2.18], [LOFT.x1 - 0.03, e, -2.1], [LOFT.x0 + 0.03, e, -2.1]], [0, 1, 0]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'train_light';
  mesh.userData.dynamic = true;
  mesh.visible = false;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  ctx.live.add(mesh);
  return { mesh, uX };
}
