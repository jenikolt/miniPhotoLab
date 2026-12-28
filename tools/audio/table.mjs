// Таблица записей: Париж — в docs/ASSETS.md из credits.json, Нью-Йорк — в конце docs/AUDIO.md из credits-ny.json. node tools/audio/table.mjs [--city=ny]
import { readFileSync, writeFileSync } from 'node:fs';
const NY = process.argv.includes('--city=ny'),
  TAIL = NY ? '-ny' : '',
  DIR = NY ? 'ny' : 'paris',
  HEAD = NY ? '# Записи Нью-Йорка' : '# Записи звука',
  DAY = NY ? '28.12.2026' : '27.12.2026',
  LIBS = NY
    ? 'Библиотеки Versilian Studios: VCSL (пианино Knight, вибрафон) и VSCO 2 Community Edition (труба под сурдиной). Библиотеки Karoryfer Samples: Meatbass (щипок контрабаса) и Swirly Drums (щётки).'
    : 'Библиотеки Versilian Studios: VCSL (пианино Knight, глокеншпиль) и VSCO 2 Community Edition (струнные, контрабас).';
const c = JSON.parse(readFileSync(`tools/audio/credits${TAIL}.json`)).files;
const D = { cut: 'фрагмент', eq: 'срезы', nr: 'чистка шума', pitch: 'скорость', loop: 'петля', tune: 'подстройка' };
const g = new Map();
for (const [id, x] of Object.entries(c)) {
  const src = /bigsoundbank/.test(x.url) ? 0 : /freesound/.test(x.url) ? 1 : 2;
  const k = src < 2 ? id : x.url + x.use;
  const e = g.get(k) ?? { ...x, src, n: 0, t: [] };
  e.n++;
  e.t.push(x.title.split(' / ').at(-1));
  g.set(k, e);
}
const esc = s => s.replace(/\|/g, '/').trim();
const rows = s =>
  [...g.values()]
    .filter(x => x.src === s)
    .sort((a, b) => a.use.localeCompare(b.use))
    .map(
      x =>
        `| ${x.use} | [${esc(s === 2 ? `${x.url.split('/').at(-1)}: ${x.title.split(' / ')[0]}, ${x.n} нот` : x.title)}](${x.url}) | ${esc(x.author)} | ${x.did.map(d => D[d]).join(', ')} |`,
    )
    .join('\n');
const H = '| Звук игры | Запись | Автор | Обработка |\n|---|---|---|---|\n';
const T = `${HEAD}

Все записи — общественное достояние, **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/): указывать автора не обязательно, но мы указываем. Лицензия проверена ${DAY} на странице каждой записи BigSoundBank и в карточке каждого клипа FSD50K; у библиотек инструментов — по файлу лицензии в репозитории. Записей под CC BY в игре нет.

В репозитории лежат только готовые наборы \`assets/audio/${DIR}/*.mp3\`. Какой отрезок какого файла взят, записано в \`tools/audio/cuts${TAIL}.mjs\`, прямые ссылки на исходники — в \`tools/audio/credits${TAIL}.json\`; \`node tools/audio/make.mjs${NY ? ' --city=ny' : ''}\` скачает недостающее и соберёт наборы заново. У всех записей сделаны моно, обрезка, края и громкость; прочая обработка — в таблице.

## BigSoundBank (LaSonothèque)

${H}${rows(0)}

## Freesound, через набор FSD50K

Клипы взяты из открытого набора [FSD50K](https://zenodo.org/record/4060432) (E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra), у каждого клипа своя лицензия; отобраны только CC0.

${H}${rows(1)}

## Инструменты

${LIBS}

${H}${rows(2)}
`;
const f = NY ? 'docs/AUDIO.md' : 'docs/ASSETS.md';
let s = readFileSync(f, 'utf8');
const i = s.indexOf('\n' + HEAD);
if (i > 0) s = s.slice(0, i);
writeFileSync(f, s.trimEnd() + '\n\n' + T);
console.log(g.size);
