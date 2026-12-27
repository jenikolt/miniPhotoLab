// Правка стандартного материала three, одна на всё приложение: северное остекление со шторами, рубиновый и жёлтый свет тёмной комнаты,
// солнце только на балконе, фактура краски, металла, ткани и покрытий. Меняется ShaderLib, поэтому действует и на чужие MeshStandardMaterial, и на clone().
// Источники three дают только тени и небо: солнце балкона, боковое и верхнее окно ателье (lights.ts). Сам свет окон и ламп считается здесь по формулам.
import * as THREE from 'three';
import { AT, GLASS, GROUND, LAB, LENS, SEATS } from '../core/layout';
import { A, artUniform, blank, sharedTexture } from './shared';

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
  /** рисунок покрытия: карта, метров на плитку, сила рельефа (0 — карта цветная), по миру ли */ pat?: 'parquet' | 'tile' | 'wallpaper' | 'lace';
  patT?: number;
  patN?: number;
  patWorld?: boolean;
  /** светится: 1 — всегда, 2 — рубиновый фонарь, 3 — жёлтое окно тёмной комнаты */ glow?: 1 | 2 | 3;
  /** прозрачное: блики плотнее самого стекла */ glass?: boolean;
}
export const swap = (src: string, a: string, b: string) => {
  if (!src.includes(a)) console.warn('Шейдер three изменился:', a);
  return src.replace(a, () => b);
};
const f = (v: number) => v.toFixed(4),
  v3 = (x: number, y: number, z: number) => `vec3( ${f(x)}, ${f(y)}, ${f(z)} )`;
