// Спор у стены: Сол и Нелл говорят об одном и том же решении игрока, Мэй подводит черту.
import type { Flaw, Frame, Opinion, Order, Work } from '../schema';
import { DUEL, FLAW, MAE, RETRY, type Pair } from '../content/opinions';
import { facts, hash, type Deed, type Facts } from './facts';
/** Порядок важности: о чём спорить, если лист удался. */
const FIRST: Deed[] = ['lit', 'opened', 'burned', 'left', 'deep', 'bright', 'tight', 'turned', 'hard', 'gentle', 'whole', 'bare'];
const HANDS: Deed[] = ['lit', 'opened', 'burned', 'left'];
/** Изъяны, из-за которых лист стоит перепечатать. */
const HEAVY: Flaw[] = ['cropped', 'fogged', 'weak', 'streaks', 'soft', 'dark', 'pale'];
const secs = (x: number) => {
  const n = Math.max(1, Math.round(x)),
    d = n % 10,
    teen = n % 100 > 10 && n % 100 < 20;
  return `${n} ${!teen && d === 1 ? 'секунда' : !teen && d > 1 && d < 5 ? 'секунды' : 'секунд'}`;
};
export function fill(t: string, w: Work, f: Frame, x: Facts, club: boolean) {
  const main = club && x.self ? 'лицо' : 'главное',
    up = (s: string) => s[0].toUpperCase() + s.slice(1),
    v: Record<string, string> = { main, Main: up(main), dark: x.dark, Dark: up(x.dark), light: x.light, Light: up(x.light), dodge: secs(x.dodge), burn: secs(x.burn), filter: String(w.filter), n: String(w.version), title: f.title, spot: x.stray?.where ?? 'там', Spot: up(x.stray?.where ?? 'там') };
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}
export function judge(o: Order, w: Work, f: Frame): Opinion {
  const x = facts(w, f, o.id),
    club = o.id === 'club',
    seed = (hash(f.id) % 97) + w.version,
    of = <T>(list: readonly T[], k = 0): T => list[(seed + k) % list.length],
    can = (list: readonly Pair[]) => list.filter(p => (!p.only || p.only === o.id) && (!p.sky || x.light === 'наверху')),
    say = (t: string) => fill(t, w, f, x, club),
    main = x.flaws[0],
    key = main === 'halo' ? (x.stray ? (x.stray.kind === 'dark' ? 'strayDark' : 'stray') : x.halo === 'dark' ? 'haloDark' : 'halo') : main,
    // спорят о самом заметном решении, но не каждый раз об одном и том же
    top = FIRST.filter(d => x.deeds.includes(d)),
    // работу рукой обсуждают всегда первой
    deed = top[top.length > 1 && seed % 3 === 0 && !HANDS.includes(top[0]) ? 1 : 0] ?? 'whole',
    pair = of(can(key ? FLAW[key] : DUEL[deed])),
    next = top.find(d => d !== deed);
  let mae: string, retry: Opinion['retry'];
  if (main && key) {
    const c = RETRY[key](w, x);
    mae = c.mae;
    // учебный заказ: первый лист почти всегда зовёт ко второму
    retry = { step: c.step, text: say(c.text), main: w.version < 3 && (HEAVY.includes(main) || !!x.stray || (w.version === 1 && ((club && main === 'hidden') || (o.id === 'street' && main === 'blank')))) };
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
