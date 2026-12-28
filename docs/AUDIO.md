# Звук

Звук собран из живых записей и сэмплированных инструментов, все под CC0 (Париж — список в `ASSETS.md`, Нью-Йорк — в конце этого файла). Общий тракт — `src/audio`, у каждого города свой набор в `src/<город>/audio`, наружу `ctx.audio` (`AudioApi` в `src/core/types.ts`). Сам модуль на события игры не откликается: кто что запускает, сказано в договоре, раздел 8.

## Как пользоваться

```ts
ctx.audio.play('latch', { pos: frame });     // pos — мировая точка: панорама, даль; без pos по центру
ctx.audio.loop('liquid', speed);             // каждый кадр, 0..1; скачки сглажены
ctx.audio.voice('emile', 'А птичка?', 'smile');
ctx.audio.music('develop');                  // начинает с тишины: progress сброшен в 0
ctx.audio.progress(k);                       // звать после music('develop'), можно назад
```

- Наборы `assets/audio/<город>/*.mp3` грузятся после первого кадра, по одному: `first` (меню, бумага), `beds` (петли), `music`, `hands`, `people`, `life`. Пока набора нет или он не раскодировался, его звуки молчат.
- До первого касания и при `?qa` всё молчит без ошибок. Петли и музыка, включённые раньше, начнутся после касания.
- Скрытая вкладка и `mute` останавливают `AudioContext`. Выбор «без звука» хранит ведущий (`muted` в сохранении).
- `sparkle` подряд (пауза меньше 4 с) поднимается по пентатонике.

# Париж

## Места

Фон следует за позой камеры (`places.ts`): ателье, тёмная комната, балкон; в общем виде все три понемногу. `loop('studio' | 'lab' | 'balcony' | 'stove', k)` лишь умножает его: `0` выключает, без вызова играет в полную силу. Нет ателье — нет и печки.

Фон меняется от `env`: шторы открывают улицу, `ruby` прибавляет фонарь, облако прибавляет ветер, под накидкой (`cloth`) всё глохнет.

Поверх петель редкие гости (`life.ts`): капля, фитиль, голуби, воробьи, фиакр, колокол. Промежутки случайные.

## Тёмная комната

- **Раствор.** Ровное журчание без своего ритма (четыре отрезка плеска, сведённых вместе) плюс накаты о борт. Их рождает `hand.ts`: рука проскочила середину и тормозит, волна бьёт в борт, левый и правый по очереди. Чем резче, тем громче и светлее. Если скорость больше 0,6 с держится выше 0,9, летят брызги: слишком сильно.
- **`develop`.** Тема складывается по порогам `progress`: 0 — четыре ноты на 40 секунд; до .5 — остальные ноты мелодии; .28 — бас; .4 — перебор; .5 — струнные; .7 — скрипки ведут мелодию; .84 — колокольчики. Порог сверяется за полсекунды до ноты, поэтому музыка отвечает сразу. Срез открывается с 1,5 до 9 кГц.

## Съёмка

`cap` приглушает фон и музыку, каждый `tick` продлевает тишину, `capOn` возвращает. Забытая крышка отпускает через 3 секунды. Настенные часы бьют 75 раз в минуту, чтобы не путать со счётом.

## Музыка

Одна тема, соль мажор, 3/4 (`tunes.ts`): `title` — неторопливое пианино; `work` — сосед за стеной, 8 тактов и 20–40 с тишины; `develop` — тема проступает; `finale` — вальс.

Ноты настоящие: пианино Knight (`piano` — обычный удар, `felt` — тихий), струнная группа, щипок контрабаса, колокольчики вместо челесты. Между записанными нотами сдвиг не больше 3,5 полутона. Теми же нотами сыграны сигналы `open`, `back`, `good`, `bad`, `tada`, `sparkle` (`chimes.ts`).

## Голоса обоих городов

Слов нет ни у кого: реплику читают глазами. `voice()` изредка даёт один живой звук по настроению (`speaker.ts`): спокойная реплика почти всегда молчит, смех слышен всегда. «Ха-ха», «кхм», «хм» в тексте звучат тем, что написано. Один и тот же звук у человека повторяется не раньше чем через 5–16 секунд. Подходящей записи нет — тишина.

