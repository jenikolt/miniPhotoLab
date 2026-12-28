// Правила и тексты Нью-Йорка: договор между геймдизайнером (rules, content) и ведущим (steps). Меняет только ведущий.
import type { Card } from '../../game/cards';
import type { Crop, Stats } from '../../photo/paper';
import type { PersonId } from '../layout';
import type { Mood, ToolId, FilterId } from '../types';
import type { Frame, RollId } from '../photo/types';
export type { Card, Crop, Stats, Frame, RollId, FilterId, ToolId };
/** club — музыкант в тёмном клубе; street — уличная сцена с белёсым небом; free — плёнка «Город», печатай что хочешь; plate96 — та самая пластина из Парижа (есть, если игрок убрал её в коробку). */
export type OrderId = 'club' | 'street' | 'free' | 'plate96';
/** Шаги по порядку. У пластины из Парижа нет pick. */
export const STEPS = ['pick', 'frame', 'strip', 'filter', 'hand', 'develop', 'view'] as const;
export type StepId = (typeof STEPS)[number];
export interface Line { who: PersonId; text: string; mood?: Mood }
export interface Order {
  id: OrderId;
  title: string;
  /** Подзаголовок на доске заказов, до 90 знаков. */
  sub: string;
  /** Плёнка; null — пластина из Парижа. */
  roll: RollId | null;
  /** 2–4 реплики в начале. */
  talk: Line[];
  /** Просьба одной фразой. */
  wish: string;
}
/** Движение рукой: видно игроку на маленькой схеме листа. */
export interface Stroke {
  kind: 'dodge' | 'burn';
  tool: ToolId;
  /** Середина пути и размер, доли листа. */
  u: number;
  v: number;
  size: number;
  sec: number;
}
/** Готовый отпечаток. */
export interface Work {
  id: string;
  order: OrderId;
  /** Кадр из frames.json или id пластины из Парижа. */
  frame: string;
  crop: Crop;
  /** Основная выдержка и сколько было нужно по лицу. */
  sec: number;
  need: number;
  filter: FilterId;
  strokes: Stroke[];
  /** Неровность проявки, засветка, наводка — 0..1; dev — 1 полная проявка. */
  uneven: number;
  flash: number;
  soft: number;
  dev: number;
  /** Числа отпечатка до ручной работы и после. */
  plain: Stats;
  stats: Stats;
  /** Который вариант этого кадра. */
  version: number;
  /** Место на стене 0..5. */
  wall: number;
}
export type Flaw =
  | 'dark' | 'pale' /* главное место слишком тёмное, бледное */
  | 'flat' | 'harsh' /* мало или слишком много контраста */
  | 'hidden' /* тёмное место, которое просили открыть (dodge), осталось чёрным */
  | 'blank' /* светлое место (burn) осталось белой бумагой */
  | 'halo' /* перестарались рукой: пятно светлее или темнее соседнего */
  | 'soft' | 'streaks' | 'weak' /* вынули рано */ | 'fogged' | 'cropped' /* главное срезано */ | 'edge' /* на листе пустое поле */;
/** Мнения у стены. Соседи не обязаны соглашаться: Сол любит густые чёрные, Нелл хочет, чтобы люди были видны. */
export interface Opinion {
  flaws: Flaw[];
  sol: Line;
  nell: Line;
  /** Дежурная подводит черту: одно полезное наблюдение. */
  mae: Line;
  /** Что попробовать во втором варианте; null — советовать нечего. main — совет важный: кнопка зовёт. */
  retry: { step: StepId; text: string; main: boolean } | null;
}
/** Живое состояние шага: по нему coach() даёт одну строку, до 80 знаков. */
export type Live =
  | { step: 'pick'; /** кадр под лупой */ over: Frame | null; marked: Frame | null }
  | { step: 'frame'; phase: 'crop' | 'focus'; /** главное место на листе, 0..1 */ on: number; /** пустого поля, 0..1 */ empty: number; /** ошибка наводки 0..1 */ off: number }
  | { step: 'strip'; phase: 'print' | 'rock' | 'choose'; /** выбранная полоска 0..4 или -1 */ band: number; right: number }
  | { step: 'filter'; n: FilterId; now: Stats }
  | { step: 'hand'; phase: 'base' | 'burn'; tool: ToolId | null; /** осталось секунд основной выдержки */ left: number; lit: boolean; now: Stats; strokes: number; /** секунды под тенью на месте dodge[0] и свет, добавленный на burn[0], доли основной выдержки */ held: number; added: number; under?: number }
  | { step: 'develop'; phase: 'dev' | 'stop' | 'fix' | 'light'; /** dev: 1 — пора; fix 0..1 */ t: number; even: number; now: Stats }
  | { step: 'view' };
export interface StepText {
  title: string;
  /** Строка в начале шага, до 80 знаков: что сделать руками. */
  line: string;
  /** Подписи главных кнопок по стадиям: pick 1, frame 2, strip 3, filter 1, hand 2, develop 4, view 1. */
  act: string[];
  /** Реплика при первом прохождении: зачем это. */
  why: Line;
  /** Карточка-справка. */
  card: string;
}
/** src/ny/game/rules/index.ts */
export interface Rules {
  /** Пять выдержек полоски вокруг нужной: каждая следующая в 1.45 раза дольше. right — где верная, 1..3, зависит от seed. */
  strip(need: number, seed: number): { steps: number[]; right: number };
  /** Что сказать о выбранной полоске: лицо провалилось, выбелено, в самый раз. */
  band(i: number, right: number): string;
  /** Одна фраза о фильтре по пробному кусочку: чего он добавил или отнял. */
  filter(n: FilterId, s: Stats, f: Frame): string;
  /** Фильтр, который подходит кадру: для подсказки новичку. */
  grade(f: Frame, plain: Record<FilterId, Stats>): FilterId;
  coach(s: Live): string;
  judge(o: Order, w: Work, f: Frame): Opinion;
  /** Подпись под снимком на стене и в альбоме, до 60 знаков: из решений игрока. */
  caption(w: Work, f: Frame): string;
  /** Открытие выставки по всей стене. quotes — по одной реплике гостя на снимок, о том, что игрок с ним сделал. */
  show(list: { w: Work; f: Frame }[]): { title: string; lines: string[]; quotes: Line[]; last: string };
}
/** src/ny/game/content/index.ts */
export interface Content {
  ORDERS: Record<OrderId, Order>;
  STEP: Record<StepId, StepText>;
  CARDS: Card[];
  TOOLS: Record<ToolId, { name: string; hint: string }>;
  UI: {
    lead: string;
    desk: { title: string; line: string };
    /** Строка «Открытие выставки» на доске заказов: до готовности и после. */
    show: { title: string; line: string; wait: string };
    /** Пластина 1896 года: рассказ гостя после печати. by — что о ней помнит сохранение: кто снят (sitters) и подпись в парижском альбоме. */
    plate(who: 'red' | 'family' | 'cat', version: number): Line[];
    simplifications: string[];
  };
  /** Реплики по касанию человека, повторно — другие. */
  CHATTER: Record<PersonId, string[]>;
}
