// Материал города: один на всё, что за стенами. Вечерний свет, кирпич, окна по сетке, комнаты из атласа, неон, поезд. Свет комнат сюда не попадает.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { BASE, EL, SIGN } from './base';
/** Вид поверхности (info.x). uv: у FACADE — номер окна и этажа, у ROOM и PRINT — место в атласе, у CAR и PANE — 0..1. info = вид, зерно, доля горящих окон, сила. */
export const KIND = { plain: 0, facade: 1, glow: 2, neon: 3, room: 4, car: 5, pane: 6, print: 7, brick: 8 } as const;
export const U = {
  uTime: { value: 0 },
  uSign: { value: 1 },
  /** Буква, которая искрит отдельно. */
  uBad: { value: 1 },
  /** Поезд: середина по x, полудлина, сила. */
  uTrain: { value: new THREE.Vector3(99, 9, 0) },
  tRooms: { value: null as THREE.Texture | null },
};
const f = (v: number) => v.toFixed(3);
const VERT = /* glsl */ `
attribute vec4 info; varying vec4 vInfo; varying vec3 vP, vN, vC; varying vec2 vU; varying float vLocal;
void main() {
  vec4 p = modelMatrix * vec4( position, 1.0 );
  vP = p.xyz; vN = mat3( modelMatrix ) * normal; vC = color; vU = uv; vInfo = info; vLocal = position.x;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = /* glsl */ `
