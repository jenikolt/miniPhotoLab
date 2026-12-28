// Снимок в Нью-Йорке: увеличитель из общего ядра с размерами этой лаборатории. Владелец — ведущий.
import type * as THREE from 'three';
import type { Crop, Enlarger, Spot } from '../../photo/enlarger';
export type { Enlarger, Spot };
/** Что модуль снимка даёт остальным: предметы, которые вешают в слоты устройств. Двигает их ведущий. */
export interface Lab {
  /** Лист 8×10 дюймов лёжа (.254×.203) или стоймя: в плоскости XZ лицом +Y, верх снимка к -Z, начало координат — середина. Луч увеличителя рисуется прямо на нём. */
  sheet: THREE.Group;
  /** Пробная полоска .254×.068, те же оси. */
  strip: THREE.Group;
  /** Контактный лист на столе. */
  contact: THREE.Group;
  /** Круглая картинка для лупы (диаметр .062) и для глазка с зерном (.06): лежит в XZ лицом +Y. */
  lens: THREE.Mesh;
  grain: THREE.Mesh;
  wet: { sheet: number };
  /** Кадрировка сейчас: turned — лист стоймя. */
  readonly crop: Readonly<Crop>;
  /** Цвет луча, негатив в рамке и его ширина к высоте. */
  readonly tint: THREE.Color;
  readonly negative: THREE.Texture | null;
  readonly ratio: number;
}
/** Кадр плёнки: src/ny/photo/frames.json. Координаты 0..1 кадра, y вниз. */
export interface Frame {
  id: string;
  n: number;
  w: number;
  h: number;
  title: string;
  who?: string;
  by: string;
  year: number;
  best: boolean;
  /** Главное место: лицо или то, ради чего снято. */
  main: [number, number, number, number];
  dodge: [number, number, number, number][];
  burn: [number, number, number, number][];
  /** Хорошая кадрировка: x, y, w, h. */
  crop: [number, number, number, number];
  /** Каким серым должно выйти главное место на хорошем отпечатке: отражение 0..1, без записи .34. */
  tone?: number;
  weak?: string;
}
export type RollId = 'club' | 'street' | 'city';
