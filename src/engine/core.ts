// Núcleo do runtime no estilo Unity: GameObject, Component, Transform/RectTransform,
// MonoBehaviour (Awake/OnEnable/Start/Update/OnDisable/OnDestroy) e corrotinas via generators.
import { Mat, Vector2, Vector3 } from './math';

// ───────────────────────────── Time ─────────────────────────────
export const Time = {
  deltaTime: 0,
  unscaledDeltaTime: 0,
  time: 0,
  unscaledTime: 0,
  timeScale: 1,
  frameCount: 0,
  get realtimeSinceStartup() { return performance.now() / 1000; },
};

// ───────────────────────────── Corrotinas ─────────────────────────────
export class WaitForSeconds { constructor(public seconds: number) {} }
export class WaitForSecondsRealtime { constructor(public seconds: number) {} }
export type YieldValue = WaitForSeconds | WaitForSecondsRealtime | null | undefined | void | Generator<YieldValue, void, unknown>;
export type IEnumerator = Generator<YieldValue, void, unknown>;

export class Coroutine {
  stack: IEnumerator[];
  waitScaledUntil = -1;
  waitRealUntil = -1;
  waitFrame = false;
  done = false;
  /** frame em que avançou pela última vez (evita avançar 2x no mesmo frame) */
  lastStepFrame = -1;
  constructor(public owner: MonoBehaviour, gen: IEnumerator) { this.stack = [gen]; }

  /** Avança a corrotina até o próximo yield. */
  step(): void {
    this.lastStepFrame = Time.frameCount;
    while (!this.done && this.stack.length) {
      const gen = this.stack[this.stack.length - 1];
      let res: IteratorResult<YieldValue, void>;
      try {
        res = gen.next();
      } catch (e) {
        console.error('[Corrotina] erro em', this.owner.constructor.name, e);
        this.done = true;
        return;
      }
      if (this.done) return;
      if (res.done) { this.stack.pop(); continue; }
      const v = res.value;
      if (v instanceof WaitForSeconds) { this.waitScaledUntil = Time.time + v.seconds; return; }
      if (v instanceof WaitForSecondsRealtime) { this.waitRealUntil = Time.unscaledTime + v.seconds; return; }
      if (v && typeof (v as IEnumerator).next === 'function') { this.stack.push(v as IEnumerator); continue; }
      this.waitFrame = true;
      return;
    }
    this.done = true;
  }

  ready(): boolean {
    if (this.waitScaledUntil >= 0) {
      if (Time.time < this.waitScaledUntil) return false;
      this.waitScaledUntil = -1;
      return true;
    }
    if (this.waitRealUntil >= 0) {
      if (Time.unscaledTime < this.waitRealUntil) return false;
      this.waitRealUntil = -1;
      return true;
    }
    if (this.waitFrame) { this.waitFrame = false; return true; }
    return true;
  }
}

// ───────────────────────────── Registro global ─────────────────────────────
type Ctor<T> = abstract new (...args: any[]) => T;

export const World = {
  objects: new Set<GameObject>(),
  coroutines: [] as Coroutine[],
  pendingStart: [] as MonoBehaviour[],
  destroyQueue: new Set<GameObject | Component>(),
  sceneName: '',
};

/** Equivalente ao "fake null" da Unity: objeto nulo OU destruído. */
export function isNull(o: unknown): boolean {
  if (o == null) return true;
  const any = o as { destroyed?: boolean; gameObject?: { destroyed?: boolean } };
  if (any.destroyed) return true;
  if (any.gameObject && any.gameObject.destroyed) return true;
  return false;
}

// ───────────────────────────── Component ─────────────────────────────
export abstract class Component {
  gameObject!: GameObject;
  destroyed = false;
  /** id do componente no arquivo da cena (para referências serializadas) */
  fileId = '';
  get transform(): Transform { return this.gameObject.transform; }
  get name() { return this.gameObject.name; }
  set name(v: string) { this.gameObject.name = v; }
  get tag() { return this.gameObject.tag; }
  CompareTag(t: string) { return this.gameObject.tag === t; }
  GetComponent<T extends Component>(c: Ctor<T>): T | null { return this.gameObject.GetComponent(c); }
  GetComponentInParent<T extends Component>(c: Ctor<T>): T | null { return this.gameObject.GetComponentInParent(c); }
  GetComponentInChildren<T extends Component>(c: Ctor<T>): T | null { return this.gameObject.GetComponentInChildren(c); }
  /** Chamado quando o GameObject fica ativo/inativo na hierarquia (componentes nativos). */
  onActiveChanged(_active: boolean): void {}
  onDestroyInternal(): void {}
}