uniform float uTime, uSign, uBad; uniform vec3 uTrain; uniform sampler2D tRooms;
varying vec4 vInfo; varying vec3 vP, vN, vC; varying vec2 vU; varying float vLocal;
float h1( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
float h2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float n2( vec2 p ) { vec2 i = floor( p ), u = fract( p ); u *= u * ( 3.0 - 2.0 * u ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), u.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + 1.0 ), u.x ), u.y ); }
/* сглаженный прямоугольник: 1 внутри; w — ширина точки экрана в тех же единицах */
float box( vec2 p, vec2 c, vec2 h, vec2 w ) { vec2 d = ( h - abs( p - c ) ) / max( w, 1e-4 ) + 0.5; return clamp( d.x, 0.0, 1.0 ) * clamp( d.y, 0.0, 1.0 ); }
vec3 warm( float k ) { return k < 0.55 ? vec3( 1.0, 0.62, 0.26 ) : k < 0.8 ? vec3( 1.0, 0.74, 0.42 ) : k < 0.92 ? vec3( 0.95, 0.86, 0.66 ) : vec3( 1.0, 0.45, 0.20 ); }
void main() {
  int kind = int( vInfo.x + 0.5 );
  if ( kind == 5 || vInfo.w < 0.0 ) if ( abs( vP.x ) > ${f(EL.end)} ) discard;
  float power = abs( vInfo.w );
  vec3 N = normalize( vN ), alb = vC, glow = vec3( 0.0 );
  if ( kind == 1 || kind == 8 ) { /* кирпич: пятна, полосы копоти, ряды кладки вблизи */
    vec2 q = abs( N.x ) > 0.5 ? vP.zy : vP.xy;
    alb *= 0.74 + 0.5 * n2( q * vec2( 3.1, 1.3 ) + vInfo.y ) * n2( q * 9.0 ) + 0.16 * n2( q * vec2( 14.0, 1.0 ) );
    float row = q.y / 0.028, w = fwidth( row ), odd = mod( floor( row ), 2.0 ) * 0.5, col = q.x / 0.085 + odd, wc = fwidth( col );
    float near = clamp( 1.6 - w * 3.0, 0.0, 1.0 );
    alb *= 1.0 + near * ( ( h2( vec2( floor( col ), floor( row ) ) ) - 0.5 ) * 0.5 - 0.30 * ( 1.0 - box( vec2( fract( col ), fract( row ) ), vec2( 0.5 ), vec2( 0.46, 0.40 ), vec2( wc, w ) ) ) );
  }
  float open = 0.0;
  if ( kind == 1 && vU.y > 0.0 ) {
    vec2 id = floor( vU ), q = fract( vU ), w = fwidth( vU );
    float a = h2( id + vInfo.y * 7.3 ), b = h2( id * 1.7 + vInfo.y * 3.1 + 5.0 ), hh = b < 0.5 ? 0.30 : 0.29;
    vec2 c = vec2( 0.5, 0.50 ), hs = vec2( 0.27, hh );
    open = box( q, c, hs, w );
    float sill = box( q, vec2( 0.5, c.y - hh - 0.035 ), vec2( 0.33, 0.028 ), w ), lint = box( q, vec2( 0.5, c.y + hh + 0.035 ), vec2( 0.31, 0.030 ), w );
    alb = mix( alb, vec3( 0.30, 0.28, 0.26 ), max( sill, lint ) * 0.8 );
    /* окно живёт: иногда гаснет и зажигается */
    float slow = floor( uTime / 37.0 + a * 9.0 ), on = step( h2( id + slow * ( b < 0.12 ? 1.0 : 0.0 ) + vInfo.y ), vInfo.z );
    vec2 r = ( q - c ) / hs; /* -1..1 внутри проёма */
    float frame = 1.0 - ( 1.0 - box( r, vec2( 0.0 ), vec2( 0.9, 0.93 ), w / hs ) ) - box( r, vec2( 0.0, 0.02 ), vec2( 1.0, 0.045 ), w / hs ) * 0.8;
    vec3 lamp = warm( a ), room = lamp * ( 0.55 + 0.55 * smoothstep( -0.8, 0.9, r.y ) );
    room *= 0.72 + 0.5 * n2( r * 2.2 + a * 40.0 );
    float shade = 1.0 - b * 1.7; if ( b > 0.45 ) room = mix( room, lamp * 0.62, smoothstep( -0.02, 0.02, r.y - shade ) * 0.75 ); /* штора роликом */
    if ( a > 0.62 ) room *= 0.55 + 0.45 * smoothstep( 0.45, 0.60, abs( r.x ) + 0.10 * sin( r.y * 7.0 ) ) + 0.35 * step( a, 0.72 ); /* занавески */
    if ( b > 0.2 && b < 0.27 ) { vec2 m = r - vec2( 0.25 * sin( uTime * 0.13 + a * 30.0 ), -0.35 ); room *= 1.0 - 0.85 * max( smoothstep( 0.34, 0.27, length( m * vec2( 1.0, 0.62 ) - vec2( 0.0, 0.42 ) ) ), smoothstep( 0.05, -0.02, abs( m.x ) - 0.42 + 0.35 * smoothstep( -0.2, 0.25, m.y ) ) * step( m.y, 0.15 ) ); }
    vec3 dark = mix( vec3( 0.010, 0.016, 0.034 ), vec3( 0.035, 0.055, 0.11 ), smoothstep( -1.0, 1.0, r.y + r.x * 0.4 ) );
    glow = open * frame * mix( dark, room * power, on ); alb *= 1.0 - open; alb += open * ( 1.0 - frame ) * vec3( 0.10, 0.09, 0.08 );
  }
  if ( kind == 2 ) { glow = vC * power; alb = vec3( 0.0 ); }
  if ( kind == 3 ) { float on = uSign * ( vInfo.y > 0.5 ? uBad : 1.0 ); glow = vC * ( 0.035 + on * power ); alb = vec3( 0.03 ); }
  if ( kind == 4 ) { /* комната из атласа */
    vec2 u = vU + vec2( sin( uTime * 1.7 + vInfo.y * 9.0 ) * 0.0006, 0.0 );
    vec3 t = texture2D( tRooms, u ).rgb; float k = 0.94 + 0.06 * sin( uTime * 2.3 + vInfo.y * 20.0 );
    glow = pow( t, vec3( 1.15 ) ) * power * k; alb = vec3( 0.0 );
  }
  if ( kind == 5 ) { /* окно вагона: свет и головы пассажиров */
    float s = vLocal * 2.6, id = floor( s ), r = h1( id + vInfo.y * 17.0 ); vec2 q = vec2( fract( s ) - 0.5 - ( r - 0.5 ) * 0.3, vU.y );
    float hy = 0.36 + 0.22 * h1( id * 3.3 + vInfo.y ), head = smoothstep( 0.17, 0.13, length( ( q - vec2( 0.0, hy ) ) * vec2( 1.0, 0.72 ) ) );
    float hat = step( 0.5, h1( id * 7.7 ) ) * step( abs( q.x ), 0.2 ) * step( abs( q.y - hy - 0.13 ), 0.035 ), body = step( q.y, hy - 0.08 ) * smoothstep( 0.36, 0.30, abs( q.x ) );
    float man = step( r, 0.62 ) * max( max( head, body ), hat );
    glow = vec3( 1.0, 0.80, 0.50 ) * power * ( 0.75 + 0.45 * vU.y ) * ( 1.0 - 0.86 * man ); alb = vec3( 0.0 );
  }
  if ( kind == 6 ) { /* рифлёное стекло мастерской: свет мягкий, внутри размытые тени */
    float a = h1( vInfo.y ), rib = 0.93 + 0.07 * sin( vP.x * 260.0 ) * clamp( 1.5 - fwidth( vP.x ) * 120.0, 0.0, 1.0 );
    float spot = exp( -6.0 * ( pow( vP.x * 0.9 - floor( vP.x * 0.9 ) - 0.5, 2.0 ) + pow( ( vP.y + 0.75 ) * 1.3, 2.0 ) ) );
    float sh = smoothstep( 0.25, 0.75, n2( vec2( vP.x * 2.4 + sin( uTime * 0.23 ) * 0.10, vP.y * 1.1 + 4.0 ) ) ) * smoothstep( -0.9, -1.7, vP.y );
    glow = mix( vec3( 0.020, 0.032, 0.065 ), vec3( 1.0, 0.66, 0.30 ) * ( 0.32 + 1.1 * spot ) * ( 1.0 - 0.7 * sh ) * ( 0.8 + 0.3 * a ), vInfo.z ) * rib * power; alb = vec3( 0.0 );
  }
  if ( kind == 7 ) { vec4 t = texture2D( tRooms, vU ); alb = mix( alb, vec3( 0.62, 0.56, 0.44 ), t.r * power * ( 0.55 + 0.45 * n2( vP.xy * 22.0 ) ) ); }
  /* свет вечера: синее небо сверху, жёлтые фонари снизу, вывеска, поезд */
  float up = N.y * 0.5 + 0.5, low = vP.y - ${f(BASE.street)};
  vec3 L = mix( vec3( 0.060, 0.070, 0.120 ), vec3( 0.235, 0.330, 0.640 ), up * up ) * 1.25 + vec3( 0.16, 0.22, 0.40 ) * max( dot( N, vec3( -0.55, 0.35, 0.75 ) ), 0.0 );
  L += vec3( 1.0, 0.56, 0.22 ) * 0.85 * exp( -low * 1.15 ) * ( 0.45 + 0.55 * n2( vP.xz * 0.9 ) ) * ( 1.0 - 0.45 * abs( N.y ) );
  vec3 s = vec3( ${f(SIGN.x)}, ${f(SIGN.y)}, ${f(SIGN.z + 0.35)} ) - vP; float d = dot( s, s );
  L += vec3( 1.0, 0.13, 0.06 ) * 0.75 * uSign * max( dot( N, s ) / sqrt( d ) * 0.8 + 0.2, 0.0 ) / ( 0.25 + d * ( 1.0 + 0.5 * d ) );
  if ( uTrain.z > 0.0 ) { vec3 t = vec3( clamp( vP.x, uTrain.x - uTrain.y, uTrain.x + uTrain.y ), 1.1, ${f(EL.z)} ) - vP; float e = dot( t, t );
    L += vec3( 1.0, 0.74, 0.42 ) * 1.1 * uTrain.z * max( dot( N, t ) / sqrt( e ) * 0.85 + 0.15, 0.0 ) / ( 0.6 + e ); }
  vec3 c = alb * L + glow;
  /* дымка: дальше — синее и светлее */
  float far = smoothstep( -6.2, -11.5, vP.z ); vec3 fog = mix( vec3( 0.120, 0.130, 0.205 ), vec3( 0.050, 0.075, 0.160 ), smoothstep( 0.0, 4.5, vP.y ) );
  if ( kind != 3 ) c = mix( c, fog, far * 0.62 );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let mat: THREE.ShaderMaterial | null = null;
export function cityMat() {
  if (!mat) {
    mat = new THREE.ShaderMaterial({ name: 'город', vertexShader: VERT, fragmentShader: FRAG, uniforms: U, vertexColors: true });
    mat.userData.info = true;
  }
  return mat;
}
/** Атлас: 4×4 комнаты и полоса надписей. Комнаты — рисунок assets/textures/ny/ny-rooms, без него тёплые заливки. */
export const ROOMS = 4;
const S = 1024,
  EXTRA = 256;
/** Место комнаты i в атласе: u0, v0, u1, v1. */
export function roomUV(i: number): [number, number, number, number] {
  const x = i % ROOMS,
    y = Math.floor(i / ROOMS) % ROOMS,
    c = S / ROOMS,
    m = 7,
    H = S + EXTRA;
  return [(x * c + m) / S, 1 - ((y + 1) * c - m) / H, ((x + 1) * c - m) / S, 1 - (y * c + m) / H];
}
/** Надписи полосы: [текст, x, y, ширина, высота] в точках атласа. */
const WORDS: [string, number, number, number, number][] = [
  ['BUTTONS · RIBBONS · TRIMMINGS', 0, 0, 1024, 84],
  ['HATS CLEANED', 0, 86, 500, 82],
  ['STORAGE', 512, 86, 300, 82],
  ['EAT', 824, 86, 190, 82],
  ['PIANOS · 3RD FLOOR', 0, 170, 620, 82],
  ['LOFT TO LET', 640, 170, 380, 82],
];
export function wordUV(i: number): [number, number, number, number] {
  const [, x, y, w, h] = WORDS[i],
    H = S + EXTRA;
  return [x / S, 1 - (S + y + h) / H, (x + w) / S, 1 - (S + y) / H];
}
export function roomsAtlas(ctx: Ctx) {
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S + EXTRA;
  const g = c.getContext('2d')!,
    t = ctx.assets.texture('ny-rooms');
  if (t?.image) g.drawImage(t.image as CanvasImageSource, 0, 0, S, S);
  else
    for (let i = 0; i < 16; i++) {
      const q = S / 4,
        x = (i % 4) * q,
        y = (i >> 2) * q,
        w = g.createRadialGradient(x + q / 2, y + q * 0.3, 10, x + q / 2, y + q / 2, q);
      w.addColorStop(0, '#ffd79a');
      w.addColorStop(1, '#7a3f16');
      g.fillStyle = w;
      g.fillRect(x, y, q, q);
    }
  g.fillStyle = '#000';
  g.fillRect(0, S, S, EXTRA);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (const [s, x, y, w, h] of WORDS) {
    g.font = `600 ${Math.round(h * 0.78)}px "Oswald", sans-serif`;
    g.fillText(s, x + w / 2, S + y + h * 0.54, w - 24);
  }
  const o = new THREE.CanvasTexture(c);
  o.colorSpace = THREE.SRGBColorSpace;
  o.anisotropy = 4;
  U.tRooms.value = o;
}
