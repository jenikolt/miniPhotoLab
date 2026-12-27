// Где мы сейчас: чей фон слышен и насколько гулко. Всё по позе камеры.
import type { PoseId } from '../core/layout';
export type Place = 'studio' | 'lab' | 'balcony';
export interface Hear {
  studio: number;
  lab: number;
  balcony: number;
  /** Отзвук. */
  echo: number;
}
const STUDIO: Hear = { studio: 1, lab: 0, balcony: 0, echo: 0.24 },
  LAB: Hear = { studio: 0, lab: 1, balcony: 0, echo: 0.13 },
  BALCONY: Hear = { studio: 0, lab: 0, balcony: 1, echo: 0.03 },
  // общий вид: макет целиком, все три места понемногу
  ALL: Hear = { studio: 0.75, lab: 0.12, balcony: 0.45, echo: 0.2 };
export const HEAR: Partial<Record<PoseId, Hear>> = {
  title: ALL,
  home: ALL,
  window: { studio: 0.7, lab: 0, balcony: 0.4, echo: 0.18 },
  lab: LAB,
  dev: LAB,
  lampView: LAB,
  fix: LAB,
  water: LAB,
  gold: LAB,
  balcony: BALCONY,
  sun: BALCONY,
  shade: BALCONY,
};
export const hearAt = (p: PoseId | undefined) => (p && HEAR[p]) || STUDIO;
