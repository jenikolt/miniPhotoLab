// Нью-Йорк, 1948: общая лаборатория фотографов на третьем этаже.
import type { City } from '../core/types';
import type { Env, NewYork } from './types';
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
const DARK = new Set<string>(['lab', 'enlarger', 'easel', 'grain', 'dev', 'stop', 'fix', 'wash', 'board']);
const slide = (a: number, b: number, s: number) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), s);
const city: City<NewYork> = {
  id: 'ny',
  host: 'mae',
  poses: POSES,
  wide: new Set(['title', 'home', 'loft', 'window', 'lab', 'wall', 'show', 'counter', 'enlarger']),
  hall: new Set(['home', 'title']),
  warm: ['home', 'lab', 'title'],
  models: ['room', 'lab', 'decora', 'decorb', 'people'],
  fonts: ['500 40px "Oswald"', '600 40px "Oswald"', '400 40px "Neucha"', '500 40px "Alegreya Sans"'],
  words: { home: 'Вся лаборатория', over: 'Нью-Йорк, 1948' },
  expo: { day: 1.0, dark: 1.9 },
  save: 'ny-',
  env: (): Env => ({ amber: 1, amberTo: 1, white: 0, whiteTo: 0, beam: 0, beamTo: 0, height: 0.35, hall: 1, hallTo: 1, show: 0.35, showTo: 0.35, sign: 1, train: 0, eye: 0, eyeTo: 0 }),
  flow({ env, rig }, dt) {
    // лампа увеличителя вспыхивает и гаснет почти сразу, белый свет — щелчком шнура
    env.beam = slide(env.beam, env.beamTo, dt * 9);
    env.white = slide(env.white, env.whiteTo, dt * 6);
    env.amber = slide(env.amber, env.amberTo, dt * 3);
    env.hall = slide(env.hall, env.hallTo, dt * 0.8);
    env.show = slide(env.show, env.showTo, dt * 0.8);
    env.eyeTo = DARK.has(rig.pose) ? 1 - env.white : 0;
    env.eye = slide(env.eye, env.eyeTo, dt * (env.eyeTo < env.eye ? 2.5 : 0.9));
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
