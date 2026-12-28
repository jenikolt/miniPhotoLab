// Меню и настройки: общие для всех мастерских.
import type { Ctx } from '../core/types';
import { nav } from '../shell/nav';
import type { UIRoot } from '../ui';
import { btn, el } from '../ui/dom';
interface Shop {
  ctx: Ctx;
  ui: UIRoot;
}
/** Настройки читаются при запуске и после каждого изменения. */
export function applySettings(k: Shop) {
  const { save, audio } = k.ctx;
  audio.volume('all', save.get('vol-all', 0.8));
  audio.volume('music', save.get('vol-music', 0.7));
  const off = save.get('muted', false);
  audio.mute(off);
  k.ui.muted(off);
  k.ui.lefty(save.get('lefty', false));
}
export function menu(k: Shop, act: { leave(): void; wipe(): void; inOrder: boolean; /** Что делает палец в этой мастерской. */ hands: string }) {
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
      btn('Сменить мастерскую', () => nav.leave(), 'ghost'),
      slider('Громкость', 'vol-all', 0.8),
      slider('Музыка', 'vol-music', 0.7),
      check('Кнопки под левую руку', 'lefty'),
      el('label', 'set', 'Картинка', q),
      el('p', 'dim', 'Смена картинки перезапускает игру, снимки останутся.'),
      el('h3', '', 'Управление'),
      el('p', '', act.hands),
      wipe,
    ],
  });
}
