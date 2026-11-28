// Tipos matemáticos no estilo Unity (Vector2/Vector3/Color/Mathf) + matriz afim 2D.

export class Vector2 {
  constructor(public x = 0, public y = 0) {}
  static get zero() { return new Vector2(0, 0); }
  static get one() { return new Vector2(1, 1); }
  static get up() { return new Vector2(0, 1); }
  clone() { return new Vector2(this.x, this.y); }
  add(o: Vector2) { return new Vector2(this.x + o.x, this.y + o.y); }
  sub(o: Vector2) { return new Vector2(this.x - o.x, this.y - o.y); }
  mul(s: number) { return new Vector2(this.x * s, this.y * s); }
  get magnitude() { return Math.hypot(this.x, this.y); }
}

export class Vector3 {
  constructor(public x = 0, public y = 0, public z = 0) {}
  static get zero() { return new Vector3(0, 0, 0); }
  static get one() { return new Vector3(1, 1, 1); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(o: Vector3) { return new Vector3(this.x + o.x, this.y + o.y, this.z + o.z); }
  sub(o: Vector3) { return new Vector3(this.x - o.x, this.y - o.y, this.z - o.z); }
  mul(s: number) { return new Vector3(this.x * s, this.y * s, this.z * s); }
  equals(o: Vector3) {
    // Unity: operador == usa tolerância de 1e-5 na distância ao quadrado
    const dx = this.x - o.x, dy = this.y - o.y, dz = this.z - o.z;
    return dx * dx + dy * dy + dz * dz < 9.999999e-11;
  }
  get magnitude() { return Math.hypot(this.x, this.y, this.z); }
  static Distance(a: Vector3, b: Vector3) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
  static MoveTowards(cur: Vector3, target: Vector3, maxDelta: number): Vector3 {
    const dx = target.x - cur.x, dy = target.y - cur.y, dz = target.z - cur.z;
    const sq = dx * dx + dy * dy + dz * dz;
    if (sq === 0 || (maxDelta >= 0 && sq <= maxDelta * maxDelta)) return target.clone();
    const d = Math.sqrt(sq);
    return new Vector3(cur.x + (dx / d) * maxDelta, cur.y + (dy / d) * maxDelta, cur.z + (dz / d) * maxDelta);
  }
}

export class Color {
  constructor(public r = 1, public g = 1, public b = 1, public a = 1) {}
  static get white() { return new Color(1, 1, 1, 1); }
  static get black() { return new Color(0, 0, 0, 1); }
  static from(arr: number[] | undefined | null): Color {
    if (!arr) return Color.white;
    return new Color(arr[0] ?? 1, arr[1] ?? 1, arr[2] ?? 1, arr[3] ?? 1);
  }
  clone() { return new Color(this.r, this.g, this.b, this.a); }
  mul(o: Color) { return new Color(this.r * o.r, this.g * o.g, this.b * o.b, this.a * o.a); }
  equals(o: Color) { return this.r === o.r && this.g === o.g && this.b === o.b && this.a === o.a; }
  isWhiteRGB() { return this.r >= 0.999 && this.g >= 0.999 && this.b >= 0.999; }
  css(alphaMul = 1) {
    const c = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgba(${c(this.r)},${c(this.g)},${c(this.b)},${Math.max(0, Math.min(1, this.a * alphaMul))})`;
  }
}

export const Mathf = {
  Clamp(v: number, min: number, max: number) { return v < min ? min : v > max ? max : v; },
  Clamp01(v: number) { return v < 0 ? 0 : v > 1 ? 1 : v; },
  Lerp(a: number, b: number, t: number) { return a + (b - a) * Mathf.Clamp01(t); },
  SmoothStep(from: number, to: number, t: number) {
    t = Mathf.Clamp01(t);
    t = -2 * t * t * t + 3 * t * t;
    return to * t + from * (1 - t);
  },
  CeilToInt(v: number) { return Math.ceil(v); },
  Pow: Math.pow,
  Sin: Math.sin,
  Max: Math.max,
  Min: Math.min,
  Log10: Math.log10,
};

/** Matriz afim 2D (mesma convenção do canvas): x' = a*x + c*y + e ; y' = b*x + d*y + f */
export class Mat {
  constructor(public a = 1, public b = 0, public c = 0, public d = 1, public e = 0, public f = 0) {}
  static identity() { return new Mat(); }
  static translate(x: number, y: number) { return new Mat(1, 0, 0, 1, x, y); }
  static scale(x: number, y: number) { return new Mat(x, 0, 0, y, 0, 0); }
  static trs(tx: number, ty: number, rotDeg: number, sx: number, sy: number) {
    const r = (rotDeg * Math.PI) / 180;
    const cs = Math.cos(r), sn = Math.sin(r);
    return new Mat(cs * sx, sn * sx, -sn * sy, cs * sy, tx, ty);
  }
  mul(m: Mat): Mat {
    return new Mat(
      this.a * m.a + this.c * m.b,
      this.b * m.a + this.d * m.b,
      this.a * m.c + this.c * m.d,
      this.b * m.c + this.d * m.d,
      this.a * m.e + this.c * m.f + this.e,
      this.b * m.e + this.d * m.f + this.f,
    );
  }
  apply(x: number, y: number): [number, number] {
    return [this.a * x + this.c * y + this.e, this.b * x + this.d * y + this.f];
  }
  invert(): Mat {
    const det = this.a * this.d - this.b * this.c;
    if (Math.abs(det) < 1e-12) return new Mat(0, 0, 0, 0, 0, 0);
    const id = 1 / det;
    return new Mat(
      this.d * id, -this.b * id, -this.c * id, this.a * id,
      (this.c * this.f - this.d * this.e) * id,
      (this.b * this.e - this.a * this.f) * id,
    );
  }
  /** Escala aproximada (para converter tamanhos) */
  get scaleX() { return Math.hypot(this.a, this.b); }
  get scaleY() { return Math.hypot(this.c, this.d); }
  get rotationDeg() { return (Math.atan2(this.b, this.a) * 180) / Math.PI; }
}

/** Random no estilo UnityEngine.Random */
export const Random = {
  /** float: [min, max] */
  Range(min: number, max: number) { return min + Math.random() * (max - min); },
  /** int: [min, max) */
  RangeInt(min: number, max: number) {
    if (max <= min) return min;
    return min + Math.floor(Math.random() * (max - min));
  },
  get value() { return Math.random(); },
};
