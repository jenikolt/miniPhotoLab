import * as THREE from 'three';
import { wait } from '../../core/anim';
import type { Ctx, Part } from '../types';
import type { PanelSpec, UIRoot } from '../../ui';
import { btn, nextBtn } from '../../ui/dom';
import { applySettings, menu } from '../../game/menu';
import { book } from './book';
import { box, desk } from './desk';
import { createKit, type Live } from './kit';
import { newJob, run, studioDay } from './run';
import { createStore, type Job } from './store';
export function createGame(ctx: Ctx): Part {
  const ui = ctx.ui as UIRoot,
    store = createStore(ctx);
  // последняя панель запоминается: осмотр ателье её прячет, а потом возвращает
  let last: PanelSpec | null = null;
  const show = ui.panel;
  ui.panel = p => show((last = p));
  const k = createKit(ctx, ui, store),
    { env } = ctx;
  let away: { live: Live; pose: typeof ctx.rig.pose; panel: PanelSpec; cloth: number } | null = null,
    busy = false,
    job: Job | null = null,
    round = 0;
  /** Стол → заказ → стол: так до закрытия страницы. resume — отложенная работа. */
  async function loop(resume: Job | null) {
    const me = ++round;
    away = null;
    let from = resume;
    while (me === round) {
      if (!from) {
        const c = await desk(k);
        if (me !== round || !c) return;
        if ('box' in c) {
          await box(k);
          continue;
        }
        from = newJob(c.order, c.who);
        job = from;
        await run(k, from, false);
      } else {
        job = from;
        await run(k, from, true);
      }
      if (me !== round) return;
      job = null;
      from = null;
    }
  }
  /** Прервать всё, что идёт. */
  function halt() {
    k.begin();
    round++;
    away = null;
    k.use({});
    ui.hush();
    ctx.audio.loop('liquid', 0);
    k.photo.close();
  }
  async function look() {
    if (!ui.started || ui.modal || busy) return;
    busy = true;
    if (away) {
      const a = away;
      away = null;
      env.clothTo = a.cloth;
      await Promise.race([ctx.rig.go(a.pose), wait(2.2)]);
      ui.panel(a.panel);
      const { live } = a;
      k.use(live);
    } else if (last && !(k.live.holdsCamera?.() ?? false)) {
      away = { live: k.live, pose: ctx.rig.pose, panel: last, cloth: env.clothTo };
      k.use({});
      ctx.audio.loop('liquid', 0);
      env.clothTo = 0;
      ui.panel({ title: 'Ателье', line: 'Осмотритесь. Предметов можно касаться.', foot: [nextBtn('Вернуться к делу', () => void look())] });
      // камеру не ждём: вернуться можно и с полпути
      void ctx.rig.go('home');
    }
    busy = false;
  }
  Object.assign(ui.hooks, {
    home: () => void look(),
    back: () => void (away && look()),
    key: (code: string, down: boolean) => {
      if (down && code === 'KeyH') ui.hooks.home();
      else if (down && code === 'KeyM') ui.hooks.mute();
      else if (down && code === 'KeyN') ui.hooks.book();
      else if (!away) k.live.key?.(code, down);
    },
    mute() {
      ctx.save.set('muted', !ctx.save.get('muted', false));
      applySettings(k);
    },
    book: () => book(k),
    menu: () =>
      menu(k, {
        inOrder: !!job,
        hands: 'Один палец поворачивает камеру или делает дело: качает ванночку, тянет штору, открывает рамку. Два пальца или колесо приближают. На клавиатуре дело делает пробел.',
        leave() {
          halt();
          const kept = store.job();
          job = null;
          title(kept);
        },
        wipe() {
          halt();
          void store.wipe().then(() => location.reload());
        },
      }),
  });
  let talk = 0;
  ctx.taps.add({
    id: 'perrin',
    obj: k.people.body('perrin'),
    label: 'Мадам Перрен',
    onTap() {
      const c = k.content.CHATTER;
      if (c.length) k.say(c[talk++ % c.length]);
    },
  });
  // кот дома всегда: на стуле, при клиентах на лежанке
  const nap = k.people.nap;
  let pet = 0;
  ctx.taps.add({
    id: 'nap',
    obj: nap.body,
    label: 'Кот Магний',
    onTap() {
      nap.stir();
      ctx.audio.play('purr', { pos: nap.body.getWorldPosition(new THREE.Vector3()) });
    },
    say: () => {
      const c = nap.at === 'bed' ? ['Магний уступил стул клиентам. Временно, это видно по ушам.', 'На лежанке он делает вид, что сам так решил.'] : ['Магний, мышелов. Стул для клиентов считает своим.', 'Приоткрыл один глаз. Вы не мышь, можно спать дальше.', 'Клиенты потом весь день отряхивают юбки.'];
      return c[pet++ % c.length];
    },
  });
  function title(kept: Job | null) {
    const go = (j: Job | null) => {
      ctx.audio.unlock();
      ui.start();
      void loop(j);
    };
    k.hide('plate', 'sheet', 'mount');
    studioDay(k, []);
    void ui.fade(false, 0);
    void ctx.rig.go('title', { instant: true });
    ctx.audio.music('title');
    ui.title(
      kept
        ? [nextBtn('Продолжить работу', () => go(kept)), btn('К столу заказов', () => (store.setJob(null), go(null)), 'ghost')]
        : [nextBtn(store.works().length ? 'К столу заказов' : 'Войти в ателье', () => go(null))],
      k.content.UI.lead,
    );
  }
  applySettings(k);
  title(store.job());
  // проверка и съёмка кадров зовут шаги напрямую
  (window as unknown as { __game: unknown }).__game = {
    k, store, newJob,
    get job() {
      return job;
    },
    start(j: Job, resumed = false) {
      halt();
      ui.start();
      const me = round;
      job = j;
      void run(k, j, resumed).then(() => me === round && void loop(null));
    },
    desk: () => (halt(), ui.start(), void loop(null)),
  };
  return {
    update(dt) {
      if (!away && !ui.modal) k.live.update?.(dt);
    },
  };
}
