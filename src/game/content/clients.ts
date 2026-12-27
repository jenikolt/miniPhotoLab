// Ответы заказчиков: своими словами, без терминов. Причину называет мадам.
import type { PersonId } from '../../core/layout';
import type { Mood } from '../../core/types';
import type { Flaw, Line, Order, Verdict, Work } from '../schema';
import { hash } from '../rules/fidget';
type Grade = Verdict['grade'];
type Say = readonly [who: PersonId, text: string, mood: Mood];
interface Voice { grade: Record<Grade, readonly Say[]>; flaw: Partial<Record<Flaw, Say>> }
const clemence: Voice = {
  grade: {
    fine: [
      ['clemence', 'Вот. Это лицо я узнаю даже без грима.', 'proud'],
      ['clemence', 'Платье чёрное, а краснею всё равно я. Беру дюжину.', 'laugh'],
      ['clemence', 'Молчу и слышу, как она сейчас запоёт. Хорошо.', 'smile'],
    ],
    good: [
      ['clemence', 'Мне нравится. Директору скажу, что так и просила.', 'smile'],
      ['clemence', 'Похожа. Даже немного больше, чем я рассчитывала.', 'smile'],
      ['clemence', 'На афишу пойдёт. На рояль поставлю тоже.', 'proud'],
    ],
    fair: [
      ['clemence', 'Это я, но после третьего акта. Можно меня же, но до первого?', 'calm'],
      ['clemence', 'Маме отправлю. На афишу я бы попробовала ещё раз.', 'calm'],
    ],
    poor: [
      ['clemence', 'В нашем театре за такое гасят свет. А, его уже погасили?', 'surprised'],
      ['clemence', 'Скажем публике, что это моя сестра. И снимем меня.', 'laugh'],
    ],
  },
  flaw: {
    dark: ['clemence', 'Я пою в опере, а не в угольном подвале. Можно посветлее?', 'surprised'],
    pale: ['clemence', 'Где я? А, вот. Меня надо искать, это плохая афиша.', 'surprised'],
    flat: ['clemence', 'Лицо ровное, как рисовая пудра. Я старалась хмуриться!', 'calm'],
    harsh: ['clemence', 'Драматично. В «Макбете» пригодится, а я пою в «Миньоне».', 'calm'],
    blur: ['clemence', 'Я шевельнулась? Да я и дышала-то вполголоса!', 'surprised'],
    soft: ['clemence', 'Такой меня видит дирижёр, когда забудет очки.', 'laugh'],
    streaks: ['clemence', 'За мной занавес? Или это дождь прошёл прямо по снимку?', 'surprised'],
    fogged: ['clemence', 'Туман. В третьем акте его тоже пускают, чтобы скрыть декорации.', 'calm'],
    emptyShadows: ['clemence', 'Голова есть, платье съели. Чёрное я ждала, но не дыру же.', 'surprised'],
    burntLights: ['clemence', 'Лоб сияет, как люстра. Я столько не зарабатываю.', 'laugh'],
    orange: ['clemence', 'Рыжая! Вот парикмахер расстроится.', 'laugh'],
    cold: ['clemence', 'Синяя. Скажут, что в театре опять не топят.', 'sad'],
  },
};
const family: Voice = {
  grade: {
    fine: [
      ['mother', 'Все трое смотрят в одну сторону. Дома так не бывает.', 'smile'],
      ['father', 'Без замечаний. Я так напишу в книгу: «без замечаний».', 'proud'],
      ['emile', 'Это я? А почему я такой умный?', 'surprised'],
    ],
    good: [
      ['mother', 'Две руки. Я пересчитала. Две!', 'laugh'],
      ['father', 'Похоже. Мой воротничок вышел аккуратнее, чем в жизни.', 'smile'],
      ['mother', 'Бабушке пошлём этот. Она наконец увидит его лицо.', 'smile'],
    ],
    fair: [
      ['father', 'Я узнаю всех. Но не сразу.', 'calm'],
      ['mother', 'Мило. Но бабушка спросит, и мне придётся объяснять.', 'calm'],
    ],
    poor: [
      ['mother', 'Уберу в альбом. Подальше, к свадьбе кузена.', 'sad'],
      ['father', 'Кто это? Нет, я всерьёз спрашиваю.', 'surprised'],
    ],
  },
  flaw: {
    dark: ['father', 'Мы снимались днём, я точно помню.', 'surprised'],
    pale: ['mother', 'Мы как будто уже уезжаем. Нельзя нас немного задержать?', 'sad'],
    flat: ['father', 'Всё серое. На работе у меня так же, но там за это платят.', 'calm'],
    harsh: ['mother', 'Какие мы тут строгие. Эмиль, это мы ещё не сердимся.', 'surprised'],
    blur: ['emile', 'Это не я шевелился! Это птичка улетела!', 'surprised'],
    soft: ['father', 'Отошёл подальше. Подошёл поближе. Не помогло.', 'calm'],
    streaks: ['emile', 'Мама, на нас что-то пролили!', 'laugh'],
    fogged: ['mother', 'Словно мы стоим в прачечной. Там и правда так.', 'calm'],
    emptyShadows: ['father', 'Сюртук я надевал. Жена свидетель. Где он?', 'surprised'],
    burntLights: ['mother', 'Воротничок Эмиля белее, чем я его стирала. Подозрительно.', 'smile'],
    orange: ['emile', 'Мы как морковки!', 'laugh'],
    cold: ['mother', 'Мы замёрзли? Надо было надеть шарфы.', 'surprised'],
  },
};
const window: Voice = {
  grade: {
    fine: [
      ['perrin', 'В витрину, на самое видное место. Прохожие пусть опаздывают.', 'proud'],
      ['perrin', 'Тот, кто это снял, пожал бы вам руку. Я тоже могу.', 'smile'],
    ],
    good: [
      ['perrin', 'Поставлю в витрину. Рядом с ценами, их никто не читает.', 'smile'],
      ['perrin', 'Хороший лист. Улица та же, а булочной уже нет.', 'smile'],
    ],
    fair: [
      ['perrin', 'В витрину, но с краю. Там, где отсвечивает.', 'calm'],
      ['perrin', 'Пластина умеет больше. Мы её пока не уговорили.', 'calm'],
    ],
    poor: [
      ['perrin', 'Таким листом я проложу стёкла. И попробуем ещё.', 'calm'],
      ['perrin', 'Пластина цела, а это главное. Бумаги у нас много.', 'calm'],
    ],
  },
  flaw: {
    dark: ['perrin', 'Париж ночью? Фонари-то на снимке не горят.', 'calm'],
    pale: ['perrin', 'Прохожий решит, что витрина запотела.', 'calm'],
    flat: ['perrin', 'Серо. Такой вид бесплатно показывают в любое окно.', 'calm'],
    harsh: ['perrin', 'Уголь и мел. А город всё-таки каменный.', 'calm'],
    burntLights: ['perrin', 'Небо пустое, как тарелка. Хоть голубя рисуй.', 'calm'],
    orange: ['perrin', 'Цвета моркови. Зеленщик напротив позавидует.', 'smile'],
    cold: ['perrin', 'Вот и зима. По календарю рановато.', 'calm'],
  },
};
const cat: Voice = {
  grade: {
    fine: [['cat', 'Мр-р. (Сел рядом со снимком. С другой стороны никого, он проверил.)', 'proud']],
    good: [
      ['cat', 'Мр-р. (Лёг на отпечаток. Кажется, это одобрение.)', 'smile'],
      ['cat', 'Мяу. (Понюхал свой портрет и отдал ему честь хвостом.)', 'calm'],
    ],
    fair: [['cat', '(Посмотрел на снимок. Потом на вас. Потом в окно.)', 'calm']],
    poor: [['cat', '(Сдвинул снимок лапой к краю стола. Ещё немного. Ещё.)', 'cross']],
  },
  flaw: {
    blur: ['cat', '(Хвостов на снимке три. Пересчитал свой. Доволен.)', 'proud'],
    dark: ['cat', '(В темноте он видит отлично. Не понял, что не так.)', 'calm'],
    orange: ['cat', '(Рыжий. С рыжим из соседнего двора он не разговаривает.)', 'cross'],
  },
};
/** Когда причин нет, мадам хвалит коротко. */
export const PRAISE = [
  'Мне нечего исправить. Запомните этот день, такое случается.',
  'И тени дышат, и лицо живое. Я бы подписала.',
  'Хорошо. Мой муж сказал бы «недурно», а он был щедр на похвалу.',
  'Свет, время, золото: всё на месте. Идите пить кофе.',
] as const;
export function clientLine(o: Order, w: Work, grade: Grade, flaw: Flaw | null, seed: number): Line {
  const voice = o.id === 'plate' || typeof w.who === 'string' ? window : w.who.length > 1 ? family : w.who[0] === 'cat' ? cat : clemence,
    list = voice.grade[grade],
    own = flaw && grade !== 'good' ? voice.flaw[flaw] : undefined,
    // птичку не выпускали: на неё не сошлёшься
    still: Line | undefined = own && voice === family && flaw === 'blur' && !w.shot?.bird ? { who: 'emile', text: 'Я сидел! Это нога сама пошла.', mood: 'surprised' } : undefined;
  if (still) return still;
  const [who, text, mood] = own ?? list[Math.floor(hash(seed, 3) * list.length)];
  return { who, text, mood };
}
