// Париж, 1896: ателье мадам Перрен.
import type { City } from '../core/types';
import type { Env, Paris } from './types';
import { POSES } from './layout';
import { stubs } from './stubs';
import { createArt } from './art';
import { createWorld } from './world';
import { createDecor } from './decor';
import { createEntities } from './entities';
import { createAudio } from './audio';
import { createGame } from './game';
import { createPhoto } from './photo';
/** Позы тёмной комнаты. */
const DARK = new Set<string>(['lab', 'dev', 'water', 'fix', 'gold', 'lampView']);
const slide = (a: number, b: number, s: number) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), s);
const city: City<Paris> = {
  id: 'paris',
  host: 'perrin',
  poses: POSES,
  wide: new Set(['title', 'home', 'studio', 'lab', 'balcony', 'desk', 'retouch', 'window', 'shoot']),
  hall: new Set(['home', 'title']),
  warm: ['home', 'lab', 'title'],
  models: ['studio', 'lab', 'decora', 'decorb', 'people'],
  fonts: ['400 40px "Old Standard TT"', '700 40px "Old Standard TT"', '400 40px "Marck Script"', '500 40px "Alegreya Sans"'],
  words: { home: 'Всё ателье', over: 'Париж, 1896' },
  expo: { day: 1.0, dark: 2.1 },
  save: '',
  env: (): Env => ({ roof: 0.6, roofTo: 0.6, side: 0.8, sideTo: 0.8, ruby: 1, rubyTo: 1, sun: 1, sunTo: 1, eye: 0, eyeTo: 0, cloth: 0, clothTo: 0 }),
  flow({ env, rig }, dt) {
    env.roof = slide(env.roof, env.roofTo, dt * 1.6);
    env.side = slide(env.side, env.sideTo, dt * 1.6);
    env.ruby = slide(env.ruby, env.rubyTo, dt * 1.2);
    env.sun = slide(env.sun, env.sunTo, dt * 0.5);
    // под накидкой и в темноте глаз привыкает не сразу
    env.eyeTo = DARK.has(rig.pose) ? env.ruby : 0;
    env.eye = slide(env.eye, env.eyeTo, dt * 0.9);
    env.cloth = slide(env.cloth, env.clothTo, dt * 2.5);
  },
  stubs,
  photo: createPhoto,
  parts: [
    ['art', createArt],
    ['world', createWorld],
    ['decor', createDecor],
    ['entities', createEntities],
    ['audio', createAudio],
    ['game', createGame],
  ],
};
export default city;
