// Свет вечерней лаборатории. Три места: лофт (жестяные лампы, выставка, окно с синим городом и вывеской), тёмная комната (янтарные фонари, белая лампа, луч увеличителя), улица.
// Источники three дают только карты теней: прожектор 0 — лампа лофта, прожектор 1 — тёмная комната (фонарь, белая лампа или объектив, см. lights.ts).
import { f, v3, type LightKit } from '../../art/shade';
import { AT, LAB, LOFT, SLIT, WINDOW } from '../layout';
import { GLOW, PENDANTS, SHOWS } from './lamps';
/** Имена ячеек общего массива uArt (src/art/shared.ts).
 * ENV: янтарный, белый, луч, глаз. HALL: лампы лофта, выставка, вывеска, поезд. AMB: сила рассеянного света лофта, тёмной комнаты, улицы, отражений.
 * AMBER, WARM, SHOW, BULB, WIN, RED: цвет и сила. BEAM: точка объектива и сила. RECT: пятно луча на высоте листа: середина x, z и полуразмеры.
 * TINT: цвет фильтра. SHAD: сила теней — лофт, фонарь, белая лампа, луч. TIME: время, отсвет листа, отсвет у Сола.
 * POOL: ванночка, за которой следит камера: x, z, сила света и насколько включено. */
export const N = { ENV: 0, HALL: 1, AMB: 2, AMBER: 3, WARM: 4, BEAM: 5, TIME: 6, RECT: 7, TINT: 8, SHAD: 9, SHOW: 10, BULB: 11, WIN: 12, RED: 13, POOL: 14 } as const;
const W = WINDOW,
  mid = (a: number, b: number) => (a + b) / 2,
  WC = v3(mid(W.x0, W.x1), mid(W.y0, W.y1), W.z),
  WH = `vec2( ${f((W.x1 - W.x0) / 2)}, ${f((W.y1 - W.y0) / 2)} )`,
  /** Стекло янтарного фонаря: полуразмеры. */
  GH = 'vec2( 0.13, 0.10 )';
export const defs = Object.entries(N)
  .map(([k, i]) => `#define n${k} uArt[ ${i} ]`)
  .join('\n');
