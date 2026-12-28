// Негативы и отпечатки игрока в IndexedDB: одна база на все города, у ключей приставка города (у Парижа пустая). Нет хранилища — игра идёт, просто не запоминает.
const DB = 'lat',
  BOX = 'plates';
/** Приставки остальных городов: Париж, стирая своё, их не трогает. */
const OTHERS = ['ny-'];
function open(): Promise<IDBDatabase | null> {
  return new Promise(ok => {
    try {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(BOX);
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
}
let db: Promise<IDBDatabase | null> | null = null;
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const d = await (db ??= open());
  if (!d) return null;
  return new Promise(ok => {
    try {
      const q = f(d.transaction(BOX, mode).objectStore(BOX));
      q.onsuccess = () => ok(q.result ?? null);
      q.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
}
export function plateBox(city: string) {
  return {
    /** PNG: восемь бит без потерь. */
    async put(id: string, c: HTMLCanvasElement) {
      const b = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png'));
      // Safari не всегда кладёт Blob в базу: храним байты
      if (!b) return;
      const bytes = await b.arrayBuffer();
      await run('readwrite', s => s.put(bytes, city + id));
    },
    async copy(from: string, to: string) {
      const v = await run<ArrayBuffer>('readonly', s => s.get(city + from));
      if (v) await run('readwrite', s => s.put(v, city + to));
    },
    remove: (id: string) => run('readwrite', s => s.delete(city + id)),
    async get(id: string): Promise<HTMLImageElement | null> {
      const v = await run<ArrayBuffer>('readonly', s => s.get(city + id));
      if (!v) return null;
      const url = URL.createObjectURL(new Blob([v], { type: 'image/png' })),
        img = new Image();
      img.src = url;
      try {
        await img.decode();
        return img;
      } catch {
        return null;
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    /** Стереть всё этого города. */
    async clear() {
      const keys = ((await run<IDBValidKey[]>('readonly', s => s.getAllKeys())) ?? []).map(String);
      for (const k of keys) if (city ? k.startsWith(city) : !OTHERS.some(o => k.startsWith(o))) await run('readwrite', s => s.delete(k));
    },
  };
}
