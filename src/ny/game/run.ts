// Ход одной работы: разговор, шаги по порядку, снимок на стене. После каждого шага работа сохраняется.
import { nextBtn } from '../../ui/dom';
import { heir } from './heir';
import type { Kit, Result } from './kit';
import { STEPS, type Order, type StepId } from './schema';
import { develop } from './steps/develop';
import { frame } from './steps/frame';
import { hand } from './steps/hand';
import { pick } from './steps/pick';
import { filter, strip } from './steps/strip';
import { view, type Shown } from './steps/view';
import type { Job } from './store';
/** Прожить работу целиком. true — снимок на стене, false — прервали. */
export async function run(k: Kit, job: Job, resumed: boolean): Promise<boolean> {
  const t = k.begin(),
    { store, ctx } = k,
    o = k.content.ORDERS[job.order];
  let prev: Shown | null = null,
    kept: Shown | null = null;
  ctx.audio.music('work');
  if (job.order === 'plate96' && !heir()) return false;
  if (!resumed) {
    store.setJob(job);
    if (!(await talk(k, o, t))) return false;
  } else if (job.step !== 'pick' && !(await k.load(job).catch(() => false))) job.step = 'pick';
  // без карты света проявлять нечего
  if (!job.map && (job.step === 'develop' || job.step === 'view')) job.step = 'hand';
  const step: Record<StepId, () => Promise<Result>> = {
    pick: () => pick(k, job, o),
    frame: () => frame(k, job),
    strip: () => strip(k, job),
    filter: () => filter(k, job),
    hand: () => hand(k, job),
    develop: () => develop(k, job),
    view: () => view(k, job, o, prev, s => void (kept = s)),
  };
  for (;;) {
    if (!k.alive(t)) return false;
    const s = job.step;
    store.setJob({ ...job });
    ctx.events.emit('step', { id: s });
    const r = await step[s]();
    if (r === 'left' || !k.alive(t)) return false;
    k.use({});
    if (r !== 'next') {
      // второй вариант того же негатива: первый ждёт на стене
      if (s === 'view') {
        prev = kept;
        job.version++;
      }
      job.step = r;
      continue;
    }
    store.learn(s);
    const next = STEPS[STEPS.indexOf(s) + 1];
    if (next) {
      job.step = next;
      continue;
    }
    const { work, pic } = kept!;
    k.pics.set(work.id, pic);
    await store.addWork(work, pic);
    k.hide('sheet');
    k.wall.hang(work.wall, pic, work.crop.turned);
    store.finish(job.order);
    store.setJob(null);
    return true;
  }
}
export async function talk(k: Kit, o: Order, t: number) {
  await k.room(o.id === 'plate96' ? 'show' : 'loft', () => {
    k.place('loft', o.id === 'plate96' ? 'guest' : 'work');
    k.hide('sheet', 'strip', 'contact');
  });
  if (!k.alive(t)) return false;
  k.ctx.audio.play(o.id === 'plate96' ? 'doorOpen' : 'bell');
  for (const [i, l] of o.talk.entries()) {
    k.say(l, 60);
    await new Promise<void>(ok => {
      k.use({ key: (c, d) => void (d && c === 'Space' && ok()) });
      k.ui.trail(0, 0);
      k.ui.panel({ title: o.title, line: o.wish, foot: [nextBtn(i === o.talk.length - 1 ? 'За работу' : 'Дальше', () => ok())] });
    });
    if (!k.alive(t)) return false;
  }
  k.ui.hush();
  return true;
}
