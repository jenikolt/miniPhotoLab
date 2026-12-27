// Окружение для отражений: маленькая сцена-студия вместо снимка комнаты. Мягкие ящики света дают длинные блики на латуни и стекле.
import * as THREE from 'three';
type Card = [w: number, h: number, pos: [number, number, number], color: number, k: number];
const CARDS: Card[] = [
  [9, 4, [-3, 7, -8], 0xe8f1fb, 5],
  [1.6, 6, [-8, 4, 6], 0xfff4e2, 3],
  [3, 3, [10, 4, 5], 0xffe6b8, 5],
  [12, 3, [0, 0.4, 10], 0x6a5a48, 1],
];
export function createEnv(r: THREE.WebGLRenderer): THREE.Texture {
  const gen = new THREE.PMREMGenerator(r),
    box = new THREE.BoxGeometry(24, 20, 24),
    scene = new THREE.Scene(),
    p = box.attributes.position,
    a = new Float32Array(p.count * 3),
    top = new THREE.Color(0xc9d0d4),
    low = new THREE.Color(0x5d5044);
  for (let i = 0; i < p.count; i++) (p.getY(i) > 0 ? top : low).toArray(a, i * 3);
  box.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const room = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  room.position.y = 6;
  scene.add(room);
  for (const [w, h, pos, c, k] of CARDS) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 1, 0);
    scene.add(m);
  }
  const t = gen.fromScene(scene, 0.015, 0.1, 60).texture;
  gen.dispose();
  box.dispose();
  return t;
}
