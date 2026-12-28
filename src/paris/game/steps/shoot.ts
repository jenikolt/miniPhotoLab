// Шаги 1–3 в ателье: свет, наводка, съёмка.
import * as THREE from 'three';
import { wait } from '../../../core/anim';
import { LENS } from '../../layout';
import { btn, el, nextBtn } from '../../../ui/dom';
import { scale } from '../../../ui/widgets';
import type { Kit, Result } from '../kit';
import type { Order } from '../schema';
import type { Job } from '../store';
import { FRESH } from '../../photo/model';
/** Образцовый свет: по нему подобрана чувствительность пластины. */
const REF = { roof: 0.4, side: 0.9, sec: 4 };
const COUNT = ['ноль', 'раз', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать'];
const face = (k: Kit, o: Order) => {
  // середина лица — чуть ниже точки, над которой висит реплика
  const drop = o.frame === 'cat' ? 0.12 : 0.24;
  k.photo.lens(o.frame);
  k.photo.aim(
    // в группе меряем одно лицо: середина между тремя головами — это одежда
    (o.sitters.includes('mother') ? (['mother'] as const) : o.sitters).map(s => k.people.head(s).clone().add(new THREE.Vector3(0, -drop, 0))),
    o.frame === 'group' ? 0.09 : 0.075,
  );
};
export async function light(k: Kit, job: Job, o: Order): Promise<Result> {
  const { env } = k.ctx,
    t = k.token;
  k.photo.blank();
  Object.assign(job.process, FRESH);
  job.shot = null;
  k.hide('plate', 'sheet', 'mount');
  Object.assign(env, { roof: REF.roof, roofTo: REF.roof, side: REF.side, sideTo: REF.side });
  // чувствительность подбирается при образцовом свете один раз за заказ
  await wait(0.25);
  if (!k.alive(t)) return 'left';
  face(k, o);
  k.photo.calibrate(REF.sec);
  job.gain = k.photo.gain;
  for (const s of o.sitters) {
    k.people.act(s, 'pose');
    k.people.look(s, 'away');
  }
  env.roofTo = 0.12;
  env.sideTo = 0.35;
  await k.go('light');
  if (!k.alive(t)) return 'left';
  return new Promise<Result>(ok => {
    let which: 'roof' | 'side' | null = null,
      touched = false,
      heard = 0;
    const move = (w: 'roof' | 'side', v: number) => {
      const to = Math.max(0, Math.min(1, v));
      if (Math.abs(env[`${w}To`] - to) > 0.002 && heard <= 0) {
        k.ctx.audio.play('curtain', { gain: 0.6 });
        heard = 0.7;
      }
      env[`${w}To`] = to;
      touched = true;
      go.disabled = false;
    };
    const roof = scale({ label: 'Верхняя штора, на крыше', ends: ['закрыта', 'открыта'], value: env.roofTo, fine: 1.1, on: v => move('roof', v) }),
      side = scale({ label: 'Боковая штора, на стене', ends: ['закрыта', 'открыта'], value: env.sideTo, fine: 1.1, on: v => move('side', v) });
    const go = nextBtn(k.content.STEP.light.act[0], () => ok('next'));
    go.disabled = true;
    const hit = (p: { ray: THREE.Raycaster }) => (['side', 'roof'] as const).find(w => p.ray.intersectObject(k.dev.curtain(w), true).length) ?? null;
    k.use({
      gesture: {
        grab: p => !!(which = hit(p)),
        move: p => {
          if (!which) return;
          const d = (which === 'side' ? p.dx : -p.dy) / 220;
          move(which, env[`${which}To`] + d);
          (which === 'side' ? side : roof).set(env[`${which}To`]);
        },
        up: () => (which = null),
      },
      update(dt) {
        heard -= dt;
        k.ui.line(touched ? k.rules.coach({ step: 'light', roof: env.roofTo, side: env.sideTo, sec: k.rules.need(env.roofTo, env.sideTo) }) : k.content.STEP.light.line);
      },
    });
    k.panel('light', { body: [el('div', 'pair', roof, side)], foot: [go] }, job);
    k.why('light');
  });
}
export async function focus(k: Kit, job: Job, o: Order): Promise<Result> {
  const { env } = k.ctx,
    t = k.token;
  face(k, o);
  for (const s of o.sitters) k.people.look(s, 'lens');
  k.ctx.audio.play('cloth');
  // резкое место каждый раз другое; старт заметно нерезкий
  const right = 0.32 + 0.36 * ((job.seed % 97) / 97),
    start = right > 0.5 ? right - 0.42 : right + 0.42;
  let v = start,
    near = false,
    tick = 0;
  const err = () => (v - right) * 2.3;
  await k.room('glass', () => {
    env.cloth = env.clothTo = 1;
    k.photo.view(true, err());
    k.dev.camera.focus(v);
  });
  if (!k.alive(t)) return 'left';
  const r = await new Promise<Result>(ok => {
    const zoom = btn('Лупа', () => {
      near = !near;
      zoom.textContent = near ? 'Весь кадр' : 'Лупа';
      void k.ctx.rig.go(near ? 'loupe' : 'glass');
    }, 'ghost');
    const go = nextBtn(k.content.STEP.focus.act[0], () => ok('next'));
    go.disabled = true;
    k.use({
      update() {
        if (!go.disabled) k.ui.line(k.rules.coach({ step: 'focus', off: Math.min(1, Math.abs(err())) }));
      },
    });
    k.panel('focus', {
      body: [
        scale({
          label: 'Винт наводки',
          value: v,
          fine: 2.2,
          on(n) {
            v = n;
            go.disabled = false;
            k.photo.view(true, err());
            k.dev.camera.focus(v);
            const q = Math.round(v * 40);
            if (q !== tick) k.ctx.audio.play('focusTick', { gain: 0.35 });
            tick = q;
          },
        }),
      ],
      foot: [zoom, go],
    }, job);
    k.why('focus');
  });
  job.focus = err();
  return r;
}
export async function expose(k: Kit, job: Job, o: Order): Promise<Result> {
  const { env } = k.ctx,
    t = k.token;
  face(k, o);
  k.photo.gain = job.gain;
  await k.room('shoot', () => {
    env.cloth = env.clothTo = 0;
    k.photo.view(false);
  });
  await k.dev.camera.holder(true);
  if (!k.alive(t)) return 'left';
  for (const s of o.sitters) k.people.act(s, 'still');
  const need = Math.min(30, 1 / Math.max(0.02, k.photo.meter()));
  const r = await new Promise<Result>(ok => {
    let phase: 'ready' | 'open' | 'done' = 'ready',
      sec = 0,
      clock = 0,
      bird: number | null = null,
      usedBird = false,
      said = -1,
      busy = false;
    const drift: number[] = [],
      count = el('p', 'count', '…');
    const flip = async () => {
      if (busy || phase === 'done') return;
      busy = true;
      if (phase === 'ready') {
        await k.dev.camera.cap(true);
        k.photo.open(Math.max(-1, Math.min(1, job.focus)));
        phase = 'open';
        go.firstChild!.textContent = k.content.STEP.expose.act[1];
      } else {
        phase = 'done';
        go.disabled = lure.disabled = true;
        k.photo.close();
        await k.dev.camera.cap(false);
        const mean = drift.reduce((a, b) => a + b, 0) / Math.max(1, drift.length),
          rms = Math.sqrt(drift.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, drift.length));
        job.shot = {
          sec, need,
          blur: Math.min(1, rms / (o.frame === 'group' ? 0.017 : 0.022)),
          soft: Math.min(1, Math.abs(job.focus) * 1.25),
          roof: env.roofTo, side: env.sideTo, bird: usedBird,
        };
        k.ui.line(k.rules.coach(state()));
        for (const s of o.sitters) {
          k.people.act(s, 'idle');
          k.people.fidget(s, 0.3);
          k.people.mood(s, 'smile');
        }
        void k.dev.bird(false);
        await wait(1.4);
        await k.dev.camera.holder(false);
        ok('next');
      }
      busy = false;
    };
    const state = () => {
      const f = Math.max(...o.sitters.map(s => k.rules.fidget(o.id, s, clock, bird, job.seed)));
      return { step: 'expose', phase, t: sec, need, fidget: f, bird: bird !== null && bird < 4, order: o.id } as const;
    };
    const go = nextBtn(k.content.STEP.expose.act[0], () => void flip());
    const lure = btn('Птичка', () => {
      if (bird !== null && bird < 7) return;
      bird = 0;
      usedBird = true;
      void k.dev.bird(true);
      for (const s of o.sitters) k.people.look(s, 'bird');
    }, 'ghost');
    k.use({
      gesture: {
        // коснуться самого аппарата — то же, что кнопка
        grab: p => p.ray.ray.distanceToPoint(new THREE.Vector3(...LENS)) < 0.16,
        up: (p, cancel) => void (!cancel && p.dist < 12 && flip()),
      },
      key: (c, down) => void (down && c === 'Space' && flip()),
      holdsCamera: () => phase !== 'ready',
      update(dt) {
        clock += dt;
        if (bird !== null) {
          bird += dt;
          if (bird > 4.5 && bird - dt <= 4.5) {
            void k.dev.bird(false);
            for (const s of o.sitters) k.people.look(s, 'lens');
          }
          lure.disabled = bird < 7 || phase === 'done';
        }
        for (const s of o.sitters) k.people.fidget(s, phase === 'done' ? 0.3 : k.rules.fidget(o.id, s, clock, bird, job.seed));
        if (phase === 'open') {
          sec += dt;
          drift.push(k.people.drift());
          k.photo.frame(dt);
          const n = Math.floor(sec);
          if (n !== said) {
            said = n;
            count.textContent = n ? (COUNT[n] ?? String(n)) : '…';
            if (n) k.ctx.audio.play('tick');
          }
          if (sec > 40) void flip();
        }
        k.ui.line(k.rules.coach(state()));
      },
    });
    k.panel('expose', { body: [count], foot: [lure, go] }, job);
    k.why('expose');
  });
  return r;
}
