// Снимок: съёмка объективом, скрытое изображение, пластина и отпечаток. Всё рисуется на видеокарте только когда меняется.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { FRAMES, GROUND, LENS, PLATE } from '../core/layout';
import { FRESH, LO, measure, PLATE_RGB, SPAN, type Process } from './model';
import { ADD, GROUND as GROUND_FRAG, LENS as LENS_FRAG, LOG, LOOK, VERT } from './glsl';
import { makePlate, makeSheet } from './objects';
import type { PhotoLab } from './types';
/** Где в мире стоит модель: на это расстояние от линзы наводят резкость. */
export const FOCUS = 2.32;
const SMALL = [54, 75] as const;
export function createPhoto(ctx: Ctx): PhotoLab {
  const r = ctx.renderer,
    q = ctx.quality.level,
    H = q > 1 ? 1536 : 1024,
    W = Math.round((H * PLATE.w) / PLATE.h / 4) * 4,
    gl = r.getContext(),
    half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'),
    HDR = half ? THREE.HalfFloatType : THREE.UnsignedByteType,
    target = (w: number, h: number, type: THREE.TextureDataType, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, ...o });
  // живой кадр объектива: вдвое меньше на телефоне, для матового стекла этого довольно
  const raw = target(W, H, HDR, { depthBuffer: true, samples: q ? 4 : 0 });
  raw.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  const lensed = target(W, H, HDR),
    sum = [target(W, H, HDR), target(W, H, HDR)],
    lat = target(W, H, THREE.UnsignedByteType, { generateMipmaps: false }),
    pic = () => target(W, H, THREE.UnsignedByteType, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
    front = pic(),
    through = pic(),
    print = pic(),
    ground = target(W >> 1, H >> 1, THREE.UnsignedByteType),
    tiny = target(SMALL[0], SMALL[1], THREE.UnsignedByteType);
  for (const t of [front, through, print]) {
    t.texture.colorSpace = THREE.NoColorSpace;
    t.texture.anisotropy = q > 1 ? 8 : 4;
  }
  const cam = new THREE.PerspectiveCamera(FRAMES.portrait.fov, PLATE.w / PLATE.h, 0.35, 40);
  cam.position.set(...LENS);
  let deep = false;
  const lens = (f: keyof typeof FRAMES) => {
    deep = f === 'group';
    cam.fov = FRAMES[f].fov;
    cam.lookAt(LENS[0] - 2.4, FRAMES[f].y, LENS[2]);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  lens('portrait');
  // полноэкранный проход
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new THREE.Mesh(tri),
    fs = new THREE.Scene(),
    fc = new THREE.Camera();
  mesh.frustumCulled = false;
  fs.add(mesh);
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }),
    draw = (m: THREE.Material, to: THREE.WebGLRenderTarget) => {
      const was = r.getRenderTarget(),
        auto = r.shadowMap.needsUpdate;
      mesh.material = m;
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(to);
      r.render(fs, fc);
      r.setRenderTarget(was);
      r.shadowMap.needsUpdate = auto;
    },
    range = { value: new THREE.Vector2(LO, SPAN) };
  const lensM = pass(LENS_FRAG, { tMap: { value: raw.texture }, tDepth: { value: raw.depthTexture }, uPx: { value: new THREE.Vector2(1 / W, 1 / H).multiplyScalar(1000) }, uDepth: { value: new THREE.Vector2(cam.near, cam.far) }, uFocus: { value: FOCUS }, uCoc: { value: 0.03 } }),
    addM = pass(ADD, { tMap: { value: lensed.texture }, tSum: { value: null }, uRgb: { value: new THREE.Vector3(...PLATE_RGB) }, uK: { value: 0 } }),
    logM = pass(LOG, { tSum: { value: null }, uRange: range }),
    groundM = pass(GROUND_FRAG, { tMap: { value: lensed.texture }, uOn: { value: 0 } }),
    copyM = pass('varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = vec4( texture2D( tMap, vUv ).rgb, 1.0 ); }', { tMap: { value: null } }),
    U: Record<string, THREE.IUniform> = { tLat: { value: lat.texture }, uRange: range, uHas: { value: 0 }, uDev: { value: 0 }, uUneven: { value: 0 }, uFix: { value: 0 }, uSun: { value: 0 }, uHard: { value: 1 }, uTone: { value: 0 }, uPfix: { value: 0 }, uPunch: { value: 1 }, uMode: { value: 0 } },
    lookM = pass(LOOK, U);
  // текстуры уже в sRGB: материал three сам переведёт их в линейный свет
  for (const t of [front, through, print]) (t.texture as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
  const plate = makePlate(front.texture, through.texture),
    sheet = makeSheet(print.texture),
    glass = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.w, PLATE.h), new THREE.MeshBasicMaterial({ name: 'ground', map: ground.texture, color: 0xffffff }));
  glass.position.set(...GROUND);
  glass.rotation.y = Math.PI / 2;
  glass.userData.dynamic = true;
  ctx.live.add(glass, plate.root, sheet.root);
  plate.root.visible = sheet.root.visible = false;

  const process: Process = { ...FRESH };
  let has = 0,
    dirty = true,
    live = false,
    fresh = 0,
    /** Экспозиция за секунду при линейной яркости 1. */
    gain = 1,
    shooting = false,
    at = 0,
    owed = 0,
    aim = { x: 0.5, y: 0.3, rx: 0.12, ry: 0.1 },
    small: Uint8Array | null = null,
    turned = false;
  const defocus = (k: number) => {
    // ошибка k = ±1: резкость на 1.1 м ближе или дальше
    // группу снимают с диафрагмой поменьше: резких планов больше, а промах наводки виден так же
    const open = deep ? 0.045 : 0.12;
    lensM.uniforms.uFocus.value = 1 / (1 / FOCUS + (k * 0.24 * 0.12) / open);
    lensM.uniforms.uCoc.value = open;
  };
  /** Снять кадр объективом: сцена, глубина, размытие. */
  const shot = () => {
    const was = r.getRenderTarget(),
      vis = [plate.root.visible, sheet.root.visible];
    plate.root.visible = sheet.root.visible = glass.visible = false;
    // в проверках время идёт без отрисовки: положения предметов надо обновить самим
    if (ctx.qa) ctx.scene.updateMatrixWorld();
    r.setRenderTarget(raw);
    r.render(ctx.scene, cam);
    r.setRenderTarget(was);
    [plate.root.visible, sheet.root.visible] = vis;
    glass.visible = true;
    draw(lensM, lensed);
  };
  const read = (t: THREE.WebGLRenderTarget, w: number, h: number) => {
    const b = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(t, 0, 0, w, h, b);
    return b;
  };
  /** Индексы области лица в маленькой копии (строки снизу вверх). */
  const faceIdx = () => {
    const out: number[] = [];
    for (let y = 0; y < SMALL[1]; y++)
      for (let x = 0; x < SMALL[0]; x++) {
        const u = ((x + 0.5) / SMALL[0] - aim.x) / aim.rx,
          v = (1 - (y + 0.5) / SMALL[1] - aim.y) / aim.ry;
        if (u * u + v * v < 1) out.push(y * SMALL[0] + x);
      }
    return out;
  };
  const clear = (t: THREE.WebGLRenderTarget) => {
    const was = r.getRenderTarget(),
      c = r.getClearColor(new THREE.Color()),
      a = r.getClearAlpha();
    r.setRenderTarget(t);
    r.setClearColor(0, 1);
    r.clear(true, false, false);
    r.setClearColor(c, a);
    r.setRenderTarget(was);
  };
  const toLat = (img: CanvasImageSource) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!,
      iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width,
      ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
    if (iw > ih) {
      // лежачий кадр ложится на пластину боком
      g.translate(W, 0);
      g.rotate(Math.PI / 2);
      const k = Math.max(H / iw, W / ih);
      g.drawImage(img, (H - iw * k) / 2, (W - ih * k) / 2, iw * k, ih * k);
      g.resetTransform();
      return c;
    }
    const       k = Math.max(W / iw, H / ih);
    g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    return c;
  };
  const put = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    copyM.uniforms.tMap.value = t;
    draw(copyM, lat);
    t.dispose();
    has = 1;
    dirty = true;
    small = null;
  };
  const canvasOf = (t: THREE.WebGLRenderTarget, w: number, h: number) => {
    const b = read(t, w, h),
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!,
      d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) d.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
    g.putImageData(d, 0, 0);
    return c;
  };
  const uniforms = () => {
    U.uHas.value = has;
    U.uDev.value = process.dev;
    U.uUneven.value = process.uneven;
    U.uFix.value = process.fix;
    U.uSun.value = process.sun;
    U.uHard.value = process.hard;
    U.uTone.value = process.tone;
    U.uPfix.value = process.pfix;
  };
  const paint = () => {
    dirty = false;
    uniforms();
    for (const [m, t] of [
      [0, front],
      [1, through],
      [2, print],
    ] as const) {
      U.uMode.value = m;
      draw(lookM, t);
    }
  };
  const lab: PhotoLab = {
    plate: plate.root,
    sheet: sheet.root,
    ground: glass,
    print: print.texture,
    wet: { plate: 0, sheet: 0 },
    process,
    get gain() {
      return gain;
    },
    set gain(v) {
      gain = v;
    },
    get turned() {
      return turned;
    },
    set turned(v) {
      turned = v;
    },
    get region() {
      return [aim.x, aim.y, aim.rx, aim.ry] as [number, number, number, number];
    },
    aim(points, radius) {
      let x = 0,
        y = 0;
      const v = new THREE.Vector3();
      for (const p of points) {
        v.copy(p).project(cam);
        x += (v.x * 0.5 + 0.5) / points.length;
        y += (0.5 - v.y * 0.5) / points.length;
      }
      const h = radius / (2 * cam.position.distanceTo(points[0]) * Math.tan((cam.fov * Math.PI) / 360));
      lab.face(x, y, (h * PLATE.h) / PLATE.w, h);
    },
    blank() {
      turned = false;
      Object.assign(process, FRESH);
      has = 0;
      small = null;
      dirty = true;
    },
    lens,
    view(on, k = 0) {
      live = on;
      groundM.uniforms.uOn.value = on ? 1 : 0;
      defocus(k);
      if (!on) draw(groundM, ground);
    },
    meter() {
      defocus(0);
      shot();
      // лицо в линейном свете: сумма одного кадра с весами пластины
      clear(sum[0]);
      addM.uniforms.tSum.value = sum[0].texture;
      addM.uniforms.uK.value = 1;
      draw(addM, sum[1]);
      logM.uniforms.tSum.value = sum[1].texture;
      draw(logM, tiny);
      const b = read(tiny, ...SMALL),
        idx = faceIdx();
      let s = 0;
      for (const i of idx) s += Math.pow(10, (b[i * 4] / 255) * SPAN - LO);
      return (s / Math.max(1, idx.length)) * gain;
    },
    calibrate(sec) {
      gain = 1;
      const m = this.meter();
      gain = 1 / Math.max(1e-3, m * sec);
    },
    face(x, y, rx, ry) {
      aim = { x, y, rx, ry };
    },
    open(k) {
      clear(sum[0]);
      at = 0;
      owed = 0;
      shooting = true;
      defocus(k);
    },
    frame(dt) {
      if (!shooting) return;
      owed += dt;
      // девять слагаемых в секунду: смаз выходит сплошным, а телефон не греется
      if (owed < 0.11) return;
      shot();
      addM.uniforms.tSum.value = sum[at].texture;
      addM.uniforms.uK.value = gain * owed;
      draw(addM, sum[1 - at]);
      at = 1 - at;
      owed = 0;
    },
    close() {
      if (!shooting) return;
      if (owed > 0.02) {
        shot();
        addM.uniforms.tSum.value = sum[at].texture;
        addM.uniforms.uK.value = gain * owed;
        draw(addM, sum[1 - at]);
        at = 1 - at;
      }
      shooting = false;
      logM.uniforms.tSum.value = sum[at].texture;
      draw(logM, lat);
      has = 1;
      small = null;
      dirty = true;
    },
    load(img) {
      turned = (img as HTMLImageElement).naturalWidth > (img as HTMLImageElement).naturalHeight;
      const c = toLat(img),
        g = c.getContext('2d')!,
        d = g.getImageData(0, 0, W, H);
      // серое sRGB → логарифм освещённости; средний тон снимка ложится чуть ниже «верного лица»
      const lut = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) {
        const l = Math.pow(i / 255, 2.2) * 0.93 + 0.012;
        lut[i] = Math.round(((Math.log10(l / 0.24) * 0.92 + LO) / SPAN) * 255);
      }
      for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = lut[d.data[i + 1]];
      g.putImageData(d, 0, 0);
      put(c);
    },
    set(p) {
      Object.assign(process, p);
      dirty = true;
    },
    glow(k) {
      plate.light.visible = k > 0.01;
      plate.glow.opacity = Math.min(1, k * 1.2);
      plate.glow.color.setRGB(1.5 * k, 0.16 * k, 0.05 * k);
      if (ctx.env.ruby < 0.5) plate.glow.color.setRGB(1.25 * k, 1.0 * k, 0.66 * k);
    },
    stats(blur = 0, soft = 0) {
      if (!small) {
        const c = canvasOf(lat, W, H),
          s = document.createElement('canvas');
        s.width = SMALL[0];
        s.height = SMALL[1];
        const g = s.getContext('2d', { willReadFrequently: true })!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(c, 0, 0, SMALL[0], SMALL[1]);
        const d = g.getImageData(0, 0, SMALL[0], SMALL[1]).data;
        small = new Uint8Array(SMALL[0] * SMALL[1]);
        // строки как в readPixels: снизу вверх
        for (let y = 0; y < SMALL[1]; y++) for (let x = 0; x < SMALL[0]; x++) small[(SMALL[1] - 1 - y) * SMALL[0] + x] = has ? d[(y * SMALL[0] + x) * 4] : 0;
      }
      return measure(Array.from(small, v => v / 255), faceIdx(), process, blur, soft);
    },
    export: () => canvasOf(lat, W, H),
    import: img => put(toLat(img)),
    thumb(kind, w) {
      const h = Math.round((w * PLATE.h) / PLATE.w),
        t = target(w, h, THREE.UnsignedByteType);
      uniforms();
      U.uMode.value = { print: 2, negative: 1, aged: 3, late: 4 }[kind];
      U.uPunch.value = 0;
      draw(lookM, t);
      U.uPunch.value = 1;
      const c = canvasOf(t, w, h);
      t.dispose();
      if (!turned) return c;
      const o = document.createElement('canvas');
      o.width = h;
      o.height = w;
      const g = o.getContext('2d')!;
      g.translate(0, w);
      g.rotate(-Math.PI / 2);
      g.drawImage(c, 0, 0);
      return o;
    },
    update() {
      if (live && !shooting) {
        // живая картинка: каждый второй кадр
        if (fresh++ % 2 === 0) {
          shot();
          draw(groundM, ground);
        }
      }
      if (dirty) paint();
      plate.emulsion.roughness = 0.6 - 0.48 * lab.wet.plate;
      plate.glass.opacity = 0.2 + 0.1 * lab.wet.plate;
      sheet.print.roughness = 0.62 - 0.46 * lab.wet.sheet;
    },
  };
  draw(groundM, ground);
  return lab;
}