export abstract class Behaviour extends Component {
  private _enabled = true;
  get enabled() { return this._enabled; }
  set enabled(v: boolean) {
    if (v === this._enabled) return;
    this._enabled = v;
    this.onEnabledChanged(v);
  }
  /** Ativo e habilitado (equivalente a isActiveAndEnabled) */
  get isActiveAndEnabled() { return this._enabled && this.gameObject.activeInHierarchy; }
  protected onEnabledChanged(_v: boolean): void {}
  setEnabledSilently(v: boolean) { this._enabled = v; }
}

// ───────────────────────────── MonoBehaviour ─────────────────────────────
export abstract class MonoBehaviour extends Behaviour {
  _awoken = false;
  _started = false;
  _onEnableCalled = false;

  Awake?(): void;
  OnEnable?(): void;
  Start?(): void;
  Update?(): void;
  LateUpdate?(): void;
  OnDisable?(): void;
  OnDestroy?(): void;
  OnTriggerEnter2D?(other: any): void;
  OnTriggerExit2D?(other: any): void;
  OnApplicationQuit?(): void;

  protected override onEnabledChanged(v: boolean) {
    if (!this.gameObject.activeInHierarchy) return;
    if (v) this._doEnable(); else this._doDisable();
  }

  _doAwake() {
    if (this._awoken) return;
    this._awoken = true;
    safeCall(this, 'Awake');
  }
  _doEnable() {
    if (this._onEnableCalled || this.destroyed) return;
    this._onEnableCalled = true;
    safeCall(this, 'OnEnable');
    if (!this._started && !World.pendingStart.includes(this)) World.pendingStart.push(this);
  }
  _doDisable() {
    if (!this._onEnableCalled) return;
    this._onEnableCalled = false;
    safeCall(this, 'OnDisable');
  }
  override onActiveChanged(active: boolean) {
    if (active) {
      this._doAwake();
      if (this.enabled) this._doEnable();
    } else {
      if (this.enabled) this._doDisable();
      // Unity interrompe as corrotinas quando o GameObject é desativado
      this.StopAllCoroutines();
    }
  }

  StartCoroutine(gen: IEnumerator): Coroutine {
    const co = new Coroutine(this, gen);
    if (!this.gameObject.activeInHierarchy) {
      console.warn(`[Corrotina] ${this.constructor.name}: GameObject inativo, corrotina ignorada.`);
      co.done = true;
      return co;
    }
    World.coroutines.push(co);
    co.step(); // Unity executa até o primeiro yield imediatamente
    return co;
  }
  StopCoroutine(co: Coroutine | null | undefined) { if (co) co.done = true; }
  StopAllCoroutines() { for (const c of World.coroutines) if (c.owner === this) c.done = true; }
}

function safeCall(obj: any, method: string, ...args: unknown[]) {
  const fn = obj[method];
  if (typeof fn !== 'function') return;
  try { fn.apply(obj, args); } catch (e) { console.error(`[${obj.constructor.name}.${method}]`, e); }
}
export { safeCall };

// ───────────────────────────── GameObject ─────────────────────────────
let goCounter = 0;
export class GameObject {
  readonly uid = ++goCounter;
  name: string;
  tag = 'Untagged';
  layer = 0;
  transform: Transform;
  components: Component[] = [];
  destroyed = false;
  dontDestroyOnLoad = false;
  private _activeSelf = true;
  /** Objeto já registrado no mundo (ciclo de vida ativo) */
  _registered = false;

  constructor(name = 'GameObject', rect = false) {
    this.name = name;
    this.transform = rect ? new RectTransform() : new Transform();
    this.transform.gameObject = this;
  }

  get activeSelf() { return this._activeSelf; }
  get activeInHierarchy(): boolean {
    if (!this._activeSelf || this.destroyed) return false;
    const p = this.transform.parent;
    return p ? p.gameObject.activeInHierarchy : true;
  }

