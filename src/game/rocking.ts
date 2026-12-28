// Качание ванночки: общее для всех мастерских.
import type { Ctx, Gesture } from '../core/types';
/** Что нужно от мастерской: ванночки и звук. */
interface Shop<T extends string> {
  ctx: Pick<Ctx, 'audio'>;
  dev: { tray(id: T): { rock(k: number): void } };
}
/** Качание ванночки: пальцем влево и вправо или пробелом. Даёт ровность 0..1 и наклон. */
export function rocking<T extends string>(k: Shop<T>, tray: T) {
  let tilt = 0,
    goal = 0,
    speed = 0,
    even = 0,
    held = false,
    space = false,
    phase = 0,
    started = false,
    paused = false;
  const gesture: Gesture = {
    grab: () => true,
    down: () => {
      held = true;
      started = true;
      paused = false;
    },
    move: p => {
      goal = Math.max(-1, Math.min(1, goal + p.dx / Math.min(170, innerWidth * 0.3)));
    },
    up: (_p, cancel) => {
      held = false;
      goal = 0;
      if (cancel) paused = true;
    },
  };
  return {
    gesture,
    get even() {
      return even;
    },
    get started() {
      return started;
    },
    get paused() {
      return paused;
    },
    get phase() {
      return phase;
    },
    key(code: string, down: boolean) {
      if (code !== 'Space') return;
      space = down;
      if (down) {
        started = true;
        paused = false;
      } else goal = 0;
    },
    update(dt: number) {
      phase += dt * 3.1;
      if (space) goal = Math.sin(phase);
      const was = tilt;
      tilt += (goal - tilt) * (1 - Math.exp(-dt * 11));
      speed += (Math.abs(tilt - was) / Math.max(dt, 1e-3) - speed) * Math.min(1, dt * 4);
      // хорошо всё от плавного до бодрого: наказываются только покой и тряска
      const k0 = Math.min(1, speed / 0.55) * (speed > 7 ? 0.5 : 1);
      even += (k0 - even) * Math.min(1, dt * (k0 > even ? 1.6 : 0.55));
      k.dev.tray(tray).rock(tilt);
      k.ctx.audio.loop('liquid', Math.min(1, speed / 2.5));
    },
    stop() {
      k.dev.tray(tray).rock(0);
      k.ctx.audio.loop('liquid', 0);
    },
    get held() {
      return held || space;
    },
  };
}