const COMMON = /* glsl */ `
${defs}
/* места макета: лофт, тёмная комната, улица за окнами, наружные бока и всё ниже перекрытия */
vec3 artZone( vec3 p ) {
  float o = max( max( step( p.z, ${f(LOFT.z0 - 0.13)} ), step( p.x, ${f(LOFT.x0 - 0.13)} ) ), max( step( ${f(LAB.x1 + 0.13)}, p.x ), step( p.y, -0.31 ) ) ), l = step( ${f(mid(LOFT.x1, LAB.x0))}, p.x ) * ( 1.0 - o );
  return vec3( ( 1.0 - l ) * ( 1.0 - o ), l, o );
}
/* точечная лампа: направление и ослабление */
vec4 nPoint( vec3 c, vec3 p, float soft ) { vec3 l = c - p; float d = dot( l, l ); return vec4( l / ( sqrt( d ) + 1e-4 ), 1.0 / ( soft + d ) ); }
/* жестяной абажур: вниз широкий конус, вверх почти ничего */
float nShade( vec3 l, float a, float b, float up ) { return up + ( 1.0 - up ) * smoothstep( a, b, l.y ); }
/* светящийся прямоугольник в задней стене: x — рассеянный свет, y — отражение */
vec2 nRect( vec3 c, vec2 h, vec3 p, vec3 N, vec3 V, float al, float wrap ) {
  vec3 q = vec3( clamp( p.xy, c.xy - h * 0.8, c.xy + h * 0.8 ), c.z ), l = q - p; float d2 = dot( l, l ), d = sqrt( d2 ) + 1e-4; l /= d; vec2 o = vec2( 0.0 );
  o.x = 4.0 * h.x * h.y * max( -l.z * 0.92 + 0.08, 0.0 ) / ( d2 + h.x * h.y * 2.0 ) * max( dot( N, l ) * ( 1.0 - wrap ) + wrap, 0.0 );
  vec3 R = reflect( -V, N );
  if ( R.z < -0.02 ) { float t = ( c.z - p.z ) / R.z; vec2 e = abs( p.xy + R.xy * t - c.xy ), w = vec2( al * max( t, 0.0 ) * 1.6 + 0.012 );
    vec2 s = ( 1.0 - smoothstep( h - w, h + w, e ) ) * min( h / w, 1.0 ); o.y = t > 0.0 ? s.x * s.y : 0.0; }
  return o;
}
#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 1
/* мягкая тень: r — размытие в долях карты. За краем карты тени нет */
float nSoft( sampler2DShadow m, vec4 c, float r, float bias ) {
  if ( c.w <= 0.0 ) return 1.0; vec3 q = c.xyz / c.w; if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0 ) return 1.0;
  float a = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), s = 0.0;
  for ( int i = 0; i < __TAPS__; i ++ ) { float k = ( float( i ) + 0.5 ) / __TAPS__.0, b = a + float( i ) * 2.39996; s += texture( m, vec3( q.xy + vec2( cos( b ), sin( b ) ) * sqrt( k ) * r, q.z - bias ) ); }
  vec2 e = min( q.xy, 1.0 - q.xy ); return mix( 1.0, s / __TAPS__.0, smoothstep( 0.0, 0.08, min( e.x, e.y ) ) );
}
#define nSHLOFT mix( 1.0, nSoft( spotShadowMap[ 0 ], vSpotLightCoord[ 0 ], 0.009, 0.0012 ), nSHAD.x )
#define nSHLAB( k, r ) mix( 1.0, nSoft( spotShadowMap[ 1 ], vSpotLightCoord[ 1 ], r, 0.0010 ), k )
#else
#define nSHLOFT 1.0
#define nSHLAB( k, r ) 1.0
#endif
`;
const LIGHT = /* glsl */ `
  { vec3 N = ( vec4( normal, 0.0 ) * viewMatrix ).xyz, V = normalize( cameraPosition - aP );
    float NV = clamp( dot( N, V ), 1e-3, 1.0 ), al = max( material.roughness * material.roughness, 0.004 );
    vec3 zone = artZone( aP + aG * 0.01 ), E = vec3( 0.0 ), S = vec3( 0.0 ), c;
    float amber = nENV.x * ( 1.0 - nENV.y ) * ( 1.0 - ( 0.45 + 0.35 * kLEAF ) * nENV.z ) /* под лучом глаз видит янтарь слабее, на листе — почти нет */, white = nENV.y, h = clamp( aP.y / 3.0, 0.0, 1.0 );
    /* рассеянный свет. В лофте отсвет ламп от пола и стен, в тёмной комнате почти нейтральный полумрак: тени не рыжие */
    vec3 amb = zone.x * nAMB.x * ( mix( vec3( 1.0, 0.86, 0.70 ), vec3( 0.52, 0.60, 0.80 ), h * 0.75 ) * ( 0.16 + 0.84 * nHALL.x ) )
      + zone.y * ( nAMB.y * vec3( 0.95, 0.72, 0.62 ) * ( 0.35 + 0.65 * amber ) + vec3( 1.25, 1.22, 1.16 ) * white )
      + zone.z * nAMB.z * vec3( 0.42, 0.55, 0.95 );
    irradiance *= amb; radiance *= amb * nAMB.w;
    vec4 l; vec2 r; float k;
    #define nADD( wrap ) { E += c * l.w * artDiff( dot( N, l.xyz ), wrap ); S += c * l.w * min( artSpec( N, V, l.xyz, al + 0.03, NV ), 6.0 ) * 0.7; }
    if ( zone.x > 0.5 ) {
      /* холодный заполняющий свет от зрителя: тени синеют, лампы на его фоне теплее */
      E += vec3( 0.46, 0.56, 0.86 ) * nAMB.x * 0.55 * max( dot( N, vec3( 0.23, 0.50, 0.835 ) ) * 0.7 + 0.3, 0.0 );
      { l = nPoint( ${v3(...PENDANTS[0])}, aP, 0.10 ); c = nWARM.rgb * nWARM.w * nHALL.x * nShade( l.xyz, 0.16, 0.74, 0.035 ); nADD( 0.06 ) }
      { l = nPoint( ${v3(...PENDANTS[1])}, aP, 0.10 ); c = nWARM.rgb * nWARM.w * nHALL.x * nShade( l.xyz, 0.16, 0.74, 0.035 ) * nSHLOFT; nADD( 0.06 ) }
      /* лампы над снимками: пятна-ракушки на кирпиче */
      if ( nHALL.y > 0.004 && aP.z < 0.6 ) for ( int i = 0; i < 3; i ++ ) {
        l = nPoint( vec3( ${f(SHOWS[0][0])} + float( i ) * ${f(SHOWS[1][0] - SHOWS[0][0])}, ${f(SHOWS[0][1])}, ${f(SHOWS[0][2])} ), aP, 0.06 );
        k = dot( l.xyz, vec3( 0.0, 0.930, 0.368 ) ); c = nSHOW.rgb * nSHOW.w * nHALL.y * ( 0.02 + 0.98 * smoothstep( 0.52, 0.90, k ) ); nADD( 0.04 )
      }
      /* окно: синий вечер */
      r = nRect( ${WC}, ${WH}, aP, N, V, al, 0.15 ); E += nWIN.rgb * nWIN.w * r.x; S += nWIN.rgb * nWIN.w * r.y * 0.30;
      /* вывеска светит сквозь окно: на полу и стене лежит его тень с переплётом. Бегущий свет поезда рисует архитектор */
      { vec3 s = ${v3(...GLOW)} - aP; float t = ( ${f(W.z)} - aP.z ) / s.z; vec2 q = ( aP.xy + s.xy * t - ${WC}.xy ) / ${WH};
        vec2 e = smoothstep( vec2( 1.06 ), vec2( 0.90 ), abs( q ) ), g = abs( fract( ( q * 0.5 + 0.5 ) * vec2( 5.0, 4.0 ) + 0.5 ) - 0.5 ); k = e.x * e.y * step( 0.0, t ) * mix( 0.45, 1.0, smoothstep( 0.02, 0.12, min( g.x, g.y ) ) );
        vec3 red = nRED.rgb * nRED.w * nHALL.z; E += red * ( k * max( dot( N, normalize( s ) ), 0.0 ) + r.x * 0.08 ); S += red * r.y * 0.12; }
    } else if ( zone.y > 0.5 ) {
      E += mix( vec3( 0.50, 0.37, 0.30 ) * nAMB.y, vec3( 1.30, 1.26, 1.18 ), white ) * max( dot( N, vec3( 0.0, 0.55, 0.835 ) ) * 0.7 + 0.3, 0.0 ) * ( 1.0 - 0.6 * kLEAF * nENV.z );
      if ( amber > 0.004 ) {
        /* два янтарных стекла: рядом желтее, вдали густой тёмный янтарь; в воде и эмали отражается само стекло */
        float sh = nSHLAB( nSHAD.y, 0.010 ), pool = 1.0; { vec2 q = ( aP.xz - nPOOL.xy ) / vec2( 0.17, 0.20 ); float g = dot( q, q ); pool = mix( 1.0, 0.30 + nPOOL.z * exp( -g * g * 0.8 ), nPOOL.w ); }
        r = nRect( ${v3(AT.lampA[0], AT.lampA[1], AT.lampA[2] + 0.09)}, ${GH}, aP, N, V, al, 0.10 ); r *= vec2( sh * pool, 1.0 );
        r += nRect( ${v3(AT.lampB[0], AT.lampB[1], AT.lampB[2] + 0.09)}, ${GH}, aP, N, V, al, 0.10 ); k = nAMBER.w * amber * r.x;
        /* свет из щелей кожуха лежит на стене ореолом */
        { vec3 w = vec3( min( abs( aP.x - ${f(AT.lampA[0])} ), abs( aP.x - ${f(AT.lampB[0])} ) ), aP.y - 1.93, aP.z + 2.06 ); float d = dot( w, w ); k += amber * 1.5 / ( 1.0 + d * 4.5 ) * max( N.z * 0.8 + 0.2, 0.0 ) * step( aP.z, -1.9 ); }
        E += nAMBER.rgb * k + vec3( 0.05, 0.22, 0.05 ) * k * k / ( k + 1.4 ); S += vec3( 1.0, 0.46, 0.10 ) * r.y * amber * 3.2;
      }
      if ( white > 0.004 ) { l = nPoint( ${v3(...AT.bulb)}, aP, 0.25 ); c = nBULB.rgb * nBULB.w * white * nShade( l.xyz, -0.25, 0.30, 0.30 ) * nSHLAB( nSHAD.z, 0.012 ); nADD( 0.10 ) }
      /* луч увеличителя: пирамида от объектива до листа */
      if ( nBEAM.w > 0.003 ) {
        vec3 s = nBEAM.xyz - aP; float T = nBEAM.y - ${f(AT.easel[1])}, t = max( s.y, 0.0 ) / T, d2 = dot( s, s ); vec2 q = abs( aP.xz - mix( nBEAM.xz, nRECT.xy, t ) ), hh = nRECT.zw * t + 0.006, w = vec2( 0.010 * t + 0.003 );
        vec2 e = 1.0 - smoothstep( hh - w, hh + w, q ); k = e.x * e.y * step( 0.012, s.y );
        /* на листе и полоске свет уже нарисован ведущим вместе с негативом: их метит Look.leaf */
        float leaf = kLEAF;
        s /= sqrt( d2 ); c = nTINT.rgb * nBEAM.w; l = vec4( s, 1.6 * T * sqrt( T ) / ( d2 + 0.03 ) );
        if ( k > 0.0 ) { c *= k * ( 1.0 - leaf ) * nSHLAB( nSHAD.w, 0.012 ); nADD( 0.12 ) }
        /* лист светит вверх: снизу освещены объектив, руки, стена за прибором */
        l = nPoint( ${v3(AT.easel[0], AT.easel[1] - 0.03, AT.easel[2])}, aP, 0.05 ); c = nTINT.rgb * nBEAM.w * nTIME.y * max( -l.y, 0.0 ); l.w *= 1.0 - leaf; nADD( 0.18 )
      }
      if ( nTIME.z > 0.003 ) { /* отсвет второго увеличителя: лицо и руки Сола снизу */ l = nPoint( ${v3(AT.enlarger2[0], 0.80, AT.easel[2])}, aP, 0.08 ); c = vec3( 1.0, 0.90, 0.72 ) * nTIME.z * 0.30 * smoothstep( 0.0, 0.5, -l.y ); nADD( 0.2 ) }
      /* вывеска моргает в щели у шторы */
      l = nPoint( vec3( ${f(SLIT.x)}, clamp( aP.y, ${f(SLIT.y0)}, ${f(SLIT.y1)} ), ${f(SLIT.z + 0.04)} ), aP, 0.02 ); c = nRED.rgb * nHALL.z * ( 1.0 - white ) * 0.012; nADD( 0.1 )
    }
    radiance += irradiance * metalnessFactor * 0.10;
    E += ( irradiance + E ) * ( kFUZZ * ( 1.0 - NV ) * ( 1.0 - NV ) + kTHIN * 0.22 );
    /* глаз делает поправку на тёплую лампу: отпечаток в лофте и под белым светом серый, а не коричневый */
    if ( kLEAF > 0.5 ) { float w = 0.85 * max( zone.x, zone.y * white ); E = mix( E, vec3( dot( E, vec3( 0.32, 0.56, 0.12 ) ) ) * vec3( 1.02, 1.0, 0.98 ), w ); irradiance = mix( irradiance, vec3( dot( irradiance, vec3( 0.32, 0.56, 0.12 ) ) ), w ); }
    irradiance += E; radiance += S;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance = clearcoatRadiance * amb + S;
    #endif
  }`;
