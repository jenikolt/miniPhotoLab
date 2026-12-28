// Шейдеры печати увеличителем. Формулы повторяют paper.ts один к одному.
import { NOISE } from './passes';
/** Тень инструмента: сколько света доходит до точки листа 0..1. Повторяет shadow() из enlarger.ts. uTool: вид, размер; uAt: u, v (вниз), мягкость. */
const SHADOW = /* glsl */ `
uniform vec3 uTool, uAt; uniform float uRatio;
float disc( vec2 q, float r, float s ) { return 1.0 - smoothstep( r - s, r + s, length( q ) ); }
float shadow( vec2 p ) {
  int k = int( uTool.x + 0.5 ); if ( k == 0 ) return 1.0;
  vec2 q = ( p - uAt.xy ) * vec2( uRatio, 1.0 ); float r = uTool.y, s = uAt.z;
  if ( k == 1 ) return 1.0 - disc( q, r, s );
  if ( k == 2 ) return ( 1.0 - disc( q * vec2( 1.0, 0.8 ), r * 1.25, s ) ) * ( 1.0 - ( 1.0 - smoothstep( r * 0.55 - s, r * 0.55 + s, abs( q.x ) ) ) * smoothstep( -s, s, q.y ) );
  if ( k == 3 ) return disc( q, r, s );
  return 1.0 - smoothstep( -s, s, q.y );
}`;
/** MODE 0 — отпечаток, 1 — луч на листе, 2 — зерно в глазке лупы, 3 — контактный лист (и он же под лупой), 4 — полоска: пять выдержек одного места. */
export const PRINT = /* glsl */ `
precision highp float; varying vec2 vUv;
uniform sampler2D tNeg, tMap, tMarks; uniform int uMode;
uniform float uHas, uLight, uS, uDev, uUneven, uFlash, uSoft, uWet, uPunch, uNegRatio, uGlow, uFrames, uSeed; uniform vec4 uCrop, uView, uBand; uniform vec3 uTint; uniform float uSteps[ 5 ], uGrades[ 5 ];
${NOISE}
${SHADOW}
float grow( float t ) { return min( 1.04, ( 1.0 - exp( -2.6 * t ) ) / 0.92572642 ); }
float lag( float t ) { return t < 1.0 ? 0.42 * log( max( t, 0.02 ) ) * 0.4342945 : min( 0.05, 0.05 * ( t - 1.0 ) ); }
float veil( float t, float f ) { return 0.03 * max( 0.0, t - 1.6 ) + 1.7 * f; }
float density( float x, float s, float t, float f ) {
  if ( t <= 0.0 ) return 0.04;
  float p = 1.86 * grow( t ) / ( 1.0 + exp( 0.842 - s * ( x + lag( t ) ) ) ); return 0.04 + p + veil( t, f ) * ( 1.0 - p / 1.953 );
}
/* негатив: q — доли кадра, y вниз. Наводка мажет по кружку, зерно остаётся резким только при верной наводке */
float film( vec2 q, float soft ) {
  float d;
  if ( soft < 0.02 ) d = texture2D( tNeg, vec2( q.x, 1.0 - q.y ) ).r;
  else { d = 0.0; float a0 = hash( gl_FragCoord.xy ) * 6.2832; for ( int i = 0; i < 14; i ++ ) { float k = sqrt( ( float( i ) + 0.5 ) / 14.0 ), a = a0 + float( i ) * 2.4; vec2 o = vec2( cos( a ), sin( a ) * uNegRatio ) * k * soft * 0.026; d += texture2D( tNeg, vec2( q.x + o.x, 1.0 - q.y - o.y ), 1.0 ).r; } d /= 14.0; }
  return d * 2.2;
}
float grain( vec2 q, float D, float soft ) {
  vec2 g = q * vec2( uNegRatio, 1.0 ) * 760.0; float n = ( vnoise( g ) - 0.5 ) * 0.9 + ( vnoise( g * 2.3 + 9.0 ) - 0.5 ) * 0.6;
  return n * 0.085 * sqrt( clamp( D, 0.05, 1.6 ) ) * ( 1.0 - smoothstep( 0.05, 0.6, soft ) );
}
vec3 paper( float P, vec2 uv ) {
  /* чуть тёплый серебряный тон, бумага матовая */
  vec3 c = vec3( 0.955, 0.94, 0.905 ) * pow( vec3( 10.0 ), -( P - 0.04 ) * vec3( 0.985, 1.0, 1.02 ) );
  c *= 0.99 + 0.02 * vnoise( uv * vec2( 310.0, 250.0 ) ); return pow( c, vec3( 1.0 + uPunch ) );
}
float develop( vec2 uv ) { float n = ( vnoise( uv * vec2( 2.3, 1.9 ) + 1.7 + uSeed ) - 0.5 ) + 0.6 * ( vnoise( uv * vec2( 6.0, 5.0 ) + uSeed ) - 0.5 ); return max( 0.0, uDev * ( 1.0 + uUneven * n * 1.9 ) ); }
/* контакт: 3 полоски по 4 кадра, см. FILM в enlarger.ts. p — доли листа, y вниз */
vec3 contact( vec2 p ) {
  vec2 c = vec2( ( p.x - 0.0433 ) / 0.22835, ( p.y - 0.0640 ) / 0.2980 ), i = floor( c ), f = fract( c ); float P = 1.86;
  if ( i.x >= 0.0 && i.x < 4.0 && i.y >= 0.0 && i.y < 3.0 && f.y < 0.8928 ) {
    vec2 q = ( f - vec2( 0.028, 0.140 ) ) / vec2( 0.944, 0.6126 );
    P = 1.52; /* чистая плёнка */
    vec2 h = vec2( fract( f.x * 8.0 ) - 0.5, min( abs( f.y - 0.066 ), abs( f.y - 0.827 ) ) ); if ( abs( h.x ) < 0.23 && h.y < 0.034 ) P = 1.9;
    if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ) { vec2 a = ( i + q ) / vec2( 4.0, 3.0 ); float D = texture2D( tNeg, vec2( a.x, 1.0 - a.y ) ).r * 2.2; P = density( 0.85 - D, 5.6, 1.0, 0.0 ); }
  }
  vec3 k = paper( P, p ); vec4 m = texture2D( tMarks, vec2( p.x, 1.0 - p.y ) ); return mix( k, m.rgb / max( m.a, 0.001 ), m.a );
}
void main() {
  vec2 uv = vec2( vUv.x, 1.0 - vUv.y );
  if ( uMode == 3 ) {
    vec2 p = uView.xy + ( uv - 0.5 ) * uView.zw; float r = length( vUv - 0.5 ) * 2.0;
    vec3 c = contact( p ); if ( uView.z < 0.9 ) c *= 1.0 - 0.5 * smoothstep( 0.72, 1.0, r );
    gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 ); return;
  }
  if ( uMode == 2 ) {
    /* глазок: сильно увеличенная середина, видно само зерно */
    vec2 p = uv - 0.5; float r = length( p ) * 2.0; vec2 q = uCrop.xy + p * uCrop.zw * 0.16; float D = film( q, uSoft ), n = 0.0; vec2 g = q * vec2( uNegRatio, 1.0 ) * 760.0;
    float s = uSoft * 3.4; for ( int i = 0; i < 9; i ++ ) { float a = float( i ) * 2.4, k = sqrt( float( i ) / 9.0 ) * s; n += vnoise( g + vec2( cos( a ), sin( a ) ) * k ) - 0.5; } n /= 9.0;
    float t = pow( 10.0, -clamp( D + n * 1.5, 0.0, 2.2 ) ); vec3 c = uTint * ( 0.06 + 1.1 * t ) * smoothstep( 1.0, 0.93, r ); gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 ); return;
  }
  if ( uMode == 4 ) {
    float b = floor( uv.x * 5.0 ), f = fract( uv.x * 5.0 ); vec2 q = uBand.xy + ( vec2( f, uv.y ) - 0.5 ) * uBand.zw;
    bool on = uHas > 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0; float D = film( q, 0.0 ), T = uSteps[ int( b ) ];
    float P = on && T > 0.0 ? density( log( T * uLight ) * 0.4342945 + 0.85 - D - grain( q, D, 0.0 ), uGrades[ int( b ) ], uDev, uFlash ) : density( -9.0, uS, uDev, uFlash );
    vec3 c = paper( P, uv ); c = mix( c, vec3( 0.9 ), step( abs( f - 0.5 ), 0.5 ) * step( 0.494, abs( f - 0.5 ) ) * step( 0.02, uDev ) ); gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 ); return;
  }
  vec2 q = uCrop.xy + ( uv - 0.5 ) * uCrop.zw; bool on = uHas > 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0;
  float D = on ? film( q, uSoft ) : 9.0;
  if ( uMode == 1 ) {
    /* луч: негатив на белом листе, тёмное и светлое наоборот */
    float t = on ? pow( 10.0, -( D + grain( q, D, uSoft ) ) ) : uHas > 0.5 ? 0.0 : 0.8; vec2 c = uv - 0.5; float v = 1.0 - 0.5 * dot( c, c );
    vec3 k = uTint * t * v * uGlow * shadow( uv ); gl_FragColor = vec4( pow( clamp( k, 0.0, 1.0 ), vec3( 1.0 / 2.2 ) ), 1.0 ); return;
  }
  float T = texture2D( tMap, uv ).r, t = develop( uv ), x = on && T > 0.0 ? log( T * uLight ) * 0.4342945 + 0.85 - D - grain( q, D, uSoft ) : -9.0;
  float P = density( x, uS, t, uFlash * ( 0.75 + 0.5 * vnoise( uv * 3.0 + 4.0 ) ) );
  gl_FragColor = vec4( pow( paper( P, uv ), vec3( 1.0 / 2.2 ) ), 1.0 );
}`;
