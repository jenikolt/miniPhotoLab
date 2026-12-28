// Фон: тёмный стол, на котором стоит макет, и синеватый вечер студии вокруг. Небо и дальний город за домом рисует архитектор.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { BASE, RING } from '../world/base';
import { artUniform } from '../../art/shared';
import { defs } from './light-glsl';
/** Высота стола под подставкой макета. */
export const TABLE_Y = BASE.table;
const HEAD = /* glsl */ `
uniform vec4 uArt[ ${artUniform.value.length} ];
${defs}
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/* цвет по высоте взгляда: 0 — стол, 1 — верх; вокруг тёмной комнаты темнее */
vec3 backdrop( float h ) { return mix( vec3( 0.026, 0.024, 0.026 ), vec3( 0.042, 0.050, 0.074 ), smoothstep( -0.70, 0.35, h ) ) * mix( 1.0, 0.30, nENV.w ); }`;
export function createBackdrop(ctx: Ctx) {
  const uniforms = { uArt: artUniform },
    end = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({
        name: 'фон',
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms,
        vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position.z = gl_Position.w * 0.9999; }',
        fragmentShader: `${HEAD}
varying vec3 d; void main() { gl_FragColor = vec4( backdrop( normalize( d ).y ) + ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.002, 1.0 );${end}`,
      }),
    ),
    b = [-RING.hx, RING.z - RING.r + 1.2, RING.hx, 2.54].map(x => x.toFixed(2)).join(', '),
    table = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        name: 'стол',
        uniforms,
        vertexShader: 'varying vec3 p; void main() { p = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
        fragmentShader: `${HEAD}
varying vec3 p;
float box( vec2 q, vec4 b ) { vec2 c = ( b.xy + b.zw ) * 0.5, h = ( b.zw - b.xy ) * 0.5, d = abs( q - c ) - h; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ); }
void main() {
  vec3 v = normalize( p - cameraPosition ), c = backdrop( v.y ); float d = max( box( p.xz, vec4( ${b} ) ), 0.0 ), far = smoothstep( 60.0, 14.0, length( p.xz ) );
  c *= mix( 1.0, 1.0 - exp( -d * 3.2 ) * 0.55 - exp( -d * 0.6 ) * 0.2, far );
  /* свет комнат выливается на стол через открытую переднюю сторону; у самой подставки тень */
  float z = p.z - 2.54, g = smoothstep( 0.1, 2.0, z ) * exp( -max( z, 0.0 ) * 0.42 ), a = exp( -pow( ( p.x + 2.1 ) / 3.8, 2.0 ) ), e = exp( -pow( ( p.x - 2.8 ) / 2.4, 2.0 ) );
  c += ( vec3( 0.085, 0.056, 0.033 ) * nHALL.x * a + mix( vec3( 0.026, 0.009, 0.002 ) * nENV.x, vec3( 0.06, 0.057, 0.05 ), nENV.y ) * e ) * g * mix( 1.0, 0.4, nENV.w );
  gl_FragColor = vec4( c + ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.002, 1.0 );${end}`,
      }),
    );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  sky.raycast = () => {};
  ctx.scene.background = null;
  table.position.set(0, TABLE_Y, 0);
  table.renderOrder = -99;
  table.raycast = () => {};
  ctx.scene.add(sky, table);
}
