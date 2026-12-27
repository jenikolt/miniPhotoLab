// Что модуль снимка даёт остальным. Владелец — ведущий.
import type * as THREE from 'three';
import type { FrameId } from '../core/layout';
import type { Process, Stats } from './model';
export type { Process, Stats };
export interface Photo {
  /** Пластина 13×18 см: лежит в плоскости XZ эмульсией вверх (+Y), верх снимка к -Z, начало координат — середина. Вешать в слот устройства. */
  plate: THREE.Group;
  /** Лист бумаги дневной печати, те же оси. */
  sheet: THREE.Group & { /** Отогнуть ближнюю половину листа 0..1: рамку приоткрыли. */ bend?(k: number): void };
  /** Матовое стекло аппарата .13×.18 в плоскости XY, лицом +Z: перевёрнутая живая картинка. Стоит в точке GROUND, ставит ведущий. */
  ground: THREE.Mesh;
  /** Готовые картинки для любых своих материалов: отпечаток и пластина на просвет. */
  print: THREE.Texture;
  /** Мокрое 0..1: блеск пластины и листа. */
  wet: { plate: number; sheet: number };
}
/** Игровая часть модуля: только для src/game и src/core. */
export interface PhotoLab extends Photo {
  readonly process: Process;
  /** Новая чистая пластина: скрытого изображения нет. */
  blank(): void;
  /** Какой кадр берёт объектив: портрет, группа, кот. */
  lens(frame: FrameId): void;
  /** Живая картинка на матовом стекле: включена ли, ошибка наводки -1..1. */
  view(on: boolean, defocus?: number): void;
  /** Яркость лица при нынешнем свете: сколько «верных» выдержек в секунде. Читает маленькую копию кадра. */
  meter(): number;
  /** Запомнить нынешний свет как образцовый: верная выдержка — sec секунд. */
  calibrate(sec: number): void;
  /** Область лица в кадре 0..1 (x вправо, y вниз, полуширина и полувысота). */
  face(x: number, y: number, rx: number, ry: number): void;
  /** Съёмка: open → frame(dt) каждый кадр → close. */
  open(defocus: number): void;
  frame(dt: number): void;
  close(): void;
  /** Чувствительность, найденная calibrate: сохраняется вместе с работой. */
  gain: number;
  /** Снимок лежачий: на пластине он повёрнут на четверть по часовой, на мольберте и в альбоме встаёт как надо. */
  turned: boolean;
  /** Нынешняя область лица: [x, y, rx, ry]. */
  readonly region: [number, number, number, number];
  /** Навести область лица на точки сцены (середины лиц), radius — метры. */
  aim(points: THREE.Vector3[], radius: number): void;
  /** Готовая картинка вместо съёмки: старая пластина. */
  load(img: CanvasImageSource): void;
  /** Числа процесса изменились: перерисовать пластину и лист. */
  set(p: Partial<Process>): void;
  /** Пластина на просвет перед фонарём 0..1. */
  glow(k: number): void;
  stats(blur?: number, soft?: number): Stats;
  /** Скрытое изображение для сохранения и обратно. */
  export(): HTMLCanvasElement;
  import(img: CanvasImageSource): void;
  /** Картинка для альбома: отпечаток, негатив или позитив с пластины через полвека (aged), отпечаток с неё в 1948 году (late). */
  thumb(kind: 'print' | 'negative' | 'aged' | 'late', w: number): HTMLCanvasElement;
  update(dt: number): void;
}
