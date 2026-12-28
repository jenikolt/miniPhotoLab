// Хранилище в браузере. Настройки общие, ход игры у каждого города свой: ключи «game…» получают приставку города.
import type { Save } from './types';
const KEY = 'lat:';
export function storage(city: string): Save {
  const name = (k: string) => KEY + (k.startsWith('game') ? city : '') + k;
  return {
    get<T>(k: string, d: T): T {
      try {
        const v = localStorage.getItem(name(k));
        return v === null ? d : JSON.parse(v);
      } catch {
        return d;
      }
    },
    set(k: string, v: unknown) {
      try {
        localStorage.setItem(name(k), JSON.stringify(v));
      } catch {
        /* приватный режим или место кончилось */
      }
    },
    /** Стирает ход игры этого города, настройки остаются. */
    clear() {
      try {
        Object.keys(localStorage)
          .filter(k => k.startsWith(KEY + city + 'game'))
          .forEach(k => localStorage.removeItem(k));
      } catch {
        /* */
      }
    },
  };
}
