// Сохранение: числа в localStorage, скрытые изображения в IndexedDB. Нет хранилища — игра идёт, просто не запоминает.
import type { Ctx } from '../core/types';
import type { SitterId } from '../core/layout';
import type { MountId, OrderId, Process, Shot, StepId, Work } from './schema';
export interface Job {
  id: string;
  order: OrderId;
  step: StepId;
  seed: number;
  attempt: number;
  who: SitterId[] | string;
  gain: number;
  turned: boolean;
  /** Ошибка наводки со знаком. */
  focus: number;
  process: Process;
  shot: Shot | null;
  /** Где на снимке лицо: по этой области считается всё остальное. */
  region: [number, number, number, number];
  place: 'sun' | 'shade';
  mount: MountId;
}
const DB = 'lat',
  BOX = 'plates';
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
export function createStore(ctx: Ctx) {
  let db: Promise<IDBDatabase | null> | null = null;
  const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> => {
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
  };
  const { save } = ctx;
  return {
    job: () => save.get<Job | null>('game-job', null),
    setJob: (j: Job | null) => save.set('game-job', j),
    works: () => save.get<Work[]>('game-works', []),
    async addWork(w: Work) {
      const all = [...this.works(), w];
      // в альбоме помещаются последние тридцать, подписанный негатив не выбрасывается
      const kept = save.get<string | null>('game-boxed', null);
      while (all.length > 30) {
        const i = all.findIndex(q => q.id !== kept);
        const [old] = all.splice(i, 1);
        void run('readwrite', s => s.delete(old.id));
      }
      save.set('game-works', all);
    },
    /** PNG: восемь бит скрытого изображения без потерь. */
    async putPlate(id: string, c: HTMLCanvasElement) {
      const b = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png'));
      // Safari не всегда кладёт Blob в базу: храним байты
      if (!b) return;
      const bytes = await b.arrayBuffer();
      await run('readwrite', s => s.put(bytes, id));
    },
    async copyPlate(from: string, to: string) {
      const v = await run<ArrayBuffer>('readonly', s => s.get(from));
      if (v) await run('readwrite', s => s.put(v, to));
    },
    async plate(id: string): Promise<HTMLImageElement | null> {
      const v = await run<ArrayBuffer>('readonly', s => s.get(id));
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
    learned: () => new Set(save.get<string[]>('game-learned', [])),
    learn(s: string) {
      const l = this.learned();
      l.add(s);
      save.set('game-learned', [...l]);
    },
    boxed: () => save.get<string | null>('game-boxed', null),
    setBoxed: (id: string) => save.set('game-boxed', id),
    async wipe() {
      save.clear();
      await run('readwrite', s => s.clear() as IDBRequest<undefined>);
    },
  };
}
export type Store = ReturnType<typeof createStore>;
