// Где мы сейчас: чей фон слышен и насколько гулко. Всё по позе камеры.
import type { PoseId } from '../layout';
export type Place = 'loft' | 'lab';
export interface Hear {
  loft: number;
  lab: number;
  /** Мы за двойной занавесью: город и поезд доходят глухо, 0..1. */
  deep: number;
  /** Близко ли окно, 0..1. */
  win: number;
  /** Отзвук. */
  echo: number;
}
const LOFT: Hear = { loft: 1, lab: 0, deep: 0, win: 0.4, echo: 0.24 },
  // к столу и снимку наклоняются: окно за спиной
  DESK: Hear = { loft: 0.8, lab: 0, deep: 0, win: 0.2, echo: 0.18 },
  LAB: Hear = { loft: 0.3, lab: 1, deep: 1, win: 0, echo: 0.14 },
  // общий вид: макет целиком
  ALL: Hear = { loft: 0.8, lab: 0.25, deep: 0.1, win: 0.35, echo: 0.2 };
export const HEAR: Partial<Record<PoseId, Hear>> = {
  title: ALL,
  home: ALL,
  window: { loft: 0.8, lab: 0, deep: 0, win: 1, echo: 0.12 },
  contact: DESK,
  print: DESK,
  counter: DESK,
  lab: LAB,
  enlarger: LAB,
  easel: LAB,
  grain: LAB,
  dev: LAB,
  stop: LAB,
  fix: LAB,
  wash: LAB,
  board: LAB,
};
export const hearAt = (p: PoseId | undefined) => (p && HEAR[p]) || LOFT;
