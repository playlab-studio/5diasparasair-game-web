// Componentes de mundo: Camera, SpriteRenderer e física 2D simplificada
// (BoxCollider2D, Rigidbody2D, AreaEffector2D, triggers OnTriggerEnter2D/Exit2D).
import { Behaviour, Component, GameObject, MonoBehaviour, Screen, Transform, World, safeCall } from './core';
import { Color, Mat, Vector2, Vector3 } from './math';
import { Sprite } from './assets';

// ───────────────────────────── Camera ─────────────────────────────
export class Camera extends Behaviour {
  orthographic = true;
  orthographicSize = 5;
  backgroundColor = new Color(0.19, 0.3, 0.47, 1);

  static get main(): Camera | null {
    for (const g of World.objects) {
      if (g.tag !== 'MainCamera' || !g.activeInHierarchy) continue;
      const c = g.GetComponent(Camera);
      if (c && c.enabled) return c;
    }
    return null;
  }
  /** pixels por unidade de mundo na tela virtual */
  get pixelsPerUnit() { return Screen.height / (2 * this.orthographicSize); }

  /** Matriz mundo → tela (canvas, y para baixo) */
  viewMatrix(): Mat {
    const p = this.transform.position;
    const k = this.pixelsPerUnit;
    return new Mat(k, 0, 0, -k, Screen.width / 2 - p.x * k, Screen.height / 2 + p.y * k);
  }
  ScreenToWorldPoint(v: Vector3): Vector3 {
    const p = this.transform.position;
    const k = this.pixelsPerUnit;
    return new Vector3(p.x + (v.x - Screen.width / 2) / k, p.y + (v.y - Screen.height / 2) / k, p.z + v.z);
  }
}

// ───────────────────────────── SpriteRenderer ─────────────────────────────
export class SpriteRenderer extends Behaviour {
  sprite: Sprite | null = null;
  color = Color.white;
  sortingOrder = 0;
  sortingLayerID = 0;
  flipX = false;
  flipY = false;
}

// ───────────────────────────── Física 2D ─────────────────────────────
export enum RigidbodyType2D { Dynamic = 0, Kinematic = 1, Static = 2 }

export class Rigidbody2D extends Component {
  bodyType = RigidbodyType2D.Dynamic;
  gravityScale = 1;
  linearDamping = 0;
  mass = 1;
  linearVelocity = new Vector2();
  angularVelocity = 0;
  freezeRotation = false;
}

let colliderIds = 0;
export abstract class Collider2D extends Behaviour {
  readonly _cid = ++colliderIds;
  isTrigger = false;
  offset = new Vector2();
  usedByEffector = false;
  /** Caixa em coordenadas de mundo (AABB) */
  abstract worldAABB(): { minX: number; minY: number; maxX: number; maxY: number };
  abstract OverlapPoint(p: Vector2 | Vector3): boolean;
  get attachedRigidbody(): Rigidbody2D | null { return this.gameObject.GetComponentInParent(Rigidbody2D); }
}

export class BoxCollider2D extends Collider2D {
  size = new Vector2(1, 1);
  private corners(): [number, number][] {
    const m = this.transform.worldMatrix();
    const hx = this.size.x / 2, hy = this.size.y / 2, ox = this.offset.x, oy = this.offset.y;
    return [m.apply(ox - hx, oy - hy), m.apply(ox + hx, oy - hy), m.apply(ox + hx, oy + hy), m.apply(ox - hx, oy + hy)];
  }
  worldAABB() {
    const c = this.corners();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of c) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
    return { minX, minY, maxX, maxY };
  }
  OverlapPoint(p: Vector2 | Vector3) {
    if (!this.isActiveAndEnabled) return false;
    const [lx, ly] = this.transform.worldMatrix().invert().apply(p.x, p.y);
    return Math.abs(lx - this.offset.x) <= this.size.x / 2 && Math.abs(ly - this.offset.y) <= this.size.y / 2;
  }
}

export class AreaEffector2D extends Behaviour {
  forceAngle = 0;
  forceMagnitude = 0;
  useGlobalAngle = false;
  drag = 0;
}

/** Espaço físico: objetos sob canvas overlay vivem em "pixels de tela"; o resto em unidades de mundo. */
export type SpaceResolver = (t: Transform) => 'world' | 'ui';
let spaceOf: SpaceResolver = () => 'world';
export function setSpaceResolver(fn: SpaceResolver) { spaceOf = fn; }

interface Body { col: Collider2D; rb: Rigidbody2D | null; space: string; }

const contacts = new Map<string, [Collider2D, Collider2D]>();

function overlaps(a: ReturnType<Collider2D['worldAABB']>, b: ReturnType<Collider2D['worldAABB']>) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

function sendTrigger(method: 'OnTriggerEnter2D' | 'OnTriggerExit2D', self: Collider2D, other: Collider2D) {
  if (self.gameObject.destroyed) return;
  for (const c of self.gameObject.components.slice()) {
    if (c instanceof MonoBehaviour && c.enabled && self.gameObject.activeInHierarchy) safeCall(c, method, other);
  }
}