const G = GLASS;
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
#define kPAT uLook[ 6 ]
#define aENV uArt[ ${A.ENV} ]
#define aFILL uArt[ ${A.FILL} ]
#define aFCOL uArt[ ${A.FCOL} ]
#define aSKY uArt[ ${A.SKY} ]
#define aRUBY uArt[ ${A.RUBY} ]
#define aYEL uArt[ ${A.YEL} ]
#define aZONE uArt[ ${A.ZONE} ]
#define aETINT uArt[ ${A.ETINT} ]
vec2 artUV( vec3 p, vec3 n ) { vec3 q = abs( n ); return q.y > max( q.x, q.z ) ? p.xz : q.x > q.z ? p.zy + 0.31 : p.xy + 0.63; }
float artHash( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float artSpec( vec3 N, vec3 V, vec3 l, float al, float NV ) {
  vec3 h = normalize( V + l ); float nh = clamp( dot( N, h ), 0.0, 1.0 ), nl = clamp( dot( N, l ), 0.0, 1.0 ), a2 = al * al, k = al * 0.5;
  return a2 / ( 3.1416 * pow( nh * nh * ( a2 - 1.0 ) + 1.0, 2.0 ) ) * 0.25 / ( ( NV * ( 1.0 - k ) + k ) * ( nl * ( 1.0 - k ) + k ) ) * nl;
}
/* рассеяние: у кожи красный заходит за край тени дальше синего, поэтому и пластина, и глаз видят живое лицо */
vec3 artDiff( float nl, float wrap ) { return mix( vec3( max( nl * ( 1.0 - wrap ) + wrap, 0.0 ) ), max( ( vec3( nl ) + vec3( 0.30, 0.20, 0.16 ) ) / vec3( 1.30, 1.20, 1.16 ), 0.0 ), kSKIN ); }
#if NUM_DIR_LIGHT_SHADOWS > 2
/* мягкая тень от большого окна: у модели узкая, на полу и заднике широкая. r — размытие в долях карты */
float artSoft( sampler2DShadow m, vec4 c, float r, float bias ) {
  vec3 q = c.xyz / c.w; if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0 ) return 1.0;
  /* объектив копит кадры: для него зерно каждый раз своё и на снимке исчезает */
  float a = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) + ( distance( cameraPosition, __LENS__ ) < 0.01 ? uArt[ __ZONE__ ].z * 7.31 : 0.0 ) ), s = 0.0;
  for ( int i = 0; i < __TAPS__; i ++ ) { float k = ( float( i ) + 0.5 ) / __TAPS__.0, b = a + float( i ) * 2.39996; s += texture( m, vec3( q.xy + vec2( cos( b ), sin( b ) ) * sqrt( k ) * r, q.z - bias - r * 0.02 ) ); }
  /* к краю карты тень сходит на нет */
  vec2 e = min( q.xy, 1.0 - q.xy ); return mix( 1.0, s / __TAPS__.0, smoothstep( 0.0, 0.06, min( e.x, e.y ) ) );
}
#endif
/* места макета: ателье, тёмная комната, балкон и улица */
vec3 artZone( vec3 p ) {
  float o = max( step( p.z, -2.33 ), step( p.x, -4.68 ) ), b = max( step( ${f(LAB.x1 + 0.05)}, p.x ), o );
  /* торец подставки во всю ширину одного света */ b *= 1.0 - step( 2.21, p.z ) * step( p.y, 0.02 );
  float l = step( ${f(LAB.x0 - 0.05)}, p.x ) * step( p.z, ${f(LAB.z1 + 0.1)} ) * step( -0.02, p.y ) * ( 1.0 - b );
  return vec3( ( 1.0 - l ) * ( 1.0 - b ), l, b );
}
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
/** Свои источники. Идёт после карты окружения. */
const LIGHT = /* glsl */ `
  { vec3 N = ( vec4( normal, 0.0 ) * viewMatrix ).xyz, V = normalize( cameraPosition - aP );
    float NV = clamp( dot( N, V ), 1e-3, 1.0 ), al = max( material.roughness * material.roughness, 0.004 ), roof = aENV.x, side = aENV.y, ruby = aENV.z;
    vec3 E = vec3( 0.0 ), S = vec3( 0.0 ), zone = artZone( aP + aG * 0.01 );
    /* общий рассеянный свет: в ателье зависит от штор, в тёмной комнате почти нет */
    float amb = zone.x * ( 0.10 + 0.62 * roof + 0.13 * side ) + zone.y * mix( 0.42, 0.036, ruby ) + zone.z;
    vec3 tone = mix( vec3( 1.0 ), mix( vec3( 1.0, 0.955, 0.885 ), vec3( 1.0, 0.17, 0.055 ), ruby ), zone.y );
    irradiance *= aETINT.rgb * amb * tone; radiance *= aETINT.rgb * amb * tone;
    { float c = mix( 0.80, 1.0, smoothstep( 0.0, 0.35, aP.y + abs( N.y ) * 0.4 ) ) * mix( 0.82, 1.0, smoothstep( 0.0, 0.6, aP.z + 2.2 + max( N.z, 0.0 ) * 0.7 ) ); if ( aP.y < -0.02 ) c = 1.0; irradiance *= c; }
    /* заполняющий свет от зрителя: без тени */
    { float fl = aFILL.w * clamp( dot( N, aFILL.xyz ) * 0.72 + 0.28, 0.0, 1.0 ) * ( zone.x * ( 0.10 + 0.8 * roof + 0.10 * side ) + zone.y * mix( 0.5, 0.03, ruby ) + zone.z * 0.5 ); E += aFCOL.rgb * tone * fl; S += aFCOL.rgb * tone * fl * artSpec( N, V, aFILL.xyz, al + 0.12, NV ) * 0.5; }
    if ( zone.x > 0.5 ) {
      /* остекление — две большие мягкие плоскости: отвесная (бок) и скат крыши (верх). Верх светит спереди сверху, бок — почти сбоку */
      float far = smoothstep( 0.30, 1.0, distance( aP.xz, vec2( __SEAT__ ) ) );
      vec2 own = vec2( 1.0 ); /* собственная тень модели от бока и верха, запечённая в вершинах: люди подставляют своё */
      for ( int i = 0; i < 2; i ++ ) {
        float k = i == 0 ? side : roof; if ( k < 0.004 ) continue;
        vec3 c = i == 0 ? vec3( clamp( aP.x + 0.28, __X0__, __X1__ ), __YS__, __ZS__ ) : vec3( clamp( aP.x + 1.05, __X0__, __X1__ ), __YR__, __ZR__ );
        vec3 m = i == 0 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, -0.832, 0.555 ), l = c - aP; float d2 = dot( l, l ), d = sqrt( d2 ); l /= d;
        float e = k * aSKY.w * max( -dot( l, m ) * 0.9 + 0.1, 0.0 ) / ( 1.3 + d2 ) * ( i == 0 ? aFCOL.w : 1.55 ), sh = 1.0;
        #if NUM_DIR_LIGHT_SHADOWS > 2
          if ( i == 0 ) sh = artSoft( directionalShadowMap[ 1 ], vDirectionalShadowCoord[ 1 ], mix( 0.016, 0.085, far ) * uArt[ __SHAD__ ].x, uArt[ __SHAD__ ].z );
          else sh = artSoft( directionalShadowMap[ 2 ], vDirectionalShadowCoord[ 2 ], mix( 0.020, 0.095, far ) * uArt[ __SHAD__ ].y, uArt[ __SHAD__ ].w );
        #endif
        sh = min( sh, i == 0 ? own.x : own.y );
        /* большое окно огибает предмет: полной черноты нет */
        vec3 t = mix( vec3( sh ), pow( vec3( sh ), vec3( 0.80, 1.0, 1.06 ) ), kSKIN );
        E += aSKY.rgb * e * artDiff( dot( N, l ), 0.12 ) * mix( vec3( 1.0 ), t, 0.86 ); S += aSKY.rgb * e * min( artSpec( N, V, l, al + 0.10, NV ), 5.0 ) * 0.6 * ( 0.25 + 0.75 * sh );
      }
    }
    if ( zone.y > 0.5 ) {
      /* рубиновый фонарь */
      vec3 l = ${v3(AT.lamp[0], AT.lamp[1], AT.lamp[2] + 0.1)} - aP; float d2 = dot( l, l ); l /= sqrt( d2 ) + 1e-4;
      float k = aRUBY.w * ruby / ( 0.16 + d2 ) * ( 0.35 + 0.65 * smoothstep( -0.5, 0.4, -l.z + 0.6 ) );
      /* крупно светится одна ванночка, стол уходит в темноту */ { vec4 o = uArt[ __POOL__ ]; vec2 q = ( aP.xz - o.xy ) / vec2( 0.155, 0.185 ); float r = dot( q, q ); k *= mix( 1.0, 0.13 + o.z * exp( -r * r * 0.9 ), o.w ); }
      /* рядом с фонарём свет рыжее, вдали густой: в темноте видно форму, а не заливку */ vec3 rc = aRUBY.rgb * k + vec3( 0.0, 0.115, 0.062 ) * k * k / ( k + 0.8 );
      E += rc * artDiff( dot( N, l ), 0.10 ); S += ( rc + vec3( 0.0, 0.05, 0.02 ) * k ) * min( artSpec( N, V, l, al + 0.04, NV ), 8.0 ) * 0.8;
      /* окно под жёлтой занавеской в задней стене справа */
      l = ${v3(2.75, 1.9, -2.05)} - aP; d2 = dot( l, l ); l /= sqrt( d2 ) + 1e-4; k = aYEL.w * ( 1.0 - ruby ) / ( 0.6 + d2 );
      E += aYEL.rgb * k * max( dot( N, l ) * 0.8 + 0.2, 0.0 ); S += aYEL.rgb * k * min( artSpec( N, V, l, al + 0.08, NV ), 6.0 ) * 0.7;
    }
    /* под чёрной накидкой вокруг матового стекла темно; объектив этого не видит */
    { float k = uArt[ __ZONE__ ].y * step( ${f(GROUND[0])}, cameraPosition.x ) * step( distance( cameraPosition, ${v3(...GROUND)} ), 1.6 ); k = 1.0 - 0.93 * k; irradiance *= k; radiance *= k; E *= k; S *= k; }
    radiance += irradiance * metalnessFactor * 0.10;
    E += ( irradiance + E ) * ( kFUZZ * ( 1.0 - NV ) * ( 1.0 - NV ) + kTHIN * 0.22 );
    irradiance += E; radiance += S;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance = clearcoatRadiance * aETINT.rgb * amb * tone + S;
    #endif
  }`;
