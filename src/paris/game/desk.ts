// Стол заказов, выбор старой пластины и модели, коробка негативов и Нью-Йорк 1948 года.
import { wait } from '../../core/anim';
import { btn, el, nextBtn } from '../../ui/dom';
import { MODELS, plateOf } from './content';
import { nav } from '../../shell/nav';
import type { Kit } from './kit';
import { FREE, restore, toStudio } from './run';
import type { Job } from './store';
import type { OrderId, Work } from './schema';
export type Choice = { order: OrderId; who: Job['who'] } | { box: true };
export const thumb = (k: Kit, id: string, alt: string) => {
  const i = document.createElement('img');
  i.className = 'pic';
  i.alt = alt;
  i.src = k.ctx.save.get<string>('game-thumb-' + id, '');
  return i;
};
/** Строка заказа: имя, просьба, пометка. */
function row(title: string, sub: string, mark: string, on: () => void, next: boolean, off = false) {
  const b = el('button', 'row' + (next ? ' next' : ''), el('span', '', el('b', '', title), el('small', '', sub)), el('em', '', mark)) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = on;
  b.disabled = off;
  if (next) b.dataset.next = '';
  return b;
}
export async function desk(k: Kit): Promise<Choice | null> {
  const t = k.begin(),
    { ORDERS, UI } = k.content;
  k.hide('plate', 'sheet', 'mount');
  await toStudio(k, 'desk', []);
  if (!k.alive(t)) return null;
  k.ctx.audio.music('work');
  const works = k.store.works(),
    has = (o: OrderId) => works.some(w => w.order === o),
    people = works.filter(w => typeof w.who !== 'string'),
    boxed = k.store.boxed();
  return new Promise(ok => {
    k.use({});
    const main = () => {
      const next: OrderId | 'box' | null = !has('red') ? 'red' : !has('family') ? 'family' : !has('plate') ? 'plate' : !boxed ? 'box' : null;
      const list = (['red', 'family', 'plate', 'free'] as const).map(id =>
        row(ORDERS[id].title, ORDERS[id].sub, has(id) ? 'готово' : id === next ? 'ждут' : '', () => {
          if (id === 'plate') plates();
          else if (id === 'free') models();
          else ok({ order: id, who: ORDERS[id].sitters });
        }, id === next, id !== 'red' && !has('red')),
      );
      // коробка открывается, когда есть чей-то негатив и второй заказ сделан
      if (people.length && has('family'))
        list.push(row(UI.box.title, UI.box.line, boxed ? 'ещё раз' : '', () => ok({ box: true }), next === 'box'));
      k.ui.trail(0, 0);
      k.ui.panel({ title: UI.desk.title, line: UI.desk.line, body: list });
    };
    const plates = () => {
      const shelf = el('div', 'shelf small');
      (ORDERS.plate.plates ?? []).forEach((name, i) => {
        const im = document.createElement('img');
        im.src = k.ctx.assets.url(`photos/paris/${name}.webp`);
        const info = plateOf(name);
        im.alt = '';
        const b = el('button', 'pick', im, el('b', '', info?.name ?? name), el('small', '', info?.by ?? '')) as HTMLButtonElement;
        b.type = 'button';
        if (!i) b.dataset.next = '';
        b.onclick = () => ok({ order: 'plate', who: name });
        shelf.append(b);
      });
      k.ui.panel({ title: ORDERS.plate.title, line: 'Выберите пластину', body: [shelf], foot: [btn('Назад', main, 'ghost')] });
    };
    const models = () =>
      k.ui.panel({
        title: ORDERS.free.title,
        line: 'Кто сядет перед аппаратом?',
        body: FREE.map((f, i) => row(MODELS[f.id].name, MODELS[f.id].sub, '', () => ok({ order: 'free', who: f.who }), i === 0)),
        foot: [btn('Назад', main, 'ghost')],
      });
    main();
  });
}
/** Подписать негатив, убрать в коробку и увидеть его через пятьдесят два года. */
export async function box(k: Kit): Promise<void> {
  const t = k.begin(),
    { ctx, content, store, photo } = k,
    list = store.works().filter(w => typeof w.who !== 'string');
  await k.room('box', () => k.dev.box(true));
  if (!k.alive(t)) return;
  let w = list.find(q => q.id === store.boxed()) ?? [...list].reverse().find(q => q.order === 'family') ?? list[list.length - 1];
  await new Promise<void>(ok => {
    const shelf = el('div', 'shelf small');
    const draw = () =>
      shelf.replaceChildren(
        ...list.map(q => {
          const b = el('button', 'pick' + (q === w ? ' on' : ''), thumb(k, q.id, k.rules.caption(q))) as HTMLButtonElement;
          b.type = 'button';
          b.setAttribute('aria-pressed', String(q === w));
          b.onclick = () => {
            w = q;
            draw();
          };
          return b;
        }),
      );
    draw();
    k.use({});
    k.say(content.UI.box.why, 9);
    k.ui.panel({ title: content.UI.box.title, line: content.UI.box.line, body: [shelf], foot: [btn('Не сейчас', () => (k.begin(), ok()), 'ghost'), nextBtn(content.UI.box.act, () => ok())] });
  });
  if (!k.alive(t)) return;
  k.ui.panel(null);
  const kept = await restore(k, w).catch(() => false);
  ctx.audio.play('pen');
  if (kept) {
    await k.put('plate', 'desk', { instant: true });
    await wait(0.5);
    await k.put('plate', 'box', { sec: 1.4, up: 0.16 });
  } else await wait(1);
  await k.dev.box(false);
  ctx.audio.play('boxClose');
  store.setBoxed(w.id);
  await wait(0.9);
  if (!k.alive(t)) return;
  await k.ui.fade(true, 1200);
  k.hide('plate');
  await epilogue(k, w, kept);
  await k.ui.fade(false, 700);
}
export function epilogue(k: Kit, w: Work, kept: boolean): Promise<void> {
  const e = k.content.UI.epilogue(w),
    pic = el('div', 'aged', kept ? k.photo.thumb('aged', 520) : thumb(k, w.id, ''));
  // стекло кладут на бумагу: негатив медленно становится отпечатком
  if (kept) pic.append(k.photo.thumb('late', 520));
  pic.setAttribute('role', 'img');
  pic.setAttribute('aria-label', 'Та самая пластина, треснувшая за полвека');
  k.ctx.audio.loop('studio', 0);
  k.ctx.audio.music('finale');
  return new Promise(ok => {
    // пластина уже в коробке: её можно напечатать в другом городе
    const on = kept && Array.isArray(w.who) ? btn('Напечатать её в Нью-Йорке', () => nav.enter('ny'), 'ghost') : '',
      end = nextBtn('Вернуться в ателье', () => k.ui.closeModal());
    k.ui.openModal({
      title: e.place,
      cls: 'wide late',
      firm: true,
      body: [el('div', 'then', pic, el('div', '', ...e.lines.map(l => el('p', '', l)), el('p', 'big', e.last), el('div', 'acts', end, on)))],
      onClose: () => ok(),
    });
  });
}
