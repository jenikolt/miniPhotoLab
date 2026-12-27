import * as THREE from 'three';
import type { Quality } from './types';
export const FOV = 26;
export function pickQuality(): Quality {
  const mobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/.test(navigator.userAgent),
    q = new URLSearchParams(location.search).get('quality') ?? saved();
  const level = Math.max(0, Math.min(2, q !== null && q !== '' ? +q : mobile ? 1 : 2)) as 0 | 1 | 2;
  return { mobile, level, shadow: [1024, 2048, 4096][level] };
}
function saved() {
  try {
    return localStorage.getItem('lat:quality');
  } catch {
    return null;
  }
}
/** Рендерер, камера, корни областей, подстройка разрешения. Свет и постобработка — у художника (src/art). */
export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  fixed = new THREE.Group();
  live = new THREE.Group();
  onResize: ((w: number, h: number, pr: number) => void) | null = null;
  scale = 1;
  /** Свободная от интерфейса часть экрана, пиксели: туда смещается середина кадра. */
  free = { x: 0, y: 0, w: 1, h: 1 };
  private slow = 0;
  private fast = 0;
  constructor(
    canvas: HTMLCanvasElement,
    public quality: Quality,
    qa: boolean,
  ) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // сглаживание — в цели постобработки
      powerPreference: 'high-performance',
      preserveDrawingBuffer: qa,
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.debug.checkShaderErrors = qa;
    r.info.autoReset = false;
    this.scene.background = new THREE.Color(0xa39a8b);
    this.fixed.name = 'fixed';
    this.live.name = 'live';
    this.scene.add(this.camera, this.fixed, this.live);
    this.free = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth,
      h = innerHeight,
      pr = Math.min(devicePixelRatio, [1, 1.5, 2][this.quality.level]) * this.scale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.frame();
    this.onResize?.(w, h, pr);
  }
  /** Середина кадра — в середине свободной части. */
  frame() {
    const w = innerWidth,
      h = innerHeight,
      f = this.free,
      c = this.camera;
    c.aspect = w / h;
    c.setViewOffset(w, h, w / 2 - (f.x + f.w / 2), h / 2 - (f.y + f.h / 2), w, h);
    c.updateProjectionMatrix();
  }
  /** Подстройка разрешения под видеокарту; ms — среднее время кадра при цели 60 к/с. */
  adapt(ms: number, dt: number) {
    if (ms > 26) {
      this.slow += dt;
      this.fast = 0;
    } else if (ms < 18) {
      this.fast += dt;
      this.slow = 0;
    } else this.slow = this.fast = 0;
    if (this.slow > 2 && this.scale > 0.55) {
      this.scale = Math.max(0.55, this.scale - 0.12);
      this.slow = 0;
      this.resize();
    } else if (this.fast > 15 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.08);
      this.fast = 0;
      this.resize();
    }
  }
}