| Кто | Есть записи |
|---|---|
| perrin | мычит под нос, смеётся, «кхм» |
| clemence | смешки, «мм», «о!», вздох |
| father | «хм-м», смешок, вздох, откашливается |
| mother | смех, вздох |
| emile | хихикает, ахает |
| cat | спокоен — мурлычет; `!`, `?`, «мя» или другое настроение — мяукает |
| mae | смешок, «мм», вздох, «кхм» |
| sol | откашливается, вздыхает, тихо смеётся |
| nell | смеётся, ахает, вздыхает |
| guest | «хм-м», смешок, вздох, «кхм» |

# Нью-Йорк

## Места

Две стороны макета (`places.ts`): лофт (мягкие часы, город за окном, пар в радиаторе) и тёмная комната (вода в мойке, вентилятор, гул янтарного фонаря, город сквозь щель на 420 Гц). `loop('loft' | 'lab', k)` умножает фон места. Гости: машинка в конторе, стук трубы, шипение пара, клаксон, пароход, шаги этажом выше, капля.

- **Поезд** играет сам по `env.train`. В лофте колёса и железо, чем ближе к окну, тем ярче и громче. В тёмной комнате остаётся гул в полу и глухой стук. Звать `play('train')` для него не нужно: это отдельный короткий проезд.
- **Вывеска** гудит по `env.sign`, слышна у окна, в комнате едва-едва. Зажглась после паузы — щёлкает пускатель, не чаще раза в шесть секунд; звать `play('neon')` не нужно.
- **`beam`** — трансформатор увеличителя; щелчки `lampOn` и `lampOff` зовёт игра.
- **Реле.** `timerTick` приглушает музыку и комнату на 1,6 с, следующая секунда продлевает, `timerBell` и `lampOff` отпускают.
- **Приёмник.** `loop('radio', k)` включает дорожку `radio` через маленький динамик у шкафа. Она заменяет `work` и тишину; при `title`, `develop`, `show`, `finale` приёмник молчит, двух мелодий разом не бывает. Слушается громкости музыки. Просьбу повторять можно: дорожка не начнётся заново.

## Музыка

Контрабас, щётки, пианино; наверху вибрафон и труба под сурдиной. Своя тема, соль мажор, AABA (`tunes.ts`); аккорды, шагающий бас, свинг и соло — `harmony.ts`. Соло и аккомпанемент сочиняются на ходу, поэтому круги не повторяются.

| Дорожка | Что звучит |
|---|---|
| `title` | баллада, 76 в минуту: пианино, потом бас и щётки, в середине отвечает вибрафон |
| `work` | фраза 8 тактов из-за занавеси, потом 25–50 с тишины |
| `develop` | одинокие ноты вибрафона; .28 — пианино; .36 — бас; .62 — щётки; .8 — труба. Срез от 1,6 до 8,8 кГц |
| `show` | бодро, 138: бас шагает, тарелка, по очереди тема, вибрафон, пианино, труба |
| `finale` | пианино одно играет парижскую мелодию нота в ноту, затем трио подхватывает её джазовым вальсом |
| `radio` | трио из динамика: тема, соло, тема, 24 с эфира |

# Устройство

- `src/audio` — общее: `engine.ts` (шины, отзвук, ограничитель, динамик приёмника), `bank.ts` (наборы), `loops.ts`, `life.ts`, `hand.ts` (накаты в ванночке), `score.ts` и `music.ts`, `speaker.ts`, `sound.ts` (`CitySound`). Город даёт набор `Kit` и свои особенности. Города друг из друга ничего не берут: они в разных кусках сборки.
- `tools/audio/cuts.mjs` и `cuts-ny.mjs` — какой отрезок какой записи стал каким звуком и что с ним сделано. `make.mjs` режет, чистит, сводит, выравнивает громкость и пишет наборы и `src/<город>/audio/takes.json` (начало, длина, множитель каждого дубля). `credits.json` и `credits-ny.json` — источники и лицензии, `table.mjs` — таблицы.
- Петли и разовые звуки лежат в одной кладовой: имена не должны совпадать (проверяет тест).
- В начале каждого набора короткая метка: по ней `bank.ts` находит настоящий сдвиг, сколько бы тишины ни добавили кодек и браузер. Петли записаны с запасом по обе стороны, поэтому тишина кодека в шов не попадает.
- `bank.ts` раскодирует набор на его собственной частоте (24 или 32 кГц) и режет на дубли между кадрами. Голосов не больше 24, на телефоне 16 (ноты музыки не в счёт).
- Синтез остался один: импульс отзвука комнаты в `engine.ts`.

