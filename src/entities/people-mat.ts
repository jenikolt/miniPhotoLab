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

/** Мелкая фактура по материалу — номер ветки в FX. */
const KIND: [RegExp, number][] = [
  [/^skin/, 1],
  [/^wool/, 2],
  [/^(cotton|linen)/, 3],
  [/^lace/, 4],
  [/^silk/, 5],
  [/^velvet/, 6],
  [/^hair/, 7],
  [/^fur/, 8],
];
export const kindOf = (n: string) => KIND.find(r => r[0].test(n))?.[1] ?? 0;
/** Материалы, у которых в u лежит место поперёк пряди. */
export const stranded = (n: string) => /^(hair|fur)/.test(n);

/** Поры, плетение, волоски: по месту вершины в покое, поэтому за складками и сгибами рисунок не ползёт. Мельче пикселя — гаснет. */
const FX_FN = /* glsl */ `
varying vec4 vVis; varying vec2 vFx;
float pH( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
float pN( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( pH( i ), pH( i + vec3( 1, 0, 0 ) ), f.x ), mix( pH( i + vec3( 0, 1, 0 ) ), pH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( pH( i + vec3( 0, 0, 1 ) ), pH( i + vec3( 1, 0, 1 ) ), f.x ), mix( pH( i + vec3( 0, 1, 1 ) ), pH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float pN2( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( pH( vec3( i, 1.0 ) ), pH( vec3( i + vec2( 1, 0 ), 1.0 ) ), f.x ), mix( pH( vec3( i + vec2( 0, 1 ), 1.0 ) ), pH( vec3( i + 1.0, 1.0 ) ), f.x ), f.y ); }
`;
const FX = /* glsl */ `
  { float px = length( fwidth( vArtP ) ), h = 0.0, k; int kind = int( vFx.x + 0.5 ); vec3 q = vArtP;
    #define FADE( pitch ) ( 1.0 - smoothstep( 0.22, 0.55, px / ( pitch ) ) )
    if ( kind == 1 ) {
      k = FADE( 0.0011 ); if ( k > 0.0 ) { float n = pN( q * 1100.0 ) * 0.6 + pN( q * 2100.0 ) * 0.4 - 0.5; h = n * 0.00010 * k; diffuseColor.rgb *= 1.0 + n * 0.10 * k; roughnessFactor += n * 0.18 * k; }
      float b = pN( q * 170.0 ) - 0.5; diffuseColor.rgb *= 1.0 + b * vec3( 0.035, 0.085, 0.080 );
    } else if ( kind == 2 ) {
      /* саржа ёлочкой: полосы по 9 мм, рубчик 3 мм */
      k = FADE( 0.0030 ); vec2 u = aU / 0.0030; float c = floor( u.x / 3.0 ), w = sin( 6.2832 * ( u.y + ( mod( c, 2.0 ) * 2.0 - 1.0 ) * u.x ) );
      float n = pN( q * 420.0 ) - 0.5, b = pN( q * 38.0 ) - 0.5; diffuseColor.rgb *= 1.0 + w * 0.17 * k + n * 0.36 * FADE( 0.0024 ) + b * 0.16; h = ( w * 0.00016 + n * 0.0002 ) * k;
      roughnessFactor = min( roughnessFactor + 0.05, 1.0 );
    } else if ( kind == 3 ) {
      k = FADE( 0.0018 ); vec2 u = aU * 6.2832 / 0.0018; float w = sin( u.x ) * sin( u.y ), b = pN( q * vec3( 60.0, 22.0, 60.0 ) ) - 0.5; diffuseColor.rgb *= 1.0 + w * 0.10 * k + b * 0.09; h = w * 0.00008 * k;
    } else if ( kind == 4 ) {
      /* кружево: сетка с цветками, дырочки темнее */
      k = FADE( 0.0042 ); vec2 u = aU / 0.0085, g = fract( u ) - 0.5; float r = length( g ), a = atan( g.y, g.x ), f = 1.0 - smoothstep( 0.02, 0.06, abs( r - 0.27 - 0.09 * cos( a * 5.0 ) ) );
      vec2 m = abs( fract( u * 4.0 + vec2( u.y, u.x ) * 0.0 ) - 0.5 ); float net = smoothstep( 0.30, 0.42, max( m.x, m.y ) ), on = max( max( net * 0.8, f ), 1.0 - smoothstep( 0.06, 0.10, r ) );
      diffuseColor.rgb *= mix( 0.86, mix( 0.40, 1.06, on ), k ); h = on * 0.0003 * k;
    } else if ( kind == 5 ) {
      k = FADE( 0.0012 ); float n = pN2( vec2( aU.x * 70.0, aU.y * 1500.0 ) ) - 0.5, b = pN2( vec2( aU.x * 14.0, aU.y * 210.0 ) ) - 0.5; diffuseColor.rgb *= 1.0 + n * 0.16 * k + b * 0.10; h = n * 0.00010 * k + b * 0.00016;
      roughnessFactor = clamp( roughnessFactor - 0.04 + b * 0.10, 0.12, 1.0 );
    } else if ( kind == 6 ) {
      float n = pN( q * vec3( 260.0, 90.0, 260.0 ) ) - 0.5, b = pN( q * 34.0 ) - 0.5; diffuseColor.rgb *= 1.0 + n * 0.45 * FADE( 0.004 ) + b * 0.35;
    } else if ( kind >= 7 ) {
      /* волоски вдоль пряди: s — место поперёк, l — вдоль */
      float s = vFx.y, l = length( q - vec3( 0.0, 0.4, 0.0 ) ), fur = kind == 8 ? 1.0 : 0.0, a = fwidth( s ); vec2 e = vec2( mix( 9.0, 55.0, fur ), 1.0 );
      float f1 = 1.0 - smoothstep( 0.3, 0.8, a / 0.0007 ), f2 = 1.0 - smoothstep( 0.3, 0.8, a / 0.0019 );
      float n1 = pN2( vec2( s / 0.0007, l * e.x * 2.0 ) ) - 0.5, n2 = pN2( vec2( s / 0.0019 + 7.0, l * e.x ) ) - 0.5, n3 = pN2( vec2( s / 0.0060 + 3.0, l * e.x * 0.6 ) ) - 0.5;
      float n = n1 * 0.55 * f1 + n2 * 0.75 * f2 + n3 * 0.55; diffuseColor.rgb *= clamp( 1.0 + n * mix( 1.15, 0.85, fur ), 0.2, 2.2 ); h = ( n1 * 0.0003 * f1 + n2 * 0.0007 * f2 + n3 * 0.0009 ) * 0.8;
      roughnessFactor = clamp( roughnessFactor + n * 0.25, 0.25, 1.0 );
    }
    if ( h != 0.0 || kind > 1 ) { vec3 x = -dFdx( vViewPosition ), y = -dFdy( vViewPosition ), r1 = cross( y, normal ), r2 = cross( normal, x ); float d = dot( x, r1 ), hx = clamp( dFdx( h ), -px, px ), hy = clamp( dFdy( h ), -px, px );
      normal = normalize( abs( d ) * normal - sign( d ) * ( hx * r1 + hy * r2 ) ); }
  }
`;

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
  // тень на коже теплеет мягче, чем у библиотечной: бледные лица 1890-х; готовую «щётку» волос заменяют свои волоски
  const l = (m as unknown as { artLook?: THREE.Vector4[] }).artLook;
  if (l) {
    l[5].z *= 0.55;
    if (g === 'hair') l[2].set(0, 0, 0, 0);
  }
  const look = m.onBeforeCompile;
  m.onBeforeCompile = function (this: THREE.Material, p, r) {
    look.call(this, p, r);
    p.vertexShader = put(put(p.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aVis; attribute vec2 aFx; varying vec4 vVis; varying vec2 vFx;'), '#include <begin_vertex>', '#include <begin_vertex>\nvVis = aVis; vFx = aFx;');
    let s = p.fragmentShader;
    s = put(s, '#include <common>', '#include <common>\n' + FX_FN);
    s = put(s, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vVis.w, 0.08, 1.0 );');
    // на гранях, видимых с ребра, сглаживание уводит краску вершин за край: отрицательный цвет дал бы искры на снимке
    s = put(s, '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = clamp( diffuseColor.rgb, 0.0, 2.0 );');
    s = put(s, '#include <emissivemap_fragment>', FX + '#include <emissivemap_fragment>');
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
