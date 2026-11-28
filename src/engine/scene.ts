// Construção de cenas/prefabs a partir do JSON exportado, resolução de referências serializadas,
// SceneManager, Instantiate, Resources, PlayerPrefs e JsonUtility.
import {
  Component, GameObject, MonoBehaviour, RectTransform, Transform, World, destroyImmediate, isNull,
} from './core';
import { Color, Vector2, Vector3 } from './math';
import { Sprite, spriteFromData, spriteFromFile } from './assets';
import { AudioSource, getClip, mainMixer } from './audio';
import { AreaEffector2D, BoxCollider2D, Camera, Rigidbody2D, SpriteRenderer, resetPhysics } from './components';
import {
  Button, Canvas, CanvasGroup, CanvasScaler, ColorBlock, EventSystem, EventTrigger, EventTriggerEntry, GraphicRaycaster,
  HorizontalLayoutGroup, Image, LayoutGroup, Slider, Text, TextMeshProUGUI, UnityEvent, VerticalLayoutGroup,
} from './ui';
import { fontFamilyFor } from './assets';
import type { ComponentData, ObjectData, PersistentCall, SceneData } from './types';
import { resetUIEvents } from './uievents';

// ───────────────────────────── Registro de scripts / ScriptableObjects ─────────────────────────────
type ScriptCtor = new () => MonoBehaviour;
const scripts = new Map<string, ScriptCtor>();
export function registerScript(name: string, cls: ScriptCtor) { scripts.set(name, cls); }

type AssetFactory = (fields: Record<string, unknown>, path: string) => object;
const assetFactories: { prefix: string; make: AssetFactory }[] = [];
export function registerAssetType(prefix: string, make: AssetFactory) { assetFactories.push({ prefix, make }); }

// ───────────────────────────── Dados carregados ─────────────────────────────
export const Data = {
  scenes: new Map<string, SceneData>(),
  prefabs: {} as Record<string, SceneData>,
  assets: {} as Record<string, Record<string, unknown>>,
  manifest: { images: [] as string[], audio: [] as string[], tutorial: [] as string[] },
};

// ───────────────────────────── Prefab ─────────────────────────────
export class Prefab {
  constructor(public path: string) {}
  get name() { return this.path.split('/').pop()!.replace('.prefab', ''); }
}

// ───────────────────────────── ScriptableObjects ─────────────────────────────
const assetInstances = new Map<string, object>();
export function loadAsset(path: string): any {
  let inst = assetInstances.get(path);
  if (inst) return inst;
  const raw = Data.assets[path];
  if (!raw) return null;
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) fields[k] = resolveValue(v, null);
  const f = assetFactories.find((a) => path.startsWith(a.prefix));
  inst = f ? f.make(fields, path) : fields;
  if (inst && !(inst as any).name) (inst as any).name = path.split("/").pop()!.replace(/\.asset$/, "");
  assetInstances.set(path, inst);
  return inst;
}

// ───────────────────────────── Resolução de valores ─────────────────────────────
interface BuildCtx { objects: Map<string, GameObject>; comps: Map<string, Component>; }

// Nomes explícitos (constructor.name não sobrevive à minificação do build)
const NATIVE_TYPES: Record<string, abstract new (...a: any[]) => Component> = {
  SpriteRenderer, Camera, Canvas, CanvasScaler, GraphicRaycaster, CanvasGroup, Image, TextMeshProUGUI, Text,
  Button, Slider, EventTrigger, HorizontalLayoutGroup, VerticalLayoutGroup, BoxCollider2D, Rigidbody2D,
  AreaEffector2D, AudioSource, EventSystem,
};

function findCompByType(go: GameObject, type: string): Component | null {
  if (type === 'Transform' || type === 'RectTransform') return go.transform;
  const cls = scripts.get(type) ?? NATIVE_TYPES[type];
  if (!cls) return null;
  return go.components.find((c) => c instanceof cls) ?? null;
}