let done = false;
const MAPS: Record<string, THREE.Texture> = {};
export function patchStandard(tex: (n: string) => THREE.Texture | null, level: number) {
  if (done) return;
  done = true;
  // яркое сохраняет цвет: рубин не белеет. То же число в post-shaders.ts
  THREE.ShaderChunk.tonemapping_pars_fragment = swap(THREE.ShaderChunk.tonemapping_pars_fragment, 'const float Desaturation = 0.15;', 'const float Desaturation = 0.06;');
  const P = THREE.ShaderLib.physical;
  P.uniforms.uArt = artUniform;
  // у чужих материалов без dress() все особенности нулевые
  P.uniforms.uLook = { value: Array.from({ length: 7 }, () => new THREE.Vector4()) };
  for (const [u, n] of [
    ['tDetail', 'detail'],
    ['tRelief', 'relief'],
    ['tBrush', 'brush'],
    ['tFiber', 'fiber'],
  ])
    P.uniforms[u] = { value: sharedTexture(tex(n)) ?? blank() };
  for (const n of ['parquet', 'tile', 'wallpaper', 'lace']) {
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
    `#include <emissivemap_fragment>
  if ( kGLOW > 2.5 ) totalEmissiveRadiance *= 1.0 - aENV.z; /* жёлтое окно */
  else if ( kGLOW > 1.5 ) { /* рубиновое стекло: за ним фитиль, к краям густой красный */
    vec3 q = aP - ${v3(AT.lamp[0], AT.lamp[1] - 0.03, AT.lamp[2])}; float k = exp( -( q.x * q.x * 1.5 + q.y * q.y ) * 130.0 );
    totalEmissiveRadiance = ( totalEmissiveRadiance * ( 0.30 + 0.42 * k ) + vec3( 0.0, 0.085, 0.012 ) * k * k ) * ( 0.04 + 0.96 * aENV.z ) * mix( 1.5, 1.0, aENV.w ); }`,
  );
  // своё место у каждого света three: 0 — солнце балкона, 1 и 2 — только тени окон ателье
  // солнце светит с юга, от зрителя: в комнаты через снятую стену оно не попадает, только на балкон и крыши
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
  s = swap(s, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + LIGHT);
  s = swap(
    s,
    '#include <opaque_fragment>',
    `if ( kGLASS > 0.5 ) { /* стекло почти не рассеивает свет; зайчик на плоской панели ограничен */ totalSpecular = 0.6 * totalSpecular / ( 1.0 + totalSpecular ); float k = clamp( max( totalSpecular.r, max( totalSpecular.g, totalSpecular.b ) ), 0.0, 1.0 ), a = diffuseColor.a; diffuseColor.a = a + ( 1.0 - a ) * k;
      outgoingLight = ( ( totalDiffuse + totalEmissiveRadiance ) * a + totalSpecular ) / max( diffuseColor.a, 1e-3 ); }
  #include <opaque_fragment>`,
  );
  // общие функции стоят после карт теней: им нужны сэмплеры
  s = swap(s, '#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + COMMON);
  const N: Record<string, string> = {
    TAPS: String([6, 10, 16][level]), POOL: String(A.POOL), ZONE: String(A.ZONE), SHAD: String(A.SHAD), LENS: v3(...LENS), SEAT: `${f(SEATS.clemence.at[0])}, ${f(SEATS.clemence.at[1])}`,
    X0: f(G.x0 + 0.6), X1: f(G.x1 - 0.6), YS: f((G.y0 + G.y1) / 2 + 0.1), ZS: f(G.z1), YR: f((G.y1 + G.y2) / 2), ZR: f((G.z1 + G.z2) / 2),
  };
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
    v(surf && !k.glow && !k.glass ? 1 : 0, k.glass ? 1 : 0, k.skin),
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
