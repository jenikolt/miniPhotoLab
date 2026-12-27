// Голос игры: одна строка о том, что сейчас делать руками. До 60 знаков, без чисел и терминов.
// Зовётся каждый кадр: только сравнения и готовые строки. Границы стоят там, где величина идёт в одну сторону.
import type { Live } from '../schema';
type Of<S extends Live['step']> = Extract<Live, { step: S }>;
/** Общие границы: ими же пользуется тест новичка. */
export const READY = { face: 0.92, dev: 0.7, devMax: 1.75, print: 0.9, printMax: 1.3, tone: 0.4, toneMax: 1.2, focus: 0.07, still: 0.35, calm: 0.14 };
function light(s: Of<'light'>) {
  if (s.sec > 9) return 'Темно. Потяните шторы, впустите свет';
  if (s.side < 0.25 && s.roof > 0.5) return 'Лицо плоское. Приоткройте боковую штору';
  if (s.roof < 0.12 && s.side > 0.5) return 'Полщеки в тени. Так и снять или приоткрыть верх?';
  if (s.sec > 5.5) return 'Ещё темновато: сидеть смирно придётся долго';
  if (s.sec < 3) return 'Света много, сидеть недолго. Можно наводить';
  return 'Лицо хорошо вылеплено. Можно наводить';
}
function focus(s: Of<'focus'>) {
  if (s.off > 0.55) return 'Всё расплылось. Ведите шкалу, пока не проступит лицо';
  if (s.off > 0.25) return 'Лицо уже видно. Ведите дальше, следите за глазами';
  if (s.off > READY.focus) return 'Почти. Ещё чуть-чуть, теперь совсем медленно';
  return 'Глаза резкие. Больше не трогайте';
}
function expose(s: Of<'expose'>) {
  const wild = s.fidget > READY.still,
    k = s.t / Math.max(0.1, s.need);
  if (s.phase === 'ready') {
    if (wild) return s.order === 'family' ? 'Эмиль вертится. Подождите или выпустите птичку' : s.order === 'red' ? 'Пусть сядет поудобнее. Подождите' : 'Не сидится. Подождите или выпустите птичку';
    if (s.fidget > READY.calm) return s.order === 'family' ? 'Эмиль ёрзает. Дождитесь, пока совсем затихнет' : 'Уже ёрзает. Дождитесь, пока совсем затихнет';
    if (s.bird) return 'Все смотрят на птичку. Снимайте крышку!';
    return s.order === 'family' ? 'Эмиль затих. Снимайте крышку!' : 'Снимите крышку и считайте вместе со мной';
  }
  if (s.phase === 'open') {
    if (k > 2) return 'Давно пора. Наденьте крышку!';
    if (k > 0.88) return 'Пора. Наденьте крышку';
    if (wild) return k > 0.6 ? 'Шевелится! Закрывайте, проявим подольше' : 'Шевелится! Потерпите, света ещё мало';
    return 'Тихо. Свет собирается на пластине';
  }
  if (k < 0.6) return 'Света вышло мало. Проявлять будем дольше';
  if (k > 1.9) return 'Света вышло много. Проявлять будем меньше';
  return 'Снято. Несём пластину в темноту';
}
/** Пластина готова: лицо набрало плотность, или дольше держать уже незачем. */
export const developed = (t: number, face: number) => (face >= READY.face && t >= READY.dev) || t >= READY.devMax;
function develop(s: Of<'develop'>) {
  const ready = developed(s.t, s.face);
  if (ready && (s.t > 1.9 || s.face > 1.45)) return 'Хватит, чернеет уже вся пластина. Вынимайте!';
  if (ready && s.face < READY.face) return 'Темнее уже не станет. Вынимайте';
  if (ready) return 'Лицо плотное, тени проступили. Вынимайте';
  if (s.peek) return s.t < 0.35 ? 'Едва видно. Опустите обратно' : 'Лицо ещё прозрачное. Опустите обратно';
  if (s.even < 0.5) return 'Раствор стоит, пойдут пятна. Качайте ванночку';
  if (s.t < 0.12) return 'Качайте ванночку влево и вправо, не спеша';
  if (s.t < 0.45) return 'Проступает! Светлое темнеет первым. Качайте';
  return 'Качайте. Можно поднять пластину к фонарю';
}
function fix(s: Of<'fix'>) {
  if (s.t < 0.2) return 'Белёсая муть должна уйти. Свет пока не впускайте';
  if (s.t < 1) return 'Муть тает. Подождите, пока стекло станет чистым';
  return 'Муть сошла. Откройте занавеску';
}
function print(s: Of<'print'>) {
  if (s.peek) {
    if (s.k < 0.35) return 'Едва видно. Закройте, пусть печатается';
    if (s.k < READY.print) return 'Красиво, но рано: в растворах посветлеет. Закройте';
    if (s.k < READY.printMax) return 'Темнее, чем хочется. Так и надо, вынимайте лист';
    return 'Темновато. Вынимайте лист скорее';
  }
  if (s.k >= READY.printMax) return 'Довольно! Вынимайте лист';
  if (s.k >= READY.print) return 'Загляните под крышку: лист, похоже, готов';
  if (s.cloud) return 'Облако. Печать идёт медленнее, это не беда';
  if (s.k < 0.35) return s.place === 'sun' ? 'Лист темнеет сам. Дайте солнцу поработать' : 'Лист темнеет сам. В тени это небыстро';
  if (s.k < 0.65) return 'Ещё рано. Можно заглянуть и снова закрыть';
  return 'Уже скоро. Загляните под крышку';
}
function tone(s: Of<'tone'>) {
  if (s.phase === 'wash') return s.t < 1 ? 'Вода белеет: уходит лишнее серебро. Качайте' : 'Вода чистая. Переложите лист в золото';
  if (s.phase === 'fix') return s.t < 1 ? 'Снимок светлеет в закрепителе. Для того и запас' : 'Готово. Лист больше не боится света';
  if (s.t < 0.2) return 'Качайте. Рыжий цвет понемногу уходит';
  if (s.t < READY.tone) return 'Уже коричневеет. Ещё немного';
  if (s.t < 0.75) return 'Тёплый коричневый. Вынимайте или ждите сливового';
  if (s.t < READY.toneMax) return 'Сливовый. Самое время вынимать';
  return 'Синеет! Вынимайте, пока не остыл совсем';
}
export function coach(s: Live): string {
  switch (s.step) {
    case 'light': return light(s);
    case 'focus': return focus(s);
    case 'expose': return expose(s);
    case 'develop': return develop(s);
    case 'fix': return fix(s);
    case 'print': return print(s);
    case 'tone': return tone(s);
    case 'mount': return s.phase === 'pick' ? 'Выберите картон, какой больше идёт снимку' : 'Тяните рычаг пресса вниз до упора';
  }
}
