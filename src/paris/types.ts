// Договор парижских модулей: общее из ядра плюс обстановка, люди, устройства и звуки ателье. Меняет только ведущий.
import type * as THREE from 'three';
import type * as Core from '../core/types';
import type { PersonId, PoseId, SitterId, SlotId, TrayId, V3 } from './layout';
import type { Photo } from './photo/types';
export type { PersonId, PoseId, SitterId, SlotId, TrayId, V3, Photo };
export type { Part, Quality, MatName, Mats, Assets, Tap, Gesture, Pointer, Burst, Fx, Mood } from '../core/types';
export { MATS } from '../core/types';
type Mood = Core.Mood;
/** Обстановка ателье. Ядро плавно ведёт значения к *To; шейдеры художника и звук их читают. Свет у каждого места свой, общего «дня и ночи» нет. */
export interface Env {
  /** Шторы стеклянной крыши и бокового (отвесного) остекления: 0 закрыто … 1 открыто. Верхний свет плоский, боковой лепит лицо. */
  roof: number;
  roofTo: number;
  side: number;
  sideTo: number;
  /** Тёмная комната: 1 — горит только рубиновый фонарь, 0 — открыта жёлтая занавеска, обычный тёплый свет. */
  ruby: number;
  rubyTo: number;
  /** Солнце над балконом: 1 — ясно, 0 — облако. */
  sun: number;
  sunTo: number;
  /** Глаз привык к темноте 0..1: общая яркость кадра выше. Ядро ставит по позе. */
  eye: number;
  eyeTo: number;
  /** Мы под чёрной накидкой 0..1: вокруг матового стекла темно. */
  cloth: number;
  clothTo: number;
}
/** still — замер перед съёмкой; look — рассматривает снимок в руках. */
export type Act = 'idle' | 'pose' | 'still' | 'talk' | 'look' | 'nod' | 'wave' | 'retouch' | 'shoo';
export interface People {
  /** Кто сейчас в ателье на своих местах SEATS; остальных нет. Мадам Перрен есть всегда. */
  cast(list: SitterId[]): void;
  act(id: PersonId, act: Act, sec?: number): void;
  mood(id: PersonId, m: Mood): void;
  /** Насколько беспокоен 0..1: 0 — застыл, .3 — дышит и покачивается, 1 — вертится. Плавно. Работает и в act 'still'. */
  fidget(id: SitterId, k: number): void;
  /** Насколько сейчас сдвинута голова от своего места, метры (наибольшая среди сидящих в кадре). Честно считается из позы: по ней игра объясняет смаз. */
  drift(): number;
  /** Куда смотрит: в объектив, на птичку над аппаратом, в сторону. */
  look(id: SitterId, at: 'lens' | 'bird' | 'away'): void;
  /** Точка над головой для реплики. */
  head(id: PersonId): THREE.Vector3;
  /** Тело для касания. */
  body(id: PersonId): THREE.Object3D;
  /** Спящий кот: на стуле клиентов, пока он свободен, иначе в лежанке; null — кот позирует. body ездит с ним, stir() — тронули: приоткроет глаз и уляжется. */
  nap: { readonly at: 'chair' | 'bed' | null; body: THREE.Object3D; stir(): void };
}
export interface Devices {
  /** Точка крепления предмета: см. SLOTS в layout.ts. Ездит вместе с устройством (качается ванночка — качается пластина). */
  slot(id: SlotId): THREE.Object3D;
  camera: {
    /** Крышка объектива снята. */
    cap(off: boolean): Promise<void>;
    /** Наводка 0..1: мех растягивается, ручка крутится. Зовётся каждый кадр жеста. */
    focus(k: number): void;
    /** Кассета с пластиной вставлена сзади вместо матового стекла. */
    holder(on: boolean): Promise<void>;
  };
  /** Птичка на пружинке над аппаратом: выскакивает и трепещет. */
  bird(on: boolean): Promise<void>;
  /** Шторы стоят по env.roof и env.side сами, каждый кадр. Предметы для касания и протяжки: */
  curtain(which: 'roof' | 'side'): THREE.Object3D;
  tray(id: TrayId): {
    /** Наклон -1..1 вокруг продольной оси: раствор перетекает с запозданием, волна видна. Зовётся каждый кадр жеста. */
    rock(k: number): void;
    /** Цвет и мутность 0..1 раствора: гипосульфит мутнеет, вода после промывки отпечатка становится молочной. */
    liquid(color: number, murk: number): void;
    obj: THREE.Object3D;
  };
  frame: {
    /** Печатная рамка переезжает на стол, солнце или в тень. */
    place(at: 'desk' | 'sun' | 'shade'): Promise<void>;
    /** Заглянуть 0..1: рамка поворачивается спинкой к зрителю, откидывается половина крышки, лист отгибается (photo.sheet.bend). 0 — лежит стеклом к небу. */
    peek(k: number): void;
    /** Крышка снята целиком: вкладывают или вынимают пластину и лист. */
    open(on: boolean): Promise<void>;
    obj: THREE.Object3D;
  };
  press: {
    /** Рычаг пресса 0 вверху … 1 внизу. Зовётся каждый кадр жеста. */
    lever(k: number): void;
    obj: THREE.Object3D;
  };
  /** Крышка коробки негативов. */
  box(open: boolean): Promise<void>;
  /** Качнуть фонарь: художник читает яркость из env.ruby, здесь только заслонка жёлтого окна. */
  shutter(open: boolean): void;
}
export interface Entities { people: People; dev: Devices }
export const SOUNDS = [
  'click', 'open', 'back', 'good', 'bad', 'tada', 'paper', 'pen', 'page', 'stamp', 'curtain', 'cloth', 'focusTick', 'cap', 'capOn', 'tick', 'holder', 'bird', 'slosh', 'drip', 'plateIn', 'plateOut', 'glassTap',
  'shutterBox', 'frameOpen', 'frameClose', 'latch', 'print', 'press', 'lever', 'bell', 'doorOpen', 'steps', 'meow', 'purr', 'pigeon', 'chair', 'wind', 'pour', 'match', 'boxOpen', 'boxClose', 'laugh', 'gasp', 'sparkle',
] as const;
export type SoundName = (typeof SOUNDS)[number];
/** studio — часы, голуби, коляски внизу; lab — капли, фонарь потрескивает, город глухо; balcony — ветер, крыши, колокол; liquid — плеск, сила по скорости качания; wind — порыв. */
export type LoopName = 'studio' | 'lab' | 'balcony' | 'liquid' | 'stove';
export type AudioApi = Core.AudioApi<Paris>;
export type UI = Core.UI<Paris>;
export type Rig = Core.Rig<Paris>;
export type Hotspot = Core.Hotspot<PoseId>;
export type Events = Core.Events<Paris>;
/** Город для ядра: из этих имён собран Ctx. */
export interface Paris extends Core.CityTypes {
  pose: PoseId;
  person: PersonId;
  sound: SoundName;
  loop: LoopName;
  track: 'title' | 'work' | 'develop' | 'finale';
  env: Env;
  entities: Entities;
  photo: Photo;
}
export type Ctx = Core.Ctx<Paris>;
