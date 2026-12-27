import * as THREE from 'three';
import type { Ctx, Env, Events, Part } from './types';
import { Emitter } from './events';
import { Stage, pickQuality } from './stage';
import { Rig } from './rig';
import { Hotspots } from './hotspots';
import { Taps } from './taps';
import { Assets } from './assets';
import { bake } from './bake';
import { tidy } from './tidy';
import { stubs } from './stubs';
import { bindInput } from './input';
import { active, tick } from './anim';
import { createUI } from '../ui';
import { createArt } from '../art';
import { createPost } from '../art/post';
import { createWorld } from '../world';
import { createDecor } from '../decor';
import { createEntities } from '../entities';
import { createAudio } from '../audio';
import { createGame } from '../game';
import { createPhoto } from '../photo';
declare const __TEXTURES__: string[];
const KEY = 'lat:',
  /** Позы тёмной комнаты. */
  DARK = new Set<string>(['lab', 'dev', 'water', 'fix', 'gold', 'lampView']);
function storage() {
  return {
    get<T>(k: string, d: T): T {
      try {
        const v = localStorage.getItem(KEY + k);
        return v === null ? d : JSON.parse(v);
      } catch {
        return d;
      }
    },
    set(k: string, v: unknown) {
      try {
        localStorage.setItem(KEY + k, JSON.stringify(v));
      } catch {
        /* приватный режим */
      }
    },
    /** Стирает ход игры, настройки остаются. */
    clear() {
      try {
        Object.keys(localStorage)
          .filter(k => k.startsWith(KEY + 'game'))
          .forEach(k => localStorage.removeItem(k));
      } catch {
        /* */
      }
    },
  };
}
export async function boot(canvas: HTMLCanvasElement) {
  const params = new URLSearchParams(location.search),
    qa = params.has('qa'),
    quality = pickQuality();
  document.body.classList.toggle('qa', qa);
  const env: Env = { roof: 0.6, roofTo: 0.6, side: 0.8, sideTo: 0.8, ruby: 1, rubyTo: 1, sun: 1, sunTo: 1, eye: 0, eyeTo: 0, cloth: 0, clothTo: 0 };
  const stage = new Stage(canvas, quality, qa),
    assets = new Assets();
  let shadows = 3;
  const ctx = {
    scene: stage.scene,
    camera: stage.camera,
    renderer: stage.renderer,
    fixed: stage.fixed,
    live: stage.live,
    env,
    quality,
    assets,
    events: new Emitter<Events>(),
    gesture: null,
    shadowsDirty: () => {
      shadows = Math.max(shadows, 1);
    },
    save: storage(),
    qa,
  } as unknown as Ctx;
  Object.assign(ctx, stubs(ctx));
  const ui = createUI(ctx, stage);
  ctx.ui = ui;
  const rig = new Rig(ctx, stage);
  ctx.rig = rig;
  const spots = new Hotspots(ctx, stage, document.getElementById('spots')!),
    taps = new Taps(ctx);
  ctx.hotspots = spots;
  ctx.taps = taps;
  await Promise.all([
    assets.load(__TEXTURES__, k => ui.loading(k * 0.7)),
    // шрифт нужен надписям на текстурах; без него ждём не дольше 2 с
    Promise.race([
      Promise.all(['400 40px "Old Standard TT"', '700 40px "Old Standard TT"', '400 40px "Marck Script"', '500 40px "Alegreya Sans"'].map(f => document.fonts.load(f, 'Ателье 7é'))),
      new Promise(r => setTimeout(r, 2000)),
    ]).catch(() => {}),
  ]);
  const photo = createPhoto(ctx);
  ctx.photo = photo;
  const parts: { name: string; part: Part; ms: number }[] = [];
  for (const [name, make] of [
    ['art', createArt],
    ['world', createWorld],
    ['decor', createDecor],
    ['entities', createEntities],
    ['audio', createAudio],
    ['game', createGame],
  ] as [string, (c: Ctx) => Part][]) {
    const t0 = performance.now();
    try {
      const part = make(ctx);
      parts.push({ name, part, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      console.error('Модуль', name, 'не собрался:', e);
    }
    if (name === 'art') assets.bind(ctx.mats);
    ui.loading(0.7 + 0.035 * parts.length);
    await new Promise(r => setTimeout(r));
  }
  // неподвижное склеиваем по материалам: сотни предметов — десятки вызовов отрисовки
  bake(stage.fixed, 4);
  tidy(stage.scene);
  const post = createPost(ctx);
  stage.onResize = (w, h, pr) => post.resize(w, h, pr);
  stage.resize();
  const failed = new Set<string>(),
    guard = (name: string, f: () => void) => {
      try {
        f();
      } catch (e) {
        if (!failed.has(name)) {
          failed.add(name);
          console.error('Модуль', name, 'update:', e);
        }
      }
    };
  let time = 0;
  const input = bindInput(ctx, rig, taps, ui);
  const slide = (a: number, b: number, s: number) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), s);
  function step(dt: number) {
    time += dt;
    env.roof = slide(env.roof, env.roofTo, dt * 1.6);
    env.side = slide(env.side, env.sideTo, dt * 1.6);
    env.ruby = slide(env.ruby, env.rubyTo, dt * 1.2);
    env.sun = slide(env.sun, env.sunTo, dt * 0.5);
    // под накидкой и в темноте глаз привыкает не сразу
    env.eyeTo = DARK.has(rig.pose) ? env.ruby : 0;
    env.eye = slide(env.eye, env.eyeTo, dt * 0.9);
    env.cloth = slide(env.cloth, env.clothTo, dt * 2.5);
    input.update(dt);
    tick(dt);
    if (active()) shadows = Math.max(shadows, 1);
    rig.update(dt);
    for (const { name, part } of parts) if (part.update) guard(name, () => part.update!(dt, time));
    guard('photo', () => photo.update(dt));
    spots.update();
    ui.update(dt);
  }
  // мировые матрицы считаем один раз за кадр и только для видимых областей
  ctx.scene.updateMatrixWorld();
  ctx.scene.matrixWorldAutoUpdate = false;
  let skip = 0;
  const draw = (dt: number) => {
    for (const o of ctx.scene.children) if (o.visible) o.updateMatrixWorld();
    // на телефоне тень обновляется в каждом третьем кадре: это треть всех вызовов отрисовки
    if (shadows > 0 && (qa || quality.level > 1 || ++skip % 3 === 0)) {
      stage.renderer.shadowMap.needsUpdate = true;
      shadows--;
    }
    stage.renderer.info.reset();
    post.render(dt);
  };
  // цикл: 60 к/с в движении, 24 в покое, 12 после минуты без ввода, пауза в фоне
  let raf = 0,
    prev = 0,
    avg = 16,
    frames = 0,
    first = true;
  const perf = { cpu: 0 };
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const gap = now - prev,
      busy = input.active() || rig.turning || active() || document.body.classList.contains('busy'),
      want = ui.modal ? 60 : busy ? 15 : input.idle() > 60 ? 82 : 41;
    if (gap < want - 1.5) return;
    prev = now;
    const a = performance.now(),
      dt = Math.min(0.1, gap / 1000);
    step(dt);
    draw(dt);
    frames++;
    perf.cpu += performance.now() - a;
    if (!first && want === 15) {
      avg += (Math.min(gap, 100) - avg) * 0.05;
      stage.adapt(avg, gap / 1000);
    }
    first = false;
  }
  const run = () => {
    cancelAnimationFrame(raf);
    first = true;
    prev = performance.now();
    if (!document.hidden && !(qa && !params.has('live'))) raf = requestAnimationFrame(loop);
  };
  document.addEventListener('visibilitychange', run);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    cancelAnimationFrame(raf);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    shadows = 3;
    run();
  });
  (window as any).__lat = {
    ctx,
    stage,
    parts,
    ui,
    rig,
    THREE,
    perf,
    get frames() {
      return frames;
    },
    photo,
    /** Мгновенно сменить обстановку (съёмка): {roof, side, ruby, sun, cloth} 0..1. */
    set(o: Partial<Env>) {
      for (const [k, v] of Object.entries(o) as [keyof Env, number][]) {
        env[k] = v;
        (env as unknown as Record<string, number>)[k + 'To'] = v;
      }
    },
    tick: step,
    step(dt = 1 / 30, n = 1) {
      for (let i = 0; i < n; i++) step(dt);
      shadows = 1;
      draw(dt);
      const { render, programs } = stage.renderer.info;
      return { calls: render.calls, tris: render.triangles, programs: programs?.length };
    },
  };
  // первый шаг назначает карту отражений: без неё шейдеры собрались бы дважды
  step(0.03);
  // программа шейдера зависит от того, куда рисуем: постобработка рисует в свою цель, без неё — прямо на экран
  const aim = quality.level ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;
  stage.renderer.setRenderTarget(aim);
  const warm = stage.renderer.compileAsync(stage.scene, stage.camera);
  stage.renderer.setRenderTarget(null);
  await Promise.race([warm, new Promise(r => setTimeout(r, 9000))]).catch(e => console.warn('Прогрев шейдеров', e));
  aim?.dispose();
  // первый кадр каждого зала прогревает материалы и текстуры до начала игры
  for (const p of ['home', 'lab', 'title'] as const) {
    rig.place(p);
    shadows = 1;
    step(0.03);
    draw(0.03);
  }
  ui.loading(1);
  ui.ready();
  run();
  document.body.dataset.ready = 'true';
}
