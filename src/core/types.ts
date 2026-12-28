// Общий договор: то, чем пользуются все города. Имена поз, людей, звуков и обстановку задаёт город (CityTypes). Меняет только ведущий.
import type * as THREE from 'three';
import type { Emitter } from './events';
export type V3 = readonly [number, number, number];
/** Поза камеры: цель, что должно войти в кадр (w×h метров; pw — ширина для вертикального экрана), азимут, наклон, пределы вращения. tall — свой кадр для вертикального экрана. */
export interface Pose { tall?: { t: V3; w: number; h: number }; t: V3; w: number; h: number; pw?: number; az: number; el: number; lim: [number, number] }
/** Словарь города. Каждый город описывает свой в <город>/types.ts, его модули берут Ctx оттуда. */
export interface CityTypes {
  pose: string;
  person: string;
  sound: string;
  loop: string;
  track: string;
  /** Обстановка: ядро плавно ведёт её в city.flow; eye 0..1 — глаз привык к темноте, его читает сборка кадра. */
  env: { eye: number };
  entities: { people: { head(id: never): THREE.Vector3 } };
  photo: object;
}
/** Модуль сцены. update — каждый кадр: dt секунды, t время сцены. */
export interface Part {
  update?(dt: number, t: number): void;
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
  // Нью-Йорк, 1948
  'maple', 'plywood', 'floorWorn', 'brickRed', 'brickPaint', 'plasterGreen', 'lino', 'chrome', 'steelDark',
  'galvan', 'aluminium', 'enamelBlack', 'enamelGrey', 'enamelGreen', 'enamelRed', 'crinkle', 'bakelite', 'ivory',
  'rubberBlack', 'denim', 'flannel', 'cordBrown', 'knitGreen', 'knitMustard', 'shirtBlue', 'gabardine', 'curtainBlack',
  'apron', 'skinBrown', 'skinDeep', 'skinOlive', 'hairBlack', 'hairWhite', 'filmBase', 'liquidStop', 'glowAmber',
  'glowNeon', 'glowBulb', 'glowWindow', 'glowDial',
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
export interface Hotspot<P extends string = string> {
  id: string;
  pos: THREE.Vector3;
  label: string | (() => string);
  from: P[];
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
  /** Стрелки на клавиатуре вместо поворота камеры: -1..1 по каждой оси, каждый кадр, пока нажаты. */
  arrows?(dx: number, dy: number, dt: number): void;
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
export type Mood = 'calm' | 'smile' | 'laugh' | 'sad' | 'surprised' | 'cross' | 'proud';
// ───── звукорежиссёр: src/audio ─────
export interface AudioApi<T extends CityTypes = any> {
  /** По первому касанию: iOS. */
  unlock(): void;
  mute(on: boolean): void;
  volume(kind: 'all' | 'music', v: number): void;
  play(n: T['sound'], o?: { pos?: THREE.Vector3; gain?: number; rate?: number }): void;
  loop(n: T['loop'], k: number): void;
  /** Короткий живой звук персонажа вместо речи. */
  voice(who: T['person'], text: string, mood?: Mood): void;
  music(track: T['track'] | null): void;
  /** Ход проявления 0..1 для темы develop. */
  progress(k: number): void;
}
// ───── ведущий: src/ui, src/core ─────
export interface UI<T extends CityTypes = any> {
  toast(text: string, ms?: number): void;
  /** Облачко реплики. who — у чьей головы. */
  say(text: string, sec?: number, who?: T['person']): void;
  fade(on: boolean, ms?: number): Promise<void>;
  readonly modal: boolean;
}
export interface Rig<T extends CityTypes = any> {
  readonly pose: T['pose'];
  readonly moving: boolean;
  go(p: T['pose'], o?: { instant?: boolean }): Promise<void>;
  shake(k: number): void;
}
export interface Events<T extends CityTypes = any> {
  pose: { from: T['pose']; to: T['pose'] };
  ui: { kind: 'open' | 'close' | 'click' };
  /** Начался шаг работы. */
  step: { id: string };
}
export interface Ctx<T extends CityTypes = any> {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Неподвижное: склеивается по материалам один раз после сборки. Подвижное внутри помечать userData.dynamic = true. */
  fixed: THREE.Group;
  /** Подвижное и создаваемое по ходу игры: не склеивается. */
  live: THREE.Group;
  env: T['env'];
  quality: Quality;
  mats: Mats;
  assets: Assets;
  rig: Rig<T>;
  /** Снимок. Модуль ведущего, готов раньше остальных. */
  photo: T['photo'];
  fx: Fx;
  entities: T['entities'];
  audio: AudioApi<T>;
  ui: UI<T>;
  events: Emitter<Events<T>>;
  hotspots: { add(h: Hotspot<T['pose']>): Hotspot<T['pose']>; remove(id: string): void; clear(prefix: string): void };
  taps: { add(t: Tap): void; remove(id: string): void; clear(prefix: string): void };
  gesture: Gesture | null;
  /** Сдвинулось то, что отбрасывает тень. Звать каждый кадр, пока движется крупное. */
  shadowsDirty(): void;
  save: Save;
  /** Кто говорит, если не сказано кто. */
  host: T['person'];
  qa: boolean;
}
/** Хранилище города. Ключи «game…» — ход игры (clear стирает только их), остальное — настройки, общие для всех городов. */
export interface Save { get<T>(k: string, d: T): T; set(k: string, v: unknown): void; clear(): void }
/** Описание города: всё, что ядру нужно, чтобы собрать мастерскую. Экспорт по умолчанию из src/<город>/index.ts. */
export interface City<T extends CityTypes = any> {
  id: 'paris' | 'ny';
  /** Кто говорит, если не сказано кто: хозяин мастерской. */
  host: T['person'];
  poses: Record<T['pose'], Pose>;
  /** Позы, где видны подписи предметов под мышью. */
  wide: ReadonlySet<string>;
  /** Общий вид: можно подъехать близко и двигать. */
  hall: ReadonlySet<string>;
  /** Позы, которые прогреваются до начала игры; последняя — заставка. */
  warm: T['pose'][];
  /** Наборы моделей assets/models/<город>/<имя>.glb. */
  models: string[];
  /** Шрифты надписей на текстурах: строки для document.fonts.load. */
  fonts: string[];
  /** Подпись кнопки общего вида, строка заставки. */
  words: { home: string; over: string };
  /** Общая яркость кадра: обычный глаз и привыкший к темноте. */
  expo: { day: number; dark: number };
  /** Приставка ключей сохранения хода игры. У Парижа пустая: старые сохранения живы. */
  save: string;
  env(): T['env'];
  /** Каждый кадр: плавно вести обстановку к целям. */
  flow(ctx: Ctx<T>, dt: number): void;
  stubs(ctx: Ctx<T>): Pick<Ctx<T>, 'fx' | 'entities' | 'audio'>;
  photo(ctx: Ctx<T>): T['photo'] & { update(dt: number): void };
  /** Модули в порядке сборки: art первым. */
  parts: [name: string, make: (c: Ctx<T>) => Part][];
}
