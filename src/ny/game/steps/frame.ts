// Шаг 2: высота увеличителя, кадрировка и наводка по зерну.
import { span, toSheet } from '../../../photo/paper';
import { btn, nextBtn } from '../../../ui/dom';
import { scale } from '../../../ui/widgets';
import { GOAL, heightOf, spots, zoomOf, type Kit, type Result } from '../kit';
import type { Job } from '../store';
export async function frame(k: Kit, job: Job): Promise<Result> {
  const t = k.token,
    { audio, env } = k.ctx,
    { photo, dev } = k,
    f = k.frame(job);
  await k.room('enlarger', async () => {
    k.place('lab');
    k.hide('contact', 'strip');
    photo.lens.visible = false;
    dev.loupe(null);
    await k.load(job);
    photo.fresh();
    photo.set({ soft: 0.12, filter: 5 });
    await k.put('sheet', 'easel', { instant: true });
  });
  if (!k.alive(t)) return 'left';
  await dev.enlarger.carrier(true);
  await dev.enlarger.filter(null);
  k.beam(true);
  photo.glow(1, 0xffecd0);
  await k.go('easel');
  if (!k.alive(t)) return 'left';
  // 1. что войдёт в кадр
  await new Promise<void>(ok => {
    let last = 0;
    const set = () => {
      dev.easel(photo.crop.turned);
      const m = f.main,
        [x0, y0] = toSheet(photo.crop, photo.ratio, m[0] - m[2], m[1] - m[3]),
        [x1, y1] = toSheet(photo.crop, photo.ratio, m[0] + m[2], m[1] + m[3]),
        cut = (a: number, b: number) => Math.max(0, Math.min(1, b) - Math.max(0, a)) / Math.max(1e-3, b - a);
      k.ui.line(k.rules.coach({ step: 'frame', phase: 'crop', on: cut(x0, x1) * cut(y0, y1), empty: photo.stats(spots(f))?.empty ?? 0, off: 0 }));
    };
    const high = scale({
      label: 'Высота увеличителя',
      ends: ['ниже', 'выше'],
      value: heightOf(photo.crop.zoom),
      on(v) {
        env.height = v;
        dev.enlarger.height(v);
        photo.frame({ zoom: zoomOf(v) });
        if (Math.abs(v - last) > 0.03) {
          last = v;
          audio.play('crank', { gain: 0.5 });
        }
        set();
      },
    });
    const drag = (dx: number, dy: number) => {
      // доля листа → доля кадра
      const [w, h] = span(photo.crop, photo.ratio);
      photo.frame({ x: photo.crop.x - dx * w, y: photo.crop.y - dy * h });
      set();
    };
    k.use({
      gesture: {
        grab: () => true,
        move(p) {
          const a = k.touch('sheet', p.x - p.dx, p.y - p.dy),
            b = k.touch('sheet', p.x, p.y);
          drag(b[0] - a[0], b[1] - a[1]);
        },
        arrows: (x, y, dt) => drag(x * dt * 0.4, y * dt * 0.4),
      },
    });
    k.panel('frame', {
      body: [high],
      foot: [btn('Повернуть лист', () => (audio.play('paper'), photo.frame({ turned: !photo.crop.turned }), set()), 'ghost'), nextBtn(k.content.STEP.frame.act[0], () => ok())],
    }, job);
    set();
    k.why('frame');
  });
  if (!k.alive(t)) return 'left';
  // 2. резкость: зерно плёнки в глазке
  k.use({});
  k.ui.panel(null);
  await dev.grain(true);
  photo.grain.visible = true;
  void k.go('grain');
  const right = 0.32 + ((job.seed % 37) / 37) * 0.36;
  await new Promise<void>(ok => {
    let v = right > 0.5 ? right - 0.3 : right + 0.3,
      last = v;
    const off = () => Math.min(1, Math.abs(v - right) * 3.4),
      go = nextBtn(k.content.STEP.frame.act[1], () => ok()),
      set = () => {
        photo.set({ soft: off() });
        dev.enlarger.focus(v);
        k.ui.line(k.rules.coach({ step: 'frame', phase: 'focus', on: 1, empty: 0, off: off() }));
        go.className = off() < 0.1 ? 'main' : 'ghost';
      },
      turn = (n: number) => {
        v = Math.min(1, Math.max(0, n));
        if (Math.abs(v - last) > 0.025) {
          last = v;
          audio.play('focusTick', { gain: 0.35 });
        }
        set();
      },
      ring = scale({ label: 'Винт наводки', value: v, fine: 2.2, on: turn });
    k.use({
      // крутить можно и прямо по глазку
      gesture: { grab: () => true, move: p => (turn(v - p.dx / 900), ring.set(v)), arrows: (x, _y, dt) => (turn(v + x * dt * 0.12), ring.set(v)) },
    });
    k.panel('frame', { title: 'Резкость', body: [ring], foot: [go], card: () => k.card('grain') }, job);
    set();
  });
  if (!k.alive(t)) return 'left';
  photo.grain.visible = false;
  await dev.grain(false);
  k.beam(false);
  photo.glow(0);
  job.soft = photo.paper.soft < 0.04 ? 0 : photo.paper.soft;
  job.crop = { ...photo.crop };
  light(k, job);
  return 'next';
}
/** Подобрать лампу под кадр: верная выдержка около десяти секунд, у каждой работы чуть своя. */
export function light(k: Kit, job: Job) {
  const f = k.frame(job),
    main = spots(f).main;
  k.photo.lamp(0.1);
  const need = k.photo.need(main, f.tone ?? 0.34, 5),
    want = GOAL * (0.85 + 0.4 * ((job.seed % 11) / 10));
  job.lamp = (0.1 * need) / want;
  job.need = job.sec = want;
  k.photo.lamp(job.lamp);
}
