// Органы управления шага: широкая шкала, круг ритма, счёт секунд, образец плотности.
import { el } from './dom';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export interface ScaleSpec {
  label: string;
  /** Подписи краёв. */
  ends?: [string, string];
  value: number;
  /** Во сколько раз движение пальца мельче шкалы: 1 — вся шкала за ширину. */
  fine?: number;
  on(v: number): void;
  /** Палец отпущен. */
  done?(v: number): void;
}
/** Значение 0..1. С подписями краёв — прямой ползунок: ручка под пальцем. Без них — лента с делениями: тянут саму ленту, точнее пальца. */
export function scale(s: ScaleSpec) {
  let v = s.value,
    id = -1,
    x0 = 0,
    v0 = 0;
  const direct = !!s.ends,
    tape = el('i', direct ? 'knob' : 'tape'),
    root = el('div', 'scale', el('b', '', s.label), el('div', 'win', tape, direct ? null : el('u'))),
    win = root.lastElementChild as HTMLElement;
  if (s.ends) root.append(el('small', '', s.ends[0]), el('small', '', s.ends[1]));
  win.tabIndex = 0;
  win.setAttribute('role', 'slider');
  win.setAttribute('aria-label', s.label);
  win.setAttribute('aria-valuemin', '0');
  win.setAttribute('aria-valuemax', '100');
  const show = () => {
      if (direct) win.style.setProperty('--v', v.toFixed(4));
      else tape.style.transform = `translateX(${(-v * 100).toFixed(2)}%)`;
      win.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    },
    under = (e: PointerEvent) => {
      const b = win.getBoundingClientRect();
      set((e.clientX - b.left - 14) / (b.width - 28));
    },
    set = (n: number) => {
      v = clamp(n, 0, 1);
      show();
      s.on(v);
    };
  win.addEventListener('pointerdown', e => {
    if (id >= 0) return;
    id = e.pointerId;
    win.setPointerCapture(id);
    x0 = e.clientX;
    v0 = v;
    if (direct) under(e);
  });
  win.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (direct) under(e);
    else set(v0 - (e.clientX - x0) / (Math.min(win.clientWidth, 420) * (s.fine ?? 1.4)));
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    s.done?.(v);
  };
  win.addEventListener('pointerup', end);
  win.addEventListener('pointercancel', end);
  win.addEventListener('wheel', e => {
    e.preventDefault();
    set(v + Math.sign(e.deltaY) * 0.02);
    s.done?.(v);
  });
  win.addEventListener('keydown', e => {
    const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.code];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    set(v + d);
    s.done?.(v);
  });
  show();
  return Object.assign(root, {
    set(n: number) {
      v = n;
      show();
    },
  });
}
/** Круг ритма: дуга — насколько ровно качают, точка ходит в нужном темпе. */
export function rhythm() {
  const dot = el('i'),
    root = el('div', 'rhythm', el('u'), dot),
    word = el('span', '', 'Покачивайте ванночку');
  root.append(word);
  return Object.assign(root, {
    /** phase — фаза образцового качания, k — качество 0..1. */
    set(phase: number, k: number, text: string) {
      dot.style.transform = `translateX(${(Math.sin(phase) * 100).toFixed(1)}%)`;
      root.style.setProperty('--k', k.toFixed(2));
      if (word.textContent !== text) word.textContent = text;
    },
  });
}
/** Образцы плотности: игрок сравнивает с листом. */
export function swatches(colors: string[], names: string[]) {
  const root = el('div', 'swatches', ...colors.map((c, i) => {
    const s = el('span', '', el('i'), names[i]);
    (s.firstElementChild as HTMLElement).style.background = c;
    return s;
  }));
  return Object.assign(root, {
    /** Отметить ближайший образец. */
    near(i: number) {
      [...root.children].forEach((c, j) => c.classList.toggle('on', i === j));
    },
  });
}
