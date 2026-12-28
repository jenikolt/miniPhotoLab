// Луч увеличителя в пыльном воздухе: веер прозрачных плоскостей через объектив, лицом к камере (рука и прибор закрывают их сами) и пылинки.
// Свет в воздухе — тот же негатив, что лежит на листе, поэтому видны полосы; тень ладони идёт только ниже неё, по карте теней объектива.
import * as THREE from 'three';
import type { Ctx } from '../types';
import { AT } from '../layout';
import { ART, artUniform, blank } from '../../art/shared';
import { defs, N } from './light-glsl';
import type { Lights } from './lights';
const Y = AT.easel[1],
  RAY = /* glsl */ `
precision highp sampler2DShadow;
uniform vec4 uArt[ ${artUniform.value.length} ]; uniform sampler2DShadow tShadow; uniform sampler2D tNeg; uniform mat4 uMat; uniform float uShadow, uK;
${defs}
/* свет в точке воздуха: сила и доля пути до листа */
vec2 ray( vec3 p, float soft ) {
  float t = ( nBEAM.y - p.y ) / ( nBEAM.y - ${Y.toFixed(3)} ); if ( t <= 0.0 || t >= 1.0 ) return vec2( 0.0, 1.0 );
  vec2 h = nRECT.zw * t + 0.012, q = abs( p.xz - mix( nBEAM.xz, nRECT.xy, t ) ) / h, e = 1.0 - smoothstep( vec2( 1.0 - soft ), vec2( 1.0 ), q );
  float s = 1.0; if ( uShadow > 0.5 ) { vec4 c = uMat * vec4( p, 1.0 ); if ( c.w > 0.0 ) s = texture( tShadow, vec3( c.xy / c.w, c.z / c.w - 0.001 ) ); }
  return vec2( e.x * e.y * s * 0.1 / ( t * t + 0.10 ), t );
}`,
  /** Без постобработки слои складываются прямо на экране: линейная сумма без кривой ближе к картине настольной версии. */
  out = (level: number) => (level ? '\n}' : '\n  gl_FragColor.rgb *= 2.0 / sqrt( nTINT.rgb );\n}');
