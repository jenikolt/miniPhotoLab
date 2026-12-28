// Карточка-справка: как это устроено на самом деле. Прочитанные отмечаются в сохранении города.
import type { Ctx } from '../core/types';
import type { UIRoot } from '../ui';
import { el } from '../ui/dom';
export interface Card {
  id: string;
  title: string;
  /** Одна фраза. */
  phrase: string;
  /** Абзац до 300 знаков. */
  text: string;
  formula?: string;
  /** Настоящее время и температура. */
  real?: string;
  /** Что игра упростила. */
  game?: string;
}
export const seenCards = (ctx: Ctx) => new Set(ctx.save.get<string[]>('game-cards', []));
export function openCard(ctx: Ctx, ui: UIRoot, cards: Card[], id: string) {
  const c = cards.find(q => q.id === id);
  if (!c) return;
  ctx.save.set('game-cards', [...seenCards(ctx).add(id)]);
  ui.openModal({
    title: c.title,
    body: [
      el('p', 'big', c.phrase),
      el('p', '', c.text),
      ...(c.formula ? [el('p', 'formula', c.formula)] : []),
      ...(c.real ? [el('p', '', el('b', '', 'На самом деле. '), c.real)] : []),
      ...(c.game ? [el('p', 'dim', el('b', '', 'В игре. '), c.game)] : []),
    ],
  });
}
/** Список справок для записной книжки. */
export const cardRows = (ctx: Ctx, ui: UIRoot, cards: Card[]) => {
  const seen = seenCards(ctx);
  return cards.map(c => {
    const b = el('button', 'row', el('span', '', el('b', '', c.title), el('small', '', c.phrase)), el('em', '', seen.has(c.id) ? '' : 'новое'));
    b.onclick = () => openCard(ctx, ui, cards, c.id);
    return b;
  });
};
