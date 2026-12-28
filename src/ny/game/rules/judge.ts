// Спор у стены: Сол и Нелл говорят об одном и том же решении игрока, Мэй подводит черту.
import type { Flaw, Frame, Opinion, Order, Work } from '../schema';
import { DUEL, FLAW, MAE, RETRY, type Pair } from '../content/opinions';
import { facts, hash, type Deed, type Facts } from './facts';
/** Порядок важности: о чём спорить, если лист удался. */
const FIRST: Deed[] = ['lit', 'opened', 'burned', 'left', 'deep', 'bright', 'tight', 'turned', 'hard', 'gentle', 'whole', 'bare'];
/** Изъяны, из-за которых лист стоит перепечатать. */
const HEAVY: Flaw[] = ['cropped', 'fogged', 'weak', 'streaks', 'soft', 'dark', 'pale'];
export function fill(t: string, w: Work, f: Frame, x: Facts, club: boolean) {
  const main = club ? 'лицо' : 'главное',
    up = (s: string) => s[0].toUpperCase() + s.slice(1),
    v: Record<string, string> = { main, Main: up(main), dark: x.dark, Dark: up(x.dark), light: x.light, Light: up(x.light), dodge: String(Math.max(1, Math.round(x.dodge))), burn: String(Math.max(1, Math.round(x.burn))), filter: String(w.filter), n: String(w.version), title: f.title };
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}
export function judge(o: Order, w: Work, f: Frame): Opinion {
  const x = facts(w, f, o.id),
    club = o.id === 'club',
    seed = (hash(f.id) % 97) + w.version,
    of = <T>(list: readonly T[], k = 0): T => list[(seed + k) % list.length],
    can = (list: readonly Pair[]) => list.filter(p => !p.only || p.only === o.id),
    say = (t: string) => fill(t, w, f, x, club),
    main = x.flaws[0],
    // спорят о самом заметном решении, но не каждый раз об одном и том же
    top = FIRST.filter(d => x.deeds.includes(d)),
    deed = top[top.length > 1 && w.version % 3 === 0 ? 1 : 0] ?? 'whole',
    pair = of(can(main ? (main === 'halo' && x.halo === 'dark' ? FLAW.haloDark : FLAW[main]) : DUEL[deed])),
    next = top.find(d => d !== deed);
  let mae: string, retry: Opinion['retry'];
  if (main) {
    const c = RETRY[main === 'halo' && x.halo === 'dark' ? 'haloDark' : main](w, x);
    mae = c.mae;
    // учебный заказ: первый лист почти всегда зовёт ко второму
    retry = { step: c.step, text: say(c.text), main: w.version < 3 && (HEAVY.includes(main) || (w.version === 1 && ((club && main === 'hidden') || (o.id === 'street' && main === 'blank')))) };
  } else {
    mae = w.version > 1 ? of(MAE.again) : next ? of(MAE[next]) : of(MAE[deed]);
    const c = RETRY.taste[deed];
    retry = w.version === 1 ? { step: c.step, text: say(c.text), main: false } : null;
  }
  return {
    flaws: x.flaws,
    sol: { who: 'sol', text: say(pair.sol), mood: pair.moods?.[0] ?? 'calm' },
    nell: { who: 'nell', text: say(pair.nell), mood: pair.moods?.[1] ?? 'smile' },
    mae: { who: 'mae', text: say(mae), mood: main ? 'calm' : 'smile' },
    retry,
  };
}