  SetActive(v: boolean) {
    if (this._activeSelf === v) return;
    const snap = this._registered ? snapshotActive(this) : null;
    this._activeSelf = v;
    if (snap) applyActiveDiff(snap);
  }
  /** Define o estado sem disparar ciclo de vida (usado durante a construção da cena). */
  _setActiveRaw(v: boolean) { this._activeSelf = v; }

  CompareTag(t: string) { return this.tag === t; }

  GetComponent<T extends Component>(c: Ctor<T>): T | null {
    if (this.transform instanceof c) return this.transform as unknown as T;
    for (const comp of this.components) if (comp instanceof c && !comp.destroyed) return comp as T;
    return null;
  }
  GetComponents<T extends Component>(c: Ctor<T>): T[] {
    return this.components.filter((x) => x instanceof c && !x.destroyed) as T[];
  }
  GetComponentInParent<T extends Component>(c: Ctor<T>): T | null {
    let t: Transform | null = this.transform;
    while (t) {
      const r = t.gameObject.GetComponent(c);
      if (r) return r;
      t = t.parent;
    }
    return null;
  }
  GetComponentInChildren<T extends Component>(c: Ctor<T>, includeInactive = false): T | null {
    const r = this.GetComponent(c);
    if (r && (includeInactive || this.activeInHierarchy)) return r;
    for (const ch of this.transform.children) {
      if (!includeInactive && !ch.gameObject.activeInHierarchy) continue;
      const x = ch.gameObject.GetComponentInChildren(c, includeInactive);
      if (x) return x;
    }
    return null;
  }

  AddComponent<T extends Component>(c: new () => T): T {
    const comp = new c();
    comp.gameObject = this;
    this.components.push(comp);
    if (this._registered && this.activeInHierarchy) comp.onActiveChanged(true);
    return comp;
  }

  /** Registra o objeto (e filhos) no mundo e dispara Awake/OnEnable para os ativos. */
  _register() {
    const all: GameObject[] = [];
    collect(this, all);
    for (const g of all) { g._registered = true; World.objects.add(g); }
    for (const g of all) {
      if (!g.activeInHierarchy) continue;
      for (const c of g.components.slice()) c.onActiveChanged(true);
    }
  }

  static Find(name: string): GameObject | null {
    for (const g of World.objects) if (g.name === name && g.activeInHierarchy) return g;
    return null;
  }
}

function collect(g: GameObject, out: GameObject[]) {
  out.push(g);
  for (const ch of g.transform.children) collect(ch.gameObject, out);
}

function snapshotActive(g: GameObject): Map<GameObject, boolean> {
  const all: GameObject[] = [];
  collect(g, all);
  const m = new Map<GameObject, boolean>();
  for (const x of all) m.set(x, x.activeInHierarchy);
  return m;
}
function applyActiveDiff(snap: Map<GameObject, boolean>) {
  for (const [x, was] of snap) {
    const now = x.activeInHierarchy;
    if (now === was || x.destroyed) continue;
    for (const c of x.components.slice()) c.onActiveChanged(now);
  }
}

// ───────────────────────────── Transform ─────────────────────────────
export class Transform extends Component {
  parent: Transform | null = null;
  children: Transform[] = [];
  protected _localPosition = new Vector3();
  localRotationZ = 0;
  localScale = new Vector3(1, 1, 1);

  get localPosition(): Vector3 { return this._localPosition.clone(); }
  set localPosition(v: Vector3) { this._localPosition = v.clone(); }

  get childCount() { return this.children.length; }
  GetChild(i: number) { return this.children[i]; }
  [Symbol.iterator]() { return this.children.slice()[Symbol.iterator](); }

