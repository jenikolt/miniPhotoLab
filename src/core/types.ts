// Контракт между модулями. Меняет только ведущий.
import type * as THREE from 'three';
import type { PersonId, PoseId, SitterId, SlotId, TrayId, V3 } from './layout';
import type { Emitter } from './events';
import type { Photo } from '../photo/types';
export type { PersonId, PoseId, SitterId, SlotId, TrayId, V3, Photo };
/** Модуль сцены. update — каждый кадр: dt секунды, t время сцены. */
export interface Part {
  update?(dt: number, t: number): void;
}
/** Обстановка. Ядро плавно ведёт значения к *To; шейдеры художника и звук их читают. Свет у каждого места свой, общего «дня и ночи» нет. */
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
export interface Quality {
  mobile: boolean;
  level: 0 | 1 | 2;
  shadow: number;
}
export const MATS = [
  // дерево, металл, камень
  'walnut', 'walnutDark', 'oak', 'parquet', 'mahogany', 'brass', 'brassOld', 'iron', 'steel', 'zinc', 'copper', 'castIron', 'gold',
  // комната
  'plaster', 'wallpaper', 'wallDark', 'paintGreen', 'paintWhite', 'tileFloor', 'brick', 'slate', 'stone', 'glassFrame',
  // ткань и кожа
  'velvetBlack', 'velvetRose', 'canvasBackdrop', 'linen', 'curtainBlue', 'curtainWhite', 'carpet', 'leatherBrown', 'leatherBellows', 'silkRed', 'silkCream', 'woolBlack', 'woolGrey', 'woolNavy', 'cottonWhite', 'lace', 'tweed', 'straw',
  // люди и кот
  'skin', 'skinPale', 'skinOld', 'hairDark', 'hairBrown', 'hairRed', 'hairGrey', 'furTabby', 'furWhite', 'eyeWhite', 'eyeDark', 'lips',
  // бумага, стекло, фарфор, прочее
  'paper', 'paperOld', 'card', 'cardboard', 'cork', 'wax', 'rubber', 'porcelain', 'enamelWhite', 'enamelChip', 'papierMache', 'feather', 'leaf', 'soil', 'bread',
  // прозрачное
  'glass', 'glassAmber', 'glassGreen', 'glassBlue', 'glassFrost', 'liquidClear', 'liquidDev', 'liquidGold',
  // светится
  'glowRuby', 'glowYellow', 'glowSky', 'glowEmber',
] as const;
export type MatName = (typeof MATS)[number];
export interface Mats {
  /** Общий материал. Не изменять; нужна особая версия — clone(). */
  get(name: MatName): THREE.Material;
  /** Тот же материал в другом цвете (кэшируется по цвету). */
  tint(name: MatName, color: number): THREE.Material;
}
export interface Assets {
  /** Копия модели Blender (геометрия общая, материалы библиотечные). Нет модели — коробка и предупреждение. */
  model(name: string): THREE.Group;
  has(name: string): boolean;
  /** Текстура assets/textures/<имя> без расширения, или null. */
  texture(name: string): THREE.Texture | null;
  url(path: string): string;
}
/** Метка поверх сцены (настоящая кнопка). */
export interface Hotspot {
  id: string;
  pos: THREE.Vector3;
  label: string | (() => string);
  from: PoseId[];
  enabled?: () => boolean;
  /** Следующий шаг: крупная метка с подписью. Остальные — мелкие точки. */
  marked?: () => boolean;
  icon?: string;
  onUse(): void;
}
/** Живой предмет: касание в сцене. obj — предмет или невидимая коробка (tapBox из core/taps.ts). */
export interface Tap {
  id: string;
  obj: THREE.Object3D;
  label: string | (() => string);
  /** Реплика по касанию (декор). */
  say?: string | (() => string);
  onTap?(): void;
  /** Важнее декора: проверяется первым. */
  top?: boolean;
  enabled?: () => boolean;
}
export interface Gesture {
  down?(p: Pointer): void;
  move?(p: Pointer): void;
  /** cancel — касание прервано системой или вторым пальцем: процесс ставится на паузу, а не завершается. */
  up?(p: Pointer, cancel: boolean): void;
  /** true — палец по сцене занят делом, камеру не крутит. */
  grab?(p: Pointer): boolean;
}
export interface Pointer {
  x: number;
  y: number;
  dx: number;
  dy: number;
  t: number;
  dist: number;
  touch: boolean;
  ray: THREE.Raycaster;
}

