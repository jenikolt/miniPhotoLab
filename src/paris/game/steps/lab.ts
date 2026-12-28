// Шаги 4, 5 и 7 в тёмной комнате: проявка, закрепление, золотой тон.
import { wait } from '../../../core/anim';
import { btn, el, nextBtn } from '../../../ui/dom';
import { rhythm, swatches } from '../../../ui/widgets';
import { rocking, type Kit, type Result } from '../kit';
import { developed } from '../rules/coach';
import type { Job } from '../store';
/** Секунд игры до нормальной проявки. */
const DEV = 18;
const beat = (even: number, on: boolean) => (!on ? 'Покачайте' : even > 0.6 ? 'Хорошо, ровно' : even > 0.3 ? 'Чуть живее' : 'Покачивайте');
export async function develop(k: Kit, job: Job): Promise<Result> {
  const { env, audio } = k.ctx,
    { photo } = k,
    t = k.token;
  photo.set({ dev: 0, uneven: 0, fix: 0 });
  await k.room('lab', () => {
    k.loops('lab');
    env.ruby = env.rubyTo = 1;
    env.eye = 0.4;
    k.dev.shutter(false);
    void k.put('plate', 'dev', { instant: true, high: 0.16 });
    k.dev.tray('dev').liquid(0xb58a4a, 0.1);
    photo.wet.plate = 0;
  });
  await k.go('dev');
  if (!k.alive(t)) return 'left';
  audio.play('plateIn');
  await k.put('plate', 'dev', { sec: 0.7, up: 0 });
  photo.wet.plate = 1;
  audio.music('develop');
  const rock = rocking(k, 'dev'),
    ring = rhythm();
  let peek = false,
    moving = false,
    dev = 0,
    uneven = 0,
    even = 0.5;
  const r = await new Promise<Result>(ok => {
    const look = btn('Поднять к фонарю', () => void lamp(!peek), 'ghost'),
      go = nextBtn(k.content.STEP.develop.act[0], () => ok('next'));
    go.disabled = look.disabled = true;
    async function lamp(on: boolean) {
      if (moving) return;
      moving = true;
      look.disabled = go.disabled = true;
      rock.stop();
      audio.play(on ? 'plateOut' : 'plateIn');
      if (on) {
        void k.go('lampView');
        await k.put('plate', 'lamp', { sec: 1 });
        photo.glow(1);
      } else {
        photo.glow(0);
        void k.go('dev');
        await k.put('plate', 'dev', { sec: 0.9 });
      }
      peek = on;
      moving = false;
      look.textContent = on ? 'Опустить обратно' : 'Поднять к фонарю';
      look.disabled = go.disabled = false;
      k.ctx.gesture = on ? null : rock.gesture;
    }
    k.use({
      gesture: rock.gesture,
      key: rock.key,
      update(dt) {
        if (!peek && !moving) rock.update(dt);
        const run = rock.started && !rock.paused;
        if (run) {
          // у фонаря раствор на пластине почти не работает
          const d = (dt / DEV) * (peek || moving ? 0.25 : 1);
          dev = Math.min(2.6, dev + d);
          if (!peek && !moving) {
            uneven = Math.max(0, Math.min(1, uneven + d * (0.55 - rock.even) * 1.7));
            even += (rock.even - even) * Math.min(1, dt);
          }
          photo.set({ dev, uneven });
          audio.progress(Math.min(1, dev));
        }
        if (dev > 0.12 && look.disabled && !moving && !peek) look.disabled = go.disabled = false;
        ring.hidden = peek;
        ring.set(rock.phase, rock.even, beat(rock.even, rock.even > 0.12));
        const s = photo.stats();
        // пока рано, вынуть можно, но кнопка не зовёт
        go.className = developed(dev, s.nFace) ? 'main' : 'ghost';
        k.ui.line(rock.paused ? 'Пауза. Коснитесь ванночки, чтобы продолжить' : rock.started ? k.rules.coach({ step: 'develop', t: dev, even: rock.even, face: s.nFace, lo: s.nLo, peek }) : k.content.STEP.develop.line);
        k.ui.hint(!rock.started ? { at: k.at(k.dev.slot('dev'), 0, 0, 0.05), kind: 'swing' } : null);
      },
    });
    k.panel('develop', { body: [ring], foot: [look, go] }, job);
    k.why('develop');
  });
  rock.stop();
  photo.glow(0);
  return r;
}
export async function fix(k: Kit, job: Job): Promise<Result> {
  const { env, audio } = k.ctx,
    { photo } = k,
    t = k.token,
    quick = k.store.learned().has('fix') ? 1.7 : 1;
  photo.set({ fix: 0 });
  if (!photo.plate.visible || photo.plate.parent === k.ctx.live)
    await k.room('water', () => {
      k.loops('lab');
      env.ruby = env.rubyTo = 1;
      void k.put('plate', 'dev', { instant: true });
    });
  k.ui.panel(null);
  void k.go('water');
  audio.play('plateOut');
  await k.put('plate', 'water', { sec: 1 });
  audio.play('plateIn');
  await wait(0.9);
  void k.go('fix');
  await k.put('plate', 'fix', { sec: 1 });
  audio.play('plateIn');
  if (!k.alive(t)) return 'left';
  const rock = rocking(k, 'fix'),
    ring = rhythm();
  let f = 0;
  // 1. муть уходит
  const r = await new Promise<Result>(ok => {
    const go = nextBtn(k.content.STEP.fix.act[0], () => ok('next'));
    go.disabled = true;
    k.use({
      gesture: rock.gesture,
      key: rock.key,
      update(dt) {
        rock.update(dt);
        f = Math.min(1, f + (dt / 15) * (1 + rock.even) * quick);
        photo.set({ fix: f });
        k.dev.tray('fix').liquid(0xc4d6d4, 0.1 + 0.35 * f);
        ring.set(rock.phase, rock.even, f >= 1 ? 'Муть сошла' : beat(rock.even, rock.even > 0.12));
        k.ui.line(k.rules.coach({ step: 'fix', t: f }));
        if (f >= 1) go.disabled = false;
        k.ui.hint(f < 0.05 ? { at: k.at(k.dev.slot('fix'), 0, 0, 0.05), kind: 'swing' } : null);
      },
    });
    k.panel('fix', { body: [ring], foot: [go] }, job);
    k.why('fix');
  });
  if (r !== 'next') return r;
  rock.stop();
  k.use({});
  // 2. свет и суждение о негативе
  k.ui.panel(null);
  env.rubyTo = 0;
  k.dev.shutter(true);
  audio.play('shutterBox');
  void k.go('lampView');
  audio.play('plateOut');
  await k.put('plate', 'lamp', { sec: 1.2 });
  for (let i = 0; i < 10; i++) {
    photo.glow((i + 1) / 10);
    await wait(0.06);
  }
  if (!k.alive(t)) return 'left';
  audio.music('work');
  const n = k.rules.negative(photo.stats(job.shot?.blur, job.shot?.soft), job.shot, photo.process);
  job.place = n.place;
  const out = await new Promise<Result>(ok => {
    k.panel('fix', {
      title: 'Негатив',
      line: n.text,
      card: () => k.card('negative'),
      body: [el('p', '', 'Тёмное здесь станет светлым на бумаге, прозрачное потемнеет.')],
      foot: [(n.reshoot ? nextBtn : (t: string, f: () => void) => btn(t, f, 'ghost'))('Переснять', () => ok('reshoot')), n.reshoot ? btn('Всё равно печатать', () => ok('next'), 'ghost') : nextBtn('Печатать', () => ok('next'))],
    }, job);
    k.say(n.text, Math.max(5, n.text.length * 0.08));
  });
  photo.glow(0);
  return out;
}
export async function tone(k: Kit, job: Job): Promise<Result> {
  const { env, audio } = k.ctx,
    { photo } = k,
    t = k.token;
  photo.set({ tone: 0, pfix: 0 });
  await k.room('water', () => {
    k.loops('lab');
    env.ruby = env.rubyTo = 0;
    k.dev.shutter(true);
    k.hide('plate');
    k.dev.tray('water').liquid(0xc4d6d4, 0);
    k.dev.tray('fix').liquid(0xc4d6d4, 0);
    k.dev.tray('gold').liquid(0xe9dfb4, 0.02);
    void k.put('sheet', 'water', { instant: true, high: 0.14 });
  });
  if (!k.alive(t)) return 'left';
  audio.play('paper');
  await k.put('sheet', 'water', { sec: 0.7, up: 0 });
  photo.wet.sheet = 1;
  const tones = swatches(['#b5694a', '#8f5a45', '#6f4f47', '#5f4a55', '#56596a'], ['рыжий', 'бурый', 'шоколад', 'слива', 'сизый']);
  const phase = (tray: 'water' | 'gold' | 'fix', name: 'wash' | 'gold' | 'fix', act: string, tick: (dt: number, even: number) => { t: number; can: boolean; auto?: boolean }) =>
    new Promise<void>(ok => {
      const rock = rocking(k, tray),
        ring = rhythm(),
        go = nextBtn(act, () => {
          rock.stop();
          ok();
        });
      go.disabled = true;
      let any = 0;
      k.use({
        gesture: rock.gesture,
        key: rock.key,
        update(dt) {
          any += dt;
          rock.update(dt);
          const s = rock.paused ? { t: 0, can: !go.disabled } : tick(dt, rock.even);
          go.disabled = !s.can;
          ring.set(rock.phase, rock.even, beat(rock.even, rock.even > 0.12));
          k.ui.line(rock.paused ? 'Пауза. Коснитесь ванночки, чтобы продолжить' : k.rules.coach({ step: 'tone', phase: name, t: s.t }));
          k.ui.hint(!rock.started && any < 6 ? { at: k.at(k.dev.slot(tray), 0, 0, 0.05), kind: 'swing' } : null);
        },
      });
      k.panel('tone', { body: [ring, name === 'gold' && tones], foot: [go] }, job);
      if (name === 'wash') k.why('tone');
    });
  const acts = k.content.STEP.tone.act,
    quick = k.store.learned().has('tone') ? 1.7 : 1;
  let w = 0;
  await phase('water', 'wash', acts[0], (dt, e) => {
    w = Math.min(1, w + (dt / 8) * (1 + e) * quick);
    // лишнее серебро уходит в воду молочной мутью
    k.dev.tray('water').liquid(0xe6e8e0, Math.sin(w * Math.PI) * 0.6);
    return { t: w, can: w >= 1 };
  });
  if (!k.alive(t)) return 'left';
  k.ui.panel(null);
  void k.go('gold');
  audio.play('plateOut');
  await k.put('sheet', 'gold', { sec: 1.1 });
  let g = 0;
  await phase('gold', 'gold', acts[1], (dt, e) => {
    g = Math.min(1.5, g + (dt / 15) * (0.75 + 0.35 * e));
    photo.set({ tone: g });
    tones.near(g < 0.2 ? 0 : g < 0.4 ? 1 : g < 0.75 ? 2 : g < 1.2 ? 3 : 4);
    return { t: g, can: true };
  });
  if (!k.alive(t)) return 'left';
  k.ui.panel(null);
  void k.go('fix');
  audio.play('plateOut');
  await k.put('sheet', 'fix', { sec: 1.1 });
  let f = 0;
  await phase('fix', 'fix', acts[2], (dt, e) => {
    f = Math.min(1, f + (dt / 9) * (1 + e) * quick);
    photo.set({ pfix: f });
    return { t: f, can: f >= 1 };
  });
  return k.alive(t) ? 'next' : 'left';
}
