// Договор модулей Нью-Йорка: общее из ядра плюс обстановка, люди, устройства и звуки лаборатории. Меняет только ведущий.
import type * as THREE from 'three';
import type * as Core from '../core/types';
import type { PersonId, PoseId, SceneId, SlotId, TrayId, V3 } from './layout';
import type { Lab } from './photo/types';
export type { PersonId, PoseId, SceneId, SlotId, TrayId, V3, Lab };
export type { Part, Quality, MatName, Mats, Assets, Tap, Gesture, Pointer, Burst, Fx, Mood } from '../core/types';
export { MATS } from '../core/types';
type Mood = Core.Mood;
/** Обстановка. Ядро плавно ведёт значения к *To (city.flow в index.ts); шейдеры художника, звук и мир их читают. */
export interface Env {
  /** Янтарные фонари тёмной комнаты: 1 горят, 0 погашены. Гаснут, когда включён белый свет. */
  amber: number;
  amberTo: number;
  /** Белый свет в тёмной комнате. */
  white: number;
  whiteTo: number;
  /** Лампа увеличителя: луч от объектива к листу. Меняется быстро, как настоящая лампа. */
  beam: number;
  beamTo: number;
  /** Высота головы увеличителя 0..1 (HEAD в layout.ts): от неё зависят луч и яркость пятна. Ставит ведущий. */
  height: number;
  /** Лампы лофта: 1 — обычный вечер. */
  hall: number;
  hallTo: number;
  /** Свет на выставочную стену: лампы над снимками. */
  show: number;
  showTo: number;
  /** Вывеска за окном 0..1: горит и гаснет сама. Ведёт архитектор, читают художник и звук. */
  sign: number;
  /** Поезд надземки 0..1: 0 — тихо, 1 — идёт мимо окна. Ведёт архитектор (раз в 60–100 с), читают звук, мир (дрожат стёкла и лампы) и ведущий. */
  train: number;
  /** Глаз привык к темноте 0..1: общая яркость кадра выше. Ставит ядро по позе. */
  eye: number;
  eyeTo: number;
}
/** work — занят своим делом у места; look — рассматривает снимок на стене; point — показывает на снимок рукой; argue — спорит с жестом. */
export type Act = 'idle' | 'work' | 'talk' | 'look' | 'point' | 'argue' | 'nod' | 'shrug' | 'clap';
export interface People {
  /** Расставить всех по SPOTS[s]. Мгновенно: зовётся под затемнением. */
  scene(s: SceneId): void;
  act(id: PersonId, act: Act, sec?: number): void;
  mood(id: PersonId, m: Mood): void;
  /** Куда смотрит: точка мира или null — прямо перед собой. Поворачивается голова, потом плечи. */
  look(id: PersonId, at: THREE.Vector3 | null): void;
  /** Точка над головой для реплики. Человека нет в расстановке — точка у двери. */
  head(id: PersonId): THREE.Vector3;
  /** Тело для касания. */
  body(id: PersonId): THREE.Object3D;
  /** Виден ли сейчас. */
  here(id: PersonId): boolean;
}
/** Чем игрок загораживает луч: wand — кружок на проволоке, hand — ладонь, hole — картон с дыркой, edge — край картона, strip — картон над пробной полоской. */
export type ToolId = 'wand' | 'hand' | 'hole' | 'edge' | 'strip';
/** Набор светофильтров 1948 года: № 1 жёлтый и мягкий … № 10 синий и жёсткий. */
export type FilterId = 1 | 3 | 5 | 7 | 10;
export interface Devices {
  /** Точка крепления: см. SLOTS в layout.ts. Ездит вместе с устройством (качается ванночка — качается лист). */
  slot(id: SlotId): THREE.Object3D;
  enlarger: {
    /** Высота головы 0..1. Зовётся каждый кадр жеста: голова едет по колонне, ручка крутится. */
    height(k: number): void;
    /** Наводка 0..1: мех сжимается, винт крутится. */
    focus(k: number): void;
    /** Рамка с негативом: true — вдвинута. Звук и ход устройства внутри. */
    carrier(on: boolean): Promise<void>;
    /** Вставить фильтр под объектив; null — убрать. */
    filter(n: FilterId | null): Promise<void>;
    obj: THREE.Object3D;
  };
  /** Реле времени: стрелка показывает, сколько осталось, 0..1 от полного круга (60 с). */
  timer(sec: number): void;
  /** Планки кадрирующей рамки: лист лёжа или стоймя. */
  easel(turned: boolean): void;
  /** Инструмент в луче над листом: u, v 0..1 по листу (v вниз), size 0..1. null — убрать. Зовётся каждый кадр жеста. Тень на листе рисует ведущий. */
  tool(t: ToolId | null, u?: number, v?: number, size?: number): void;
  /** Лупа для наводки стоит на листе. Картинку в глазке рисует ведущий (photo.grain). */
  grain(on: boolean): Promise<void>;
  /** Лупа над контактным листом: x, z мира. null — лежит рядом. Увеличенную картинку рисует ведущий (photo.lens). */
  loupe(at: { x: number; z: number } | null): void;
  tray(id: TrayId): {
    /** Наклон -1..1: раствор перетекает с запозданием, волна видна. Зовётся каждый кадр жеста. */
    rock(k: number): void;
    /** Цвет и мутность 0..1. */
    liquid(color: number, murk: number): void;
    obj: THREE.Object3D;
  };
  /** Щипцы несут лист: true — держат за угол. Показываются на время переноса. */
  tongs(on: boolean): void;
  /** Дёрнуть шнур белого света. Свет меняет ведущий через env. */
  cord(): Promise<void>;
  /** Прищепки на проволоке у места 0..5: защёлкнуть. */
  peg(i: number, on: boolean): Promise<void>;
}
export interface Entities { people: People; dev: Devices }
export const SOUNDS = [
  // интерфейс и бумага
  'click', 'open', 'back', 'good', 'tada', 'paper', 'pen', 'page', 'sparkle',
  // контактный лист и увеличитель
  'loupe', 'crayon', 'crank', 'carrier', 'filter', 'lampOn', 'lampOff', 'timerTick', 'timerBell', 'card', 'focusTick',
  // мокрое
  'sheetIn', 'sheetOut', 'drip', 'slosh', 'tongs', 'tap',
  // комната
  'cord', 'peg', 'doorOpen', 'steps', 'bell', 'chair', 'coin', 'phone', 'typewriter', 'pipe', 'curtain', 'press', 'match', 'cup', 'clap', 'laugh', 'gasp', 'train', 'horn', 'neon',
] as const;
export type SoundName = (typeof SOUNDS)[number];
/** loft — комната, часы, радиатор, город за окном; lab — вода, вентилятор, гул фонаря, город глухо; liquid — плеск, сила по скорости качания; beam — гул лампы увеличителя; radio — джаз из приёмника. */
export type LoopName = 'loft' | 'lab' | 'liquid' | 'beam' | 'radio';
export type AudioApi = Core.AudioApi<NewYork>;
export type UI = Core.UI<NewYork>;
export type Rig = Core.Rig<NewYork>;
export type Hotspot = Core.Hotspot<PoseId>;
export type Events = Core.Events<NewYork>;
/** Город для ядра: из этих имён собран Ctx. */
export interface NewYork extends Core.CityTypes {
  pose: PoseId;
  person: PersonId;
  sound: SoundName;
  loop: LoopName;
  /** title — заставка; work — тихая тема, develop — разрастается вместе с изображением (progress), show — открытие выставки, finale — старая пластина из Парижа. */
  track: 'title' | 'work' | 'develop' | 'show' | 'finale';
  env: Env;
  entities: Entities;
  photo: Lab;
}
export type Ctx = Core.Ctx<NewYork>;
