// Правка стандартного материала three, одна на всё приложение: фактура краски, металла, ткани и покрытий плюс свои источники города (LightKit).
// Меняется ShaderLib, поэтому действует и на чужие MeshStandardMaterial, и на clone().
// Источники three дают только тени и небо, сам свет окон и ламп город считает по формулам: src/<город>/art/light-glsl.ts.
import * as THREE from 'three';
import { artUniform, blank, sharedTexture } from './shared';

/** Рисунки покрытий: текстура с тем же именем есть у города или заменяется пустой. */
export const PATS = ['parquet', 'tile', 'wallpaper', 'lace', 'brickwork', 'planks', 'tin', 'lino'] as const;
export type PatName = (typeof PATS)[number];
/** Особенности материала. Числа уходят в униформы uLook, поэтому на всю палитру хватает нескольких программ; clone() их сохраняет. */
export interface Look {
  /** пятна и разводы, 0..1 */ grime?: number;
  /** рельеф: сила и размер плитки, м */ peel?: number;
  peelT?: number;
  /** потёртости на рёбрах, 0..1 */ wear?: number;
  /** что видно под стёртой краской, sRGB */ under?: number;
  /** пыль у пола, 0..1 */ dust?: number;
  /** царапины, 0..1 */ scratch?: number;
  /** шлифовка вдоль U: сила и размер плитки, м */ brush?: number;
  brushT?: number;
  /** волокно: 1 — бумага и картон, 2 — ткань, 3 — кожа и резина; сила и плитка, м */ fiber?: 1 | 2 | 3;
  fiberK?: number;
  fiberT?: number;
  /** ворс: светлая кайма */ fuzz?: number;
  /** просвечивает: листья, ткань, бумага, 0..1 */ thin?: number;
  /** кожа: тень на краю теплеет, 0..1 */ skin?: number;
  /** рисунок покрытия: карта, метров на плитку, сила рельефа (0 — карта цветная), по миру ли */ pat?: PatName;
  patT?: number;
  patN?: number;
  patWorld?: boolean;
  /** светится: 1 — всегда, 2 — рубиновый фонарь, 3 — жёлтое окно тёмной комнаты; в Нью-Йорке 2 — янтарный фонарь, 3 — вывеска, 4 — лампочка */ glow?: 1 | 2 | 3 | 4;
  /** лист под увеличителем: луч на нём уже нарисован картинкой */ leaf?: boolean;
  /** прозрачное: блики плотнее самого стекла */ glass?: boolean;
}
export const swap = (src: string, a: string, b: string) => {
  if (!src.includes(a)) console.warn('Шейдер three изменился:', a);
  return src.replace(a, () => b);
};
/** Числа для GLSL. */
export const f = (v: number) => v.toFixed(4),
  v3 = (x: number, y: number, z: number) => `vec3( ${f(x)}, ${f(y)}, ${f(z)} )`;
