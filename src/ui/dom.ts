/** Элемент: класс и содержимое (узлы или текст). */
export function el(tag: string, cls = '', ...kids: (Node | string | null | false | undefined)[]) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...(kids.filter(Boolean) as (Node | string)[]));
  return e;
}
export function html(tag: string, cls: string, markup: string) {
  const e = el(tag, cls);
  e.innerHTML = markup;
  return e;
}
export function btn(text: string, on: () => void, cls = 'main') {
  const b = el('button', cls, text) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = on;
  return b;
}
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const fmt = (n: number, d = 0) => n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d });
/** 1 деталь, 2 детали, 5 деталей. */
export const plural = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100,
    b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};
/** Кнопка следующего шага: её же нажимает проверка новичка. */
export const nextBtn = (text: string, on: () => void, sub?: string) => {
  const b = btn(text, on);
  if (sub) b.append(el('small', '', sub));
  b.dataset.next = '';
  return b;
};
