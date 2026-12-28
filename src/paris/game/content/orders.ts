// Заказы и разговоры. Ателье, мадам Перрен и заказчики вымышлены; новости осени 1896 года настоящие (docs/FACTS.md).
import type { Line, Order, OrderId } from '../schema';
import { PLATES } from './plates';
export const ORDERS: Record<OrderId, Order> = {
  red: {
    id: 'red',
    title: 'Певица в красном',
    sub: 'Клеманс нужен портрет для афиши. Платье она выбрала сама.',
    sitters: ['clemence'],
    frame: 'portrait',
    talk: [
      { who: 'clemence', text: 'Пятый этаж! К верхним нотам я обычно поднимаюсь медленнее.', mood: 'smile' },
      { who: 'clemence', text: 'Платье красное, как пожар. Пусть его видно будет с галёрки.', mood: 'proud' },
      { who: 'perrin', text: 'Пластина красного не видит, мадемуазель. Оно выйдет чёрным.', mood: 'calm' },
      { who: 'clemence', text: 'Чёрным? Тогда лицо сделайте такое, чтобы про платье не спросили.', mood: 'laugh' },
    ],
    wish: 'Портрет, на котором первым делом видишь лицо.',
  },
  family: {
    id: 'family',
    title: 'Семья Лоран',
    sub: 'Отец, мать и Эмиль шести лет. Просят один снимок, где все сидят смирно.',
    sitters: ['father', 'mother', 'emile'],
    frame: 'group',
    talk: [
      { who: 'father', text: 'Нас трое. Один снимок. Я записал: без четверти три быть дома.', mood: 'calm' },
      { who: 'mother', text: 'На прошлом портрете у Эмиля четыре руки. Бабушка плакала.', mood: 'sad' },
      { who: 'emile', text: 'А птичка настоящая? А что она ест?', mood: 'surprised' },
      { who: 'perrin', text: 'Больше света, и сидеть недолго. А птичку прибережём.', mood: 'smile' },
    ],
    wish: 'Чтобы у Эмиля было одно лицо и две руки.',
  },
  plate: {
    id: 'plate',
    title: 'Старая пластина',
    sub: 'Мадам Перрен нашла ящик старых видов Парижа. Нужен отпечаток в витрину.',
    sitters: [],
    frame: 'portrait',
    plates: Object.keys(PLATES),
    talk: [
      { who: 'perrin', text: 'Этот ящик мой муж выменял на штатив. Снимал не он, он только ахал.', mood: 'smile' },
      { who: 'perrin', text: 'Париж на них старше нас с вами. Света он уже набрал, дело за бумагой.', mood: 'calm' },
      { who: 'perrin', text: 'Мягкой пластине нужна тень, резкой солнце. Решать вам.', mood: 'calm' },
    ],
    wish: 'Вид для витрины: и чёрное чёрное, и небо не пустое.',
  },
  free: {
    id: 'free',
    title: 'Свободный час',
    sub: 'Заказов нет, свет хороший. Позовите, кого хочется снять. Кот тоже свободен.',
    // кто сядет, решает игрок: см. MODELS
    sitters: ['clemence'],
    frame: 'portrait',
    talk: [
      { who: 'perrin', text: 'До вечера никого. Пластины есть, свет даром.', mood: 'calm' },
      { who: 'perrin', text: 'Зовите, кого хотите. Как снимать, тоже решайте сами.', mood: 'smile' },
    ],
    wish: 'Снимок, который хочется оставить себе.',
  },
};
/** Свободная съёмка: три состава, имя на кнопке выбора и первая реплика. */
export type ModelId = 'clemence' | 'family' | 'cat';
export const MODELS: Record<ModelId, { name: string; sub: string; line: Line }> = {
  clemence: { name: 'Клеманс', sub: 'Сидит как на сцене, дышит вполголоса', line: { who: 'clemence', text: 'Сегодня без афиши. Снимите меня так, будто я молчу.', mood: 'smile' } },
  family: { name: 'Семья Лоран', sub: 'Все трое. Эмиль обещал сидеть смирно', line: { who: 'emile', text: 'Я буду сидеть тихо! А до скольки считать?', mood: 'smile' } },
  cat: { name: 'Кот Магний', sub: 'Замирает, только если сам решит', line: { who: 'perrin', text: 'Магний числится у нас мышеловом. Мыши об этом не знают.', mood: 'smile' } },
};
