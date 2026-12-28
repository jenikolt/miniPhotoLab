import * as THREE from 'three';
import type { Ctx, Pointer } from './types';
import type { Rig } from './rig';
import type { Taps } from './taps';
import type { UIRoot } from '../ui';
/** Мышь, касания, клавиши. Один палец вращает (если шаг не взял жест себе), два — сдвиг и приближение, касание — живые предметы. */
export function bindInput(ctx: Ctx, rig: Rig, taps: Taps, ui: UIRoot, wide: ReadonlySet<string>) {
  const el = ctx.renderer.domElement,
    ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2(),
    touches = new Map<number, { x: number; y: number }>(),
    held = new Set<string>();
  let last = 0,
    pinch = 0,
    hover: PointerEvent | null = null,
    main: { id: number; x: number; y: number; t0: number; dist: number; own: boolean; touch: boolean } | null = null;
  const poke = () => {
      last = performance.now();
    },
    free = () => ui.started && !ui.modal,
    aim = (x: number, y: number) => {
      ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), ctx.camera);
      return ray;
    },
    info = (x: number, y: number, dx = 0, dy = 0): Pointer => ({
      x,
      y,
      dx,
      dy,
      t: main ? (performance.now() - main.t0) / 1000 : 0,
      dist: main?.dist ?? 0,
      touch: main?.touch ?? false,
      ray: aim(x, y),
    });
  ctx.events.on('pose', () => ui.tip(null));
  el.addEventListener('pointerdown', e => {
    poke();
    ui.tip(null);
    ctx.audio.unlock();
    if (!free()) return;
    el.setPointerCapture?.(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 1) {
      main = { id: e.pointerId, x: e.clientX, y: e.clientY, t0: performance.now(), dist: 0, own: false, touch: e.pointerType !== 'mouse' };
      if (e.button === 0) {
        const p = info(e.clientX, e.clientY);
        main.own = !!ctx.gesture?.grab?.(p);
        if (main.own) ctx.gesture?.down?.(p);
      }
    } else {
      if (main?.own) ctx.gesture?.up?.(info(main.x, main.y), true);
      main = null;
      pinch = 0;
    }
  });
  el.addEventListener('pointermove', e => {
    if (!free()) return;
    const q = touches.get(e.pointerId);
    if (!q) {
      if (e.pointerType === 'mouse') hover = e;
      return;
    }
    poke();
    const dx = e.clientX - q.x,
      dy = e.clientY - q.y;
    q.x = e.clientX;
    q.y = e.clientY;
    if (touches.size > 1) {
      const [a, b] = [...touches.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) rig.zoom(pinch / d);
      pinch = d;
      rig.pan(dx / 2, dy / 2);
      return;
    }
    if (!main || main.id !== e.pointerId) return;
    main.dist += Math.hypot(dx, dy);
    main.x = e.clientX;
    main.y = e.clientY;
    if (main.own) ctx.gesture?.move?.(info(e.clientX, e.clientY, dx, dy));
    else if (main.dist > 7) e.buttons & 6 || e.shiftKey ? rig.pan(dx, dy) : rig.orbit(dx, dy);
  });
  const end = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    pinch = 0;
    if (!main || main.id !== e.pointerId) return;
    const tap = main.dist < 8 && e.type === 'pointerup' && e.button === 0,
      p = info(e.clientX, e.clientY);
    if (main.own) ctx.gesture?.up?.(p, e.type !== 'pointerup');
    if (tap && !main.own) {
      const t = taps.find(p.ray);
      if (t) taps.use(t);
    }
    main = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', () => {
    hover = null;
    ui.tip(null);
  });
  el.addEventListener('contextmenu', e => e.preventDefault());
  for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick'])
    el.addEventListener(n, e => e.preventDefault(), { passive: false });
  el.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (!free()) return;
      poke();
      rig.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(0.2, Math.abs(e.deltaY) * 0.0014)));
    },
    { passive: false },
  );
  addEventListener('keydown', e => {
    const n = e.target as HTMLElement;
    if (n?.matches?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
    poke();
    if (e.code === 'Escape') {
      if (!e.repeat) ui.modal ? ui.closeModal() : ui.hooks.back();
      return;
    }
    if (!free() || (n?.matches?.('button') && /^(Space|Enter|Tab)$/.test(e.code))) return;
    if (/^Arrow/.test(e.code)) {
      e.preventDefault();
      held.add(e.code);
    } else if (!e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      ui.hooks.key(e.code, true);
    }
  });
  addEventListener('keyup', e => {
    held.delete(e.code);
    if (free() && !/^Arrow/.test(e.code)) ui.hooks.key(e.code, false);
  });
  addEventListener('blur', () => {
    held.clear();
    touches.clear();
    if (main?.own) ctx.gesture?.up?.(info(main.x, main.y), true);
    main = null;
  });
  return {
    active: () => touches.size > 0 || held.size > 0 || performance.now() - last < 250,
    /** Секунд без ввода. */
    idle: () => (performance.now() - last) / 1000,
    update(dt: number) {
      if (held.size && free()) {
        const k = (a: string, b: string) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
        if (ctx.gesture?.arrows) ctx.gesture.arrows(k('ArrowRight', 'ArrowLeft'), k('ArrowDown', 'ArrowUp'), dt);
        else rig.orbit(k('ArrowRight', 'ArrowLeft') * dt * -220, k('ArrowUp', 'ArrowDown') * dt * 200);
      }
      if (hover && free()) {
        const e = hover;
        hover = null;
        const t = taps.find(aim(e.clientX, e.clientY));
        // вплотную к снимку подписи декора мешают смотреть
        ui.tip(t && wide.has(rig.pose) ? (typeof t.label === 'string' ? t.label : t.label()) : null, e.clientX, e.clientY);
        el.style.cursor = t ? 'pointer' : 'grab';
      }
    },
  };
}
