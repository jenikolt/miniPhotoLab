// Работа без сети: стартовая страница лежит в кэше сразу, мастерская целиком — после того как её открыли.
declare const __PACKS__: Record<string, number>;
/** Вес мастерской вместе с общей частью, МБ. */
export const packs = __PACKS__;
const STORE = 'lat-files';
/** Мастерские, которые откроются без сети. */
export async function savedPacks(): Promise<string[]> {
  if (window.__ASSETS__) return Object.keys(packs);
  try {
    const c = await caches.open(STORE),
      keys = await c.keys();
    return keys.map(k => /\/pack-(\w+)$/.exec(new URL(k.url).pathname)?.[1]).filter((n): n is string => !!n);
  } catch {
    return [];
  }
}
/** Мастерская открыта: пусть остальные её файлы тоже лягут в кэш. */
export async function keep(id: string) {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  try {
    const r = await navigator.serviceWorker.ready;
    r.active?.postMessage({ keep: id });
    // просьба не выбрасывать кэш при нехватке места
    void navigator.storage?.persist?.();
  } catch {
    /* без сети не сохранится, игра идёт */
  }
}