function resolveValue(v: unknown, ctx: BuildCtx | null): unknown {
  if (v == null) return null;
  if (Array.isArray(v)) return v.map((x) => resolveValue(x, ctx));
  if (typeof v !== 'object') return v;
  const o = v as Record<string, any>;
  if ('$go' in o) return ctx?.objects.get(o.$go) ?? null;
  if ('$comp' in o) {
    if (!ctx) return null;
    const go = ctx.objects.get(o.go);
    if (o.type === 'Transform' || o.type === 'RectTransform') return go?.transform ?? null;
    return ctx.comps.get(o.$comp) ?? (go ? findCompByType(go, o.type) : null);
  }
  if ('$sprite' in o) return spriteFromData(o.$sprite);
  if ('$audio' in o) return getClip(o.$audio);
  if ('$asset' in o) return loadAsset(o.$asset);
  if ('$file' in o) {
    const p = String(o.$file);
    if (p.endsWith('.prefab')) return new Prefab(p);
    if (p.endsWith('.mixer')) return mainMixer();
    return null;
  }
  if ('$color' in o) return Color.from(o.$color);
  const keys = Object.keys(o);
  if (keys.length === 2 && 'x' in o && 'y' in o) return new Vector2(o.x, o.y);
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = resolveValue(o[k], ctx);
  return out;
}

/** Atribui campos serializados respeitando os tipos padrão da classe (bool serializado como 0/1). */
export function applyFields(target: any, fields: Record<string, unknown>, ctx: BuildCtx | null) {
  for (const [k, raw] of Object.entries(fields)) {
    let v = resolveValue(raw, ctx);
    const cur = target[k];
    if (typeof cur === 'boolean' && typeof v === 'number') v = v !== 0;
    if (cur instanceof Vector3 && v instanceof Vector2) v = new Vector3(v.x, v.y, 0);
    if (Array.isArray(cur) && v == null) v = [];
    target[k] = v;
  }
}

function persistent(calls: PersistentCall[] | undefined, ctx: BuildCtx, ev: UnityEvent<any>) {
  for (const c of calls ?? []) {
    if (!c.method) continue;
    const method = c.method;
    if (c.targetType === 'GameObject') {
      const go = ctx.objects.get(c.target);
      if (!go) continue;
      if (method === 'SetActive') ev.persistent.push(() => go.SetActive(!!c.arg));
      continue;
    }
    const comp = ctx.comps.get(c.target);
    if (!comp) { console.warn('[UnityEvent] alvo não encontrado', c); continue; }
    ev.persistent.push((dyn: unknown) => {
      const fn = (comp as any)[method];
      if (typeof fn !== 'function') { console.warn(`[UnityEvent] método ${method} inexistente em`, comp); return; }
      if (isNull(comp)) return;
      if (c.mode === 0) fn.call(comp, dyn);
      else if (c.mode === 1) fn.call(comp);
      else if (c.mode === 6) fn.call(comp, !!c.arg);
      else fn.call(comp, c.arg);
    });
  }
}