export const kit: LightKit = {
  common: COMMON,
  light: LIGHT,
  /** kGLOW 2 — янтарное стекло фонаря, 3 — вывеска, 4 — лампочка (в лофте, над выставкой или в тёмной комнате — по месту). */
  glow: `  if ( kGLOW > 3.5 ) { vec3 z = artZone( aP ); totalEmissiveRadiance *= 0.04 + 0.96 * ( z.y > 0.5 ? nENV.y : z.x > 0.5 ? ( aP.z < -1.2 && aP.y > 2.2 ? nHALL.y : nHALL.x ) : 1.0 ); }
  else if ( kGLOW > 2.5 ) totalEmissiveRadiance *= 0.05 + 0.95 * nHALL.z;
  else if ( kGLOW > 1.5 ) { /* за янтарным стеклом лампа: середина желтее, края гуще */
    vec2 q = aP.xy - ( aP.x < ${f(mid(AT.lampA[0], AT.lampB[0]))} ? vec2( ${f(AT.lampB[0])}, ${f(AT.lampB[1])} ) : vec2( ${f(AT.lampA[0])}, ${f(AT.lampA[1])} ) ); float k = exp( -dot( q, q ) * 110.0 );
    totalEmissiveRadiance = ( totalEmissiveRadiance * ( 0.55 + 0.8 * k ) + vec3( 0.10, 0.16, 0.02 ) * k ) * ( 0.04 + nENV.x * ( 1.0 - nENV.y ) ); }`,
  names: level => ({ TAPS: String([5, 9, 14][level]) }),
};
