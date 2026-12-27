// Общая основа эффектов: атлас спрайтов с нормалями и пачка спрайтов — один вызов отрисовки на пачку.
// Клуб дыма — кусок «ваты» с настоящим рельефом: свет падает на него как на объёмное тело, хотя это плоский лист к камере.
import * as THREE from 'three';
import { rng } from '../core/anim';
import type { Ctx } from '../core/types';
/** Ячейки атласа 4×4. */
export const CELL = {
  puff: 0, // 0–3
  feather: 4, mote: 5, birdUp: 6, birdDown: 7,
  crumb: 8, drop: 9, bubble: 10, spark: 11,
} as const;
const N = 128;
function puff(out: Uint8Array, cell: number) {
  const r = rng(40 + cell * 7),
    balls: [number, number, number, number][] = [[0, 0, 0, 0.66]];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + r(),
      d = 0.26 + 0.3 * r(),
      s = 0.2 + 0.14 * r();
    balls.push([Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() * 0.22, Math.min(s, 0.93 - d)]);
  }
  const X = (cell % 4) * N,
    Y = (cell >> 2) * N;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * 2 - 1,
        y = ((j + 0.5) / N) * 2 - 1;
      let w = 0, nx = 0, ny = 0, nz = 0, a = 0;
      for (const [bx, by, bz, br] of balls) {
        const dx = (x - bx) / br,
          dy = (y - by) / br,
          q = 1 - dx * dx - dy * dy;
        if (q <= 0) continue;
        const z = Math.sqrt(q),
          k = Math.exp(9 * (bz + z * br)) * q;
        w += k;
        nx += dx * k;
        ny += dy * k;
        nz += z * k;
        a = 1 - (1 - a) * (1 - Math.min(1, q * 0.85));
      }
      const o = ((Y + j) * N * 4 + X + i) * 4,
        l = Math.hypot(nx, ny, nz) || 1;
      out[o] = (w ? (nx / l) * 0.5 + 0.5 : 0.5) * 255;
      out[o + 1] = (w ? (ny / l) * 0.5 + 0.5 : 0.5) * 255;
      out[o + 2] = (w ? nz / l : 1) * 255;
      out[o + 3] = a * a * (3 - 2 * a) * 255;
    }
}
/** Фигурка: силуэт с холста, «надутый» размытием. flat — без рельефа. */
function glyph(out: Uint8Array, cell: number, draw: (x: CanvasRenderingContext2D) => void, flat = false) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.translate(N / 2, N / 2);
  x.scale(N / 2, N / 2);
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineCap = x.lineJoin = 'round';
  draw(x);
  const src = x.getImageData(0, 0, N, N).data,
    al = new Float32Array(N * N);
  let h = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) h[i] = al[i] = src[(N * (N - 1 - Math.floor(i / N)) + (i % N)) * 4 + 3] / 255;
  for (let p = 0; p < 3; p++)
    for (const s of [1, N]) {
      const t = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) {
        let a = 0;
        for (let k = -5; k <= 5; k++) a += h[i + k * s] ?? 0;
        t[i] = a / 11;
      }
      h = t;
    }
  const X = (cell % 4) * N,
    Y = (cell >> 2) * N;
  for (let i = 0; i < N * N; i++) {
    const nx = flat ? 0 : ((h[i - 1] ?? 0) - (h[i + 1] ?? 0)) * 14,
      ny = flat ? 0 : ((h[i - N] ?? 0) - (h[i + N] ?? 0)) * 14,
      l = Math.hypot(nx, ny, 1),
      o = ((Y + Math.floor(i / N)) * N * 4 + X + (i % N)) * 4;
    out[o] = ((nx / l) * 0.5 + 0.5) * 255;
    out[o + 1] = ((ny / l) * 0.5 + 0.5) * 255;
    out[o + 2] = (1 / l) * 255;
    out[o + 3] = al[i] * 255;
  }
}
function atlas() {
  const d = new Uint8Array(N * N * 16 * 4),
    poly = (x: CanvasRenderingContext2D, pts: number[][]) => {
      x.beginPath();
      pts.forEach(p => x.lineTo(p[0], p[1]));
      x.closePath();
      x.fill();
    },
    star = (x: CanvasRenderingContext2D, n: number, a: number, b: number) =>
      poly(x, Array.from({ length: n * 2 }, (_, i) => {
        const w = (i / n) * Math.PI - Math.PI / 2,
          q = i % 2 ? b : a;
        return [Math.cos(w) * q, Math.sin(w) * q];
      })),
    dot = (x: CanvasRenderingContext2D, a: number, b: number, r: number) => {
      x.beginPath();
      x.arc(a, b, r, 0, 7);
      x.fill();
    };
  for (let i = 0; i < 4; i++) puff(d, i);
  glyph(d, CELL.feather, x => {
    x.beginPath();
    x.moveTo(-0.86, 0.3);
    x.bezierCurveTo(-0.5, -0.5, 0.4, -0.62, 0.86, -0.2);
    x.bezierCurveTo(0.5, 0.1, -0.2, 0.42, -0.62, 0.26);
    x.fill();
    x.lineWidth = 0.05;
    x.beginPath();
    x.moveTo(-0.95, 0.42);
    x.quadraticCurveTo(-0.3, 0, 0.7, -0.2);
    x.stroke();
  });
  glyph(d, CELL.mote, x => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 0.9);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.35, 'rgba(255,255,255,.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(-1, -1, 2, 2);
  }, true);
  // голубь издали: крылья вверх и вниз
  for (const [cell, w] of [[CELL.birdUp, -0.62], [CELL.birdDown, 0.42]])
    glyph(d, cell, x => {
      x.beginPath();
      x.ellipse(0, 0.04, 0.3, 0.13, 0, 0, 7);
      x.fill();
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(s * 0.05, -0.04);
        x.quadraticCurveTo(s * 0.45, w * 0.9, s * 0.92, w);
        x.quadraticCurveTo(s * 0.55, w * 0.3 + 0.12, s * 0.12, 0.14);
        x.fill();
      }
    }, true);
  glyph(d, CELL.crumb, x => poly(x, [[-0.7, 0.1], [-0.4, -0.55], [0.2, -0.7], [0.72, -0.15], [0.5, 0.5], [-0.2, 0.68]]));
  glyph(d, CELL.drop, x => {
    x.beginPath();
    x.moveTo(0, -0.86);
    x.bezierCurveTo(0.2, -0.35, 0.58, -0.05, 0.58, 0.3);
    x.arc(0, 0.3, 0.58, 0, Math.PI);
    x.bezierCurveTo(-0.58, -0.05, -0.2, -0.35, 0, -0.86);
    x.fill();
  });
  glyph(d, CELL.bubble, x => {
    x.globalAlpha = 0.42;
    dot(x, 0, 0, 0.82);
    x.globalAlpha = 1;
    x.lineWidth = 0.1;
    x.beginPath();
    x.arc(0, 0, 0.77, 0, 7);
    x.stroke();
    dot(x, -0.3, -0.32, 0.17);
  });
  glyph(d, CELL.spark, x => star(x, 4, 0.92, 0.17), true);
  const t = new THREE.DataTexture(d, N * 4, N * 4);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const VERT = /* glsl */ `
attribute vec4 iPos; attribute vec4 iBox; attribute vec4 iCol; attribute vec2 iKind;
varying vec2 vUv; varying vec4 vCol; varying vec3 vL; varying float vGlow;
uniform vec3 uSun; uniform vec2 uNear;
void main() {
  vec4 v = viewMatrix * vec4(iPos.xyz, 1.);
  float s = sin(iBox.z), c = cos(iBox.z);
  // у самой камеры лист растворяется: не закрывает экран и не тратит заливку
  float a = smoothstep(uNear.x, uNear.y, -v.z);
  vec2 q = position.xy * iBox.xy;
  v.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * step(.004, a * iCol.a);
  // свет разворачиваем в оси листа: рельеф не вращается вместе с ним
  vec3 l = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
  vL = vec3(c * l.x + s * l.y, -s * l.x + c * l.y, l.z);
  vUv = (position.xy * .5 + .5 + vec2(mod(iKind.x, 4.), floor(iKind.x / 4. + .01))) * .25;
  vCol = vec4(iCol.rgb, iCol.a * a); vGlow = iKind.y;
  gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */ `
uniform sampler2D tMap; uniform vec3 uLit, uDim;
varying vec2 vUv; varying vec4 vCol; varying vec3 vL; varying float vGlow;
void main() {
  vec4 t = texture2D(tMap, vUv);
  float a = t.a * vCol.a;
  if (a < .006) discard;
  vec3 n = vec3(t.xy * 2. - 1., t.z);
  float w = dot(n, vL) * .5 + .5; w *= w;
  // тень гуще и насыщеннее самого цвета: облако читается и на белой стене
  vec3 c = vCol.rgb, dark = c * c * .10 + c * .36;
  c = mix(mix(dark, c, smoothstep(.04, .42, w)), mix(c * 1.2, vec3(1.12), .20), smoothstep(.40, .92, w)) * mix(uDim, uLit, w);
  c = mix(c, vCol.rgb * (1. + vGlow * 1.4), min(vGlow, 1.));
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let shared: { tex: THREE.Texture; uSun: THREE.IUniform; uLit: THREE.IUniform<THREE.Color>; uDim: THREE.IUniform<THREE.Color> } | null = null;
export const light = () => (shared ??= {
  tex: atlas(),
  uSun: { value: new THREE.Vector3(0.45, 0.85, 0.5) },
  uLit: { value: new THREE.Color(1, 1, 1) },
  uDim: { value: new THREE.Color(1, 1, 1) },
});
const STRIDE = 14;
/** Пачка спрайтов: begin → add… → end каждый кадр, пока есть что рисовать. */
export class Batch {
  mesh: THREE.Mesh;
  private data: Float32Array;
  private buf: THREE.InstancedInterleavedBuffer;
  private geo = new THREE.InstancedBufferGeometry();
  n = 0;
  constructor(ctx: Ctx, public max: number, name: string, near: [number, number], order: number) {
    const L = light(),
      g = this.geo,
      q = 0.4142;
    // восьмиугольник вместо квадрата: углы пустые, заливать их незачем
    g.setAttribute('position', new THREE.Float32BufferAttribute([1, q, 0, q, 1, 0, -q, 1, 0, -1, q, 0, -1, -q, 0, -q, -1, 0, q, -1, 0, 1, -q, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    this.data = new Float32Array(max * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    g.setAttribute('iBox', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
    g.setAttribute('iCol', new THREE.InterleavedBufferAttribute(this.buf, 4, 8));
    g.setAttribute('iKind', new THREE.InterleavedBufferAttribute(this.buf, 2, 12));
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      name: 'sprite:' + name,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { tMap: { value: L.tex }, uSun: L.uSun, uLit: L.uLit, uDim: L.uDim, uNear: { value: new THREE.Vector2(...near) } },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.name = 'fx:' + name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    ctx.live.add(this.mesh);
  }
  begin() {
    this.n = 0;
  }
  add(x: number, y: number, z: number, sx: number, sy: number, rot: number, c: ArrayLike<number>, a: number, cell: number, glow = 0) {
    if (this.n >= this.max || a <= 0.004) return;
    const d = this.data,
      o = this.n++ * STRIDE;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 4] = sx;
    d[o + 5] = sy;
    d[o + 6] = rot;
    d[o + 8] = c[0];
    d[o + 9] = c[1];
    d[o + 10] = c[2];
    d[o + 11] = a;
    d[o + 12] = cell;
    d[o + 13] = glow;
  }
  end() {
    this.mesh.visible = this.n > 0;
    this.geo.instanceCount = this.n;
    if (!this.n) return;
    this.buf.clearUpdateRanges();
    this.buf.addUpdateRange(0, this.n * STRIDE);
    this.buf.needsUpdate = true;
  }
}
