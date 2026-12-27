// Шейдеры постобработки: затенение щелей, свечение, сборка кадра.
const DEPTH = /* glsl */ `
#define T0( s, u ) textureLod( s, u, 0.0 )
uniform float uNear, uFar;
float lin( float z ) { return uNear * uFar / ( uFar - z * ( uFar - uNear ) ); }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`;
export const FS_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

/** Контактное затенение: спираль из 12 проб, нормаль из глубины. Радиус растёт с расстоянием: общий вид — мебель, крупный план — болты. */
export const AO_FRAG = /* glsl */ `
varying vec2 vUv; uniform highp sampler2D tDepth; uniform vec2 uPx; uniform vec4 uProj;
${DEPTH}
vec3 at( vec2 u ) { float z = lin( T0( tDepth, u ).r ); return vec3( ( ( u * 2.0 - 1.0 ) * uProj.xy + uProj.zw ) * z, -z ); }
void main() {
  vec3 p = at( vUv ); if ( -p.z > uFar * 0.98 ) { gl_FragColor = vec4( 1.0 ); return; }
  vec3 r = at( vUv + vec2( uPx.x, 0.0 ) ) - p, l = p - at( vUv - vec2( uPx.x, 0.0 ) ), u = at( vUv + vec2( 0.0, uPx.y ) ) - p, d = p - at( vUv - vec2( 0.0, uPx.y ) );
  vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( d.z ) ? u : d ) );
  float R = mix( 0.10, 0.85, smoothstep( 1.5, 40.0, -p.z ) ), sr = min( R / -p.z / uProj.y * 0.5, 0.16 ), a0 = ign( gl_FragCoord.xy ) * 6.2832, o = 0.0; vec2 asp = vec2( uPx.x / uPx.y, 1.0 );
  for ( int i = 0; i < 12; i ++ ) {
    float k = ( float( i ) + 0.5 ) / 12.0, a = a0 + float( i ) * 2.4; vec3 v = at( vUv + vec2( cos( a ), sin( a ) ) * k * sr * asp ) - p; float vv = dot( v, v );
    o += max( dot( v, n ) - R * 0.03 + p.z * 0.0010, 0.0 ) * R / ( vv + 0.02 * R * R ) * smoothstep( R * R * 2.0, 0.0, vv );
  }
  gl_FragColor = vec4( vec3( pow( clamp( 1.0 - o * 0.120, 0.0, 1.0 ), 1.25 ) ), 1.0 );
}`;

