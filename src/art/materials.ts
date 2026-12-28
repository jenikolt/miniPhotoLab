// Библиотека материалов MatName: свойства здесь, оттенки — в palette.json (их же читает Blender).
import * as THREE from 'three';
import type { Ctx, MatName, Mats } from '../core/types';
import palette from './palette.json';
import { dress, type Look } from './shade';

interface Def extends Look {
  /** шероховатость */ r?: number;
  /** металличность */ m?: number;
  /** доска: рисунок по UV, метров на плитку */ wood?: number;
  /** лак поверх краски (дороже) */ coat?: number;
  /** свечение: цвет и сила */ e?: number;
  ei?: number;
  alpha?: number;
  two?: boolean;
  /** сила отражения комнаты */ env?: number;
}
const paint = (r = 0.42, o: Def = {}): Def => ({ r, grime: 0.08, peel: 0.03, wear: 0.3, dust: 0.4, scratch: 0.12, ...o }),
  metal = (r: number, o: Def = {}): Def => ({ r, m: 1, grime: 0.14, scratch: 0.3, dust: 0.3, ...o }),
  plastic = (r = 0.42, o: Def = {}): Def => ({ r, grime: 0.06, peel: 0.03, peelT: 0.12, dust: 0.25, scratch: 0.08, ...o }),
  wood = (r = 0.5, o: Def = {}): Def => ({ r, wood: 0.9, grime: 0.14, scratch: 0.18, dust: 0.2, ...o }),
  paper = (o: Def = {}): Def => ({ r: 0.86, fiber: 1, fiberK: 0.07, fiberT: 0.25, thin: 0.15, two: true, ...o }),
  /** Нить саржи 2 мм. */
  cloth = (o: Def = {}): Def => ({ r: 0.92, fiber: 2, fiberK: 0.24, fiberT: 0.064, fuzz: 0.35, grime: 0.08, ...o }),
  /** Ворс без рисунка нитей: бархат, войлок, мех. */
  velvet: Def = { r: 0.94, fiber: 1, fiberK: 0.12, fiberT: 0.1, fuzz: 0.9, grime: 0.1 },
  skin: Def = { r: 0.5, fuzz: 0.2, thin: 0.06, skin: 1 },
  hair: Def = { r: 0.5, brush: 0.35, brushT: 0.3, fuzz: 0.3 },
  /** Стекло и жидкость в нём. */
  clear = (alpha: number, r = 0.05, o: Def = {}): Def => ({ r, alpha, glass: true, two: true, env: 1.2, ...o }),
  liquid = (alpha: number): Def => ({ r: 0.05, alpha, thin: 0.6 }),
  silk = (o: Def = {}): Def => cloth({ r: 0.42, fiberK: 0.08, fuzz: 0.5, ...o });
