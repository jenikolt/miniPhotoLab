// Наборы Парижа. Порядок в takes.json — порядок загрузки.
import * as core from '../../audio/bank';
import LIST from './takes.json';
export { mark, slice, type Grab, type Pcm } from '../../audio/bank';
export const CATALOG = core.catalog('paris', LIST);
export const { packs: PACKS, takes: TAKES } = CATALOG;
export const grabber = (url: (p: string) => string) => core.grabber(url, CATALOG.dir);
export class Bank extends core.Bank {
  constructor(grab: core.Grab) {
    super(CATALOG, grab);
  }
}
