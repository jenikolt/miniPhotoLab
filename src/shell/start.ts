// Стартовый стол: лёгкая страница без трёхмерной графики. Конверт открывают — грузится только его мастерская.
import { $, btn, el, plural } from '../ui/dom';
import { LETTERS, type Letter } from './cities';
import { packs, savedPacks } from './offline';
import { nav } from './nav';
const read = <T>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem('lat:' + k) ?? 'null') ?? d;
  } catch {
    return d;
  }
};
/** Пометка на конверте: что там уже сделано. */
function progress(l: Letter) {
  const n = read<unknown[]>(l.save + 'game-works', []).length;
  if (read(l.save + 'game-job', null)) return 'Работа не закончена';
  return n ? `${n} ${plural(n, 'снимок', 'снимка', 'снимков')} в альбоме` : '';
}
const size = (id: string) => `${packs[id].toLocaleString('ru-RU', { maximumFractionDigits: 1 })} МБ`;
export function showStart(enter: (l: Letter) => Promise<void>) {
  const last = read<string | null>('city', null);
  const cards = LETTERS.map(l => {
    const mark = progress(l),
      weight = el('small', 'weight', size(l.id)),
      b = el('button', `letter ${l.id}`, el('b', '', l.place), el('span', 'name', l.name), el('span', 'text', l.text), el('span', 'foot', el('em', '', mark), weight)) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.city = l.id;
    b.onclick = () => void open(l, b);
    return { l, b, weight };
  });
  $('letters').replaceChildren(...cards.map(c => c.b));
  // конверт, в который заглядывали последним, отмечен
  cards.find(c => c.l.id === last)?.b.classList.add('last');
  void savedPacks().then(list => {
    for (const c of cards)
      if (list.includes(c.l.id)) c.weight.textContent = 'уже в устройстве';
      else if (!navigator.onLine) {
        c.weight.textContent = 'нужен интернет';
        c.b.classList.add('far');
      }
  });
  async function open(l: Letter, b: HTMLButtonElement) {
    const root = $('start');
    if (root.classList.contains('opening')) return;
    root.classList.add('opening');
    b.classList.add('chosen');
    $('loadtext').textContent = l.wait;
    $('load').hidden = false;
    try {
      await enter(l);
    } catch (e) {
      console.error(e);
      $('loadtext').textContent = navigator.onLine ? 'Не удалось открыть мастерскую. Нужен браузер с WebGL 2 и аппаратным ускорением.' : 'Нет сети, а этой мастерской в устройстве ещё нет.';
      $('load').append(btn('Попробовать ещё раз', () => nav.enter(l.id)), btn('К конвертам', () => nav.leave(), 'ghost'));
    }
  }
  return (id: string) => {
    const c = cards.find(q => q.l.id === id);
    if (c) void open(c.l, c.b);
  };
}
