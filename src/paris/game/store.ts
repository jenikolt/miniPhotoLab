// Сохранение: числа в localStorage, скрытые изображения в IndexedDB. Нет хранилища — игра идёт, просто не запоминает.
import { plateBox } from '../../game/plates';
import type { Ctx } from '../types';
import type { SitterId } from '../layout';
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
export function createStore(ctx: Ctx) {
  const box = plateBox('');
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
        void box.remove(old.id);
      }
      save.set('game-works', all);
    },
    putPlate: box.put,
    copyPlate: box.copy,
    plate: box.get,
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
      await box.clear();
    },
  };
}
export type Store = ReturnType<typeof createStore>;
