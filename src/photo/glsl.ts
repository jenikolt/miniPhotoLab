// Шейдеры снимка. Формулы повторяют model.ts один к одному.
export const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
export const NOISE = /* glsl */ `
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm( vec2 p ) { return vnoise( p ) * 0.55 + vnoise( p * 2.1 + 7.3 ) * 0.28 + vnoise( p * 4.3 + 3.1 ) * 0.17; }
`;
/** Размытие ошибкой наводки: кружок по глубине. uFocus — расстояние резкости, м; uCoc — сила. */
export const LENS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform highp sampler2D tDepth; uniform vec2 uPx, uDepth; uniform float uFocus, uCoc;
${NOISE}
float lin( vec2 u ) { float z = texture2D( tDepth, u ).r; return uDepth.x * uDepth.y / ( uDepth.y - z * ( uDepth.y - uDepth.x ) ); }
float coc( float z ) { return clamp( abs( 1.0 / z - 1.0 / uFocus ) * uCoc, 0.0, 0.055 ); }
void main() {
  float z = lin( vUv ), r = coc( z ), a0 = hash( gl_FragCoord.xy ) * 6.2832, w = 1.0; vec3 s = min( texture2D( tMap, vUv ).rgb, 8.0 );
  for ( int i = 0; i < 20; i ++ ) {
    float k = sqrt( ( float( i ) + 0.5 ) / 20.0 ), a = a0 + float( i ) * 2.4; vec2 o = vec2( cos( a ), sin( a ) ) * k;
    vec2 u = vUv + o * max( r, 0.004 ) * vec2( uPx.x / uPx.y, 1.0 ); float d = coc( lin( u ) ), q = smoothstep( 0.0, 1.0, ( max( d, r * step( z - 0.05, lin( u ) ) ) - k * max( r, 0.004 ) ) * 400.0 + 0.5 );
    s += min( texture2D( tMap, u ).rgb, 8.0 ) * q; w += q;
  }
  gl_FragColor = vec4( s / w, 1.0 );
}`;
/** Накопление света: прежняя сумма плюс кадр, взвешенный по чувствительности пластины. */
export const ADD = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap, tSum; uniform vec3 uRgb; uniform float uK;
void main() { vec2 c = vUv - 0.5; float v = 1.0 - 0.55 * dot( c, c ); gl_FragColor = vec4( texture2D( tSum, vUv ).r + dot( max( texture2D( tMap, vUv ).rgb, 0.0 ), uRgb ) * uK * v, 0.0, 0.0, 1.0 ); }`;
/** Сумма → логарифм в 8 битах с дизерингом. */
export const LOG = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSum; uniform vec2 uRange;
${NOISE}
void main() { float L = log( max( texture2D( tSum, vUv ).r, 1e-4 ) ) * 0.4342945; float v = clamp( ( L + uRange.x ) / uRange.y, 0.0, 1.0 ); gl_FragColor = vec4( vec3( v + ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0 ), 1.0 ); }`;
/** Матовое стекло: картинка перевёрнута, к краям темнее, крупное зерно, карандашная сетка. */
export const GROUND = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform float uOn;
${NOISE}
void main() {
  vec2 u = 1.0 - vUv, c = vUv - 0.5; u += ( vec2( vnoise( vUv * 900.0 ), vnoise( vUv * 900.0 + 40.0 ) ) - 0.5 ) * 0.0035;
  vec3 x = texture2D( tMap, u ).rgb; float v = 1.0 - 1.35 * dot( c, c );
  x *= v * v * ( 0.86 + 0.28 * vnoise( vUv * vec2( 520.0, 720.0 ) ) ); x = x / ( 1.0 + max( x.r, max( x.g, x.b ) ) * 0.35 );
  vec2 g = abs( fract( vUv * vec2( 4.0, 6.0 ) + 0.5 ) - 0.5 ) / vec2( 4.0, 6.0 ); x *= 1.0 - 0.22 * smoothstep( 0.0011, 0.0004, min( g.x * 0.72, g.y ) );
  gl_FragColor = vec4( mix( vec3( 0.012 ), x, uOn ), 1.0 );
}`;
/** Пластина и отпечаток. MODE 0 — пластина на свету (альфа — плотность), 1 — на просвет, 2 — отпечаток, 3 — старая пластина через полвека, на просвет. */
export const LOOK = /* glsl */ `
varying vec2 vUv; uniform sampler2D tLat; uniform vec2 uRange; uniform float uHas, uDev, uUneven, uFix, uSun, uHard, uTone, uPfix, uPunch; uniform int uMode;
${NOISE}
float fogOf( float t ) { return 0.05 * min( 1.0, t ) + 0.05 * t * t; }
float density( float L, float t ) {
  if ( t <= 0.0 ) return 0.0;
  float g = 1.9 * ( 1.0 - exp( -1.1 * t ) ), m = 3.2 * ( 1.0 - exp( -1.6 * t ) ), toe = -0.9 + 0.35 * ( 1.0 / max( t, 0.12 ) - 1.0 );
  float s = g * 0.22 * log( 1.0 + exp( ( L - toe ) / 0.22 ) ); return fogOf( t ) + m * ( 1.0 - exp( -s / m ) );
}
float printed( float D ) { float d = 1.0 + ( D - 1.0 ) * uHard; return 1.05 * log( 1.0 + 7.8 * uSun * pow( 10.0, -d ) ); }
float finished( float P ) { return max( 0.0, P * ( 1.0 - 0.2 * uPfix ) - 0.09 * uPfix ) * ( 1.0 - 0.04 * min( 1.5, uTone ) ); }
/* поглощение по каналам: рыжий → коричневый → сливовый → холодный */
vec3 tint( float g, float P ) {
  vec3 a = vec3( 0.60, 1.10, 1.42 ), b = vec3( 0.80, 1.08, 1.22 ), c = vec3( 0.93, 1.10, 1.00 ), d = vec3( 1.10, 1.02, 0.90 );
  return g < 0.5 ? mix( a, b, g * 2.0 ) : g < 1.0 ? mix( b, c, g * 2.0 - 1.0 ) : mix( c, d, clamp( g * 2.0 - 2.0, 0.0, 1.0 ) );
}
float negative( vec2 uv ) {
  float L = uHas > 0.5 ? texture2D( tLat, uv ).r * uRange.y - uRange.x : -9.0;
  /* где раствор стоял, проявка отстала: пятна и полосы вдоль ванночки */
  float n = ( vnoise( uv * vec2( 1.7, 2.3 ) + 1.7 ) - 0.5 ) * 0.8 + 0.5 * ( vnoise( vec2( uv.x * 7.0 + sin( uv.y * 5.0 ) * 0.5, uv.y * 0.9 ) ) - 0.5 );
  float t = uDev * ( 1.0 + uUneven * n * 2.4 ), D = density( L, max( t, uDev * 0.12 ) );
  /* зерно: сильнее в средних тонах */
  float g = hash( floor( uv * vec2( 1100.0, 1520.0 ) ) ) - 0.5 + ( vnoise( uv * vec2( 420.0, 580.0 ) ) - 0.5 ) * 0.8;
  return max( 0.0, D + g * 0.055 * sqrt( max( D, 0.0 ) ) );
}
/* мелкие огрехи стекла: пылинки и пара царапин */
float specks( vec2 uv ) { vec2 q = uv * vec2( 46.0, 63.0 ), i = floor( q ), f = fract( q ) - 0.5; float h = hash( i ), r = 0.02 + 0.05 * hash( i + 9.0 ); return step( 0.982, h ) * smoothstep( r, r * 0.4, length( f + ( vec2( hash( i + 3.0 ), hash( i + 5.0 ) ) - 0.5 ) * 0.6 ) ); }
void main() {
  vec2 uv = vUv; float D = negative( uv );
  float clear = smoothstep( 0.0, 0.30, uFix * 1.32 - fbm( uv * 3.0 + 5.0 ) - 0.02 * uFix ), milk = 1.0 - clear;
  vec2 e = min( uv, 1.0 - uv ) * vec2( 0.13, 0.18 ); float rim = smoothstep( 0.0028, 0.0034, min( e.x, e.y ) + ( vnoise( uv * 60.0 ) - 0.5 ) * 0.0008 );
  if ( uMode == 0 ) {
    float cover = 1.0 - pow( 10.0, -D * 0.85 ); vec3 cream = vec3( 0.88, 0.85, 0.74 ), silver = vec3( 0.040, 0.038, 0.036 );
    vec3 c = mix( cream, silver, cover * 0.97 ); float a = max( cover, milk * 0.94 );
    c = mix( silver, c, max( milk, 0.0 ) + ( 1.0 - milk ) * 0.0 ); /* в красном свете глаз сжимает яркости: почернение показываем гуще, чем оно есть */
    gl_FragColor = vec4( pow( c, vec3( 1.9 / 2.2 ) ), a * rim ); return;
  }
  if ( uMode == 1 ) { float t = pow( 10.0, -( D * 1.0 + milk * 0.55 ) ) * ( 1.0 - 0.5 * specks( uv ) ); gl_FragColor = vec4( vec3( pow( rim * t + ( 1.0 - rim ), 1.0 / 2.2 ) ), 1.0 ); return; }
  if ( uMode >= 3 ) {
    /* полвека в коробке: трещина от угла, серебряное зеркало по краям, пыль, облезший угол */
    float cr = abs( uv.y - 0.86 + uv.x * 0.42 + ( fbm( uv * 6.0 ) - 0.5 ) * 0.10 ); float line = smoothstep( 0.0035, 0.0012, cr ) * step( uv.x, 0.72 );
    float edge = smoothstep( 0.10, 0.0, min( min( uv.x, 1.0 - uv.x ), min( uv.y, 1.0 - uv.y ) ) + ( fbm( uv * 9.0 ) - 0.5 ) * 0.10 );
    float bare = smoothstep( 0.02, 0.0, length( ( uv - vec2( 1.0, 0.0 ) ) * vec2( 0.72, 1.0 ) ) - 0.10 - ( fbm( uv * 14.0 ) - 0.5 ) * 0.09 );
    /* отпечаток 1948 года с той же пластины: холодный серебряный, трещина и голый угол печатаются чёрным */
    if ( uMode == 4 ) { float q = finished( printed( D ) ); vec3 v = vec3( 0.90, 0.89, 0.86 ) * pow( 10.0, -q * 1.08 ); v = mix( v, vec3( 0.025 ), max( bare, line * 0.85 ) ); gl_FragColor = vec4( pow( v, vec3( 1.0 / 2.2 ) ), 1.0 ); return; }
    float t = pow( 10.0, -( D * 0.92 + 0.08 + edge * 0.35 ) ); t = mix( t, 0.95, max( bare, line * 0.7 ) ) * ( 1.0 - 0.75 * specks( uv ) - 0.5 * specks( uv * 1.7 + 3.0 ) );
    gl_FragColor = vec4( pow( t * mix( vec3( 1.0, 0.95, 0.84 ), vec3( 0.86, 0.90, 1.0 ), edge * 0.5 ), vec3( 1.0 / 2.2 ) ), 1.0 ); return;
  }
  float P = finished( printed( mix( 0.0, D, rim ) + specks( uv ) * 0.5 ) ), g = uTone + ( fbm( uv * 2.0 + 11.0 ) - 0.5 ) * 0.12 * min( uTone, 1.0 );
  /* до растворов снимок лилово-рыжий, самое тёмное отливает бронзой */
  vec3 k = mix( vec3( 0.66, 1.16, 1.14 ), tint( max( g, 0.0 ), P ), clamp( max( uPfix, uTone * 2.0 ), 0.0, 1.0 ) );
  vec3 paper = mix( vec3( 0.93, 0.885, 0.86 ), vec3( 0.93, 0.895, 0.80 ), uPfix ); paper *= 0.985 + 0.03 * vnoise( uv * vec2( 260.0, 360.0 ) );
  vec3 c = paper * pow( vec3( 10.0 ), -P * k ); c += vec3( 0.030, 0.015, 0.010 ) * smoothstep( 1.7, 2.6, P ) * ( 1.0 - uPfix );
  /* в сцене блик света съедает чёрное: лист показываем контрастнее, чем он есть. Сырой отпечаток смотрят на солнце */
  c = pow( c, vec3( 1.0 + uPunch * mix( 0.95, 0.4, max( uPfix, min( uTone * 2.0, 1.0 ) ) ) ) );
  gl_FragColor = vec4( pow( c, vec3( 1.0 / 2.2 ) ), 1.0 );
}`;
