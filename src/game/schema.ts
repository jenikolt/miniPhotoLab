// Правила и тексты: договор между геймдизайнером (rules, content) и ведущим (steps). Меняет только ведущий.
import type { FrameId, PersonId, SitterId } from '../core/layout';
import type { Mood } from '../core/types';
import type { Process, Stats } from '../photo/model';
export type { Process, Stats };
export type OrderId = 'red' | 'family' | 'plate' | 'free';
/** Шаги работы по порядку. Старая пластина начинается с print. */
export const STEPS = ['light', 'focus', 'expose', 'develop', 'fix', 'print', 'tone', 'mount'] as const;
export type StepId = (typeof STEPS)[number];
export interface Line { who: PersonId; text: string; mood?: Mood }
export interface Order {
  id: OrderId;
  title: string;
  /** Подзаголовок на столе заказов: кто и чего хочет, до 90 знаков. */
  sub: string;
  sitters: SitterId[];
  frame: FrameId;
  /** Разговор в начале: 2–4 реплики. */
  talk: Line[];
  /** Просьба заказчика одной фразой: видна в карточке заказа и вспоминается в конце. */
  wish: string;
  /** Файлы assets/photos для старой пластины, без расширения. */
  plates?: string[];
}
/** Что происходило при съёмке. */
export interface Shot {
  /** Сколько секунд была снята крышка и сколько стоило бы по нынешнему свету. */
  sec: number;
  need: number;
  /** Смаз 0..1 и ошибка наводки 0..1. */
  blur: number;
  soft: number;
  roof: number;
  side: number;
  /** Выпускали птичку. */
  bird: boolean;
}
/** Законченная работа: лежит в альбоме. */
export interface Work {
  id: string;
  order: OrderId;
  /** Кто снят или имя файла старой пластины. */
  who: SitterId[] | string;
  process: Process;
  shot: Shot | null;
  stats: Stats;
  place: 'sun' | 'shade';
  mount: MountId;
  /** Номер попытки у этого заказа. */
  attempt: number;
}
export const MOUNTS = ['cream', 'green', 'black'] as const;
export type MountId = (typeof MOUNTS)[number];
export type Flaw = 'dark' | 'pale' | 'flat' | 'harsh' | 'blur' | 'soft' | 'streaks' | 'fogged' | 'emptyShadows' | 'burntLights' | 'orange' | 'cold';
export interface Verdict {
  grade: 'poor' | 'fair' | 'good' | 'fine';
  /** Главная причина первой. */
  flaws: Flaw[];
  /** Мадам называет причину одной фразой. */
  master: string;
  /** Заказчик отвечает своими словами. */
  client: Line;
  /** Куда вернуться, чтобы исправить главное; null — исправлять нечего. */
  retry: { step: StepId; text: string } | null;
}
/** Живое состояние шага: по нему coach() даёт одну строку. */
export type Live =
  | { step: 'light'; roof: number; side: number; sec: number }
  | { step: 'focus'; /** |ошибка| 0..1 */ off: number }
  | { step: 'expose'; phase: 'ready' | 'open' | 'done'; t: number; need: number; fidget: number; bird: boolean; order: OrderId }
  | { step: 'develop'; /** dev */ t: number; even: number; /** плотность лица и теней на пластине */ face: number; lo: number; peek: boolean }
  | { step: 'fix'; t: number }
  | { step: 'print'; place: 'sun' | 'shade'; /** отношение нынешней печати к верной: 1 — пора */ k: number; peek: boolean; cloud: boolean }
  | { step: 'tone'; phase: 'wash' | 'gold' | 'fix'; t: number }
  | { step: 'mount'; phase: 'pick' | 'press' };
export interface StepText {
  title: string;
  /** Строка в начале шага, до 80 знаков: что сделать руками. */
  line: string;
  /** Главная кнопка шага; у некоторых шагов две стадии. */
  act: string[];
  /** Реплика мадам при первом прохождении шага: зачем это. */
  why: string;
  /** Карточка-справка к шагу. */
  card: string;
}
export interface Card {
  id: string;
  title: string;
  /** Одна фраза. */
  phrase: string;
  /** Абзац до 300 знаков. */
  text: string;
  formula?: string;
  /** Настоящее время и температура. */
  real?: string;
  /** Что игра упростила. */
  game?: string;
}
/** src/game/rules/index.ts */
export interface Rules {
  /** Сколько секунд держать крышку снятой при таких шторах (образец: roof .4, side .9 → 4 с). Ведущий сверяет с измеренным светом. */
  need(roof: number, side: number): number;
  /** Беспокойство каждого в кадре в момент t секунд от начала шага, 0..1. bird — секунд с вылета птички или null. Одинаково при одном seed. */
  fidget(order: OrderId, who: SitterId, t: number, bird: number | null, seed: number): number;
  coach(s: Live): string;
  /** Суждение о пластине до печати: что вышло и как печатать. */
  negative(s: Stats, shot: Shot | null, p: Process): { text: string; flaws: Flaw[]; place: 'sun' | 'shade'; reshoot: boolean };
  judge(o: Order, w: Work): Verdict;
  /** Подпись в альбоме, до 60 знаков: из решений игрока. */
  caption(w: Work): string;
}
/** src/game/content/index.ts */
export interface Content {
  ORDERS: Record<OrderId, Order>;
  STEP: Record<StepId, StepText>;
  CARDS: Card[];
  /** Готовые к показу тексты заставки, стола заказов, коробки, эпилога, помощи. */
  UI: {
    lead: string;
    desk: { title: string; line: string };
    /** Подписать негатив и убрать в коробку. */
    box: { title: string; line: string; act: string; why: string };
    /** Нью-Йорк, 1948: 3–5 коротких абзацев о том самом снимке. */
    epilogue(w: Work): { place: string; lines: string[]; last: string };
    simplifications: string[];
  };
  /** Реплики мадам по касанию, повторно — другие. */
  CHATTER: string[];
}