const DEF: Record<MatName, Def> = {
  walnut: wood(), walnutDark: wood(0.4), oak: wood(0.55), mahogany: wood(0.32), parquet: { r: 0.4, pat: 'parquet', patT: 1.1314, patWorld: true, grime: 0.3, scratch: 0.3, env: 0.9 },
  brass: metal(0.25, { env: 1.3 }), brassOld: metal(0.42), iron: metal(0.5), steel: metal(0.34), zinc: metal(0.55, { m: 0.7 }), copper: metal(0.3), castIron: metal(0.6, { m: 0.6 }), gold: metal(0.22, { env: 1.4 }),
  plaster: { r: 0.92, grime: 0.12, peel: 0.05, peelT: 0.6 }, wallpaper: { r: 0.8, grime: 0.16, pat: 'wallpaper', patT: 0.36, patN: 0.35, patWorld: true, dust: 0.3 }, wallDark: { r: 0.9, grime: 0.15 }, paintGreen: paint(0.5), paintWhite: paint(0.45),
  tileFloor: { r: 0.42, grime: 0.35, scratch: 0.2, pat: 'tile', patT: 1.05, patN: 0.5, patWorld: true }, brick: { r: 0.9, grime: 0.5 }, slate: { r: 0.7, grime: 0.4 }, stone: { r: 0.85, grime: 0.3 }, glassFrame: paint(0.5),
  velvetBlack: velvet, velvetRose: velvet, canvasBackdrop: cloth({ two: true, fiberK: 0.15 }), linen: cloth(), curtainBlue: cloth({ two: true, thin: 0.6 }), curtainWhite: cloth({ two: true, thin: 0.9 }), carpet: { ...velvet, fuzz: 0.4, fiberK: 0.2 },
  leatherBrown: { r: 0.45, fiber: 3, fiberK: 0.35 }, leatherBellows: { r: 0.5, fiber: 3, fiberK: 0.3 }, silkRed: silk(), silkCream: silk(), woolBlack: cloth(), woolGrey: cloth(), woolNavy: cloth(), cottonWhite: cloth({ fiberK: 0.08 }), lace: cloth({ two: true, fiberK: 0.1, pat: 'lace', patT: 0.1 }), tweed: cloth({ fiberK: 0.5 }), straw: cloth({ r: 0.7 }),
  skin, skinPale: skin, skinOld: skin, hairDark: hair, hairBrown: hair, hairRed: hair, hairGrey: hair, furTabby: velvet, furWhite: velvet, eyeWhite: { r: 0.2 }, eyeDark: { r: 0.12 }, lips: { r: 0.42 },
  paper: paper(), paperOld: paper(), card: paper({ r: 0.7, two: false }), cardboard: paper({ two: false, fiberK: 0.2 }), cork: { r: 0.9, grime: 0.6 }, wax: { r: 0.4 }, rubber: { r: 0.7 }, porcelain: { r: 0.14 }, enamelWhite: { r: 0.2 }, enamelChip: { r: 0.4 }, papierMache: { r: 0.8 }, feather: cloth({ two: true }), leaf: { r: 0.5, two: true, thin: 0.5 }, soil: { r: 1 }, bread: { r: 0.8 },
  glass: clear(0.14), glassAmber: clear(0.8, 0.08), glassGreen: clear(0.6), glassBlue: clear(0.6), glassFrost: clear(0.6, 0.5), liquidClear: liquid(0.35), liquidDev: liquid(0.6), liquidGold: liquid(0.5),
  glowRuby: { r: 0.4, ei: 0.8, glow: 2 }, glowYellow: { r: 0.5, ei: 1.5, glow: 3 }, glowSky: { r: 0.5, ei: 1, glow: 1 }, glowEmber: { r: 0.6, ei: 1.6, glow: 1 },
  // Нью-Йорк, 1948
  maple: wood(0.5), plywood: wood(0.7), floorWorn: { r: 0.5, pat: 'planks', patT: 2, patWorld: true, grime: 0.35, scratch: 0.35, env: 0.8 }, brickRed: { r: 0.92, grime: 0.4, pat: 'brickwork', patT: 1.066, patN: 0.8, patWorld: true, dust: 0.3 },
  brickPaint: { r: 0.62, grime: 0.28, pat: 'brickwork', patT: 1.066, patN: 0.7, patWorld: true, dust: 0.35 }, plasterGreen: { r: 0.85, grime: 0.25, peel: 0.05, peelT: 0.6 }, lino: { r: 0.42, pat: 'lino', patT: 1.22, patWorld: true, grime: 0.4, scratch: 0.35 }, chrome: metal(0.14, { env: 1.4 }),
  steelDark: metal(0.45), galvan: metal(0.46, { m: 0.75, pat: 'tin', patT: 0.3, patN: 0.6 }), aluminium: metal(0.4), enamelBlack: paint(0.3),
  enamelGrey: paint(0.42), enamelGreen: paint(0.42), enamelRed: paint(0.36), crinkle: paint(0.62, { peel: 0.2, peelT: 0.05 }),
  bakelite: plastic(0.25), ivory: plastic(0.35), rubberBlack: { r: 0.8 }, denim: cloth(),
  flannel: cloth({ fuzz: 0.6 }), cordBrown: cloth({ fuzz: 0.7 }), knitGreen: cloth({ fiberK: 0.35, fuzz: 0.7 }), knitMustard: cloth({ fiberK: 0.35, fuzz: 0.7 }),
  shirtBlue: cloth({ fiberK: 0.08 }), gabardine: cloth({ fiberK: 0.12 }), curtainBlack: cloth({ two: true, fuzz: 0.5 }), apron: cloth({ r: 0.6, fiberK: 0.1 }),
  skinBrown: skin, skinDeep: skin, skinOlive: skin, hairBlack: hair,
  hairWhite: hair, filmBase: clear(0.75, 0.2), liquidStop: liquid(0.4), glowAmber: { r: 0.4, ei: 1, glow: 2 },
  glowNeon: { r: 0.4, ei: 2, glow: 3 }, glowBulb: { r: 0.4, ei: 2, glow: 4 }, glowWindow: { r: 0.5, ei: 1, glow: 1 }, glowDial: { r: 0.5, ei: 0.5, glow: 1 },
};
export function createMats(ctx: Ctx): Mats {
  const cache = new Map<string, THREE.MeshStandardMaterial>(),
    level = ctx.quality.level,
    boards = new Map<number, THREE.Texture | null>();
  const board = (t: number) => {
    if (!boards.has(t)) {
      const c = ctx.assets.texture('wood')?.clone() ?? null;
      if (c) {
        c.colorSpace = THREE.SRGBColorSpace;
        c.wrapS = c.wrapT = THREE.RepeatWrapping;
        c.repeat.set(1 / t, 1 / t);
        c.anisotropy = level > 1 ? 8 : 4;
        c.needsUpdate = true;
      }
      boards.set(t, c);
    }
    return boards.get(t)!;
  };
  const make = (name: MatName): THREE.MeshStandardMaterial => {
    const d = DEF[name],
      color = (palette as Record<string, string>)[name];
    if (!d || !color) {
      console.warn('Нет материала', name);
      return dress(new THREE.MeshStandardMaterial({ name, color: 0x999999 }), {});
    }
    const o = { name, color, roughness: d.r ?? 0.8, metalness: d.m ?? 0 },
      m = d.coat && level ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: d.coat, clearcoatRoughness: 0.045 }) : new THREE.MeshStandardMaterial(o);
    // без лака блеск даёт сама краска
    if (d.coat && !level) m.roughness = 0.14;
    if (d.wood) {
      m.map = board(d.wood);
      if (m.map) m.color.multiplyScalar(1 / 0.62);
      m.userData.gain = m.map ? 1 / 0.62 : 1;
    }
    if (d.two) m.side = THREE.DoubleSide;
    if (d.env) m.envMapIntensity = d.env;
    if (d.alpha) {
      m.transparent = true;
      m.opacity = d.alpha;
      m.depthWrite = false;
      m.forceSinglePass = true;
    }
    if (d.ei) {
      m.emissive.set(d.e ?? color);
      m.emissiveIntensity = d.ei;
      m.color.multiplyScalar(0.35);
    }
    return dress(m, d, level > 0);
  };
  const get = (n: MatName) => {
    let m = cache.get(n);
    if (!m) cache.set(n, (m = make(n)));
    return m;
  };
  return {
    get,
    tint(n, color) {
      const k = n + '#' + color;
      let m = cache.get(k);
      if (!m) {
        const src = get(n);
        m = src.clone();
        m.name = src.name;
        m.color.set(color).multiplyScalar(src.userData.gain ?? 1);
        if (DEF[n]?.ei) {
          m.emissive.set(color);
          m.color.multiplyScalar(0.35);
        }
        cache.set(k, m);
      }
      return m;
    },
  };
}
