// Материалы людей: цвет, блеск и затенение лежат в вершинах, свойства ткани и кожи — из библиотеки художника.
// Тени от носа, подбородка, волос и рукавов запечены при лепке отдельно для бокового и верхнего света: шторы меняют их на лице по-настоящему.
import * as THREE from 'three';
import type { Ctx, MatName } from '../core/types';

/** Группы = вызовы отрисовки на человека. */
export type Group = 'skin' | 'hair' | 'cloth' | 'silk';
const BASE: Record<Group, MatName> = { skin: 'skinPale', hair: 'hairBrown', cloth: 'woolBlack', silk: 'silkRed' };
export const groupOf = (n: string): Group =>
  /^(skin|lips|eye|porcelain|brass|gold|leather|enamel|glass)/.test(n) ? 'skin' : /^(hair|fur|feather|straw)/.test(n) ? 'hair' : /^(silk|velvet)/.test(n) ? 'silk' : 'cloth';
/** Блеск по материалу: художник задаёт свой у библиотечных, здесь лишь глаза и губы мокрее кожи. */
const ROUGH: [RegExp, number][] = [
  [/^eye/, 0.1],
  [/^lips/, 0.4],
  [/^(brass|gold)/, 0.35],
  [/^(porcelain|enamel)/, 0.2],
];
export const roughOf = (m: THREE.MeshStandardMaterial) => ROUGH.find(r => r[0].test(m.name))?.[1] ?? m.roughness;

const put = (s: string, a: string | RegExp, b: string) => s.replace(a, b);
const cache = new Map<Group, THREE.MeshStandardMaterial>();
export function peopleMat(ctx: Ctx, g: Group) {
  let m = cache.get(g);
  if (m) return m;
  m = (ctx.mats.get(BASE[g]) as THREE.MeshStandardMaterial).clone();
  m.name = 'people-' + g;
  m.color.set(0xffffff);
  m.map = null;
  m.roughness = 1;
  m.metalness = 0;
  m.vertexColors = true;
  const look = m.onBeforeCompile;
  m.onBeforeCompile = function (this: THREE.Material, p, r) {
    look.call(this, p, r);
    p.vertexShader = put(put(p.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aVis; varying vec4 vVis;'), '#include <begin_vertex>', '#include <begin_vertex>\nvVis = aVis;');
    let s = p.fragmentShader;
    s = put(s, '#include <common>', '#include <common>\nvarying vec4 vVis;');
    s = put(s, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vVis.w, 0.08, 1.0 );');
    // на гранях, видимых с ребра, сглаживание уводит краску вершин за край: отрицательный цвет дал бы искры на снимке
    s = put(s, '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = clamp( diffuseColor.rgb, 0.0, 2.0 );');
    // источники художника: окно сбоку, скат крыши, заполняющий и рассеянный
    // у окон есть карты теней: шейдер берёт меньшее из них и запечённого, тень не удваивается
    s = put(s, 'vec2 own = vec2( 1.0 );', 'vec2 own = clamp( vVis.yz, 0.0, 1.0 );');
    s = put(s, 'float fl = aFILL.w', 'float fl = clamp( vVis.x, 0.0, 1.0 ) * aFILL.w');
    s = put(s, /irradiance \*= c; \}/, 'irradiance *= c * clamp( vVis.x, 0.0, 1.0 ); radiance *= clamp( vVis.x, 0.0, 1.0 ); }');
    p.fragmentShader = s;
  };
  m.customProgramCacheKey = () => 'people';
  cache.set(g, m);
  return m;
}
