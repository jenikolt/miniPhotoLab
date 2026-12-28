// Записи → assets/audio/<город>/*.mp3 и src/<город>/audio/takes.json. Исходники (сотни мегабайт) в репозиторий не входят:
// недостающее скачивается по адресам из credits.json (у Нью-Йорка credits-ny.json) в qa/tmp/sound-src.
// node tools/audio/make.mjs [--city=ny] [--only=hands,life]
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean, db, fades, ff, filt, loud, peak, read, seam, speed, tame, trim, tune } from './dsp.mjs';
const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3),
  CITY = arg('city') ?? 'paris',
  /** Париж был первым: его списки без приставки. */
  TAIL = CITY === 'paris' ? '' : '-' + CITY,
  { NOTE_LV, PACKS } = await import(`./cuts${TAIL}.mjs`);
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  ROOT = path.join(HERE, '../..'),
  SRC = path.join(ROOT, 'qa/tmp/sound-src'),
  OUT = path.join(ROOT, 'assets/audio', CITY),
  LIST = path.join(ROOT, 'src', CITY, 'audio/takes.json'),
  only = arg('only')?.split(','),
  credits = JSON.parse(readFileSync(path.join(HERE, `credits${TAIL}.json`), 'utf8')).files;
/** Метка в начале набора: по ней игра находит настоящий сдвиг, сколько бы тишины ни добавили кодек и браузер. */
const MARK = 0.1,
  LEAD = 0.25,
  /** Тишина между дублями и запас петли по обе стороны, с. */
  REST = 0.06,
  WRAP = 0.06;
