// Полноэкранные проходы и чтение картинок: общее для всех моделей снимка.
import * as THREE from 'three';
export const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
export const NOISE = /* glsl */ `
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm( vec2 p ) { return vnoise( p ) * 0.55 + vnoise( p * 2.1 + 7.3 ) * 0.28 + vnoise( p * 4.3 + 3.1 ) * 0.17; }
`;
export function createPasses(r: THREE.WebGLRenderer) {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new THREE.Mesh(tri),
    fs = new THREE.Scene(),
    fc = new THREE.Camera();
  mesh.frustumCulled = false;
  fs.add(mesh);
  return {
    pass: (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }),
    /** Картинка в 8 битах с мипами: значения пишет шейдер уже в sRGB. */
    picture(w: number, h: number, aniso = 4) {
      const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      t.texture.colorSpace = THREE.SRGBColorSpace;
      t.texture.anisotropy = aniso;
      return t;
    },
    draw(m: THREE.Material, to: THREE.WebGLRenderTarget) {
      const was = r.getRenderTarget(),
        shadow = r.shadowMap.needsUpdate;
      mesh.material = m;
      r.shadowMap.needsUpdate = false;
      r.setRenderTarget(to);
      r.render(fs, fc);
      r.setRenderTarget(was);
      r.shadowMap.needsUpdate = shadow;
    },
    /** Прочитать цель в холст (строки сверху вниз). */
    canvas(t: THREE.WebGLRenderTarget) {
      const { width: w, height: h } = t,
        b = new Uint8Array(w * h * 4),
        c = document.createElement('canvas');
      r.readRenderTargetPixels(t, 0, 0, w, h, b);
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!,
        d = g.createImageData(w, h);
      for (let y = 0; y < h; y++) d.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
      g.putImageData(d, 0, 0);
      return c;
    },
  };
}
