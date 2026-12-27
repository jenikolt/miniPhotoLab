// Подпись в альбоме: кто и что решил игрок. До 60 знаков.
import type { SitterId } from '../../core/layout';
import type { Work } from '../schema';
import { exposed, sideness } from '../rules/contrast';
import { plateOf } from './plates';
const NAME: Record<SitterId, string> = { clemence: 'Клеманс', father: 'Месье Лоран', mother: 'Мадам Лоран', emile: 'Эмиль', cat: 'Кот Магний' };
export const whoOf = (w: Work) => (typeof w.who === 'string' ? plateOf(w.who)?.name ?? 'Старый Париж' : w.who.length > 1 ? 'Семья Лоран' : NAME[w.who[0]] ?? 'Портрет');
const tone = (k: number) => (k < 0.3 ? 'рыжий тон' : k < 0.72 ? 'каштановый тон' : k < 1.24 ? 'сливовый тон' : 'синий тон');
/** Самое заметное решение или случай. */
function deed(w: Work): string {
  const h = w.shot,
    s = w.stats,
    p = w.process;
  if (!h) return w.place === 'sun' ? 'печать на солнце' : 'печать в тени';
  if (s.blur > 0.33) return h.bird ? 'птичку проводили взглядом' : 'кто-то шевельнулся';
  if (s.soft > 0.3) return 'сквозь дымку';
  if (p.uneven > 0.45) return 'с разводами';
  if (h.bird) return 'взгляд на птичку';
  if (exposed(h) < -0.2 && p.dev > 1.2) return 'мало света, долгая проявка';
  const k = sideness(h);
  if (k > 0.78) return 'свет сбоку';
  if (k < 0.3) return 'свет с крыши';
  if (h.need < 3) return 'обе шторы настежь';
  return w.place === 'sun' ? 'печать на солнце' : 'печать в тени';
}
export const caption = (w: Work) => `${whoOf(w)}: ${deed(w)}, ${tone(w.process.tone)}`;