const cache = new Map();
async function source(id, sr) {
  const key = `${id} ${sr}`;
  if (cache.has(key)) return cache.get(key);
  const c = credits[id];
  if (!c) throw new Error(`${id}: нет строки в credits.json — без лицензии не берём`);
  const f = path.join(SRC, c.path);
  if (!existsSync(f)) {
    const r = await fetch(c.file, { headers: { 'user-agent': 'asset-fetch/1.0' } });
    if (!r.ok) throw new Error(`${id}: ${r.status} ${c.file}`);
    mkdirSync(path.dirname(f), { recursive: true });
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  const d = read(f, sr);
  cache.set(key, d);
  return d;
}
const tone = (d, sr, o) => {
  if (o.hp) d = filt(filt(d, sr, 'hp', o.hp), sr, 'hp', o.hp);
  if (o.lp) d = filt(d, sr, 'lp', o.lp);
  return d;
};
/** Клип с запасом по краям, чтобы фильтры и чистка успели устояться. */
async function clip([id, from, to, o = {}], sr) {
  const all = await source(id, sr),
    pad = Math.min(from, 0.1);
  if (to * sr > all.length + sr * 0.05) throw new Error(`${id}: конец ${to} за краем записи ${all.length / sr}`);
  let d = tone(all.subarray(Math.round((from - pad) * sr), Math.round((to + 0.05) * sr)), sr, o);
  if (o.nr) d = clean(d, o.nr, tone(all, sr, o));
  d = d.subarray(Math.round(pad * sr), Math.round((pad + to - from) * sr));
  if (o.t !== 0) d = trim(d, sr, o.th);
  return fades(speed(d, o.k ?? 1), sr, o.a ?? 0.0015, o.r ?? 0.1);
}
async function take(t, sr) {
  const list = Array.isArray(t[0]) ? t : [t],
    parts = [];
  for (const c of list) {
    const d = await clip(c, sr),
      o = c[3] ?? {},
      // слои сначала выравниваем по громкости, потом сводим
      g = list.length > 1 ? db(-30 - loud(d, sr) + (o.g ?? 0)) : 1;
    parts.push({ d, g, at: Math.round((o.at ?? 0) * sr) });
  }
  const o = new Float32Array(Math.max(...parts.map(p => p.at + p.d.length)));
  for (const { d, g, at } of parts) for (let i = 0; i < d.length; i++) o[at + i] += d[i] * g;
  return o;
}
async function bed(b, sr) {
  const n = Math.round(b.sec * sr),
    o = new Float32Array(n);
  if (b.ticks) {
    const [id, step, at, f] = b.ticks;
    for (let i = 0; i < at.length; i++) {
      const d = await clip([id, at[i] - 0.03, at[i] + 0.25, f], sr),
        // «тик» и «так»: через один чуть тише и ниже
        q = i % 2 ? speed(d, 0.955) : d;
      for (let j = 0; j < q.length; j++) o[(Math.round((i * step + 0.05) * sr) + j) % n] += q[j] * (i % 2 ? 0.8 : 1);
    }
    return o;
  }
  for (const [id, from, f] of b.mix) {
    const all = await source(id, sr),
      a = Math.round(from * sr),
      pre = Math.min(a, sr / 2),
      len = Math.round(((f.sec ?? b.sec) + b.x) * sr);
    if (a + len > all.length) throw new Error(`${id}: на петлю не хватает ${((a + len - all.length) / sr).toFixed(2)} с`);
    let d = seam(tone(all.subarray(a - pre, a + len), sr, f).subarray(pre), sr, b.x);
    if (d.length !== n) {
      // короткий слой повторяем и сшиваем ещё раз уже по длине петли
      const long = new Float32Array(n + Math.round(b.x * sr));
      for (let i = 0; i < long.length; i++) long[i] = d[i % d.length];
      d = seam(long, sr, b.x);
    }
    const g = db(-30 - loud(d, sr, true) + (f.g ?? 0));
    for (let i = 0; i < n; i++) o[i] += d[i] * g;
  }
  // одинокий громкий щелчок в бесконечной петле запоминается: не выше шести средних
  return tame(o, sr, Math.sqrt(o.reduce((s, x) => s + x * x, 0) / n) * 6);
}
async function pack(p) {
  const sr = p.rate,
    out = [new Float32Array(Math.round(LEAD * sr))],
    list = {},
    want = [];
  let at = out[0].length;
  for (let i = 0; i < 0.012 * sr; i++)
    out[0][Math.round(MARK * sr) + i] = 0.8 * Math.cos((2 * Math.PI * 1500 * i) / sr) * Math.exp(-i / (0.004 * sr));
  const put = (name, d, lv, whole) => {
    // в файл — почти полным размахом, задуманную громкость вернёт множитель
    const g = 0.7 / peak(d),
      gain = db(lv - loud(d, sr, whole)) / g,
      w = whole ? Math.round(WRAP * sr) : 0,
      o = new Float32Array(d.length + 2 * w + Math.round(REST * sr));
    if (gain * 0.7 > 0.9) console.warn(`${name}: пик ${(gain * 0.7).toFixed(2)}`);
    for (let i = 0; i < d.length + 2 * w; i++) o[i] = d[(i - w + d.length) % d.length] * g;
    (list[name] ??= []).push([+((at + w) / sr - MARK).toFixed(5), +(d.length / sr).toFixed(5), +gain.toPrecision(4)]);
    want.push({ t: list[name].at(-1), lv, whole });
    out.push(o);
    at += o.length;
  };
  for (const [n, s] of Object.entries(p.shots ?? {}))
    for (const t of s.takes) {
      let d = await take(t, sr);
      // острый удар при заданной громкости выше предела: чуть придавить
      for (let i = 0; i < 12 && peak(d) * db(s.lv - loud(d, sr)) > 0.62; i++) d = tame(d, sr, peak(d) * 0.85);
      put(n, d, s.lv, false);
    }
  for (const [n, b] of Object.entries(p.beds ?? {})) put(n, await bed(b, sr), b.lv, true);
  for (const [inst, notes] of Object.entries(p.notes ?? {}))
    for (const { n, f, sec, o } of notes) {
      const all = trim(await source(f, sr), sr, o.th ?? -30),
        { cents } = tune(all, sr, 440 * 2 ** ((n - 69) / 12)),
        d = speed(all.subarray(0, Math.round((sec + 0.1) * sr)), 2 ** (-cents / 1200)).subarray(0, Math.round(sec * sr));
      put(`i-${inst}-${n}`, fades(d, sr, o.a ?? 0.001, o.r), NOTE_LV, false);
    }
  const all = new Float32Array(at + Math.round(0.1 * sr));
  let i = 0;
  for (const o of out) {
    all.set(o, i);
    i += o.length;
  }
  const f = path.join(OUT, p.name + '.mp3'),
    raw = ['-f', 'f32le', '-ar', String(sr), '-ac', '1', '-i', 'pipe:0'],
    mp3 = [
      '-c:a',
      'libmp3lame',
      '-b:a',
      p.kbps + 'k',
      '-compression_level',
      '0',
      '-map_metadata',
      '-1',
      '-id3v2_version',
      '0',
      '-f',
      'mp3',
    ];
  writeFileSync(f, ff([...raw, ...mp3, 'pipe:1'], Buffer.from(all.buffer)));
  // сжатие съедает часть самых резких и высоких звуков: громкость сверяем уже по готовому файлу
  const got = read(f, sr),
    from = got.findIndex(x => Math.abs(x) > 0.3);
  for (const { t, lv, whole } of want) {
    const a = from + Math.round(t[0] * sr);
    t[2] = +(db(lv - loud(got.subarray(a, a + Math.round(t[1] * sr)), sr, whole)) || t[2]).toPrecision(4);
  }
  const sec = Object.values(list)
    .flat()
    .reduce((s, t) => s + t[1], 0);
  console.log(
    `${p.name}: ${sec.toFixed(1)} с, ${(statSync(f).size / 1024).toFixed(0)} КБ, в памяти ${((sec * sr * 4) / 1048576).toFixed(1)} МБ`,
  );
  return { rate: sr, takes: list };
}
mkdirSync(OUT, { recursive: true });
const was = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {},
  next = {};
for (const p of PACKS) next[p.name] = !only || only.includes(p.name) || !was[p.name] ? await pack(p) : was[p.name];
writeFileSync(LIST, JSON.stringify(next).replace(/"([\w-]+)":(\[\[|\{"rate)/g, '\n"$1":$2') + '\n');
