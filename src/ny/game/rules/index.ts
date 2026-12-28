// Правила лаборатории: полоска, фильтр, подсказки, спор у стены, выставка. Чистые функции: один и тот же снимок — одни и те же слова.
import type { FilterId, Frame, Rules, Stats } from '../schema';
import { caption, show } from '../content/show';
import { band, coach } from './coach';
import { BLANK } from './facts';
import { judge } from './judge';
export const STEP = 1.45;
const FILTERS: FilterId[] = [1, 3, 5, 7, 10];
function strip(need: number, seed: number) {
  const right = 1 + (Math.abs(Math.floor(seed)) % 3);
  return { steps: [0, 1, 2, 3, 4].map(i => need * STEP ** (i - right)), right };
}
function filter(n: FilterId, s: Stats, f: Frame): string {
  const sky = f.burn.length > 0 && ((s.burn[0]?.mean ?? 0) > BLANK || (s.burn[0]?.hi ?? 0) > 0.895);
  if (n < 5) {
    if (s.mean < 0.17) return 'Мягко: в самом тёмном что-то проступило, а ночь осталась';
    if (s.range < 0.62) return 'Мягко, даже вяло: рисунок есть везде, а чёрного нет';
    if (f.burn.length && !sky) return 'Мягко: в светлом появился рисунок, а тёмное не провалилось';
    return n === 1 ? 'Очень мягко: видно и в тёмном, и в светлом' : 'Мягко: полутеней больше, чёрное спокойнее';
  }
  if (n === 5) return sky ? 'Обычное стекло: тёмное хорошо, а светлое почти голая бумага' : 'Обычное стекло: ни шёпота, ни крика';
  const late = n === 10 ? '. Светить вдвое дольше' : '';
  if (s.black > 0.08) return `Жёстко: тени слились в чёрное${late}`;
  if (sky || s.white > 0.42) return `Жёстко: светлое стало голой бумагой${late}`;
  return `${n === 10 ? 'Очень жёстко' : 'Звонко'}: чёрное гуще, светлое чище${late}`;
}
/** Чего лист хочет: заметный размах, но без сажи и голой бумаги. Обычное стекло при равных лучше. */
function grade(f: Frame, plain: Record<FilterId, Stats>): FilterId {
  const cost = (n: FilterId) => {
    const s = plain[n];
    if (!s) return 9;
    return (n < 5 && s.range < 0.6 ? 0.3 : 0) + Math.abs(s.range - 0.76) + Math.max(0, s.white - 0.25) * 0.5 + s.black * 2 + Math.abs(n - 5) * 0.012;
  };
  // под небо берут мягкое, но не самое: остальное доделает рука
  return FILTERS.filter(n => n < 10 && (n > 1 || !f.burn.length)).reduce((a, n) => (cost(n) < cost(a) - 1e-6 ? n : a), 5 as FilterId);
}
export const rules: Rules = { strip, band, filter, grade, coach, judge, caption, show };
