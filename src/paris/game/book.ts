// Записная книжка: альбом и справки.
import { cardRows } from '../../game/cards';
import { el } from '../../ui/dom';
import { thumb } from './desk';
import type { Kit } from './kit';
export function book(k: Kit) {
  const works = [...k.store.works()].reverse(),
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
      ...cardRows(k.ctx, k.ui, k.content.CARDS),
      el('h3', '', 'Что игра упростила'),
      el('ul', '', ...k.content.UI.simplifications.map(s => el('li', '', s))),
    ],
  });
}