/** Свет города. В кусках GLSL метки __ИМЯ__ заменяются на names. Доступны: uArt[], uLook через k…, artSpec, artDiff, artUV, aP (точка мира), aG (нормаль грани). */
export interface LightKit {
  /** Функции и #define. Обязательна vec3 artZone( vec3 p ): вес трёх мест макета; в третьем (z) работает источник three №0 с тенью. */
  common: string;
  /** Блок света после карты окружения: добавляет к irradiance и radiance. */
  light: string;
  /** Свечение материалов kGLOW > 1.5: правит totalEmissiveRadiance. */
  glow: string;
  names(level: 0 | 1 | 2): Record<string, string>;
}
const COMMON = /* glsl */ `
uniform vec4 uArt[ ${artUniform.value.length} ]; uniform sampler2D tDetail, tRelief, tBrush, tFiber, tPat;
uniform mat3 normalMatrix; uniform vec4 uLook[ 7 ];
varying vec3 vArtP, vArtN;
#define kGRIME uLook[ 0 ].x
#define kSCRATCH uLook[ 0 ].y
#define kWEAR uLook[ 0 ].z
#define kDUST uLook[ 0 ].w
#define kPEEL uLook[ 1 ].xy
#define kFUZZ uLook[ 1 ].z
#define kTHIN uLook[ 1 ].w
#define kBRUSH uLook[ 2 ]
#define kFIBER uLook[ 3 ]
#define kUNDER uLook[ 4 ].rgb
#define kGLOW uLook[ 4 ].w
#define kSURF uLook[ 5 ].x
#define kGLASS uLook[ 5 ].y
#define kSKIN uLook[ 5 ].z
#define kLEAF uLook[ 5 ].w
#define kPAT uLook[ 6 ]
vec2 artUV( vec3 p, vec3 n ) { vec3 q = abs( n ); return q.y > max( q.x, q.z ) ? p.xz : q.x > q.z ? p.zy + 0.31 : p.xy + 0.63; }
float artHash( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float artSpec( vec3 N, vec3 V, vec3 l, float al, float NV ) {
  vec3 h = normalize( V + l ); float nh = clamp( dot( N, h ), 0.0, 1.0 ), nl = clamp( dot( N, l ), 0.0, 1.0 ), a2 = al * al, k = al * 0.5;
  return a2 / ( 3.1416 * pow( nh * nh * ( a2 - 1.0 ) + 1.0, 2.0 ) ) * 0.25 / ( ( NV * ( 1.0 - k ) + k ) * ( nl * ( 1.0 - k ) + k ) ) * nl;
}
/* рассеяние: у кожи красный заходит за край тени дальше синего, поэтому и пластина, и глаз видят живое лицо */
vec3 artDiff( float nl, float wrap ) { return mix( vec3( max( nl * ( 1.0 - wrap ) + wrap, 0.0 ) ), max( ( vec3( nl ) + vec3( 0.30, 0.20, 0.16 ) ) / vec3( 1.30, 1.20, 1.16 ), 0.0 ), kSKIN ); }
`;
/** Фактура: после нормалей и до расчёта света. */
const SURFACE = /* glsl */ `
  vec3 aP = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz, aG = ( vec4( nonPerturbedNormal, 0.0 ) * viewMatrix ).xyz;
  vec3 aO = normalize( vArtN ); vec2 aU = artUV( vArtP, aO );
  /* ветви по униформам: на всю палитру одна программа, ненужное карта не читает */
  vec3 aD = vec3( 0.5 ), aD2 = vec3( 0.5 );
  if ( kSURF > 0.5 ) {
    aD = texture2D( tDetail, aU * 0.31 ).rgb; aD2 = texture2D( tDetail, aU * 1.37 + 0.37 ).rgb;
    float k = ( ( aD.r - 0.5 ) * 0.8 + ( aD2.r - 0.5 ) * 0.35 + ( aD2.g - 0.5 ) * 0.22 ) * kGRIME;
    diffuseColor.rgb *= clamp( 1.0 + k, 0.3, 1.5 ); roughnessFactor = clamp( roughnessFactor - k * 0.35, 0.04, 1.0 );
    k = aD2.b * kSCRATCH; roughnessFactor = min( roughnessFactor + k * 0.25, 1.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.03, k * 0.5 );
  }
  if ( kBRUSH.y > 0.0 ) {
    vec3 s = texture2D( tBrush, aU * kBRUSH.y ).rgb; float k = ( ( s.r - 0.5 ) * 0.75 + ( s.g - 0.5 ) * 0.5 ) * kBRUSH.x;
    diffuseColor.rgb *= 1.0 + k; roughnessFactor = clamp( roughnessFactor + k * 0.45, 0.05, 1.0 );
  }
  if ( kFIBER.w > 0.0 )
    diffuseColor.rgb *= 1.0 + dot( texture2D( tFiber, aU * kFIBER.w ).rgb - vec3( 0.45, 0.55, 0.70 ), kFIBER.rgb );
  vec3 aB = vec3( 0.0 );
  if ( kPAT.x > 0.0 ) { /* покрытие: плиток на метр, 1 — цветная карта, 2 — нормаль и яркость */
    vec3 s = texture2D( tPat, ( kPAT.w > 0.5 ? artUV( aP, aG ) : aU ) * kPAT.x ).rgb;
    if ( kPAT.y < 1.5 ) diffuseColor.rgb *= pow( s, vec3( 2.2 ) ) * 1.6;
    else { diffuseColor.rgb *= s.b * s.b * 1.6; aB += vec3( s.rg * 2.0 - 1.0, 0.0 ) * kPAT.z; roughnessFactor = mix( 0.85, roughnessFactor, smoothstep( 0.55, 0.72, s.b ) ); }
  }
  if ( kSURF > 0.5 && kPEEL.x > 0.0 ) aB.xy += ( texture2D( tRelief, aU * kPEEL.y ).rg * 2.0 - 1.0 ) * kPEEL.x;
  if ( aB.x != 0.0 || aB.y != 0.0 ) { vec3 w = abs( kPAT.w > 0.5 ? aG : aO );
    aB = w.y > max( w.x, w.z ) ? vec3( aB.x, 0.0, aB.y ) : w.x > w.z ? vec3( 0.0, aB.y, aB.x ) : vec3( aB.xy, 0.0 );
    normal = normalize( normal + normalMatrix * aB ); }
  if ( kSURF > 0.5 ) {
  /* выпуклое ребро: нормаль расходится быстрее, чем точка */
  if ( kWEAR > 0.0 ) { vec3 nx = dFdx( nonPerturbedNormal ), ny = dFdy( nonPerturbedNormal ), px = dFdx( vViewPosition ), py = dFdy( vViewPosition );
    float c = -( dot( nx, px ) + dot( ny, py ) ) / max( dot( px, px ) + dot( py, py ), 1e-9 );
    float k = smoothstep( 60.0, 190.0, c ) * smoothstep( 0.50, 0.72, aD2.r * 0.6 + aD.r * 0.5 ) * kWEAR;
    diffuseColor.rgb = mix( diffuseColor.rgb, kUNDER, k * 0.65 ); roughnessFactor = mix( roughnessFactor, 0.45, k ); }
  { float k = ( 1.0 - smoothstep( 0.0, 0.20, aP.y + ( aD.r - 0.5 ) * 0.14 ) ) * ( 1.0 - abs( aG.y ) * 0.6 );
    k *= kDUST; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.40, 0.36, 0.30 ), k * 0.4 ); roughnessFactor = mix( roughnessFactor, 0.9, k ); metalnessFactor *= 1.0 - k * 0.7; }
  }`;
