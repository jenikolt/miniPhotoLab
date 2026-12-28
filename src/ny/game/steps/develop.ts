// Шаг 6: проявитель, стоп, закрепитель и белый свет.
import { wait } from '../../../core/anim';
import { rocking } from '../../../game/rocking';
import { btn, nextBtn } from '../../../ui/dom';
import { rhythm } from '../../../ui/widgets';
import { spots, type Kit, type Result } from '../kit';
import type { Job } from '../store';
/** Секунд игры до полной проявки и до готового закрепления. */
const DEV = 15, FIX = 9;
const beat = (even: number, on: boolean) => (!on ? 'Покачайте' : even > 0.6 ? 'Хорошо, ровно' : even > 0.3 ? 'Чуть живее' : 'Покачивайте');
const PAUSE = 'Пауза. Коснитесь ванночки, чтобы продолжить';
export async function develop(k: Kit, job: Job): Promise<Result> {
  const t = k.token,
    { audio } = k.ctx,
    { photo, dev } = k,
    at = spots(k.frame(job)),
    acts = k.content.STEP.develop.act;
  photo.set({ dev: 0, uneven: 0, flash: 0, fix: 0 });
  await k.room('dev', async () => {
    k.place('lab');
    k.hide('contact', 'strip');
    Object.assign(job, { dev: 0, uneven: 0, flash: 0, fix: 0 });
    await k.load(job);
    if (job.map) photo.import(job.map);
    dev.tray('dev').liquid(0xb9a97a, 0.12);
    dev.tray('stop').liquid(0xd9cf9a, 0.05);
    dev.tray('fix').liquid(0xc4d6d4, 0.08);
    await k.put('sheet', 'dev', { instant: true, high: 0.12 });
  });
  if (!k.alive(t)) return 'left';
  await k.put('sheet', 'dev', { sec: 0.6, up: 0 });
  audio.play('sheetIn');
  photo.wet.sheet = 1;
  audio.music('develop');
  let d = 0,
    uneven = 0,
    f = 0,
    now = photo.stats(at)!,
    slow = 0;
  const ring = rhythm(),
    rock = rocking(k, 'dev');
  await new Promise<void>(ok => {
    const go = nextBtn(acts[0], () => ok());
    go.disabled = true;
    k.use({
      gesture: rock.gesture,
      key: rock.key,
      update(dt) {
        rock.update(dt);
        if (rock.started && !rock.paused) {
          const s = dt / DEV;
          d = Math.min(2.6, d + s);
          uneven = Math.max(0, Math.min(1, uneven + s * (0.55 - rock.even) * 1.7));
          photo.set({ dev: d, uneven });
          audio.progress(Math.min(1, d));
        }
        go.disabled = d < 0.12;
        go.className = d >= 0.9 ? 'main' : 'ghost';
        ring.set(rock.phase, rock.even, beat(rock.even, rock.even > 0.12));
        if ((slow += dt) > 0.2) {
          slow = 0;
          now = photo.stats(at)!;
          k.ui.line(rock.paused ? PAUSE : rock.started ? k.rules.coach({ step: 'develop', phase: 'dev', t: d, even: rock.even, now }) : k.content.STEP.develop.line);
        }
        k.ui.hint(!rock.started ? { at: k.at(dev.slot('dev'), 0, 0.02, 0.05), kind: 'swing' } : null);
      },
    });
    k.panel('develop', { body: [ring], foot: [go] }, job);
    k.why('develop');
  });
  rock.stop();
  if (!k.alive(t)) return 'left';
  k.use({});
  // стоп-ванна: всё решено, проявка кончилась
  k.panel('develop', { line: k.rules.coach({ step: 'develop', phase: 'stop', t: d, even: 1, now }) }, job);
  void k.go('stop');
  audio.play('sheetOut');
  await k.put('sheet', 'stop', { sec: 1, tongs: true });
  audio.play('sheetIn');
  await wait(1.3);
  if (!k.alive(t)) return 'left';
  void k.go('fix');
  audio.play('sheetOut');
  await k.put('sheet', 'fix', { sec: 1, tongs: true });
  audio.play('sheetIn');
  audio.music('work');
  if (!k.alive(t)) return 'left';
  // закрепитель: шнур под рукой, но рано — снимок затянет серым
  const bath = rocking(k, 'fix'),
    turn = rhythm();
  let flash = 0;
  await new Promise<void>(ok => {
    const go = nextBtn(acts[2], () => {
      if (f < 1) {
        flash = Math.min(1, (1 - f) * 0.9);
      }
      ok();
    });
    k.use({
      gesture: bath.gesture,
      key: bath.key,
      update(dt) {
        bath.update(dt);
        f = Math.min(1, f + (dt / FIX) * (0.45 + 0.75 * bath.even));
        photo.set({ fix: f });
        go.className = f >= 1 ? 'main' : 'ghost';
        // новичку кнопка доступна, но зовёт только когда можно
        f >= 1 ? (go.dataset.next = '') : delete go.dataset.next;
        turn.set(bath.phase, bath.even, f >= 1 ? 'Готово' : beat(bath.even, bath.even > 0.12));
        k.ui.line(bath.paused ? PAUSE : k.rules.coach({ step: 'develop', phase: 'fix', t: f, even: bath.even, now }));
        k.ui.hint(f < 0.06 ? { at: k.at(dev.slot('fix'), 0, 0.02, 0.05), kind: 'swing' } : null);
      },
    });
    k.panel('develop', { title: acts[1], body: [turn], foot: [go], card: () => k.card('fixer') }, job);
  });
  bath.stop();
  if (!k.alive(t)) return 'left';
  k.use({});
  k.ui.panel(null);
  await k.white(true);
  // засветка ползёт на глазах
  if (flash > 0.02)
    for (let i = 1; i <= 12; i++) {
      photo.set({ flash: (flash * i) / 12 });
      await wait(0.08);
    }
  void k.go('wash');
  audio.play('sheetOut');
  await k.put('sheet', 'wash', { sec: 1, tongs: true });
  audio.play('sheetIn');
  await wait(0.8);
  void k.go('board');
  audio.play('sheetOut');
  await k.put('sheet', 'board', { sec: 1.2, up: 0.02 });
  audio.play('drip');
  if (!k.alive(t)) return 'left';
  Object.assign(job, { dev: d, uneven, flash, fix: f });
  now = photo.stats(at)!;
  return new Promise<Result>(ok => {
    k.use({});
    k.panel('develop', {
      title: 'При белом свете',
      line: k.rules.coach({ step: 'develop', phase: 'light', t: d, even: 1, now }),
      foot: [btn('Напечатать заново', () => (void k.white(false), ok('hand')), 'ghost'), nextBtn(acts[3], () => ok('next'))],
    }, job);
  });
}