// ───────────────────────────── Construção de objetos ─────────────────────────────
function makeNative(go: GameObject, d: ComponentData): Component | null {
  switch (d.type) {
    case 'SpriteRenderer': {
      const c = go.AddComponent(SpriteRenderer);
      c.sprite = spriteFromData(d.sprite);
      c.color = Color.from(d.color);
      c.sortingOrder = d.order; c.sortingLayerID = d.layer;
      c.flipX = !!d.flipX; c.flipY = !!d.flipY;
      return c;
    }
    case 'Camera': {
      const c = go.AddComponent(Camera);
      c.orthographicSize = d.size; c.backgroundColor = Color.from(d.bg);
      return c;
    }
    case 'Canvas': {
      const c = go.AddComponent(Canvas);
      c.renderMode = d.renderMode; c.sortingOrder = d.order; c.sortingLayerID = d.layer;
      return c;
    }
    case 'CanvasScaler': {
      const c = go.AddComponent(CanvasScaler);
      c.uiScaleMode = d.mode; c.referenceResolution = new Vector2(d.ref[0], d.ref[1]); c.matchWidthOrHeight = d.match; c.scaleFactor = d.scaleFactor;
      return c;
    }
    case 'GraphicRaycaster': return go.AddComponent(GraphicRaycaster);
    case 'CanvasGroup': {
      const c = go.AddComponent(CanvasGroup);
      c.alpha = d.alpha; c.interactable = d.interactable; c.blocksRaycasts = d.blocksRaycasts;
      return c;
    }
    case 'Image': {
      const c = go.AddComponent(Image);
      c.sprite = spriteFromData(d.sprite); c.color = Color.from(d.color); c.type = d.imageType;
      c.preserveAspect = d.preserveAspect; c.fillAmount = d.fillAmount; c.fillMethod = d.fillMethod; c.fillOrigin = d.fillOrigin;
      c.fillCenter = d.fillCenter; c.raycastTarget = d.raycastTarget; c.pixelsPerUnitMultiplier = d.ppuMult || 1;
      return c;
    }
    case 'TextMeshProUGUI': {
      const c = go.AddComponent(TextMeshProUGUI);
      c.text = d.text ?? ''; c.fontSize = d.fontSize; c.color = Color.from(d.color);
      c.horizontalAlignment = d.align; c.verticalAlignment = d.valign; c.fontStyle = d.style;
      c.enableAutoSizing = d.autoSize; c.fontSizeMin = d.sizeMin; c.fontSizeMax = d.sizeMax;
      c.enableWordWrapping = d.wrap === 1 || d.wrap === 2 || d.wrap === true;
      c.fontFamily = fontFamilyFor(d.font); c.raycastTarget = d.raycastTarget;
      c.characterSpacing = d.charSpacing ?? 0; c.lineSpacing = d.lineSpacing ?? 0;
      c.margin = d.margin ?? [0, 0, 0, 0]; c.overflowMode = d.overflow ?? 0;
      return c;
    }
    case 'Text': {
      const c = go.AddComponent(Text);
      c.text = d.text; c.fontSize = d.fontSize; c.color = Color.from(d.color); c.alignment = d.alignment; c.raycastTarget = d.raycastTarget;
      return c;
    }
    case 'Button': return go.AddComponent(Button);
    case 'Slider': return go.AddComponent(Slider);
    case 'EventTrigger': return go.AddComponent(EventTrigger);
    case 'HorizontalLayoutGroup':
    case 'VerticalLayoutGroup': {
      const c: LayoutGroup = d.type === 'HorizontalLayoutGroup' ? go.AddComponent(HorizontalLayoutGroup) : go.AddComponent(VerticalLayoutGroup);
      c.spacing = d.spacing; c.childAlignment = d.childAlignment;
      c.padding = { left: d.padding[0], right: d.padding[1], top: d.padding[2], bottom: d.padding[3] };
      c.childControlWidth = d.controlW; c.childControlHeight = d.controlH; c.childForceExpandWidth = d.expandW; c.childForceExpandHeight = d.expandH;
      return c;
    }
    case 'BoxCollider2D': {
      const c = go.AddComponent(BoxCollider2D);
      c.size = new Vector2(d.size[0], d.size[1]); c.offset = new Vector2(d.offset[0], d.offset[1]); c.isTrigger = d.isTrigger;
      return c;
    }
    case 'Rigidbody2D': {
      const c = go.AddComponent(Rigidbody2D);
      c.bodyType = d.bodyType; c.gravityScale = d.gravityScale; c.linearDamping = d.drag; c.mass = d.mass || 1;
      return c;
    }
    case 'AreaEffector2D': {
      const c = go.AddComponent(AreaEffector2D);
      c.forceAngle = d.angle; c.forceMagnitude = d.magnitude; c.useGlobalAngle = d.useGlobalAngle; c.drag = d.drag ?? 0;
      return c;
    }
    case 'AudioSource': {
      const c = go.AddComponent(AudioSource);
      c.clip = d.clip?.$audio ? getClip(d.clip.$audio) : null;
      c.volume = d.volume; c.loop = d.loop; c.playOnAwake = d.playOnAwake; c.pitch = d.pitch || 1;
      c.outputAudioMixerGroup = mainMixer().groupById(d.mixerGroup);
      return c;
    }
    case 'EventSystem': return go.AddComponent(EventSystem);
    default: return null;
  }
}