export function physicsStep(dt: number) {
  if (dt <= 0) return;
  const bodies: Body[] = [];
  for (const g of World.objects) {
    if (!g.activeInHierarchy) continue;
    for (const c of g.components) {
      if (c instanceof Collider2D && c.enabled) bodies.push({ col: c, rb: c.attachedRigidbody, space: spaceOf(c.transform) });
    }
  }

  // 1) Forças (efetores + gravidade + amortecimento) e integração dos corpos dinâmicos
  const effectors = bodies.filter((b) => b.col.usedByEffector && b.col.gameObject.GetComponent(AreaEffector2D)?.enabled);
  const moved = new Set<Rigidbody2D>();
  for (const b of bodies) {
    const rb = b.rb;
    if (!rb || rb.bodyType !== RigidbodyType2D.Dynamic || moved.has(rb) || b.col.isTrigger) continue;
    moved.add(rb);
    let fx = 0, fy = -9.81 * rb.gravityScale * rb.mass;
    const box = b.col.worldAABB();
    let extraDrag = 0;
    for (const e of effectors) {
      if (e.space !== b.space || !overlaps(box, e.col.worldAABB())) continue;
      const eff = e.col.gameObject.GetComponent(AreaEffector2D)!;
      const ang = ((eff.forceAngle + (eff.useGlobalAngle ? 0 : e.col.transform.worldMatrix().rotationDeg)) * Math.PI) / 180;
      fx += Math.cos(ang) * eff.forceMagnitude;
      fy += Math.sin(ang) * eff.forceMagnitude;
      extraDrag += eff.drag;
    }
    rb.linearVelocity = new Vector2(rb.linearVelocity.x + (fx / rb.mass) * dt, rb.linearVelocity.y + (fy / rb.mass) * dt);
    const damp = 1 / (1 + dt * (rb.linearDamping + extraDrag));
    rb.linearVelocity = rb.linearVelocity.mul(damp);
    const p = rb.transform.position;
    rb.transform.position = new Vector3(p.x + rb.linearVelocity.x * dt, p.y + rb.linearVelocity.y * dt, p.z);
  }

  // 2) Resolução de colisões sólidas (empurra corpos dinâmicos para fora)
  const solids = bodies.filter((b) => !b.col.isTrigger);
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < solids.length; i++) {
      const A = solids[i];
      const aDyn = A.rb?.bodyType === RigidbodyType2D.Dynamic;
      for (let j = i + 1; j < solids.length; j++) {
        const B = solids[j];
        if (A.space !== B.space || (A.rb && A.rb === B.rb)) continue;
        const bDyn = B.rb?.bodyType === RigidbodyType2D.Dynamic;
        if (!aDyn && !bDyn) continue;
        const a = A.col.worldAABB(), b = B.col.worldAABB();
        if (!overlaps(a, b)) continue;
        const px = Math.min(a.maxX - b.minX, b.maxX - a.minX);
        const py = Math.min(a.maxY - b.minY, b.maxY - a.minY);
        let nx = 0, ny = 0, depth: number;
        if (px < py) { depth = px; nx = (a.minX + a.maxX) < (b.minX + b.maxX) ? -1 : 1; }
        else { depth = py; ny = (a.minY + a.maxY) < (b.minY + b.maxY) ? -1 : 1; }
        const share = aDyn && bDyn ? 0.5 : 1;
        const push = (body: Body, sign: number) => {
          const rb = body.rb!;
          const p = rb.transform.position;
          rb.transform.position = new Vector3(p.x + nx * depth * share * sign, p.y + ny * depth * share * sign, p.z);
          const v = rb.linearVelocity;
          if (nx !== 0 && Math.sign(v.x) === -Math.sign(nx * sign)) rb.linearVelocity = new Vector2(0, v.y);
          if (ny !== 0 && Math.sign(v.y) === -Math.sign(ny * sign)) rb.linearVelocity = new Vector2(v.x, 0);
        };
        if (aDyn) push(A, 1);
        if (bDyn) push(B, -1);
      }
    }
  }

  // 3) Triggers (precisa de pelo menos um Rigidbody2D e um collider trigger no par)
  const now = new Map<string, [Collider2D, Collider2D]>();
  for (let i = 0; i < bodies.length; i++) {
    const A = bodies[i];
    for (let j = i + 1; j < bodies.length; j++) {
      const B = bodies[j];
      if (A.space !== B.space) continue;
      if (!A.col.isTrigger && !B.col.isTrigger) continue;
      if (!A.rb && !B.rb) continue;
      if (A.rb && A.rb === B.rb) continue;
      if (!overlaps(A.col.worldAABB(), B.col.worldAABB())) continue;
      const key = A.col.gameObject.uid < B.col.gameObject.uid
        ? `${A.col.gameObject.uid}:${A.col._cid}|${B.col.gameObject.uid}:${B.col._cid}`
        : `${B.col.gameObject.uid}:${B.col._cid}|${A.col.gameObject.uid}:${A.col._cid}`;
      now.set(key, [A.col, B.col]);
    }
  }
  for (const [k, [a, b]] of now) {
    if (!contacts.has(k)) { sendTrigger('OnTriggerEnter2D', a, b); sendTrigger('OnTriggerEnter2D', b, a); }
  }
  for (const [k, [a, b]] of contacts) {
    if (!now.has(k)) { sendTrigger('OnTriggerExit2D', a, b); sendTrigger('OnTriggerExit2D', b, a); }
  }
  contacts.clear();
  for (const [k, v] of now) contacts.set(k, v);
}

export function resetPhysics() { contacts.clear(); }


export function isGameObject(x: unknown): x is GameObject { return x instanceof GameObject; }