  localMatrix(): Mat {
    const p = this.localPosition;
    return Mat.trs(p.x, p.y, this.localRotationZ, this.localScale.x, this.localScale.y);
  }
  /** Matriz local → mundo (coordenadas da Unity, y para cima). */
  worldMatrix(): Mat {
    const l = this.localMatrix();
    return this.parent ? this.parent.worldMatrix().mul(l) : l;
  }
  worldZ(): number {
    return this.localPosition.z + (this.parent ? this.parent.worldZ() : 0);
  }
  get position(): Vector3 {
    const [x, y] = this.worldMatrix().apply(0, 0);
    return new Vector3(x, y, this.worldZ());
  }
  set position(v: Vector3) {
    const pz = this.parent ? this.parent.worldZ() : 0;
    if (this.parent) {
      const [lx, ly] = this.parent.worldMatrix().invert().apply(v.x, v.y);
      this.setLocalXY(lx, ly, v.z - pz);
    } else this.setLocalXY(v.x, v.y, v.z);
  }
  protected setLocalXY(x: number, y: number, z: number) { this._localPosition = new Vector3(x, y, z); }

  TransformPoint(v: Vector3 | Vector2): Vector3 {
    const [x, y] = this.worldMatrix().apply(v.x, v.y);
    return new Vector3(x, y, (v as Vector3).z ?? 0);
  }

  SetParent(p: Transform | null, worldPositionStays = true) {
    const worldPos = this.position;
    const wm = this.worldMatrix();
    if (this.parent) {
      const i = this.parent.children.indexOf(this);
      if (i >= 0) this.parent.children.splice(i, 1);
    }
    const snap = this.gameObject._registered ? snapshotActive(this.gameObject) : null;
    this.parent = p;
    if (p) p.children.push(this);
    if (worldPositionStays) {
      const ps = p ? p.worldMatrix() : new Mat();
      this.localScale = new Vector3(wm.scaleX / (ps.scaleX || 1), wm.scaleY / (ps.scaleY || 1), this.localScale.z);
      this.position = worldPos;
    }
    if (snap) applyActiveDiff(snap);
  }

  Find(path: string): Transform | null {
    const parts = path.split('/');
    let cur: Transform | null = this;
    for (const p of parts) {
      if (!cur) return null;
      cur = cur.children.find((c) => c.gameObject.name === p) ?? null;
    }
    return cur;
  }
}

export interface Rect { x: number; y: number; width: number; height: number; }

/** Raiz de canvas em Screen Space Overlay: define tamanho/escala da "tela" (1920x1080 virtual). */
export const Screen = { width: 1920, height: 1080 };

export class RectTransform extends Transform {
  anchorMin = new Vector2(0.5, 0.5);
  anchorMax = new Vector2(0.5, 0.5);
  anchoredPosition = new Vector2();
  sizeDelta = new Vector2(100, 100);
  pivot = new Vector2(0.5, 0.5);
  /** Definido pelo Canvas quando este RectTransform é raiz de um canvas overlay. */
  overlayRootScale: number | null = null;

  private parentRect(): Rect | null {
    return this.parent instanceof RectTransform ? this.parent.rect : null;
  }

  get rect(): Rect {
    if (this.overlayRootScale != null) {
      const w = Screen.width / this.overlayRootScale, h = Screen.height / this.overlayRootScale;
      return { x: -w * 0.5, y: -h * 0.5, width: w, height: h };
    }
    const pr = this.parentRect();
    const pw = pr ? pr.width : 0, ph = pr ? pr.height : 0;
    const w = pw * (this.anchorMax.x - this.anchorMin.x) + this.sizeDelta.x;
    const h = ph * (this.anchorMax.y - this.anchorMin.y) + this.sizeDelta.y;
    return { x: -this.pivot.x * w, y: -this.pivot.y * h, width: w, height: h };
  }

  /** Ponto de referência das âncoras (no espaço local do pai) */
  private anchorRef(): [number, number] | null {
    const pr = this.parentRect();
    if (!pr) return null;
    const ax = this.anchorMin.x + (this.anchorMax.x - this.anchorMin.x) * this.pivot.x;
    const ay = this.anchorMin.y + (this.anchorMax.y - this.anchorMin.y) * this.pivot.y;
    return [pr.x + pr.width * ax, pr.y + pr.height * ay];
  }

  override get localPosition(): Vector3 {
    const ref = this.anchorRef();
    if (!ref) return this._localPosition.clone();
    return new Vector3(ref[0] + this.anchoredPosition.x, ref[1] + this.anchoredPosition.y, this._localPosition.z);
  }
  override set localPosition(v: Vector3) { this.setLocalXY(v.x, v.y, v.z); }