/** Segunda passada: referências entre componentes (targetGraphic, fillRect, eventos). */
function wireNative(c: Component, d: ComponentData, ctx: BuildCtx) {
  if (c instanceof Button) {
    c.interactable = d.interactable; c.transition = d.transition;
    c.targetGraphic = (ctx.comps.get(d.targetGraphic) as any) ?? null;
    const cb = new ColorBlock();
    cb.normalColor = Color.from(d.colors.m_NormalColor); cb.highlightedColor = Color.from(d.colors.m_HighlightedColor);
    cb.pressedColor = Color.from(d.colors.m_PressedColor); cb.selectedColor = Color.from(d.colors.m_SelectedColor);
    cb.disabledColor = Color.from(d.colors.m_DisabledColor); cb.colorMultiplier = d.colorMultiplier ?? 1;
    c.colors = cb;
    c.spriteState.highlightedSprite = spriteFromData(d.hoverSprite);
    c.spriteState.pressedSprite = spriteFromData(d.pressedSprite);
    persistent(d.onClick, ctx, c.onClick);
  } else if (c instanceof Slider) {
    c.fillRect = (ctx.objects.get(d.fillRect)?.transform as RectTransform) ?? null;
    c.handleRect = (ctx.objects.get(d.handleRect)?.transform as RectTransform) ?? null;
    c.direction = d.direction; c.minValue = d.min; c.maxValue = d.max; c.wholeNumbers = d.wholeNumbers; c.interactable = d.interactable;
    c.transition = 0;
    c.SetValueWithoutNotify(d.value);
    c.UpdateVisuals();
    persistent(d.onValueChanged, ctx, c.onValueChanged);
  } else if (c instanceof EventTrigger) {
    for (const t of d.triggers ?? []) {
      const e = new EventTriggerEntry({ eventID: t.event });
      persistent(t.calls, ctx, e.callback);
      c.triggers.push(e);
    }
  } else if (c instanceof BoxCollider2D) {
    if (c.gameObject.GetComponent(AreaEffector2D)) c.usedByEffector = true;
  }
}

function buildObjects(data: SceneData): { ctx: BuildCtx; roots: GameObject[] } {
  const ctx: BuildCtx = { objects: new Map(), comps: new Map() };
  const od = data.objects;
  for (const [id, o] of Object.entries(od)) {
    const go = new GameObject(o.name, !!o.rect);
    go.tag = o.tag; go.layer = o.layer;
    go._setActiveRaw(o.active);
    const t = go.transform;
    const td = o.rect ?? o.transform;
    if (td) {
      t.localPosition = new Vector3(td.pos[0], td.pos[1], td.pos[2]);
      t.localRotationZ = td.rot;
      t.localScale = new Vector3(td.scale[0], td.scale[1], td.scale[2]);
    }
    if (o.rect && t instanceof RectTransform) {
      const r = o.rect;
      t.anchorMin = new Vector2(r.anchorMin[0], r.anchorMin[1]);
      t.anchorMax = new Vector2(r.anchorMax[0], r.anchorMax[1]);
      t.anchoredPosition = new Vector2(r.anchoredPos[0], r.anchoredPos[1]);
      t.sizeDelta = new Vector2(r.size[0], r.size[1]);
      t.pivot = new Vector2(r.pivot[0], r.pivot[1]);
    }
    ctx.objects.set(id, go);
  }
  // hierarquia (na ordem dos filhos)
  for (const [id, o] of Object.entries(od)) {
    const go = ctx.objects.get(id)!;
    for (const chId of o.children) {
      const ch = ctx.objects.get(chId);
      if (!ch) continue;
      ch.transform.parent = go.transform;
      go.transform.children.push(ch.transform);
    }
  }
  // componentes
  const pendingScripts: [MonoBehaviour, ComponentData][] = [];
  const pendingNative: [Component, ComponentData][] = [];
  for (const [id, o] of Object.entries(od)) {
    const go = ctx.objects.get(id)!;
    for (const d of o.components) {
      let comp: Component | null = null;
      const cls = scripts.get(d.type);
      if (cls) {
        comp = new cls();
        comp.gameObject = go;
        go.components.push(comp);
        pendingScripts.push([comp as MonoBehaviour, d]);
      } else {
        comp = makeNative(go, d);
        if (comp) pendingNative.push([comp, d]);
      }
      if (comp) {
        comp.fileId = d.id;
        if (d.enabled === false && 'setEnabledSilently' in comp) (comp as any).setEnabledSilently(false);
        ctx.comps.set(d.id, comp);
      }
    }
  }
  for (const [c, d] of pendingNative) wireNative(c, d, ctx);
  for (const [c, d] of pendingScripts) if (d.fields) applyFields(c, d.fields, ctx);

  const roots = (data.roots?.length ? data.roots : Object.keys(od).filter((k) => !od[k].parent))
    .map((id) => ctx.objects.get(id)!)
    .filter(Boolean);
  return { ctx, roots };
}