let done = false;
const MAPS: Record<string, THREE.Texture> = {};
export function patchStandard(tex: (n: string) => THREE.Texture | null, level: 0 | 1 | 2, kit: LightKit) {
  if (done) return;
  done = true;
  // яркое сохраняет цвет: рубин не белеет. То же число в post-shaders.ts
  THREE.ShaderChunk.tonemapping_pars_fragment = swap(THREE.ShaderChunk.tonemapping_pars_fragment, 'const float Desaturation = 0.15;', 'const float Desaturation = 0.06;');
  const P = THREE.ShaderLib.physical;
  P.uniforms.uArt = artUniform;
  // у чужих материалов без dress() все особенности нулевые
  P.uniforms.uLook = { value: Array.from({ length: 7 }, (_, i) => new THREE.Vector4(0, 0, 0, i === 5 ? 0 : 1)) };
  for (const [u, n] of [
    ['tDetail', 'detail'],
    ['tRelief', 'relief'],
    ['tBrush', 'brush'],
    ['tFiber', 'fiber'],
  ])
    P.uniforms[u] = { value: sharedTexture(tex(n)) ?? blank() };
  for (const n of PATS) {
    MAPS[n] = sharedTexture(tex(n)) ?? blank();
    MAPS[n].anisotropy = 8;
  }
  P.uniforms.tPat = { value: blank() };
  // чужой материал без dress() получает те же программы, что библиотечный
  THREE.MeshStandardMaterial.prototype.onBeforeCompile = setLook;
  let v = P.vertexShader;
  v = swap(v, '#include <common>', '#include <common>\nvarying vec3 vArtP, vArtN;');
  v = swap(
    v,
    'vViewPosition = - mvPosition.xyz;',
    `vViewPosition = - mvPosition.xyz; vArtP = position; vArtN = normal;
	#ifdef USE_INSTANCING
	  vArtP += instanceMatrix[ 3 ].xyz;
	#endif`,
  );
  P.vertexShader = v;
  let s = P.fragmentShader;
  s = swap(s, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SURFACE);
  s = swap(
    s,
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n' + kit.glow,
  );
  // источник three №0 светит только в третьем месте макета (улица), остальные дают городу одни карты теней
  const loop = /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_DIR_LIGHTS[\s\S]+?#pragma unroll_loop_end/;
  if (!loop.test(THREE.ShaderChunk.lights_fragment_begin)) console.warn('Шейдер three изменился: солнце');
  s = swap(
    s,
    '#include <lights_fragment_begin>',
    THREE.ShaderChunk.lights_fragment_begin.replace(
      loop,
      () => `if ( artZone( aP + aG * 0.01 ).z > 0.5 ) {
		getDirectionalLightInfo( directionalLights[ 0 ], directLight );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
		directionalLightShadow = directionalLightShadows[ 0 ];
		directLight.color *= getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, 1.0, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}`,
    ),
  );
  // прожекторы three дают городу только карты теней: свет от них считает LightKit
  s = swap(s, '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
  s = swap(s, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + kit.light);
  s = swap(
    s,
    '#include <opaque_fragment>',
    `if ( kGLASS > 0.5 ) { /* стекло почти не рассеивает свет; зайчик на плоской панели ограничен */ totalSpecular = 0.6 * totalSpecular / ( 1.0 + totalSpecular ); float k = clamp( max( totalSpecular.r, max( totalSpecular.g, totalSpecular.b ) ), 0.0, 1.0 ), a = diffuseColor.a; diffuseColor.a = a + ( 1.0 - a ) * k;
      outgoingLight = ( ( totalDiffuse + totalEmissiveRadiance ) * a + totalSpecular ) / max( diffuseColor.a, 1e-3 ); }
  #include <opaque_fragment>`,
  );
  // общие функции стоят после карт теней: им нужны сэмплеры
  s = swap(s, '#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + COMMON + kit.common);
  const N = kit.names(level);
  P.fragmentShader = s.replace(/__([A-Z0-9]+)__/g, (_, k) => N[k]);
}
interface Dressed {
  artLook?: THREE.Vector4[];
  artPat?: THREE.Texture;
}
/** Подставить числа материала; функция одна на всех, поэтому программы у материалов общие. */
export function setLook(this: THREE.Material, p: THREE.WebGLProgramParametersWithUniforms) {
  const m = this as Dressed;
  if (m.artLook) p.uniforms.uLook = { value: m.artLook };
  if (m.artPat) p.uniforms.tPat = { value: m.artPat };
}
/** Включить особенности материала; clone() их сохраняет. surf — фактура (на слабых телефонах выключена, рисунок покрытий остаётся). */
export function dress<M extends THREE.MeshStandardMaterial>(m: M, k: Look, surf = true): M {
  const v = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w),
    under = new THREE.Color(k.under ?? 0x9a9c98),
    fk = k.fiberK ?? 0.3;
  const q = m as Dressed;
  q.artLook = [
    v(k.grime, k.scratch, k.wear, k.dust),
    v(k.peel, 1 / (k.peelT ?? 0.32), k.fuzz, k.thin),
    v(k.brush, surf && k.brush ? 1 / (k.brushT ?? 0.5) : 0),
    v(k.fiber === 1 ? fk : 0, k.fiber === 2 ? fk : 0, k.fiber === 3 ? fk : 0, surf && k.fiber ? 1 / (k.fiberT ?? 0.4) : 0),
    v(under.r, under.g, under.b, k.glow),
    v(surf && !k.glow && !k.glass ? 1 : 0, k.glass ? 1 : 0, k.skin, k.leaf ? 1 : 0),
    v(k.pat ? 1 / (k.patT ?? 1) : 0, k.patN ? 2 : 1, k.patN, k.patWorld ? 1 : 0),
  ];
  if (k.pat) q.artPat = MAPS[k.pat];
  m.onBeforeCompile = setLook;
  m.clone = (() => {
    const c = new (m.constructor as new () => M)().copy(m);
    c.defines = { ...m.defines };
    return dress(c, k, surf);
  }) as never;
  return m;
}