export function createBeam(ctx: Ctx, lights: Lights) {
  const { env, quality: q } = ctx,
    slices = [9, 14, 24][q.level],
    motes = [26, 50, 90][q.level],
    U = {
      uArt: artUniform, tShadow: { value: null as THREE.Texture | null }, tNeg: { value: blank() as THREE.Texture }, uMat: { value: lights.lab.shadow.matrix }, // сама матрица, не копия: карта теней рисуется уже после update
      uShadow: { value: 0 }, uK: { value: 0 }, uSide: { value: new THREE.Vector2(1, 0) }, uPx: { value: 1 },
    },
    air = (name: string, vertexShader: string, fragmentShader: string) =>
      new THREE.ShaderMaterial({ name, uniforms: U, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }),
    end = out(q.level),
    root = new THREE.Group();
  root.name = 'луч';
  root.userData.dynamic = true;
  // ——— срезы
  const pos: number[] = [],
    ix: number[] = [];
  for (let i = 0; i < slices; i++) {
    const z = (i + 0.5) / slices,
      b = i * 4;
    pos.push(-1, 1, z, 1, 1, z, 1, 0, z, -1, 0, z);
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  const fog = new THREE.Mesh(
    g,
    air(
      'луч',
      /* glsl */ `uniform vec4 uArt[ ${artUniform.value.length} ]; uniform vec2 uSide; varying vec3 p; varying float vStep;
${defs}
void main() {
  /* плоскости сходятся в объективе: у горлышка луча их столько же, сколько у листа */
  float R = length( nRECT.zw ) * 1.02; vec2 f = vec2( -uSide.y, uSide.x ), b = nRECT.xy + ( uSide * position.x + f * ( position.z * 2.0 - 1.0 ) ) * R;
  p = mix( nBEAM.xyz, vec3( b.x, ${Y.toFixed(3)}, b.y ), position.y ); vec3 v = normalize( cameraPosition - p ); vStep = 2.0 * R / ${slices}.0 / max( abs( dot( v.xz, f ) ), 0.35 );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`,
      `${RAY}
varying vec3 p; varying float vStep;
float h3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
void main() {
  vec2 r = ray( p, 0.16 ); if ( r.x < 0.002 ) discard;
  float t = nTIME.x, smoke = 0.72 + 1.1 * n3( p * 9.0 + vec3( t * 0.10, -t * 0.16, t * 0.06 ) ) * n3( p * 4.5 + 3.0 );
  /* полосы: негатив, размытый по пути */
  vec2 uv = ( nBEAM.xz + ( p.xz - nBEAM.xz ) / max( r.y, 0.05 ) - nRECT.xy ) / ( nRECT.zw * 2.0 ) + 0.5; float s = pow( 10.0, -textureLod( tNeg, vec2( uv.x, 1.0 - uv.y ), 4.5 ).r * 2.2 );
  gl_FragColor = vec4( nTINT.rgb * r.x * smoke * mix( 1.0, 0.35 + 2.2 * s, 0.65 * smoothstep( 0.05, 0.45, r.y ) ) * uK * nBEAM.w * vStep * r.y, 1.0 );${end}`,
    ),
  );
  // ——— пылинки
  const dots = new Float32Array(motes * 3);
  let seed = 7;
  for (let i = 0; i < dots.length; i++) dots[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(dots, 3));
  const dust = new THREE.Points(
    pg,
    air(
      'пыль',
      `${RAY}
uniform float uPx; varying float a;
void main() {
  float t = nTIME.x, T = nBEAM.y - ${Y.toFixed(3)}; vec3 s = position, d = vec3( sin( t * 0.21 + s.y * 40.0 ), 0.0, cos( t * 0.17 + s.x * 50.0 ) ) * 0.03;
  vec3 w = vec3( nRECT.x, ${Y.toFixed(3)}, nRECT.y ) + vec3( ( s.x - 0.5 ) * 2.2 * nRECT.z, fract( s.y - t * ( 0.006 + 0.012 * s.z ) ) * T, ( s.z - 0.5 ) * 2.2 * nRECT.w ) + d;
  a = ray( w, 0.3 ).x * ( 0.5 + 0.5 * sin( t * ( 0.7 + s.x * 1.8 ) + s.z * 60.0 ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); gl_PointSize = a < 0.004 ? 0.0 : clamp( uPx * ( 0.0011 + 0.0014 * s.x ) * projectionMatrix[ 1 ][ 1 ] / gl_Position.w, 1.2, 5.0 );
}`,
      `uniform vec4 uArt[ ${artUniform.value.length} ]; varying float a;
${defs}
void main() { gl_FragColor = vec4( nTINT.rgb * nBEAM.w * min( a * 2.4, 1.1 ) * smoothstep( 1.0, 0.2, length( gl_PointCoord - 0.5 ) * 2.0 ), 1.0 );${end}`,
    ),
  );
  for (const o of [fog, dust]) {
    o.frustumCulled = false;
    o.raycast = () => {};
    o.renderOrder = 20;
    root.add(o);
  }
  ctx.live.add(root);
  const px = new THREE.Vector2();
  let near = 0;
  return {
    update(dt: number) {
      root.visible = env.beam > 0.004;
      // вблизи листа воздух прозрачнее: снимок важнее
      const close = ctx.rig?.pose === 'easel' || ctx.rig?.pose === 'grain' ? 1 : 0;
      near += (close - near) * Math.min(1, dt * 3);
      if (!root.visible) return;
      const e = ctx.camera.matrixWorld.elements,
        s = lights.lab.shadow;
      // издали глаз не привык к темноте: воздух светится сильнее, иначе луч теряется
      U.uK.value = THREE.MathUtils.lerp(3, 0.35, near) * THREE.MathUtils.lerp(q.level ? 5 : 1.8, 1, env.eye);
      U.uSide.value.set(e[0], e[2]).normalize();
      U.tShadow.value = s.map?.depthTexture ?? s.map?.texture ?? null;
      U.uShadow.value = s.map && lights.beaming() ? 1 : 0;
      U.tNeg.value = ctx.photo?.negative ?? blank();
      U.uPx.value = ctx.renderer.getDrawingBufferSize(px).y / 2;
    },
  };
}
