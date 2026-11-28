// Tipos do JSON gerado por tools/export_unity.py

export interface SpriteData {
  builtin?: string;
  file: string;
  name: string;
  x: number; y: number; w: number; h: number;
  px: number; py: number; ppu: number;
  border: [number, number, number, number];
}

export interface TransformData { pos: number[]; rot: number; scale: number[]; }
export interface RectData extends TransformData {
  anchorMin: number[]; anchorMax: number[]; anchoredPos: number[]; size: number[]; pivot: number[];
}

export interface PersistentCall {
  target: string; targetGo: string | null; targetType: string | null;
  method: string | null; mode: number; arg: unknown;
}

export interface ComponentData {
  id: string;
  type: string;
  enabled: boolean;
  fields?: Record<string, unknown>;
  [k: string]: any;
}

export interface ObjectData {
  id: string;
  name: string;
  active: boolean;
  tag: string;
  layer: number;
  parent: string | null;
  children: string[];
  transform?: TransformData;
  rect?: RectData;
  components: ComponentData[];
}

export interface SceneData {
  name?: string;
  roots: string[];
  objects: Record<string, ObjectData>;
}
