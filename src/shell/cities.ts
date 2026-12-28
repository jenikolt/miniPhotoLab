// Конверты на столе: что написано снаружи и какой кусок игры лежит внутри. Сами мастерские грузятся только при выборе.
import type { City } from '../core/types';
export interface Letter {
  id: City['id'];
  place: string;
  name: string;
  text: string;
  /** Что происходит, пока грузится. */
  wait: string;
  /** Цвет полосы браузера в этой мастерской. */
  tint: string;
  /** Приставка ключей сохранения, как в City.save. */
  save: string;
  open(): Promise<{ default: City }>;
}
export const LETTERS: Letter[] = [
  {
    id: 'paris',
    place: 'Париж, 1896',
    name: 'Ателье мадам Перрен',
    text: 'Снять портрет на стеклянную пластину и напечатать его на солнце.',
    wait: 'Раздвигаем шторы',
    tint: '#432818',
    save: '',
    open: () => import('../paris'),
  },
  {
    id: 'ny',
    place: 'Нью-Йорк, 1948',
    name: 'Лаборатория на третьем этаже',
    text: 'Выбрать кадр на плёнке, напечатать его руками и повесить на выставку.',
    wait: 'Разводим проявитель',
    tint: '#1d1a19',
    save: 'ny-',
    open: () => import('../ny') as Promise<{ default: City }>,
  },
];
