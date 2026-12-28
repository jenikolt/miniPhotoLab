# Мир «Нью-Йорк 1948»

Код: `src/ny/world`. Две комнаты в разрезе на этаже бывшей фабрики, под ними этаж мастерской, за окном улица с надземкой.

## Файлы
- `base.ts` — размеры основания `BASE`, дуга заднего края `RING`, путь поезда `EL`, вывеска `SIGN`, подвесы `PENDANT`. Художник берёт `BASE` и `RING` отсюда.
- `shell.ts` — стены, торцы срезов, полы, перегородка, балки, трубы, проволока выставки.
- `furniture.ts` — таблица `PLACES`: что и где стоит. Модель берётся по имени, без неё ставится серая коробка.
- `curtains.ts` — чёрный занавес двери, касание `world-curtain`.
- `lively.ts` — качание подвесов, дрожь стёкол, пыль. `fx.ts` — `ctx.fx`, пар, дым, птицы.
- `city.ts`, `city-kit.ts`, `city-mat.ts` — город: одна сетка, один шейдер, один вызов отрисовки. Вид поверхности лежит в атрибуте `info`.
- `sky.ts` — нарисованный город на дуге. Дуга шире основания, чтобы крайний поворот камеры не открывал пустоту.
- `train.ts`, `sign.ts` — ведут `env.train` и `env.sign`.
- `meld.ts` — сводит гладкие материалы неподвижных вещей к четырём общим с цветом вершин. Звать после расстановки, до `createFx`.

## Поезд
Первый через 14 с после входа, дальше раз в 60–100 с. `env.train` растёт до появления вагонов: по нему дрожат стёкла и лампы. Полосы света на левой стене и полу рисует сетка `train_light`.
Для съёмки: `--js="c.scene.userData.train.go(-6,1)"` (середина состава по x, направление) и `--frames="0.4;0.7"`.

## Правила
- Стена y 1,4…1,9 от x −2,35 до 0,5 пустая: там снимки игрока.
- Настоящих названий на вывесках нет. Слова на фасадах: HOTEL, STORAGE, PIANOS · 3RD FLOOR, HATS CLEANED, BUTTONS · RIBBONS · TRIMMINGS.
- В позах работы в лаборатории (`INSIDE` в `city.ts`) город выключен целиком.
- Не поставлены модели coat_rack, thermo, magnet, sign_frame, steam_vent, water_tank, el_track, fire_escape: в городе своя, более лёгкая геометрия, для вешалки нет места.

## Картинки
Обе сделаны генератором gpt-6.3-astra через omp. Исходники: `tools/textures/original`, готовые: `assets/textures/ny`.

**ny-sky.webp**, 3:2. Запрос:
> Wide matte painting of a dense big American city skyline of the late 1940s at deep blue dusk, seen from a rooftop at mid height. Stepped brick and limestone setback towers, wooden water tanks and chimneys on flat roofs, hundreds of tiny warm yellow lit windows, a few far slender invented skyscrapers fading in cool blue haze, thin low clouds lit faintly from below, sky gradient from dark ultramarine at the top to a slightly violet-teal glow at the horizon. Horizon exactly at one third of the height from the bottom, buildings only in the lower half, perfectly level straight-on view, even density from left edge to right edge, muted painterly realism, low contrast distance, no text, no signs, no letters, no real landmarks, no people, no moon, no frame.

**ny-rooms.webp**, 1:1, атлас 4×4 освещённых комнат (вторая версия: в первой люди были слишком крупными). Запрос:
> Sprite sheet, exact 4 by 4 grid of 16 equal square cells separated by straight thin pure black lines, no margins. Each cell is a flat frontal wide view into a whole small lit city room at night in 1948, as seen through binoculars from across the street, like a doll house room: floor, back wall, ceiling lamp and furniture visible, people small, full figure or three quarter, about half of the cell height, always in the horizontal middle of the cell, never cropped close-ups, no big faces. Warm lamplight, deep shadows at the edges, painterly miniature realism. Cells: 1 a man in shirtsleeves standing and playing trumpet, 2 a couple slow dancing, 3 a woman ironing under a hanging lamp, 4 a cat on the sill in front of a curtain, 5 an old man reading a newspaper in an armchair, 6 a seamstress at a sewing machine, 7 a kitchen with a cook at a stove with steam, 8 a painter at an easel, 9 a child in pajamas standing on a bed looking out, 10 four people playing cards at a round table under a lamp, 11 a woman watering plants, 12 a tailor with a dress form, 13 an empty room with a floor lamp and radio, 14 half drawn blind with warm light, 15 lace curtains with the shadow of a person in a hat, 16 an office with a typist and green lamp. No text, no letters, no numbers, no window frames.
