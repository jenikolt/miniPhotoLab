// Ход одного заказа: от разговора до ответа заказчика. Шаги идут по порядку, после каждого работа сохраняется.
import { wait } from '../../core/anim';
import type { FrameId, SitterId } from '../layout';
import { FRESH } from '../photo/model';
import { btn, el, nextBtn } from '../../ui/dom';
import { MODELS, plateOf, type ModelId } from './content';
import type { Kit, Result } from './kit';
import type { Order, OrderId, StepId, Verdict, Work } from './schema';
import { STEPS } from './schema';
import { develop, fix, tone } from './steps/lab';
import { mount, print } from './steps/print';
import { expose, focus, light } from './steps/shoot';
import type { Job } from './store';
const STEP: Record<StepId, (k: Kit, j: Job, o: Order) => Promise<Result>> = { light, focus, expose, develop, fix, print, tone, mount };
/** Ничья съёмка: кого посадить перед аппаратом. */
export const FREE: { id: ModelId; who: SitterId[]; frame: FrameId }[] = [
  { id: 'clemence', who: ['clemence'], frame: 'portrait' },
  { id: 'family', who: ['father', 'mother', 'emile'], frame: 'group' },
  { id: 'cat', who: ['cat'], frame: 'cat' },
];
/** Заказ с учётом выбора игрока: в свободной съёмке он сам решает, кто перед аппаратом. */
export function orderOf(k: Kit, id: OrderId, who: Job['who']): Order {
  const o = k.content.ORDERS[id];
  if (typeof who === 'string') {
    const p = plateOf(who);
    return p ? { ...o, talk: [...o.talk, { who: 'perrin', text: p.note }] } : o;
  }
  const f = FREE.find(q => q.who[0] === who[0]);
  return id === 'free' && f ? { ...o, sitters: f.who, frame: f.frame, talk: [...o.talk, MODELS[f.id].line] } : o;
}
export const newJob = (id: OrderId, who: Job['who'], seed = Math.floor(Math.random() * 1e6)): Job => ({
  id: `${id}-${Date.now().toString(36)}`,
  order: id,
  step: typeof who === 'string' ? 'print' : 'light',
  seed,
  attempt: 1,
  who,
  gain: 0,
  turned: false,
  focus: 0,
  process: { ...FRESH },
  shot: null,
  region: [0.5, 0.5, 0.4, 0.4],
  place: 'sun',
  mount: 'cream',
});
async function oldPlate(k: Kit, name: string) {
  const img = new Image();
  img.src = k.ctx.assets.url(`photos/paris/${name}.webp`);
  await img.decode();
  k.photo.load(img);
  k.photo.face(0.5, 0.5, 0.4, 0.4);
  k.photo.set({ dev: 1, uneven: 0, fix: 1 });
}
/** Вернуть пластину работы на место: из памяти браузера или из набора старых пластин. */
export async function restore(k: Kit, j: Pick<Job, 'id' | 'who' | 'process'> & { turned?: boolean; region?: Job['region'] }) {
  if (typeof j.who === 'string') await oldPlate(k, j.who);
  else {
    const img = await k.store.plate(j.id);
    if (!img) return false;
    k.photo.blank();
    k.photo.import(img);
    k.photo.turned = !!j.turned;
    if (j.region) k.photo.face(...j.region);
  }
  k.photo.set({ ...j.process });
  return true;
}
const inStudio = (k: Kit) => ['home', 'studio', 'light', 'glass', 'loupe', 'shoot', 'desk'].includes(k.ctx.rig.pose);
/** Обычный день в ателье, без перехода. */
export function studioDay(k: Kit, cast: SitterId[]) {
  const { env } = k.ctx;
  env.ruby = env.rubyTo = 0;
  env.cloth = env.clothTo = 0;
  env.sunTo = 1;
  k.photo.view(false);
  k.photo.glow(0);
  k.people.cast(cast);
  k.loops('studio');
}
export const toStudio = (k: Kit, pose: 'studio' | 'desk' | 'home', cast: SitterId[]) => k.room(pose, () => studioDay(k, cast));
/** Прожить заказ целиком. true — работа отдана, false — партию прервали. */
export async function run(k: Kit, job: Job, resumed: boolean): Promise<boolean> {
  const t = k.begin(),
    { store, photo, ctx } = k,
    o = orderOf(k, job.order, job.who);
  ctx.audio.music('work');
  if (resumed) {
    // после съёмки без пластины продолжать нечего: снимаем заново
    const needs = STEPS.indexOf(job.step) > STEPS.indexOf('expose');
    if (needs && !(await restore(k, job).catch(() => false))) job.step = typeof job.who === 'string' ? 'print' : 'light';
    // без наводки и подобранной чувствительности снимать нельзя
    if (job.step === 'focus' || job.step === 'expose') job.step = 'light';
    if (!needs || job.step === 'light') await toStudio(k, 'studio', typeof job.who === 'string' ? [] : o.sitters);
  } else {
    store.setJob(job);
    await toStudio(k, typeof job.who === 'string' ? 'desk' : 'studio', typeof job.who === 'string' ? [] : o.sitters);
    if (typeof job.who === 'string') await oldPlate(k, job.who);
    if (!k.alive(t)) return false;
    ctx.audio.play('bell');
    if (!(await talk(k, o, t))) return false;
  }
  for (;;) {
    if (!k.alive(t)) return false;
    const s = job.step;
    store.setJob({ ...job, process: { ...photo.process } });
    ctx.events.emit('step', { id: s });
    if (s === 'light' && !inStudio(k)) await toStudio(k, 'studio', o.sitters);
    if (s === 'expose') {
      photo.blank();
      Object.assign(job.process, FRESH);
    }
    const r = await STEP[s](k, job, o);
    if (r === 'left' || !k.alive(t)) return false;
    k.use({});
    store.learn(s);
    job.process = { ...photo.process };
    job.turned = photo.turned;
    if (s === 'expose') {
      job.region = photo.region;
      // не ждём: запись идёт сама, а без неё продолжение просто начнёт со света
      void store.putPlate(job.id, photo.export());
    }
    if (r === 'reshoot') {
      job.attempt++;
      job.step = 'light';
      continue;
    }
    const next = STEPS[STEPS.indexOf(s) + 1];
    if (next) {
      job.step = next;
      continue;
    }
    // отдаём работу
    const work: Work = {
      id: job.id, order: job.order, who: job.who, process: { ...photo.process }, shot: job.shot,
      stats: photo.stats(job.shot?.blur, job.shot?.soft), place: job.place, mount: job.mount, attempt: job.attempt,
    };
    const again = await deliver(k, o, work, t);
    if (!k.alive(t)) return false;
    if (!again) {
      await store.addWork(work);
      ctx.save.set('game-thumb-' + work.id, photo.thumb('print', 260).toDataURL('image/jpeg', 0.82));
      store.setJob(null);
      return true;
    }
    job.attempt++;
    // develop: мадам сняла две пластины подряд, вторая ждёт в кассете. Наводку и выдержку исправляет только новая съёмка
    job.step = again === 'focus' || again === 'expose' ? 'light' : again;
  }
}
async function talk(k: Kit, o: Order, t: number) {
  for (const [i, l] of o.talk.entries()) {
    k.say(l, 60);
    const last = i === o.talk.length - 1;
    await new Promise<void>(ok => {
      k.use({ key: (c, d) => void (d && c === 'Space' && ok()) });
      k.ui.trail(0, 0);
      k.ui.panel({ title: o.title, line: o.wish, foot: [nextBtn(last ? 'За работу' : 'Дальше', () => ok())] });
    });
    if (!k.alive(t)) return false;
  }
  k.ui.hush();
  return true;
}
const GRADE: Record<Verdict['grade'], string> = { poor: 'Не вышло', fair: 'Сносно', good: 'Хорошая работа', fine: 'Прекрасная работа' };
async function deliver(k: Kit, o: Order, w: Work, t: number): Promise<StepId | null> {
  const v = k.rules.judge(o, w),
    { audio, fx } = k.ctx,
    { sheet } = k.photo;
  await k.room('easel', () => {
    k.people.cast(typeof w.who === 'string' ? [] : o.sitters);
    k.loops('studio');
    // готовый снимок смотрят при хорошем свете
    Object.assign(k.ctx.env, { roof: 0.7, roofTo: 0.7, side: 1, sideTo: 1, ruby: 0, rubyTo: 0 });
    k.mount.add(sheet);
    sheet.position.set(0, 0.0022, -0.018);
    sheet.rotation.set(0, 0, 0);
    void k.put('mount', 'easel', { instant: true });
  });
  if (!k.alive(t)) return null;
  const nice = v.grade === 'good' || v.grade === 'fine';
  audio.play(nice ? 'tada' : 'paper');
  if (v.grade === 'fine') fx.burst('gold', k.at(k.mount)(), 14);
  await wait(1.1);
  if (!k.alive(t)) return null;
  k.say(v.client, 14);
  return new Promise<StepId | null>(done => {
    const ok = (s: StepId | null) => {
      k.ui.hush();
      done(s);
    };
    k.use({});
    k.ui.trail(0, 0);
    const again = v.retry ? btn(v.retry.text, () => ok(v.retry!.step), v.grade === 'poor' ? 'main' : 'ghost') : null,
      give = v.grade === 'poor' && again ? btn('Отдать так', () => ok(null), 'ghost') : nextBtn('Отдать снимок', () => ok(null));
    if (v.grade === 'poor' && again) again.dataset.next = '';
    k.ui.panel({ title: GRADE[v.grade], line: v.master, body: [el('p', 'dim', `Просьба: «${o.wish.replace(/\.$/, '')}».`)], foot: [again, give] });
  });
}