| | Файлы | В памяти | Нагрузка в Chrome |
|---|---|---|---|
| Париж | 6, 2,5 МБ | 28,9 МБ | 3–5 % ядра |
| Нью-Йорк | 6, 2,8 МБ | 31,9 МБ | 4–5 % ядра, всё разом 9 % |

Новый звук: имя в `SOUNDS` (ведущий), рецепт в `cuts*.mjs`, строка в `credits*.json` с проверенной лицензией, `node tools/audio/make.mjs`, `node tools/audio/table.mjs`; для Нью-Йорка всюду `--city=ny`. Нужен ffmpeg; недостающие исходники скачаются сами.

# Проверка

```
node --test qa/audio.test.mjs qa/audio-ny.test.mjs   # лицензии, края, задержка, швы, громкость, партитуры, лимиты, утечки узлов (нужен ffmpeg)
```

Остальные по умолчанию смотрят Париж, с `--city=ny` — Нью-Йорк:

```
node qa/audio-page.mjs                           # страница со всеми звуками на кнопках: qa/tmp/sounds-<город>.html
node qa/audio-render.mjs [--only=develop,voice]  # весь тракт: таблица, WAV и спектрограммы в qa/tmp/sound-<город>
node qa/audio-cpu.mjs                            # загрузка, память, нагрузка
node qa/audio-load.mjs                           # после сборки: сайт, без сети, автономный файл
```

Записи выбраны по описаниям и спектрограммам, проверены только измерениями: на слух звук ещё никто не принимал.

# Записи Нью-Йорка

Все записи — общественное достояние, **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/): указывать автора не обязательно, но мы указываем. Лицензия проверена 28.12.2026 на странице каждой записи BigSoundBank и в карточке каждого клипа FSD50K; у библиотек инструментов — по файлу лицензии в репозитории. Записей под CC BY в игре нет.

В репозитории лежат только готовые наборы `assets/audio/ny/*.mp3`. Какой отрезок какого файла взят, записано в `tools/audio/cuts-ny.mjs`, прямые ссылки на исходники — в `tools/audio/credits-ny.json`; `node tools/audio/make.mjs --city=ny` скачает недостающее и соберёт наборы заново. У всех записей сделаны моно, обрезка, края и громкость; прочая обработка — в таблице.

## BigSoundBank (LaSonothèque)

