// Свет ателье: северное остекление со шторами, рубиновый фонарь и жёлтое окно тёмной комнаты, солнце только на балконе.
// Источники three дают тени: солнце балкона (0), боковое (1) и верхнее (2) окно, см. lights.ts.
import { f, v3, type LightKit } from '../../art/shade';
import { A } from '../../art/shared';
import { AT, GLASS, GROUND, LAB, LENS, SEATS } from '../layout';
const G = GLASS;
const COMMON = /* glsl */ `
#define aENV uArt[ ${A.ENV} ]
#define aFILL uArt[ ${A.FILL} ]
#define aFCOL uArt[ ${A.FCOL} ]
#define aSKY uArt[ ${A.SKY} ]
#define aRUBY uArt[ ${A.RUBY} ]
#define aYEL uArt[ ${A.YEL} ]
#define aZONE uArt[ ${A.ZONE} ]
#define aETINT uArt[ ${A.ETINT} ]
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
export const kit: LightKit = {
  common: COMMON,
  light: LIGHT,
  glow: `  if ( kGLOW > 2.5 ) totalEmissiveRadiance *= 1.0 - aENV.z; /* жёлтое окно */
  else if ( kGLOW > 1.5 ) { /* рубиновое стекло: за ним фитиль, к краям густой красный */
    vec3 q = aP - ${v3(AT.lamp[0], AT.lamp[1] - 0.03, AT.lamp[2])}; float k = exp( -( q.x * q.x * 1.5 + q.y * q.y ) * 130.0 );
    totalEmissiveRadiance = ( totalEmissiveRadiance * ( 0.30 + 0.42 * k ) + vec3( 0.0, 0.085, 0.012 ) * k * k ) * ( 0.04 + 0.96 * aENV.z ) * mix( 1.5, 1.0, aENV.w ); }`,
  names: level => ({

    TAPS: String([6, 10, 16][level]), POOL: String(A.POOL), ZONE: String(A.ZONE), SHAD: String(A.SHAD), LENS: v3(...LENS), SEAT: `${f(SEATS.clemence.at[0])}, ${f(SEATS.clemence.at[1])}`,
    X0: f(G.x0 + 0.6), X1: f(G.x1 - 0.6), YS: f((G.y0 + G.y1) / 2 + 0.1), ZS: f(G.z1), YR: f((G.y1 + G.y2) / 2), ZR: f((G.z1 + G.z2) / 2),
  }),
};