  protected override setLocalXY(x: number, y: number, z: number) {
    const ref = this.anchorRef();
    if (ref) this.anchoredPosition = new Vector2(x - ref[0], y - ref[1]);
    this._localPosition = new Vector3(x, y, z);
  }

  override localMatrix(): Mat {
    if (this.overlayRootScale != null) {
      const s = this.overlayRootScale;
      return new Mat(s, 0, 0, s, Screen.width / 2, Screen.height / 2);
    }
    return super.localMatrix();
  }

  get offsetMin() { const r = this.rect; return new Vector2(r.x, r.y); }
  set offsetMin(v: Vector2) {
    // Equivalente ao setter da Unity
    const off = v.sub(this.anchoredPosition.sub(new Vector2(this.sizeDelta.x * this.pivot.x, this.sizeDelta.y * this.pivot.y)));
    this.sizeDelta = this.sizeDelta.sub(off);
    this.anchoredPosition = this.anchoredPosition.add(new Vector2(off.x * (1 - this.pivot.x), off.y * (1 - this.pivot.y)));
  }
  set offsetMax(v: Vector2) {
    const cur = this.anchoredPosition.add(new Vector2(this.sizeDelta.x * (1 - this.pivot.x), this.sizeDelta.y * (1 - this.pivot.y)));
    const off = v.sub(cur);
    this.sizeDelta = this.sizeDelta.add(off);
    this.anchoredPosition = this.anchoredPosition.add(new Vector2(off.x * this.pivot.x, off.y * this.pivot.y));
  }
}

// ───────────────────────────── API estática estilo UnityEngine.Object ─────────────────────────────
export function Destroy(o: GameObject | Component | null | undefined) {
  if (!o || (o as any).destroyed) return;
  World.destroyQueue.add(o);
}

export function DontDestroyOnLoad(go: GameObject) {
  // Unity move o objeto raiz para a cena especial DontDestroyOnLoad
  let root = go.transform;
  while (root.parent) root = root.parent;
  root.gameObject.dontDestroyOnLoad = true;
}

export function destroyImmediate(o: GameObject | Component) {
  if (o instanceof GameObject) {
    if (o.destroyed) return;
    const all: GameObject[] = [];
    collect(o, all);
    for (const g of all) {
      if (g.activeInHierarchy) for (const c of g.components) c.onActiveChanged(false);
    }
    for (const g of all) {
      for (const c of g.components) {
        if (c instanceof MonoBehaviour) {
          safeCall(c, 'OnDestroy');
          c.StopAllCoroutines();
        }
        c.onDestroyInternal();
        c.destroyed = true;
      }
      g.destroyed = true;
      g.transform.destroyed = true;
      World.objects.delete(g);
    }
    if (o.transform.parent) {
      const sib = o.transform.parent.children;
      const i = sib.indexOf(o.transform);
      if (i >= 0) sib.splice(i, 1);
    }
  } else {
    if (o.destroyed) return;
    if (o.gameObject.activeInHierarchy) o.onActiveChanged(false);
    if (o instanceof MonoBehaviour) { safeCall(o, 'OnDestroy'); o.StopAllCoroutines(); }
    o.onDestroyInternal();
    o.destroyed = true;
    const i = o.gameObject.components.indexOf(o);
    if (i >= 0) o.gameObject.components.splice(i, 1);
  }
}

export function flushDestroyQueue() {
  if (!World.destroyQueue.size) return;
  const items = [...World.destroyQueue];
  World.destroyQueue.clear();
  for (const o of items) destroyImmediate(o);
}

export function FindObjectsByType<T extends Component>(c: Ctor<T>, includeInactive = false): T[] {
  const out: T[] = [];
  for (const g of World.objects) {
    if (!includeInactive && !g.activeInHierarchy) continue;
    for (const comp of g.components) if (comp instanceof c && !comp.destroyed) out.push(comp as T);
    if (g.transform instanceof c) out.push(g.transform as unknown as T);
  }
  return out;
}

export function FindFirstObjectByType<T extends Component>(c: Ctor<T>, includeInactive = false): T | null {
  return FindObjectsByType(c, includeInactive)[0] ?? null;
}
