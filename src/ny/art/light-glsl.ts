// Свет вечерней лаборатории. Черновик ведущего: янтарные фонари, белая лампа, луч увеличителя, лампы лофта и выставки. Дальше ведёт художник.
import { f, v3, type LightKit } from '../../art/shade';
import { AT, LAB, LOFT, RAIL } from '../layout';
/** Имена ячеек поверх общего массива uArt (src/art/shared.ts).
 * ENV: янтарный, белый, луч, глаз. HALL: лампы лофта, выставка, вывеска, поезд. AMB: оттенок и сила рассеянного света. AMBER, WARM: цвет и сила. BEAM: точка объектива и сила. */
export const N = { ENV: 0, HALL: 1, AMB: 2, AMBER: 3, WARM: 4, BEAM: 5, TIME: 6 } as const;
const COMMON = /* glsl */ `
#define nENV uArt[ ${N.ENV} ]
#define nHALL uArt[ ${N.HALL} ]
#define nAMB uArt[ ${N.AMB} ]
#define nAMBER uArt[ ${N.AMBER} ]
#define nWARM uArt[ ${N.WARM} ]
#define nBEAM uArt[ ${N.BEAM} ]
/* места макета: лофт, тёмная комната, улица за окнами и наружные бока */
vec3 artZone( vec3 p ) {
  float o = max( max( step( p.z, ${f(LOFT.z0 - 0.12)} ), step( p.x, ${f(LOFT.x0 - 0.12)} ) ), step( ${f(LAB.x1 + 0.12)}, p.x ) ), l = step( ${f((LOFT.x1 + LAB.x0) / 2)}, p.x ) * ( 1.0 - o );
  return vec3( ( 1.0 - l ) * ( 1.0 - o ), l, o );
}
/* точечная лампа: направление и ослабление */
vec4 nPoint( vec3 c, vec3 p, float soft ) { vec3 l = c - p; float d = dot( l, l ); return vec4( l / ( sqrt( d ) + 1e-4 ), 1.0 / ( soft + d ) ); }
`;
const LIGHT = /* glsl */ `
  { vec3 N = ( vec4( normal, 0.0 ) * viewMatrix ).xyz, V = normalize( cameraPosition - aP );
    float NV = clamp( dot( N, V ), 1e-3, 1.0 ), al = max( material.roughness * material.roughness, 0.004 );
    vec3 zone = artZone( aP + aG * 0.01 ), E = vec3( 0.0 ), S = vec3( 0.0 );
    float amber = nENV.x * ( 1.0 - nENV.y );
    vec3 amb = zone.x * nWARM.rgb * ( 0.10 + 0.5 * nHALL.x ) + zone.y * mix( nAMBER.rgb * 0.05 * amber, vec3( 0.6 ), nENV.y ) + zone.z * vec3( 0.10, 0.13, 0.2 );
    irradiance *= nAMB.rgb * nAMB.w * amb; radiance *= nAMB.rgb * nAMB.w * amb;
    vec4 l; vec3 c;
    #define nADD( q ) E += c * l.w * max( dot( N, l.xyz ) * ( 1.0 - q ) + q, 0.0 ); S += c * l.w * min( artSpec( N, V, l.xyz, al + 0.05, NV ), 6.0 );
    if ( zone.x > 0.5 ) {
      c = nWARM.rgb * nWARM.w * nHALL.x; l = nPoint( vec3( -3.4, 2.6, 0.6 ), aP, 0.5 ); nADD( 0.2 ) l = nPoint( vec3( -1.2, 2.6, 0.6 ), aP, 0.5 ); nADD( 0.2 )
      c = nWARM.rgb * nWARM.w * nHALL.y * 0.8; l = nPoint( vec3( clamp( aP.x, ${f(RAIL.x0)}, ${f(RAIL.x1)} ), 2.55, -1.55 ), aP, 0.35 ); nADD( 0.05 )
    }
    if ( zone.y > 0.5 ) {
      c = nAMBER.rgb * nAMBER.w * amber; l = nPoint( ${v3(AT.lampA[0], AT.lampA[1], AT.lampA[2] + 0.12)}, aP, 0.2 ); nADD( 0.1 ) l = nPoint( ${v3(AT.lampB[0], AT.lampB[1], AT.lampB[2] + 0.12)}, aP, 0.2 ); nADD( 0.1 )
      c = vec3( 1.0, 0.95, 0.86 ) * 5.0 * nENV.y; l = nPoint( ${v3(...AT.bulb)}, aP, 0.4 ); nADD( 0.15 )
      /* отсвет от листа под лучом */ c = vec3( 1.0, 0.92, 0.78 ) * 0.05 * nBEAM.w; l = nPoint( ${v3(AT.easel[0], AT.easel[1] + 0.05, AT.easel[2])}, aP, 0.06 ); nADD( 0.2 )
    }
    irradiance += E; radiance += S;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance = clearcoatRadiance * nAMB.rgb * nAMB.w * amb + S;
    #endif
  }`;
export const kit: LightKit = {
  common: COMMON,
  light: LIGHT,
  /** kGLOW 2 — янтарное стекло фонаря, 3 — вывеска. */
  glow: `  if ( kGLOW > 2.5 ) totalEmissiveRadiance *= 0.1 + 0.9 * nHALL.z; else if ( kGLOW > 1.5 ) totalEmissiveRadiance *= 0.05 + nENV.x * ( 1.0 - nENV.y );`,
  names: () => ({}),
};
