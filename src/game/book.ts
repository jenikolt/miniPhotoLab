// Записная книжка (альбом, справки) и меню.
import { btn, el } from '../ui/dom';
import { thumb } from './desk';
import type { Kit } from './kit';
export function book(k: Kit) {
  const works = [...k.store.works()].reverse(),
    seen = new Set(k.ctx.save.get<string[]>('game-cards', [])),
    boxed = k.store.boxed();
  const shelf = el(
    'div',
    'shelf',
    ...works.map(w => el('figure', '', thumb(k, w.id, ''), el('figcaption', '', k.rules.caption(w), w.id === boxed ? ' · подписан, лежит в коробке' : ''))),
  );
  k.ui.openModal({
    title: 'Записная книжка',
    cls: 'wide',
    body: [
      el('h3', '', 'Мои снимки'),
      works.length ? shelf : el('p', 'dim', 'Пока пусто. Сюда попадёт каждый отданный снимок.'),
      el('h3', '', 'Как это устроено'),
      ...k.content.CARDS.map(c => {
        const b = el('button', 'row', el('span', '', el('b', '', c.title), el('small', '', c.phrase)), el('em', '', seen.has(c.id) ? '' : 'новое'));
        b.onclick = () => k.card(c.id);
        return b;
      }),
      el('h3', '', 'Что игра упростила'),
      el('ul', '', ...k.content.UI.simplifications.map(s => el('li', '', s))),
    ],
  });
}
/** Настройки читаются при запуске и после каждого изменения. */
export function applySettings(k: Kit) {
  const { save, audio } = k.ctx;
  audio.volume('all', save.get('vol-all', 0.8));
  audio.volume('music', save.get('vol-music', 0.7));
  const off = save.get('muted', false);
  audio.mute(off);
  k.ui.muted(off);
  k.ui.lefty(save.get('lefty', false));
}
export function menu(k: Kit, act: { leave(): void; wipe(): void; inOrder: boolean }) {
  const { save } = k.ctx;
  const slider = (name: string, key: string, def: number) => {
    const i = document.createElement('input');
    Object.assign(i, { type: 'range', min: '0', max: '1', step: '0.05' });
    i.value = String(save.get(key, def));
    i.oninput = () => (save.set(key, +i.value), applySettings(k));
    return el('label', 'set', name, i);
  };
  const check = (name: string, key: string) => {
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.checked = save.get(key, false);
    i.onchange = () => (save.set(key, i.checked), applySettings(k));
    return el('label', 'set', name, i);
  };
  const q = document.createElement('select');
  for (const [v, n] of [['', 'Само'], ['0', 'Быстрая'], ['1', 'Средняя'], ['2', 'Лучшая']]) q.append(new Option(n, v));
  const now = localStorage.getItem('lat:quality');
  q.value = now && '012'.includes(now) ? now : '';
  q.onchange = () => {
    q.value ? localStorage.setItem('lat:quality', q.value) : localStorage.removeItem('lat:quality');
    location.reload();
  };
  let sure = false;
  const wipe = btn('Начать всё сначала', () => {
    if (!sure) {
      sure = true;
      wipe.textContent = 'Стереть все снимки? Нажмите ещё раз';
    } else act.wipe();
  }, 'link');
  k.ui.openModal({
    title: 'Меню',
    body: [
      ...(act.inOrder ? [el('p', '', 'Работа сохраняется после каждого шага.'), btn('Отложить и вернуться к столу', () => (k.ui.closeModal(), act.leave()))] : []),
      slider('Громкость', 'vol-all', 0.8),
      slider('Музыка', 'vol-music', 0.7),
      check('Кнопки под левую руку', 'lefty'),
      el('label', 'set', 'Картинка', q),
      el('p', 'dim', 'Смена картинки перезапускает игру, снимки останутся.'),
      el('h3', '', 'Управление'),
      el('p', '', 'Один палец поворачивает камеру или делает дело: качает ванночку, тянет штору, открывает рамку. Два пальца или колесо приближают. На клавиатуре дело делает пробел.'),
      wipe,
    ],
  });
}
