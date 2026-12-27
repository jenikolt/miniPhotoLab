// Правила ателье: выдержка, беспокойство моделей, подсказки, суждение о пластине и отпечатке. Чистые функции.
import { HARD } from '../../photo/model';
import type { Order, Process, Rules, Shot, Stats, Verdict, Work } from '../schema';
import { CAUSES, NEGATIVE } from '../content/causes';
import { clientLine, PRAISE } from '../content/clients';
import { caption } from '../content/captions';
import { plateFlaws, printFlaws, type Found } from './causes';
import { coach } from './coach';
import { contrast, whites } from './contrast';
import { fidget, hash } from './fidget';
/** Замерено экспонометром игры по лицу Клеманс (meter() при 25 положениях штор): освещённость складывается из остатка, крыши и бока. */
const need = (roof: number, side: number) => 1 / (0.0389 + 0.2015 * roof + 0.1446 * side);
/** Число из текста: у каждой работы свои слова, но одни и те же при повторном открытии. */
export const seedOf = (t: string) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
const pick = <T>(list: readonly T[], seed: number) => list[Math.floor(hash(seed, list.length) * list.length)];
function negative(s: Stats, shot: Shot | null, p: Process): ReturnType<Rules['negative']> {
  const found = plateFlaws({ s, p, shot, place: 'sun', order: null }).sort((a, b) => b.sev - a.sev),
    sun = contrast(s, { ...p, hard: HARD.sun }, shot),
    shade = contrast(s, { ...p, hard: HARD.shade }, shot),
    // мерим, где ближе к середине; при равенстве солнце: быстрее
    place = Math.abs(shade - 1.02) + 0.06 < Math.abs(sun - 1.02) && whites(s, { ...p, hard: HARD.shade }) < 0.92 ? 'shade' : 'sun',
    main = found[0],
    worst = main?.sev >= 1 ? main : null,
    reshoot = found.some(f => f.sev >= 1.6 && f.flaw !== 'fogged' && f.flaw !== 'burntLights') || (!!shot && s.nFace < 0.3),
    t = worst ? NEGATIVE.flaw[worst.cause] : !!shot && s.nFace < 0.3 ? NEGATIVE.thin : sun < 0.9 ? NEGATIVE.weak : sun > 1.16 ? NEGATIVE.strong : NEGATIVE.good;
  return { text: `${t ?? NEGATIVE.good} ${reshoot ? NEGATIVE.again : worst && worst.step !== 'fix' ? NEGATIVE.choice : NEGATIVE[place]}`, flaws: found.map(f => f.flaw), place, reshoot };
}
const gradeOf = (f: Found[]): Verdict['grade'] => {
  const top = f[0]?.sev ?? 0,
    sum = f.reduce((s, x) => s + (x.sev >= 1 ? x.sev : 0), 0);
  return top >= 2 || sum >= 3.2 ? 'poor' : top >= 1 ? 'fair' : f.length ? 'good' : 'fine';
};
function judge(o: Order, w: Work): Verdict {
  const found = printFlaws({ s: w.stats, p: w.process, shot: w.shot, place: w.place, order: o.id }, true),
    grade = gradeOf(found),
    main = found[0],
    seed = seedOf(w.id) + w.attempt * 101;
  const c = main && CAUSES[main.cause];
  return {
    grade,
    flaws: found.map(f => f.flaw),
    master: c ? (main.sev < 1 ? c.mild : c.master) : pick(PRAISE, seed),
    client: clientLine(o, w, grade, main?.flaw ?? null, seed),
    retry: c ? { step: main.step, text: c.retry } : null,
  };
}
export const rules: Rules = { need, fidget, coach, negative, judge, caption };
