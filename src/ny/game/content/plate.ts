// Пластина 1896 года: что говорит гость, когда видит лист. Слова сходятся с парижскими заказами и парижским концом (src/paris/game/content).
import type { Line } from '../schema';
type Who = 'red' | 'family' | 'cat';
const FIRST: Record<Who, Line[]> = {
  family: [
    { who: 'guest', text: 'Вот этот, маленький, — я. Мне шесть лет, и мне велели не шевелиться.', mood: 'smile' },
    { who: 'guest', text: 'Обещали птичку. Я спросил, что она ест. Никто не знал.', mood: 'smile' },
    { who: 'guest', text: 'Отец торопился: без четверти три быть дома. Успели, он записал.', mood: 'calm' },
    { who: 'mae', text: 'Трещину можно заделать кистью. Почти не будет видно.', mood: 'calm' },
    { who: 'guest', text: 'Не надо. Она у нас уже давно.', mood: 'calm' },
  ],
  red: [
    { who: 'guest', text: 'Это мама. Платье красное, она всем рассказывала.', mood: 'smile' },
    { who: 'guest', text: 'А тут чёрное. Мы кивали и не верили.', mood: 'calm' },
    { who: 'mae', text: 'Старые пластины красного не видели. Оно и должно быть чёрным.', mood: 'calm' },
    { who: 'guest', text: 'Значит, было красное.', mood: 'surprised' },
    { who: 'guest', text: 'Можно, я ещё немного посмотрю?', mood: 'calm' },
  ],
  cat: [
    { who: 'guest', text: 'Коробку я взял на блошином рынке. Ради коробки. А в ней кот.', mood: 'smile' },
    { who: 'mae', text: 'Сидит на нотах. И смотрит так, будто мы опоздали.', mood: 'smile' },
    { who: 'guest', text: 'Больше полувека назад кто-то ждал, пока он замрёт.', mood: 'calm' },
    { who: 'guest', text: 'И ведь дождался.', mood: 'smile' },
  ],
};
const NEXT: Record<Who, Line[][]> = {
  family: [
    [
      { who: 'guest', text: 'Этот пошлю дочери. Она уверена, что я родился в шляпе.', mood: 'laugh' },
      { who: 'mae', text: 'А первый?', mood: 'calm' },
      { who: 'guest', text: 'Первый останется дома. Там мама смотрит чуть иначе.', mood: 'calm' },
    ],
    [
      { who: 'guest', text: 'Каждый раз одно и то же стекло. И каждый раз мы немного другие.', mood: 'calm' },
      { who: 'mae', text: 'Это всё рука. Стекло не меняется.', mood: 'smile' },
    ],
  ],
  red: [
    [
      { who: 'guest', text: 'Здесь она как перед выходом. А на первом листе как после.', mood: 'smile' },
      { who: 'mae', text: 'Возьмите оба. Негатив один, она на нём одна и та же.', mood: 'calm' },
    ],
    [
      { who: 'guest', text: 'Этот брату. Скажу ему про платье.', mood: 'smile' },
      { who: 'mae', text: 'Подпишите на обороте. Через полвека опять не поверят.', mood: 'smile' },
    ],
  ],
  cat: [
    [
      { who: 'mae', text: 'Этот я повешу над мойкой. Пусть следит за ванночками.', mood: 'smile' },
      { who: 'guest', text: 'Справится. Лицо ответственное.', mood: 'laugh' },
    ],
    [
      { who: 'guest', text: 'Ещё один кот. Соседи начнут спрашивать, как его зовут.', mood: 'smile' },
      { who: 'mae', text: 'Говорите, что он не представился.', mood: 'calm' },
    ],
  ],
};
export const plate = (who: Who, version: number): Line[] => (version <= 1 ? FIRST[who] : NEXT[who][(version - 2) % NEXT[who].length]);
