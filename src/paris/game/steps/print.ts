// Шаги 6 и 8: печать на балконе и паспарту.
import { wait } from '../../../core/anim';
import { HARD, shine, sunFor, through } from '../../photo/model';
import { btn, el, nextBtn } from '../../../ui/dom';
import { swatches } from '../../../ui/widgets';
import { CARD_COLOR, type Kit, type Result } from '../kit';
import { READY } from '../rules/coach';
import { MOUNTS } from '../schema';
import type { Job } from '../store';
/** Верное лицо на готовом отпечатке отражает столько света. */
export const TARGET = 0.42;
export async function print(k: Kit, job: Job): Promise<Result> {
  const { env, audio } = k.ctx,
    { photo } = k,
    t = k.token;
  photo.set({ sun: 0, tone: 0, pfix: 0, dev: Math.max(photo.process.dev, 0.05), fix: 1 });
  await k.room('balcony', async () => {
    k.loops('balcony');
    env.sun = env.sunTo = 1;
    k.hide('mount');
    photo.wet.plate = photo.wet.sheet = 0;
    photo.sheet.bend?.(0);
    await k.dev.frame.place('sun');
    void k.put('sheet', 'frame', { instant: true });
    // пластина эмульсией к бумаге: лежит поверх листа, между ней и небом только стекло
    void k.put('plate', 'frame', { instant: true, high: 0.003 });
  });
  if (!k.alive(t)) return 'left';
  // 1. солнце или тень
  await new Promise<void>(ok => {
    const pick = (place: 'sun' | 'shade') => {
      job.place = place;
      ok();
    };
    const best = job.place;
    const b = (p: 'sun' | 'shade', name: string, sub: string) => (p === best ? nextBtn : btn)(name, () => pick(p), (p === best ? sub : 'ghost') as never);
    const sun = b('sun', 'На солнце', 'быстрее и мягче'),
      shade = b('shade', 'В тени', 'дольше и контрастнее');
    if (best === 'sun') shade.append(el('small', '', 'дольше и контрастнее'));
    else sun.append(el('small', '', 'быстрее и мягче'));
    k.use({});
    k.panel('print', { foot: [sun, shade] }, job);
    k.why('print');
  });
  if (!k.alive(t)) return 'left';
  photo.set({ hard: HARD[job.place] });
  k.ui.panel(null);
  await k.dev.frame.place(job.place);
  await k.go(job.place);
  if (!k.alive(t)) return 'left';
  // 2. печать: время сжато так, чтобы верный отпечаток занимал около 12 секунд на солнце и 18 в тени
  const s0 = photo.stats(),
    want = sunFor(s0.face, photo.process, TARGET),
    sec = job.place === 'sun' ? 12 : 18;
  let sun = 0,
    peek = 0,
    goal = 0,
    sticky = false,
    clock = 0,
    looked = false;
  const cloudAt = 5 + (job.seed % 7);
  const r = await new Promise<Result>(ok => {
    const tones = [0.5, 1, 1.9].map(q => {
        const v = Math.round(255 * Math.pow(shine(through(s0.face, { ...photo.process, sun: want * q, tone: 0, pfix: 0 })), 1 / 2.2));
        return `rgb(${Math.min(255, Math.round(v * 1.09))},${Math.round(v * 0.9)},${Math.round(v * 0.9)})`;
      }),
      sample = swatches(tones, ['рано', 'пора', 'темно']),
      note = el('p', 'dim', 'Лицо должно быть темнее, чем хочется: в растворах посветлеет.');
    note.textContent = typeof job.who === 'string' ? 'Снимок должен быть темнее, чем хочется: в растворах посветлеет.' : note.textContent;
    const look = btn('Заглянуть', () => {
        sticky = !sticky;
        goal = sticky ? 1 : 0;
        look.textContent = sticky ? 'Вернуть на свет' : 'Заглянуть';
      }, 'ghost'),
      go = nextBtn(k.content.STEP.print.act[0], () => ok('next'));
    go.disabled = true;
    k.use({
      key: (c, down) => void (c === 'Space' && !sticky && (goal = down ? 1 : 0)),
      gesture: {
        grab: () => true,
        move: p => {
          if (!sticky) goal = Math.max(0, Math.min(1, goal - p.dy / 130));
        },
        up: () => void (!sticky && (goal = 0)),
      },
      update(dt) {
        clock += dt;
        peek += (goal - peek) * (1 - Math.exp(-dt * 7));
        k.dev.frame.peek(peek < 0.004 ? 0 : peek);
        // одно облако за печать: всё идёт медленнее, но не портится
        const cloud = job.place === 'sun' && clock > cloudAt && clock < cloudAt + 5;
        env.sunTo = cloud ? 0 : 1;
        if (peek < 0.12) sun += (want * dt * (job.place === 'sun' ? 0.35 + 0.65 * env.sun : 1)) / sec;
        else looked = true;
        photo.set({ sun });
        const q = sun / want;
        if (q > 0.12) go.disabled = false;
        sample.near(q < READY.print ? 0 : q < READY.printMax ? 1 : 2);
        sample.style.visibility = note.style.visibility = peek > 0.3 ? 'visible' : 'hidden';
        k.ui.line(k.rules.coach({ step: 'print', place: job.place, k: q, peek: peek > 0.3, cloud }));
        k.ui.hint(!looked && clock > 3 ? { at: k.at(k.dev.slot('frame'), 0, 0.01, 0.07), kind: 'pull' } : null);
      },
    });
    k.panel('print', { body: [sample, note], foot: [look, go] }, job);
  });
  k.dev.frame.peek(0);
  env.sunTo = 1;
  return r;
}
export async function mount(k: Kit, job: Job): Promise<Result> {
  const { photo } = k,
    { audio } = k.ctx,
    t = k.token;
  k.drawMount(job.mount, false, photo.turned);
  await k.room('card', () => {
    k.loops('studio');
    k.hide('plate');
    photo.wet.sheet = 0;
    photo.sheet.bend?.(0);
    // снимок выше середины: внизу поле для тиснения
    k.mount.add(photo.sheet);
    photo.sheet.position.set(0, 0.0022, -0.018);
    photo.sheet.rotation.set(0, 0, 0);
    photo.sheet.visible = true;
    void k.put('mount', 'desk', { instant: true });
  });
  if (!k.alive(t)) return 'left';
  await new Promise<void>(ok => {
    const row = el('div', 'picks');
    const draw = () =>
      row.replaceChildren(
        ...MOUNTS.map(m => {
          const b = btn(CARD_COLOR[m].name, () => {
            job.mount = m;
            k.drawMount(m, false, photo.turned);
            audio.play('paper');
            draw();
          }, m === job.mount ? 'on' : '');
          b.style.background = CARD_COLOR[m].base;
          b.style.color = m === 'cream' ? '#2b1d14' : '#fff3da';
          return b;
        }),
      );
    draw();
    k.use({});
    k.panel('mount', { line: k.rules.coach({ step: 'mount', phase: 'pick' }), body: [row], foot: [nextBtn(k.content.STEP.mount.act[0], () => ok())] }, job);
    k.why('mount');
  });
  if (!k.alive(t)) return 'left';
  k.ui.panel(null);
  void k.go('press');
  await k.put('mount', 'press', { sec: 1.1 });
  if (!k.alive(t)) return 'left';
  let lever = 0,
    done = false,
    auto = false;
  await new Promise<void>(ok => {
    const stamp = async () => {
      done = true;
      k.drawMount(job.mount, true, photo.turned);
      k.ctx.rig.shake(0.5);
      k.use({});
      await wait(0.35);
      for (; lever > 0; lever -= 0.06) {
        k.dev.press.lever(lever);
        await wait(0.02);
      }
      k.dev.press.lever(0);
      await wait(0.4);
      ok();
    };
    k.use({
      key: (c, down) => void (c === 'Space' && (auto = down)),
      gesture: {
        grab: () => true,
        move: p => void (lever = Math.max(0, Math.min(1, lever + p.dy / 150))),
        up: () => void (!done && (lever = lever > 0.85 ? 1 : 0)),
      },
      update(dt) {
        if (done) return;
        if (auto) lever = Math.min(1, lever + dt * 1.4);
        k.dev.press.lever(lever);
        if (lever >= 0.98) void stamp();
      },
    });
    k.panel('mount', { line: k.rules.coach({ step: 'mount', phase: 'press' }), foot: [nextBtn('Нажать рычаг', () => void (auto = true))] }, job);
    k.ui.hint({ at: k.at(k.dev.press.obj, 0, 0.3, 0.05), kind: 'down' });
  });
  return k.alive(t) ? 'next' : 'left';
}