// ───────────────────────────── SceneManager ─────────────────────────────
let pendingScene: string | null = null;

export const SceneManager = {
  LoadScene(name: string) {
    if (!Data.scenes.has(name)) {
      console.error(`[SceneManager] Cena '${name}' não está no build.`);
      return;
    }
    pendingScene = name;
  },
  GetActiveScene() { return { name: World.sceneName }; },
};

export function hasPendingScene() { return pendingScene != null; }

export function performPendingSceneLoad() {
  if (!pendingScene) return;
  const name = pendingScene;
  pendingScene = null;
  // destrói tudo que não é DontDestroyOnLoad
  for (const g of [...World.objects]) {
    if (g.transform.parent || g.dontDestroyOnLoad || g.destroyed) continue;
    destroyImmediate(g);
  }
  World.coroutines = World.coroutines.filter((c) => !c.done);
  World.pendingStart = World.pendingStart.filter((b) => !b.destroyed);
  resetPhysics();
  resetUIEvents();
  World.sceneName = name;
  const { roots } = buildObjects(Data.scenes.get(name)!);
  for (const r of roots) r._register();
}

// ───────────────────────────── Instantiate ─────────────────────────────
export function Instantiate(original: Prefab, positionOrParent?: Vector3 | Transform | null, _rotation?: unknown): GameObject {
  const data = Data.prefabs[original.path];
  if (!data) throw new Error('Prefab não encontrado: ' + original.path);
  const { roots } = buildObjects(data);
  const root = roots[0];
  if (positionOrParent instanceof Transform) {
    root.transform.parent = positionOrParent;
    positionOrParent.children.push(root.transform);
  } else if (positionOrParent instanceof Vector3) {
    root.transform.position = positionOrParent;
  }
  root.name = root.name + '(Clone)';
  root._register();
  return root;
}

/** Cria um GameObject vazio já registrado (equivalente a new GameObject(...) na Unity). */
export function NewGameObject(name: string, rect = false): GameObject {
  const go = new GameObject(name, rect);
  go._register();
  return go;
}

// ───────────────────────────── Resources ─────────────────────────────
export const Resources = {
  Load(path: string) { return loadAsset(`Resources/${path}.asset`); },
  LoadAllSprites(folder: string): Sprite[] {
    return Data.manifest.tutorial
      .filter((f) => f.startsWith(`Resources/${folder}/`))
      .map((f) => spriteFromFile(f, f.split('/').pop()!.replace(/\.[^.]+$/, '')));
  },
  /** Fonte padrão (LegacyRuntime.ttf) */
  GetBuiltinFont() { return 'LiberationSansTMP'; },
};

// ───────────────────────────── PlayerPrefs (localStorage) ─────────────────────────────
const PREFIX = '5dias:';
function lsGet(k: string): string | null { try { return localStorage.getItem(PREFIX + k); } catch { return null; } }
function lsSet(k: string, v: string) { try { localStorage.setItem(PREFIX + k, v); } catch { /* armazenamento indisponível */ } }
function lsDel(k: string) { try { localStorage.removeItem(PREFIX + k); } catch { /* idem */ } }

export const PlayerPrefs = {
  HasKey(k: string) { return lsGet(k) != null; },
  GetInt(k: string, def = 0) { const v = lsGet(k); const n = v == null ? NaN : parseInt(v, 10); return Number.isFinite(n) ? n : def; },
  SetInt(k: string, v: number) { lsSet(k, String(Math.trunc(v))); },
  GetFloat(k: string, def = 0) { const v = lsGet(k); const n = v == null ? NaN : parseFloat(v); return Number.isFinite(n) ? n : def; },
  SetFloat(k: string, v: number) { lsSet(k, String(v)); },
  GetString(k: string, def = '') { return lsGet(k) ?? def; },
  SetString(k: string, v: string) { lsSet(k, v); },
  DeleteKey(k: string) { lsDel(k); },
  Save() { /* localStorage já persiste */ },
};

export const JsonUtility = {
  ToJson(o: object) { return JSON.stringify(o); },
  FromJson<T extends object>(json: string, cls: new () => T): T { return Object.assign(new cls(), JSON.parse(json)); },
};

export { isNull };