| Звук игры | Запись | Автор | Обработка |
|---|---|---|---|
| beam, tube, neon | [Neon or transformer #1](https://bigsoundbank.com/neon-or-transformer-1-s2118.html) | Joseph SARDIN | фрагмент, петля, срезы |
| bell | [Mechanical doorbell, short](https://bigsoundbank.com/mechanical-doorbell-short-s1206.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| car | [Old car horn #1](https://bigsoundbank.com/old-car-horn-1-s0254.html) | Joseph SARDIN | фрагмент, срезы |
| car | [Old car horn #2](https://bigsoundbank.com/old-car-horn-2-s0255.html) | Joseph SARDIN | фрагмент, срезы |
| car | [Old car horn #3](https://bigsoundbank.com/old-car-horn-3-s0256.html) | Joseph SARDIN | фрагмент, срезы |
| carrier, filter | [Old camera trigger](https://bigsoundbank.com/old-camera-trigger-s3022.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| carrier, peg | [Briefcase](https://bigsoundbank.com/briefcase-s0803.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| chair | [Chair](https://bigsoundbank.com/chair-s0666.html) | Joseph SARDIN | фрагмент, срезы |
| click, page, card | [Workbook](https://bigsoundbank.com/workbook-s0786.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| coin | [Coin in cup #2](https://bigsoundbank.com/coin-in-cup-2-s0340.html) | Joseph SARDIN | фрагмент, срезы |
| cord | [Electric switch #2](https://bigsoundbank.com/electric-switch-2-s0052.html) | Joseph SARDIN | фрагмент, срезы |
| crayon | [Pencil, signature #1](https://bigsoundbank.com/pencil-signature-1-s3236.html) | Joseph SARDIN | фрагмент, срезы, чистка шума |
| cup | [Spoon into a Mug of Coffee](https://bigsoundbank.com/spoon-into-a-mug-of-coffee-s0410.html) | Joseph SARDIN | фрагмент, срезы |
| cup | [Cup on a table](https://bigsoundbank.com/cup-on-a-table-s0627.html) | Joseph SARDIN | фрагмент, срезы |
| doorOpen | [Light door](https://bigsoundbank.com/light-door-s0224.html) | Joseph SARDIN | фрагмент, срезы, чистка шума |
| drip | [Drops of water #1](https://bigsoundbank.com/drops-of-water-1-s1384.html) | Joseph SARDIN | фрагмент, срезы, чистка шума |
| fan | [Ventilation #2](https://bigsoundbank.com/ventilation-2-s0174.html) | Joseph SARDIN | фрагмент, петля, срезы |
| filter, neon | [Switch desk lamp](https://bigsoundbank.com/switch-desk-lamp-s0036.html) | Joseph SARDIN | фрагмент, срезы |
| horn | [Ocean Liner Horn #2](https://bigsoundbank.com/horn-of-a-ship-2-s0262.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| hum, beam | [Electric transformer #1](https://bigsoundbank.com/electric-transformer-1-s0064.html) | Joseph SARDIN | фрагмент, петля, срезы |
| lampOff | [Industrial Switch #3](https://bigsoundbank.com/industrial-switch-3-s3063.html) | Joseph SARDIN | фрагмент, срезы |
| lampOn | [Industrial switch #2](https://bigsoundbank.com/industrial-switch-2-s3062.html) | Joseph SARDIN | фрагмент, срезы |
| lampOn, lampOff | [Industrial switch #1](https://bigsoundbank.com/industrial-switch-1-s3061.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| lampOn, lampOff | [Old switch](https://bigsoundbank.com/old-switch-s0540.html) | Joseph SARDIN | фрагмент, срезы |
| loupe, cup | [Glass, Placed on Table](https://bigsoundbank.com/glass-placed-on-table-s1204.html) | Joseph SARDIN | фрагмент, срезы |
| match | [Match #2](https://bigsoundbank.com/match-2-s1271.html) | Joseph SARDIN | фрагмент, срезы |
| paper, page, card, sheetIn | [Paper](https://bigsoundbank.com/paper-s0785.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| peg | [Stapler on wood](https://bigsoundbank.com/stapler-on-wood-s1580.html) | Joseph SARDIN | фрагмент, срезы |
| rails | [Freight train crossing](https://bigsoundbank.com/freight-train-crossing-s3341.html) | Joseph SARDIN | фрагмент, петля, срезы |
| settle | [Squeaking parquet #1](https://bigsoundbank.com/squeaking-parquet-1-s3051.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| settle | [Squeaking parquet #3](https://bigsoundbank.com/squeaking-parquet-3-s3053.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| settle | [Squeaking parquet #8](https://bigsoundbank.com/squeaking-parquet-8-s3058.html) | Joseph SARDIN | фрагмент, срезы, скорость |
| sheetIn, sheetOut, slosh, lapSoft, lapMid, lapHard | [Stir in water #2](https://bigsoundbank.com/stir-in-water-2-s0651.html) | Joseph SARDIN | фрагмент, срезы |
| sheetOut | [Water: swirls and flow](https://bigsoundbank.com/water-swirls-and-flow-s0245.html) | Joseph SARDIN | фрагмент, срезы, чистка шума |
| sheetOut, drip | [Drops of Water #3](https://bigsoundbank.com/drops-of-water-3-s1386.html) | Joseph SARDIN | фрагмент, срезы, чистка шума |
| static | [Vinyl Disc: End](https://bigsoundbank.com/vinyl-disc-end-s0588.html) | Joseph SARDIN | фрагмент, петля, срезы |
| steam | [Faucet / hands](https://bigsoundbank.com/faucet-hands-s0041.html) | Joseph SARDIN | фрагмент, петля, срезы |
| steps | [Steps on a Wooden Floor #1](https://bigsoundbank.com/steps-on-a-wooden-floor-1-s1515.html) | Joseph SARDIN | фрагмент, срезы, чистка шума, скорость |
| steps | [Steps on a wooden floor #3](https://bigsoundbank.com/steps-on-a-wooden-floor-3-s1517.html) | Joseph SARDIN | фрагмент, срезы, чистка шума, скорость |
| stream, tap | [Faucet #3](https://bigsoundbank.com/faucet-3-s0652.html) | Joseph SARDIN | фрагмент, петля, срезы |
| tongs | [Office stapler](https://bigsoundbank.com/stapler-s0009.html) | Joseph SARDIN | фрагмент, срезы |
| tube | [Neon or transformer #2](https://bigsoundbank.com/neon-or-transformer-2-s2119.html) | Joseph SARDIN | фрагмент, петля, срезы |
| typewriter | [Typewriter #3](https://bigsoundbank.com/typewriter-3-s2836.html) | Joseph SARDIN | фрагмент, срезы |
| wash, sheetOut, slosh, lapSoft, lapHard | [Swirl in the water](https://bigsoundbank.com/swirl-in-the-water-s0192.html) | Joseph SARDIN | фрагмент, петля, срезы |

## Freesound, через набор FSD50K

Клипы взяты из открытого набора [FSD50K](https://zenodo.org/record/4060432) (E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra), у каждого клипа своя лицензия; отобраны только CC0.

| Звук игры | Запись | Автор | Обработка |
|---|---|---|---|
| city | [120307_ManhattanWide01.wav](https://freesound.org/people/blaukreuz/sounds/212146/) | blaukreuz | фрагмент, петля, срезы |
| clap | [Light Applause](https://freesound.org/people/ojosdedurazno/sounds/391326/) | ojosdedurazno | фрагмент, срезы |
| clap | [applause.wav](https://freesound.org/people/modestos1994/sounds/403061/) | modestos1994 | фрагмент, срезы |
| clock | [5_gustav_becker_westminster_ticking.wav](https://freesound.org/people/claudius9uk/sounds/96718/) | claudius9uk | фрагмент, петля, срезы, чистка шума, скорость |
| coin | [Silver Quarter 3](https://freesound.org/people/greenvwbeetle/sounds/423339/) | greenvwbeetle | фрагмент, срезы |
| coin | [Silver Quarter 4](https://freesound.org/people/greenvwbeetle/sounds/423342/) | greenvwbeetle | фрагмент, срезы |
| coin | [Silver Quarter 7](https://freesound.org/people/greenvwbeetle/sounds/423344/) | greenvwbeetle | фрагмент, срезы |
| crank | [Turn crank_Old_Metal_Machine_Loop.wav](https://freesound.org/people/AslakHostaker/sounds/395042/) | AslakHostaker | фрагмент, срезы, чистка шума |
| crayon | [Underlining Stroke on Paper](https://freesound.org/people/zembacraftworks/sounds/428338/) | zembacraftworks | фрагмент, срезы, чистка шума |
| curtain | [8.wav](https://freesound.org/people/adcbicycle/sounds/13849/) | adcbicycle | фрагмент, срезы, чистка шума, скорость |
| curtain | [SHOWER CURTAIN SLIDING.wav](https://freesound.org/people/metrostock99/sounds/345102/) | metrostock99 | фрагмент, срезы, чистка шума, скорость |
| focusTick | [windingOldAlarmClock.wav](https://freesound.org/people/tenkism/sounds/414260/) | tenkism | фрагмент, срезы |
| gasp | [Crowd Oooh.wav](https://freesound.org/people/Adam_N/sounds/324890/) | Adam_N | фрагмент, срезы, чистка шума |
| gasp | [Gasp 1 with surprise.wav](https://freesound.org/people/jayfrosting/sounds/333412/) | jayfrosting | фрагмент, срезы, чистка шума |
| guest-ahem | [clearing throat](https://freesound.org/people/yugi16dm/sounds/323510/) | yugi16dm | фрагмент, срезы, чистка шума |
| guest-hum | [Hmmmm! (Male)](https://freesound.org/people/GotSka81/sounds/275808/) | GotSka81 | фрагмент, срезы, чистка шума, скорость |
| guest-laugh | [Chuckle 2.wav](https://freesound.org/people/ecfike/sounds/154529/) | ecfike | фрагмент, срезы, чистка шума, скорость |
| guest-sigh | [satisfiedSigh.wav](https://freesound.org/people/garynoden/sounds/334061/) | garynoden | фрагмент, срезы, чистка шума |
| horn | [foghorn.wav](https://freesound.org/people/tec studios/sounds/99630/) | tec studios | фрагмент, срезы, скорость |
| laugh | [ShortSoftChuckle2.wav](https://freesound.org/people/ehohnke/sounds/242240/) | ehohnke | фрагмент, срезы, чистка шума |
| laugh | [ShortSoftChuckle1.wav](https://freesound.org/people/ehohnke/sounds/242241/) | ehohnke | фрагмент, срезы, чистка шума |
| mae-ahem | [throat_clear_female.wav](https://freesound.org/people/merrygreen/sounds/336672/) | merrygreen | фрагмент, срезы, чистка шума |
| mae-hum | [49-suspiro mujer.wav](https://freesound.org/people/Tomycatts/sounds/429321/) | Tomycatts | фрагмент, срезы, чистка шума |
| mae-laugh | [Girl Chuckle.wav](https://freesound.org/people/BlueSiren/sounds/377742/) | BlueSiren | фрагмент, срезы, чистка шума |
| mae-sigh | [05. Suspiro madre.wav](https://freesound.org/people/lemigoga/sounds/427722/) | lemigoga | фрагмент, срезы, чистка шума |
| match | [MatchStrike02.wav](https://freesound.org/people/kingsrow/sounds/181566/) | kingsrow | фрагмент, срезы, чистка шума |
| nell-laugh | [Girl Laugh.wav](https://freesound.org/people/lmbubec/sounds/119450/) | lmbubec | фрагмент, срезы, чистка шума |
| nell-laugh | [short - female - laugh - chuckle - giggle -  AIFF 24 bits](https://freesound.org/people/amoyssiadis/sounds/397673/) | amoyssiadis | фрагмент, срезы |
| nell-oh | [Cute scared little girl gasp](https://freesound.org/people/SkyRaeVoicing/sounds/363586/) | SkyRaeVoicing | фрагмент, срезы |
| nell-sigh | [Sigh_1_Female](https://freesound.org/people/Drkvixn91/sounds/318084/) | Drkvixn91 | фрагмент, срезы, чистка шума |
| peg | [Clatter wood_05.wav](https://freesound.org/people/Adam_N/sounds/349270/) | Adam_N | фрагмент, срезы, скорость |
| pen | [Pencil Drawing on Paper - Closer Aspect](https://freesound.org/people/rylandbrooks/sounds/387927/) | rylandbrooks | фрагмент, срезы, чистка шума |
| phone | [telephone ring.wav](https://freesound.org/people/xyzr_kx/sounds/79440/) | xyzr_kx | фрагмент, срезы |
| phone | [rotary phone ring.wav](https://freesound.org/people/lwdickens/sounds/269380/) | lwdickens | фрагмент, срезы, чистка шума |
| pipe | [VSH-10-fist-thump-metal pipe-short.wav](https://freesound.org/people/newagesoup/sounds/369081/) | newagesoup | фрагмент, срезы, скорость |
| pipe | [VSH-12-fist-thump-metal pipe-short.wav](https://freesound.org/people/newagesoup/sounds/369111/) | newagesoup | фрагмент, срезы, скорость |
| press | [big thud.wav](https://freesound.org/people/Reitanna/sounds/332661/) | Reitanna | фрагмент, срезы, скорость |
| press | [Clatter wood_03.wav](https://freesound.org/people/Adam_N/sounds/349264/) | Adam_N | фрагмент, срезы, скорость |
| press | [Clatter wood_01.wav](https://freesound.org/people/Adam_N/sounds/349266/) | Adam_N | фрагмент, срезы, скорость |
| press, hiss | [Ironer Steam](https://freesound.org/people/BEDEEN/sounds/425046/) | BEDEEN | фрагмент, срезы |
| rails | [AMBIANCE_NYC_Subway train, in transit, screeching.aif](https://freesound.org/people/carroll27/sounds/187304/) | carroll27 | фрагмент, петля, срезы |
| rumble | [Domain Tunnel Reverb](https://freesound.org/people/Travesia_Sonora/sounds/332184/) | Travesia_Sonora | фрагмент, петля, срезы |
| sheetIn | [Slosh of Liquid in Pitcher x1 FF352.aif](https://freesound.org/people/martinimeniscus/sounds/199441/) | martinimeniscus | фрагмент, срезы, чистка шума, скорость |
| slosh | [Sloshes In Big Bottle FF267.aif](https://freesound.org/people/martinimeniscus/sounds/199450/) | martinimeniscus | фрагмент, срезы, чистка шума, скорость |
| sol-ahem | [Clearing throat #2.MP3](https://freesound.org/people/SoundsForHim/sounds/399618/) | SoundsForHim | фрагмент, срезы, чистка шума |
| sol-ahem | [Clearing throat #1.MP3](https://freesound.org/people/SoundsForHim/sounds/399619/) | SoundsForHim | фрагмент, срезы, чистка шума |
| sol-laugh | [Laugh_male_quiet.wav](https://freesound.org/people/Adam_N/sounds/166141/) | Adam_N | фрагмент, срезы, чистка шума |
| sol-sigh | [Sigh #2.MP3](https://freesound.org/people/SoundsForHim/sounds/399641/) | SoundsForHim | фрагмент, срезы, чистка шума |
| sol-sigh | [Sigh #1.MP3](https://freesound.org/people/SoundsForHim/sounds/399642/) | SoundsForHim | фрагмент, срезы, чистка шума |
| timerBell | [egg_timer.wav](https://freesound.org/people/xyzr_kx/sounds/14263/) | xyzr_kx | фрагмент, срезы, чистка шума |
| timerBell | [Analog Timer](https://freesound.org/people/EagleStealthTeam/sounds/209698/) | EagleStealthTeam | фрагмент, срезы, чистка шума |
| timerTick | [Clock Tick](https://freesound.org/people/FlashTrauma/sounds/398275/) | FlashTrauma | фрагмент, срезы, чистка шума |
| train | [S-Bahn Train 1](https://freesound.org/people/simgo/sounds/380679/) | simgo | фрагмент, срезы |
| train | [Tram going over a bridge (recorded from below)](https://freesound.org/people/Dominik_W/sounds/398683/) | Dominik_W | фрагмент, срезы |
| typewriter | [typewriter at work.wav](https://freesound.org/people/NHumphrey/sounds/204465/) | NHumphrey | фрагмент, срезы, чистка шума |
| wash | [Water_Schwapp_Bucket_Metal.wav](https://freesound.org/people/Rincewind87/sounds/165197/) | Rincewind87 | фрагмент, петля, срезы |

## Инструменты

Библиотеки Versilian Studios: VCSL (пианино Knight, вибрафон) и VSCO 2 Community Edition (труба под сурдиной). Библиотеки Karoryfer Samples: Meatbass (щипок контрабаса) и Swirly Drums (щётки).

| Звук игры | Запись | Автор | Обработка |
|---|---|---|---|
| music: bass | [karoryfer.meatbass: Meatbass, 8 нот](https://github.com/sfzinstruments/karoryfer.meatbass) | Karoryfer Samples | фрагмент, подстройка |
| music: hat | [karoryfer.swirly-drums: Swirly Drums, 2 нот](https://github.com/sfzinstruments/karoryfer.swirly-drums) | Karoryfer Samples | фрагмент, срезы |
| music: horn | [VSCO-2-CE: Trumpet, 5 нот](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | фрагмент, подстройка |
| music: kick | [karoryfer.swirly-drums: Swirly Drums, 2 нот](https://github.com/sfzinstruments/karoryfer.swirly-drums) | Karoryfer Samples | фрагмент, срезы |
| music: piano | [VCSL: Upright Piano, Knight, 8 нот](https://github.com/sgossner/VCSL) | Versilian Studios | фрагмент, подстройка |
| music: ride | [karoryfer.swirly-drums: Swirly Drums, 3 нот](https://github.com/sfzinstruments/karoryfer.swirly-drums) | Karoryfer Samples | фрагмент, срезы |
| music: soft | [VCSL: Upright Piano, Knight, 8 нот](https://github.com/sgossner/VCSL) | Versilian Studios | фрагмент, подстройка |
| music: stir | [karoryfer.swirly-drums: Swirly Drums, 4 нот](https://github.com/sfzinstruments/karoryfer.swirly-drums) | Karoryfer Samples | фрагмент, срезы |
| music: tap | [karoryfer.swirly-drums: Swirly Drums, 3 нот](https://github.com/sfzinstruments/karoryfer.swirly-drums) | Karoryfer Samples | фрагмент, срезы |
| music: vibes | [VCSL: Vibraphone, 8 нот](https://github.com/sgossner/VCSL) | Versilian Studios | фрагмент, подстройка |
