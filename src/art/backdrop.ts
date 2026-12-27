// Фон: стол, на котором стоит макет, и мягкий свет студии вокруг. Стол без края: у горизонта он растворяется в фоне.
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { BALCONY, STUDIO } from '../core/layout';
import { artUniform } from './shared';
/** Высота стола под подставкой макета. */
export const TABLE_Y = -0.35;
const HEAD = /* glsl */ `
uniform vec4 uArt[ ${artUniform.value.length} ];
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/* цвет по высоте взгляда: 0 — стол, 1 — верх */
vec3 backdrop( float h ) {
  return mix( vec3( 0.125, 0.100, 0.078 ), vec3( 0.275, 0.262, 0.240 ), smoothstep( -0.75, 0.30, h ) );
}`;
export function createBackdrop(ctx: Ctx) {
  const uniforms = { uArt: artUniform },
    sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({
        name: 'фон',
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms,
        vertexShader:
          'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position.z = gl_Position.w * 0.9999; }',
        fragmentShader: `${HEAD}
varying vec3 d;
void main() {
  gl_FragColor = vec4( backdrop( normalize( d ).y ) + ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.004, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  sky.raycast = () => {};
  ctx.scene.background = null;
  // стол с тенью от подставки
  const b = [STUDIO.x0 - 0.35, STUDIO.z0 - 0.3, BALCONY.x1 + 0.35, STUDIO.z1 + 0.35].map(x => x.toFixed(2)).join(', ');
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      name: 'стол',
      uniforms,
      vertexShader:
        'varying vec3 p; void main() { p = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
      fragmentShader: `${HEAD}
varying vec3 p;
float box( vec2 q, vec4 b ) { vec2 c = ( b.xy + b.zw ) * 0.5, h = ( b.zw - b.xy ) * 0.5, d = abs( q - c ) - h; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ); }
void main() {
  vec3 v = normalize( p - cameraPosition );
  vec3 c = backdrop( v.y );
  vec4 b = vec4( ${b} );
  float d = max( box( p.xz, b ), 0.0 ), far = smoothstep( 50.0, 12.0, length( p.xz ) );
  /* свет студии лежит пятном, у подставки — плотная тень, левее — мягкая от всего макета */
  float near = exp( -d * 3.2 ) * 0.50 + exp( -d * 0.6 ) * 0.24;
  float shade = 1.0 - smoothstep( -1.0, 2.4, box( p.xz + vec2( 1.5, 0.4 ), b ) );
  float pool = smoothstep( 26.0, 3.0, length( p.xz - vec2( -1.0, 5.0 ) ) );
  c *= mix( 1.0, ( 1.0 + 0.12 * pool ) * ( 1.0 - near ) * ( 1.0 - 0.14 * shade ), far );
  gl_FragColor = vec4( c + ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.004, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  table.position.set(0, TABLE_Y, 0);
  table.renderOrder = -99;
  table.raycast = () => {};
  ctx.scene.add(sky, table);
}