/** Размытие 4×4 (период рисунка шума) с учётом глубины. */
export const BLUR_FRAG = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform highp sampler2D tDepth; uniform vec2 uPx;
${DEPTH}
void main() {
  float z = lin( T0( tDepth, vUv ).r ), w = 0.0, s = 0.0;
  for ( int y = -2; y <= 1; y ++ ) for ( int x = -2; x <= 1; x ++ ) {
    vec2 u = vUv + ( vec2( float( x ), float( y ) ) + 0.5 ) * uPx; float d = lin( T0( tDepth, u ).r ), k = exp( -abs( d - z ) / ( 0.02 + z * 0.012 ) );
    s += T0( tMap, u ).r * k; w += k;
  }
  gl_FragColor = vec4( vec3( s / max( w, 1e-4 ) ), 1.0 );
}`;

/** Уменьшение вдвое 13 пробами; на первом шаге отбирается яркое и гасится мерцание точек. */
export const DOWN_FRAG = /* glsl */ `
#define T0( s, u ) textureLod( s, u, 0.0 )
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uFirst, uCut;
vec3 g( float x, float y ) { vec3 c = max( min( T0( tMap, vUv + vec2( x, y ) * uPx ).rgb, vec3( 40.0 ) ), 0.0 ); return uFirst > 0.5 ? c / ( 1.0 + max( c.r, max( c.g, c.b ) ) * 0.10 ) : c; }
void main() {
  vec3 c = g( 0., 0. ) * 0.125 + ( g( -2., -2. ) + g( 2., -2. ) + g( -2., 2. ) + g( 2., 2. ) ) * 0.03125 + ( g( 0., -2. ) + g( 0., 2. ) + g( -2., 0. ) + g( 2., 0. ) ) * 0.0625 + ( g( -1., -1. ) + g( 1., -1. ) + g( -1., 1. ) + g( 1., 1. ) ) * 0.125;
  if ( uFirst > 0.5 ) { float l = max( c.r, max( c.g, c.b ) ); c *= smoothstep( uCut, uCut * 2.2, l ); }
  gl_FragColor = vec4( c, 1.0 );
}`;
export const UP_FRAG = /* glsl */ `
#define T0( s, u ) textureLod( s, u, 0.0 )
varying vec2 vUv; uniform sampler2D tMap, tAdd; uniform vec2 uPx;
vec3 g( float x, float y ) { return T0( tMap, vUv + vec2( x, y ) * uPx ).rgb; }
void main() {
  vec3 c = g( 0., 0. ) * 0.25 + ( g( -1., 0. ) + g( 1., 0. ) + g( 0., -1. ) + g( 0., 1. ) ) * 0.125 + ( g( -1., -1. ) + g( 1., -1. ) + g( -1., 1. ) + g( 1., 1. ) ) * 0.0625;
  gl_FragColor = vec4( T0( tAdd, vUv ).rgb * 0.55 + c * 0.75, 1.0 );
}`;

/** Сборка: затенение, свечение, виньетка, нейтральная кривая (палитра не выгорает), лёгкая цветокоррекция, дизеринг. */
export const FINAL_FRAG = /* glsl */ `
#define T0( s, u ) textureLod( s, u, 0.0 )
varying vec2 vUv; uniform sampler2D tMain, tAo, tBloom; uniform float uTime, uExpo, uNight, uStudio, uAspect;
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/* та же кривая, что NeutralToneMapping в three: прямой вывод на слабых телефонах выглядит так же */
vec3 neutral( vec3 c ) {
  const float S = 0.8 - 0.04, D = 0.06;
  float x = min( c.r, min( c.g, c.b ) ), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
  float p = max( c.r, max( c.g, c.b ) ); if ( p < S ) return c;
  float d = 1.0 - S, q = 1.0 - d * d / ( p + d - S ); c *= q / p;
  return mix( c, vec3( q ), 1.0 - 1.0 / ( D * ( p - q ) + 1.0 ) );
}
void main() {
  vec2 c = ( vUv - 0.5 ) * vec2( min( uAspect, 1.8 ), 1.0 ); vec3 x = max( T0( tMain, vUv ).rgb, 0.0 );
  #if LEVEL > 1
    /* щели не чёрные, а тёплые; светящееся не затеняется */
    float ao = T0( tAo, vUv ).r, l0 = max( x.r, max( x.g, x.b ) ); ao = mix( ao, 1.0, smoothstep( 1.3, 2.6, l0 ) );
    x *= pow( vec3( ao ), vec3( 0.92, 1.0, 1.04 ) );
  #endif
  x += T0( tBloom, vUv ).rgb * mix( mix( 0.10, 0.16, uNight ), 0.14, uStudio );
  float edge = smoothstep( 0.14, 1.05, dot( c, c ) );
  x *= uExpo * ( 1.0 - edge * mix( 0.13, 0.30, max( uNight, uStudio ) ) );
  x = neutral( x );
  float l = dot( x, vec3( 0.2126, 0.7152, 0.0722 ) );
  x = mix( vec3( l ), x, 1.05 );
  /* мягкий контраст вокруг середины */
  x = mix( x, x * x * ( 3.0 - 2.0 * x ), 0.14 );
  x = clamp( x, 0.0, 1.0 );
  x = mix( 12.92 * x, 1.055 * pow( max( x, vec3( 0.0031308 ) ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, x ) );
  vec2 p = gl_FragCoord.xy; float t = floor( uTime * 24.0 ) * 7.13;
  x += ( hash( p + t ) + hash( p * 1.31 - t ) - 1.0 ) / 255.0;
  gl_FragColor = vec4( x, 1.0 );
}`;
