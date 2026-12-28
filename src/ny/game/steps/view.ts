// Шаг 7: снимок на стене. Соседи спорят, решает игрок.
import * as THREE from 'three';
import { wait } from '../../../core/anim';
import { btn, el, nextBtn } from '../../../ui/dom';
import { POSES, WALLS, type SlotId } from '../../layout';
import { heir } from '../heir';
import { FILTERS, spots, type Kit, type Result } from '../kit';
import type { Line, Order, Work } from '../schema';
import type { Job } from '../store';
export interface Shown { work: Work; pic: HTMLCanvasElement }
/** Камера к одному снимку на стене. */
export const toWall = (i: number) => {
  const [x, y, z] = WALLS[i];
  POSES.print.t = [x, y, z];
};
export async function view(k: Kit, job: Job, o: Order, prev: Shown | null, keep: (s: Shown) => void): Promise<Result> {
  const t = k.token,
    { audio, fx } = k.ctx,
    { photo, dev, people } = k,
    f = k.frame(job),
    at = spots(f),
    slot = prev ? prev.work.wall : k.store.place(),
    old = !!prev;
  await k.room('wall', async () => {
    await k.load(job);
    if (job.map) photo.import(job.map);
    photo.set({ dev: job.dev, uneven: job.uneven, flash: job.flash, fix: 1 });
    photo.wet.sheet = 0;
    k.hide('contact', 'strip');
    k.place('loft', job.order === 'plate96' ? 'guest' : 'crit');
    k.ctx.env.showTo = 1;
    k.wall.show(slot, false);
    toWall(slot);
    await k.put('sheet', `wall${slot}` as SlotId, { instant: true });
    const p = new THREE.Vector3(...WALLS[slot]);
    for (const id of ['mae', 'sol', 'nell', 'guest'] as const) if (people.here(id)) people.look(id, p);
  });
  if (!k.alive(t)) return 'left';
  await dev.peg(slot, true);
  const stats = photo.stats(at)!,
    work: Work = {
      id: `${job.id}-${job.version}`, order: job.order, frame: job.frame ?? 'heir', crop: job.crop, sec: job.sec, need: job.need, filter: job.filter, strokes: job.strokes,
      uneven: job.uneven, flash: job.flash, soft: job.soft, dev: job.dev, plain: photo.trial(job.sec, job.filter, at).stats!, stats, version: job.version, wall: slot,
    },
    shown: Shown = { work, pic: photo.thumb('print', 512) },
    v = k.rules.judge(o, work, f),
    nice = v.flaws.length < 1;
  audio.play(nice ? 'tada' : 'paper');
  if (nice) fx.burst('dust', k.at(dev.slot(`wall${slot}` as SlotId))(), 6);
  await wait(0.7);
  void k.go('print');
  const h = job.order === 'plate96' ? heir() : null,
    lines: Line[] = h ? k.content.UI.plate(h.who, job.version) : [v.sol, v.nell, v.mae];
  if (h) audio.music('finale');
  // мнения по одному: сначала сам снимок, потом люди
  for (const [i, l] of lines.entries()) {
    await new Promise<void>(ok => {
      k.use({ key: (c, d) => void (d && c === 'Space' && ok()) });
      k.panel('view', { title: k.rules.caption(work, f), line: '', body: [el('p', 'say', el('b', '', NAME[l.who]), ' ', l.text)], foot: [nextBtn(i < lines.length - 1 ? 'Дальше' : 'Решать мне', () => ok())] }, job);
      if (i === 1) void k.go('wall');
      k.say(l, 60);
      for (const id of ['sol', 'nell', 'mae', 'guest'] as const) if (id !== l.who && people.here(id)) people.act(id, i ? 'argue' : 'look', 2.5);
    });
    if (!k.alive(t)) return 'left';
  }
  k.ui.hush();
  if (k.ctx.rig.pose !== 'print') void k.go('print');
  return new Promise<Result>(ok => {
    const again = (s: Result) => {
        keep(shown);
        ok(s);
      },
      done = (s: Shown) => {
        keep(s);
        ok('next');
      },
      retry = v.retry;
    k.use({});
    const main = () => {
      const more = btn(retry?.text ?? 'Второй вариант', () => (retry ? again(retry.step) : other()), retry?.main && !old ? 'main' : 'ghost'),
        stay = retry?.main && !old ? btn(k.content.STEP.view.act[0], () => done(shown), 'ghost') : nextBtn(k.content.STEP.view.act[0], () => done(shown));
      if (retry?.main && !old) more.dataset.next = '';
      const pair = old ? el('div', 'versions', ...[prev!, shown].map((s, i) => {
        const b = el('button', 'pick', s.pic, el('b', '', i ? 'Новый' : 'Прежний'), el('small', '', k.rules.caption(s.work, f))) as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => done(s);
        return b;
      })) : null;
      k.panel('view', {
        title: old ? 'Какой оставить на стене?' : k.rules.caption(work, f),
        line: old ? 'Оба с одного негатива. Правильного нет, есть ваш.' : k.content.STEP.view.line,
        body: [pair, retry && el('p', 'dim', 'Можно сразу переделать одно: ', retry.text.toLowerCase(), '.'), btn('Напечатать иначе', other, 'link')],
        foot: [more, stay],
      }, job);
    };
    const other = () =>
      k.panel('view', {
        title: 'С какого места?',
        line: 'Негатив тот же, всё остальное в ваших руках.',
        body: ([['frame', 'Кадрировка', 'Что войдёт в снимок'], ['strip', 'Выдержка', 'Светлее или темнее весь лист'], ['filter', 'Фильтр', `Сейчас № ${job.filter} из ${FILTERS.join(', ')}`], ['hand', 'Руки', 'Что придержать, что допечатать']] as const).map(([s, name, sub]) => {
          const b = el('button', 'row', el('span', '', el('b', '', name), el('small', '', sub))) as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () => again(s);
          return b;
        }),
        foot: [btn('Назад', main, 'ghost')],
      }, job);
    main();
  });
}
export const NAME: Record<Line['who'], string> = { mae: 'Мэй:', sol: 'Сол:', nell: 'Нелл:', guest: 'Гость:' };