// ───── архитектор: src/world ─────
export type Burst = 'dust' | 'drops' | 'feathers' | 'spark' | 'steam' | 'gold';
export interface Fx {
  burst(kind: Burst, at: THREE.Vector3 | V3, n?: number): void;
  /** Струйка пара или дыма: id своя у каждого источника, k 0..1, 0 убирает. */
  steam(id: string, at: THREE.Vector3 | V3, k: number): void;
}
// ───── аниматор: src/entities ─────
export type Mood = 'calm' | 'smile' | 'laugh' | 'sad' | 'surprised' | 'cross' | 'proud';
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
// ───── звукорежиссёр: src/audio ─────
export const SOUNDS = [
  'click', 'open', 'back', 'good', 'bad', 'tada', 'paper', 'pen', 'page', 'stamp', 'curtain', 'cloth', 'focusTick', 'cap', 'capOn', 'tick', 'holder', 'bird', 'slosh', 'drip', 'plateIn', 'plateOut', 'glassTap',
  'shutterBox', 'frameOpen', 'frameClose', 'latch', 'print', 'press', 'lever', 'bell', 'doorOpen', 'steps', 'meow', 'purr', 'pigeon', 'chair', 'wind', 'pour', 'match', 'boxOpen', 'boxClose', 'laugh', 'gasp', 'sparkle',
] as const;
export type SoundName = (typeof SOUNDS)[number];
/** studio — часы, голуби, коляски внизу; lab — капли, фонарь потрескивает, город глухо; balcony — ветер, крыши, колокол; liquid — плеск, сила по скорости качания; wind — порыв. */
export type LoopName = 'studio' | 'lab' | 'balcony' | 'liquid' | 'stove';
export interface AudioApi {
  /** По первому касанию: iOS. */
  unlock(): void;
  mute(on: boolean): void;
  volume(kind: 'all' | 'music', v: number): void;
  play(n: SoundName, o?: { pos?: THREE.Vector3; gain?: number; rate?: number }): void;
  loop(n: LoopName, k: number): void;
  /** Бормотание персонажа вместо речи. */
  voice(who: PersonId, text: string, mood?: Mood): void;
  /** work — тихая тема, develop — разрастается вместе с изображением (progress), finale — вальс. */
  music(track: 'title' | 'work' | 'develop' | 'finale' | null): void;
  /** Ход проявления 0..1 для темы develop. */
  progress(k: number): void;
}
// ───── ведущий: src/ui, src/core ─────
export interface UI {
  toast(text: string, ms?: number): void;
  /** Облачко реплики. who — у чьей головы. */
  say(text: string, sec?: number, who?: PersonId): void;
  fade(on: boolean, ms?: number): Promise<void>;
  readonly modal: boolean;
}
export interface Rig {
  readonly pose: PoseId;
  readonly moving: boolean;
  go(p: PoseId, o?: { instant?: boolean }): Promise<void>;
  shake(k: number): void;
}
export interface Events {
  pose: { from: PoseId; to: PoseId };
  ui: { kind: 'open' | 'close' | 'click' };
  /** Начался шаг работы. */
  step: { id: string };
}
export interface Ctx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Неподвижное: склеивается по материалам один раз после сборки. Подвижное внутри помечать userData.dynamic = true. */
  fixed: THREE.Group;
  /** Подвижное и создаваемое по ходу игры: не склеивается. */
  live: THREE.Group;
  env: Env;
  quality: Quality;
  mats: Mats;
  assets: Assets;
  rig: Rig;
  /** Снимок: пластина, лист, матовое стекло. Модуль ведущего, готов раньше остальных. */
  photo: Photo;
  fx: Fx;
  entities: Entities;
  audio: AudioApi;
  ui: UI;
  events: Emitter<Events>;
  hotspots: { add(h: Hotspot): Hotspot; remove(id: string): void; clear(prefix: string): void };
  taps: { add(t: Tap): void; remove(id: string): void; clear(prefix: string): void };
  gesture: Gesture | null;
  /** Сдвинулось то, что отбрасывает тень. Звать каждый кадр, пока движется крупное. */
  shadowsDirty(): void;
  save: { get<T>(k: string, d: T): T; set(k: string, v: unknown): void; clear(): void };
  qa: boolean;
}
