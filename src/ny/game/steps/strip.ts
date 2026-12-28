// Шаги 3 и 4: пробная полоска и светофильтр.
import { wait } from '../../../core/anim';
import { FILTER_TIME } from '../../../photo/paper';
import { btn, el, fmt, html, nextBtn } from '../../../ui/dom';
import { FILTERS, spots, TINT, type Kit, type Result } from '../kit';
import type { FilterId, Stats } from '../schema';
import type { Job } from '../store';
const secs = (n: number) => `${fmt(n, n < 9.95 ? 1 : 0)} с`;
/** Место для пробы: главное с запасом. */
const probe = (m: [number, number, number, number]) => ({ x: m[0], y: m[1], rx: m[2] * 1.15, ry: m[3] * 1.15 });
/** Полоска в закрепителе под белой лампой: на ней выбирают. */
async function show(k: Kit) {
  k.hide('sheet');
  k.dev.tray('fix').liquid(0xc4d6d4, 0.08);
  await k.put('strip', 'fix', { instant: true });
}
export async function strip(k: Kit, job: Job): Promise<Result> {
  const t = k.token,
    { audio } = k.ctx,
    { photo, dev } = k,
    f = k.frame(job),
    { steps, right } = k.rules.strip(job.need, job.seed),
    acts = k.content.STEP.strip.act,
    known = k.store.learned().has('strip');
  const band = (list: number[], dev1: number) => photo.test({ spot: probe(f.main), steps: list, filters: [5, 5, 5, 5, 5], dev: dev1 });
  await k.room('easel', async () => {
    k.place('lab');
    k.hide('contact', 'sheet');
    await k.load(job);
    band([0, 0, 0, 0, 0], 0);
    await k.put('strip', 'easel', { instant: true });
  });
  if (!k.alive(t)) return 'left';
  let own = true;
  // 1. пять ступеней света: картон сдвигается, пока держат палец
  own = await new Promise<boolean>(ok => {
    let n = 0,
      time = 0,
      held = false;
    const lit = [0, 0, 0, 0, 0],
      each = 0.9,
      set = (on: boolean) => {
        held = on;
        k.beam(on);
        photo.glow(on ? 1 : 0, 0xffecd0);
        if (!on) dev.tool('strip', (n + 0.02) / 5, 0.5, 0.2);
      };
    k.use({
      gesture: { grab: () => true, down: () => set(true), up: () => set(false) },
      key: (c, d) => void (c === 'Space' && set(d)),
      holdsCamera: () => held,
      update(dt) {
        // отпустили посреди полоски: рука снова показывает, где держать
        k.ui.hint(held ? null : { at: k.onSheet('strip', 0.5, 0.5), kind: 'tap' });
        k.ui.line(k.rules.coach({ step: 'strip', phase: 'print', band: n, right }));
        if (!held) return;
        time += dt;
        dev.timer(steps[Math.min(4, n)]);
        if (time < each) return;
        time = 0;
        lit[n] = steps[n];
        n++;
        audio.play('card');
        dev.tool('strip', n / 5, 0.5, 0.2);
        if (n === 5) {
          set(false);
          audio.play('timerBell');
          band(steps, 0);
          ok(true);
        }
      },
    });
    dev.tool('strip', 0, 0.5, 0.2);
    k.panel('strip', { line: k.content.STEP.strip.line, foot: [known && btn('Взять готовую у Мэй', () => ok(false), 'ghost')] }, job);
    k.why('strip');
  });
  k.beam(false);
  photo.glow(0);
  dev.tool(null);
  if (!k.alive(t)) return 'left';
  k.use({});
  if (own) {
    // 2. короткая проявка: полоска темнеет сама, игрок смотрит
    k.ui.panel(null);
    void k.go('dev');
    audio.play('paper');
    await k.put('strip', 'dev', { sec: 1 });
    audio.play('sheetIn');
    k.panel('strip', { line: k.rules.coach({ step: 'strip', phase: 'rock', band: -1, right }) }, job);
    for (let i = 1; i <= 20; i++) {
      band(steps, i / 20);
      dev.tray('dev').rock(Math.sin(i * 0.8) * 0.5);
      await wait(0.16);
      if (!k.alive(t)) return 'left';
    }
    dev.tray('dev').rock(0);
    audio.play('sheetOut');
    void k.go('fix');
    await k.put('strip', 'fix', { sec: 1, tongs: true });
  } else {
    band(steps, 1);
    await show(k);
    await k.go('fix');
  }
  if (!k.alive(t)) return 'left';
  await k.white(true);
  // 3. выбрать полоску
  return new Promise<Result>(ok => {
    let sel = -1;
    const go = nextBtn(acts[acts.length - 1], () => {
      job.sec = steps[sel];
      ok('next');
    });
    go.disabled = true;
    const row = el('div', 'bands', ...steps.map((s, i) => btn(secs(s), () => pick(i), 'ghost')));
    const pick = (i: number) => {
      sel = i;
      [...row.children].forEach((b, j) => {
        b.classList.toggle('on', j === i);
        b.setAttribute('aria-pressed', String(j === i));
      });
      go.disabled = false;
      go.className = i === right ? 'main' : 'ghost';
      k.ui.line(k.rules.band(i, right));
    };
    // проверка новичка жмёт среднюю: она никогда не хуже соседней
    (row.children[2] as HTMLElement).dataset.pick = '';
    k.use({
      gesture: {
        grab: () => true,
        down(p) {
          const [u, v] = k.touch('strip', p.x, p.y);
          if (u > 0 && u < 1 && v > -0.3 && v < 1.3) pick(Math.floor(u * 5));
        },
      },
      key: (c, d) => void (d && /^Digit[1-5]$/.test(c) && pick(+c[5] - 1)),
    });
    k.panel('strip', { line: k.rules.coach({ step: 'strip', phase: 'choose', band: -1, right }), body: [row], foot: [go] }, job);
  });
}
export async function filter(k: Kit, job: Job): Promise<Result> {
  const t = k.token,
    { photo, dev } = k,
    f = k.frame(job),
    at = spots(f);
  k.ui.panel(null);
  if (!photo.strip.visible || k.ctx.rig.pose !== 'fix') {
    await k.room('fix', async () => {
      k.place('lab');
      k.hide('contact');
      await k.load(job);
      k.ctx.env.white = k.ctx.env.whiteTo = 1;
      k.ctx.env.amber = k.ctx.env.amberTo = 0;
      await show(k);
    });
  }
  if (!k.alive(t)) return 'left';
  // Мэй напечатала одно место через все пять стёкол: разница видна сразу
  photo.test({ spot: probe(f.main), steps: FILTERS.map(() => job.sec), filters: FILTERS, dev: 1 });
  const all = {} as Record<FilterId, Stats>,
    pics = {} as Record<FilterId, HTMLCanvasElement>;
  for (const n of FILTERS) {
    const r = photo.trial(job.sec, n, at, 360);
    all[n] = r.stats!;
    pics[n] = r.pic!;
  }
  const best = k.rules.grade(f, all);
  return new Promise<Result>(ok => {
    let n: FilterId = job.filter;
    const frame = el('div', 'proof'),
      name = el('p', 'dim'),
      go = nextBtn(k.content.STEP.filter.act[0], () => {
        job.filter = n;
        photo.set({ filter: n });
        void k.white(false);
        ok('next');
      });
    const row = el('div', 'glasses', ...FILTERS.map(id => {
      const b = html('button', '', `<i style="background:${TINT[id].glass}"></i><span>${id}</span>`) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-label', `Фильтр № ${id}, ${TINT[id].name}`);
      if (id === best) b.dataset.pick = '';
      b.onclick = () => set(id);
      return b;
    }));
    const set = (id: FilterId) => {
      n = id;
      [...row.children].forEach((b, i) => {
        b.classList.toggle('on', FILTERS[i] === id);
        b.setAttribute('aria-pressed', String(FILTERS[i] === id));
      });
      frame.replaceChildren(pics[id]);
      name.textContent = `№ ${id}: ${TINT[id].name}${FILTER_TIME[id] > 1 ? '. Света нужно вдвое больше' : ''}`;
      k.ui.line(k.rules.filter(id, all[id], f));
    };
    k.use({
      gesture: {
        grab: () => true,
        down(p) {
          const [u, v] = k.touch('strip', p.x, p.y);
          if (u > 0 && u < 1 && v > -0.3 && v < 1.3) set(FILTERS[Math.floor(u * 5)]);
        },
      },
      key: (c, d) => void (d && /^Digit[1-5]$/.test(c) && set(FILTERS[+c[5] - 1])),
    });
    k.panel('filter', { body: [frame, row, name], foot: [go] }, job);
    set(n);
    k.ui.line(k.content.STEP.filter.line);
    k.why('filter');
  });
}
