// Доска заказов и открытие выставки.
import { wait } from '../../core/anim';
import { el, nextBtn } from '../../ui/dom';
import { WALLS } from '../layout';
import { heir } from './heir';
import type { Kit } from './kit';
import { NAME, toWall } from './steps/view';
import type { OrderId, Work } from './schema';
export type Choice = { order: OrderId } | { show: true };
/** Сколько разных снимков нужно, чтобы позвать гостей. */
export const NEED = 3;
function row(title: string, sub: string, mark: string, on: () => void, next: boolean, off = false) {
  const b = el('button', 'row two' + (next ? ' next' : ''), el('span', '', el('b', '', title), el('small', '', sub)), el('em', '', mark)) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = on;
  b.disabled = off;
  if (next) b.dataset.next = '';
  return b;
}
export async function desk(k: Kit): Promise<Choice | null> {
  const t = k.begin(),
    { ORDERS, UI } = k.content;
  await k.room('loft', () => {
    k.place('loft');
    k.hide('sheet', 'strip', 'contact');
    k.photo.lens.visible = false;
    k.dev.loupe(null);
  });
  if (!k.alive(t)) return null;
  k.ctx.audio.music('work');
  const done = k.store.done(),
    n = k.store.works().length,
    ready = n >= NEED,
    old = heir(),
    // порядок для новичка: клуб, улица, что угодно третье, выставка
    next = !done.has('club') ? 'club' : !done.has('street') ? 'street' : old && !done.has('plate96') ? 'plate96' : !ready ? 'free' : !k.store.shown() ? 'show' : 'free';
  return new Promise(ok => {
    k.use({});
    const list = (['club', 'street', 'plate96', 'free'] as const)
      .filter(id => id !== 'plate96' || old)
      .map(id => row(ORDERS[id].title, ORDERS[id].sub, done.has(id) ? 'на стене' : id === next ? 'ждут' : '', () => ok({ order: id }), id === next, id !== 'club' && !done.has('club')));
    list.push(row(UI.show.title, ready ? UI.show.line : UI.show.wait, ready ? (k.store.shown() ? 'ещё раз' : '') : `${n} из ${NEED}`, () => ok({ show: true }), next === 'show', !ready));
    k.ui.trail(0, 0);
    k.ui.panel({ title: UI.desk.title, line: n >= 6 ? 'Стена полна: новый снимок займёт место самого старого.' : UI.desk.line, body: list });
  });
}
/** Открытие: гости идут вдоль стены и говорят о том, что игрок сделал с каждым снимком. */
export async function show(k: Kit): Promise<void> {
  const t = k.begin(),
    { audio, fx } = k.ctx,
    list = [...k.store.works()].sort((a, b) => a.wall - b.wall).map(w => ({ w, f: k.frame(w) })),
    s = k.rules.show(list);
  k.ui.panel(null);
  audio.music('show');
  await k.room('show', () => k.place('loft', 'show'));
  if (!k.alive(t)) return;
  audio.play('bell');
  for (const id of ['mae', 'sol', 'nell'] as const) k.people.act(id, 'clap', 2);
  await step(k, s.title, s.lines[0] ?? '', 'К снимкам');
  for (const [i, { w }] of list.entries()) {
    if (!k.alive(t)) return;
    toWall(w.wall);
    void k.ctx.rig.go('print');
    const q = s.quotes[i];
    if (q) {
      for (const id of ['mae', 'sol', 'nell'] as const) k.people.look(id, k.at(k.dev.slot(`wall${w.wall}` as 'wall0'))().clone());
      k.say(q, 60);
      await step(k, k.rules.caption(w, list[i].f), '', i < list.length - 1 ? 'Дальше' : 'Отойти от стены', el('p', 'say', el('b', '', NAME[q.who]), ' ', q.text));
    }
  }
  if (!k.alive(t)) return;
  k.ui.hush();
  k.ui.panel(null);
  void k.ctx.rig.go('show');
  audio.play('clap');
  fx.burst('spark', WALLS[2], 12);
  await wait(1.2);
  if (!k.alive(t)) return;
  k.store.setShown();
  await new Promise<void>(ok => {
    k.ui.openModal({
      title: s.title,
      cls: 'wide late',
      firm: true,
      body: [
        el('div', 'gallery', ...list.map(({ w, f }) => el('figure', '', copy(k, w), el('figcaption', '', k.rules.caption(w, f))))),
        ...s.lines.slice(1).map(l => el('p', '', l)),
        el('p', 'big', s.last),
        el('div', 'acts', nextBtn('Вернуться в лабораторию', () => k.ui.closeModal())),
      ],
      onClose: () => ok(),
    });
  });
}
const step = (k: Kit, title: string, line: string, act: string, body?: HTMLElement) =>
  new Promise<void>(ok => {
    k.use({ key: (c, d) => void (d && c === 'Space' && ok()) });
    k.ui.trail(0, 0);
    k.ui.panel({ title, line, body: [body], foot: [nextBtn(act, () => ok())] });
  });
/** Копия отпечатка для списка. */
export function copy(k: Kit, w: Work): HTMLElement {
  const src = k.pics.get(w.id),
    c = document.createElement('canvas');
  c.className = 'pic';
  if (src) {
    c.width = (src as HTMLImageElement).naturalWidth || (src as HTMLCanvasElement).width;
    c.height = (src as HTMLImageElement).naturalHeight || (src as HTMLCanvasElement).height;
    c.getContext('2d')!.drawImage(src, 0, 0);
  }
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', k.rules.caption(w, k.frame(w)));
  return c;
}
export function book(k: Kit, rows: HTMLElement[]) {
  const works = [...k.store.works()].reverse();
  k.ui.openModal({
    title: 'Записная книжка',
    cls: 'wide',
    body: [
      el('h3', '', 'Мои снимки на стене'),
      works.length ? el('div', 'gallery', ...works.map(w => el('figure', '', copy(k, w), el('figcaption', '', k.rules.caption(w, k.frame(w)))))) : el('p', 'dim', 'Пока пусто. На проволоке шесть мест.'),
      el('h3', '', 'Как это устроено'),
      ...rows,
      el('h3', '', 'Что игра упростила'),
      el('ul', '', ...k.content.UI.simplifications.map(s => el('li', '', s))),
    ],
  });
}
