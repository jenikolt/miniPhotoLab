// Сохранение: числа в localStorage с приставкой города, готовые отпечатки в IndexedDB.
import { plateBox } from '../../game/plates';
import { BLANK, type Crop } from '../../photo/paper';
import type { Ctx, FilterId } from '../types';
import type { OrderId, StepId, Stroke, Work } from './schema';
export interface Job {
  id: string;
  order: OrderId;
  step: StepId;
  seed: number;
  /** Кадр плёнки; у пластины из Парижа — её id. null — ещё не выбран. */
  frame: string | null;
  crop: Crop;
  soft: number;
  /** Яркость лампы: подобрана так, чтобы верная выдержка была около десяти секунд. */
  lamp: number;
  need: number;
  sec: number;
  filter: FilterId;
  strokes: Stroke[];
  /** Карта света: её можно положить на новый лист, если руки были верные. */
  map: string | null;
  dev: number;
  uneven: number;
  flash: number;
  fix: number;
  version: number;
}
export const newJob = (order: OrderId, frame: string | null = null, seed = Math.floor(Math.random() * 1e6)): Job => ({
  id: `${order}-${Date.now().toString(36)}`, order, step: frame ? 'frame' : 'pick', seed, frame,
  crop: { x: 0.5, y: 0.5, zoom: 1, turned: false }, soft: 0, lamp: 0.1, need: 10, sec: 10, filter: 5, strokes: [], map: null,
  dev: BLANK.dev, uneven: 0, flash: 0, fix: 0, version: 1,
});
export function createStore(ctx: Ctx) {
  const { save } = ctx,
    box = plateBox('ny-');
  return {
    job: () => save.get<Job | null>('game-job', null),
    setJob: (j: Job | null) => save.set('game-job', j),
    /** Снимки на стене, не больше шести. */
    works: () => save.get<Work[]>('game-works', []),
    /** Место для нового снимка: свободное, а если стена полна — место самого старого. */
    place() {
      const all = this.works();
      for (let i = 0; i < 6; i++) if (!all.some(w => w.wall === i)) return i;
      return all[0].wall;
    },
    async addWork(w: Work, pic: HTMLCanvasElement) {
      const gone = this.works().filter(q => q.wall === w.wall || q.id === w.id);
      save.set('game-works', [...this.works().filter(q => !gone.includes(q)), w]);
      for (const q of gone) if (q.id !== w.id) await box.remove(q.id);
      await box.put(w.id, pic);
    },
    /** Маленькая копия для списков. */
    print: (id: string) => box.get(id),
    learned: () => new Set(save.get<string[]>('game-learned', [])),
    learn(s: string) {
      save.set('game-learned', [...this.learned().add(s)]);
    },
    done: () => new Set(save.get<OrderId[]>('game-done', [])),
    finish(o: OrderId) {
      save.set('game-done', [...this.done().add(o)]);
    },
    shown: () => save.get('game-show', false),
    setShown: () => save.set('game-show', true),
    async wipe() {
      save.clear();
      await box.clear();
    },
  };
}
export type Store = ReturnType<typeof createStore>;
