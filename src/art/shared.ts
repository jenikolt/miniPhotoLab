// Общие величины света: один массив vec4 на все материалы и фон. Меняет lights.ts раз в кадр, шейдеры читают.
import * as THREE from 'three';
/** Вектор, который не копируется при клонировании униформ: все материалы смотрят на одну ячейку. */
class Cell extends THREE.Vector4 {
  override clone(): this {
    return this;
  }
}
/** Ячейки парижского света; у другого города свои имена поверх тех же шестнадцати ячеек.
 * ENV: шторы крыши и бока, рубиновый свет, глаз привык к темноте. FILL: направление мягкого света спереди, сила; FCOL: его цвет, сила бокового окна.
 * SKY: цвет и сила северного неба. RUBY, YEL: рубиновый фонарь и жёлтое окно. ZONE: солнце, накидка, время. ETINT: оттенок отражений. SHAD: размытие теней бока и верха (масштаб карты), их смещение.
 * POOL: середина ванночки, за которой следит камера, и сила: в рубиновом свете вокруг неё темнее. */
export const A = { ENV: 0, FILL: 1, FCOL: 2, SKY: 3, RUBY: 4, YEL: 5, ZONE: 6, ETINT: 7, SHAD: 8, POOL: 9 } as const;
export const ART = Array.from({ length: 16 }, () => new Cell());
export const artUniform = { value: ART };
/** Текстура, которую не клонируют вместе с униформами. */
export function sharedTexture(t: THREE.Texture | null, color = false) {
  if (t) {
    t.clone = () => t as never;
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
  }
  return t;
}
/** Белая точка вместо отсутствующей карты. */
let dot: THREE.DataTexture | null = null;
export function blank() {
  if (!dot) {
    dot = new THREE.DataTexture(new Uint8Array([128, 128, 204, 255]), 1, 1);
    dot.needsUpdate = true;
    dot.clone = () => dot as never;
  }
  return dot;
}
