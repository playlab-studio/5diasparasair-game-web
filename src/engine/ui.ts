// UI no estilo uGUI/TextMeshPro: Canvas, CanvasScaler, CanvasGroup, Image, TMP, Text,
// Selectable/Button/Slider, EventTrigger, Horizontal/VerticalLayoutGroup e UnityEvent.
import { Behaviour, Component, RectTransform, Screen, Transform, World, isNull } from './core';
import { Color, Vector2 } from './math';
import { Sprite } from './assets';

// ───────────────────────────── UnityEvent ─────────────────────────────
export class UnityEvent<T = void> {
  /** chamadas persistentes (configuradas no Inspector) */
  persistent: ((arg: T) => void)[] = [];
  private listeners: ((arg: T) => void)[] = [];
  AddListener(fn: (arg: T) => void) { this.listeners.push(fn); }
  RemoveListener(fn: (arg: T) => void) { this.listeners = this.listeners.filter((f) => f !== fn); }
  RemoveAllListeners() { this.listeners = []; }
  Invoke(arg: T) {
    for (const f of [...this.persistent, ...this.listeners]) {
      try { f(arg); } catch (e) { console.error('[UnityEvent]', e); }
    }
  }
}

// ───────────────────────────── Canvas ─────────────────────────────
export enum RenderMode { ScreenSpaceOverlay = 0, ScreenSpaceCamera = 1, WorldSpace = 2 }

export class Canvas extends Behaviour {
  renderMode = RenderMode.ScreenSpaceOverlay;
  sortingOrder = 0;
  sortingLayerID = 0;
  get isRootCanvas() { return !this.transform.parent || !this.transform.parent.gameObject.GetComponentInParent(Canvas); }
  /** Raiz de canvas overlay: RectTransform é controlado pela "tela" (como na Unity). */
  applyRoot() {
    const rt = this.transform as RectTransform;
    if (!(rt instanceof RectTransform)) return;
    if (this.renderMode === RenderMode.ScreenSpaceOverlay && this.isRootCanvas) {
      const scaler = this.gameObject.GetComponent(CanvasScaler);
      rt.overlayRootScale = scaler ? scaler.scaleFactorFor(Screen.width, Screen.height) : 1;
    } else rt.overlayRootScale = null;
  }
  override onActiveChanged() { this.applyRoot(); }
}

export class CanvasScaler extends Component {
  uiScaleMode = 0;
  referenceResolution = new Vector2(800, 600);
  matchWidthOrHeight = 0;
  scaleFactor = 1;
  scaleFactorFor(w: number, h: number) {
    if (this.uiScaleMode !== 1) return this.scaleFactor;
    const lw = Math.log2(w / this.referenceResolution.x), lh = Math.log2(h / this.referenceResolution.y);
    return Math.pow(2, lw + (lh - lw) * this.matchWidthOrHeight);
  }
}

export class GraphicRaycaster extends Component {}

export class CanvasGroup extends Component {
  alpha = 1;
  interactable = true;
  blocksRaycasts = true;
}

/** Encontra o canvas que contém este transform (o mais próximo). */
export function canvasOf(t: Transform): Canvas | null {
  let cur: Transform | null = t;
  while (cur) {
    const c = cur.gameObject.GetComponent(Canvas);
    if (c) return c;
    cur = cur.parent;
  }
  return null;
}
/** Canvas raiz (para saber se é overlay/world) */
export function rootCanvasOf(t: Transform): Canvas | null {
  let cur: Transform | null = t;
  let found: Canvas | null = null;
  while (cur) {
    const c = cur.gameObject.GetComponent(Canvas);
    if (c) found = c;
    cur = cur.parent;
  }
  return found;
}

// ───────────────────────────── Graphic ─────────────────────────────
export abstract class Graphic extends Behaviour {
  color = Color.white;
  raycastTarget = true;
  /** cor aplicada pelo Selectable (CanvasRenderer.SetColor na Unity) */
  tintColor = Color.white;
  get rectTransform() { return this.transform as RectTransform; }
  CrossFadeColor(c: Color) { this.tintColor = c; }
}

export enum ImageType { Simple = 0, Sliced = 1, Tiled = 2, Filled = 3 }

export class Image extends Graphic {
  sprite: Sprite | null = null;
  overrideSprite: Sprite | null = null;
  type = ImageType.Simple;
  preserveAspect = false;
  fillAmount = 1;
  fillMethod = 4;
  fillOrigin = 0;
  fillCenter = true;
  pixelsPerUnitMultiplier = 1;
  get activeSprite() { return this.overrideSprite ?? this.sprite; }
}

export enum FontStyles { Normal = 0, Bold = 1, Italic = 2, Underline = 4, LowerCase = 8, UpperCase = 16, SmallCaps = 32, Strikethrough = 64 }

export class TextMeshProUGUI extends Graphic {
  text = '';
  fontSize = 36;
  fontFamily = 'LiberationSansTMP';
  fontStyle = FontStyles.Normal;
  /** 1 Left, 2 Center, 4 Right, 8 Justified, 16 Flush, 32 Geometry */
  horizontalAlignment = 1;
  /** 256 Top, 512 Middle, 1024 Bottom, 2048 Baseline, 4096 Midline, 8192 Capline */
  verticalAlignment = 256;
  enableAutoSizing = false;
  fontSizeMin = 18;
  fontSizeMax = 72;
  enableWordWrapping = true;
  characterSpacing = 0;
  lineSpacing = 0;
  margin: [number, number, number, number] = [0, 0, 0, 0];
  overflowMode = 0;
  /** tamanho efetivamente usado após auto-size (calculado no render) */
  _resolvedSize = 0;
  set alignment(v: number) {
    // TextAlignmentOptions combina horizontal | vertical
    this.horizontalAlignment = v & 0xff || 1;
    this.verticalAlignment = v & 0xff00 || 256;
  }
}
export { TextMeshProUGUI as TMP_Text };

/** Texto legado (UnityEngine.UI.Text) – usado no contador dos slots de consumível. */
export enum TextAnchor { UpperLeft, UpperCenter, UpperRight, MiddleLeft, MiddleCenter, MiddleRight, LowerLeft, LowerCenter, LowerRight }
export class Text extends Graphic {
  text = '';
  fontSize = 14;
  alignment = TextAnchor.UpperLeft;
  fontFamily = 'LiberationSansTMP';
  horizontalOverflow = 0;
  verticalOverflow = 0;
}

// ───────────────────────────── Selectable / Button / Slider ─────────────────────────────
export enum Transition { None = 0, ColorTint = 1, SpriteSwap = 2, Animation = 3 }

export class ColorBlock {
  normalColor = Color.white;
  highlightedColor = new Color(0.96, 0.96, 0.96, 1);
  pressedColor = new Color(0.78, 0.78, 0.78, 1);
  selectedColor = new Color(0.96, 0.96, 0.96, 1);
  disabledColor = new Color(0.78, 0.78, 0.78, 0.5);
  colorMultiplier = 1;
  clone() { return Object.assign(new ColorBlock(), this); }
}
export class SpriteState {
  highlightedSprite: Sprite | null = null;
  pressedSprite: Sprite | null = null;
  selectedSprite: Sprite | null = null;
  disabledSprite: Sprite | null = null;
}

export class Selectable extends Behaviour {
  private _interactable = true;
  transition = Transition.ColorTint;
  private _colors = new ColorBlock();
  spriteState = new SpriteState();
  targetGraphic: Graphic | null = null;
  _hover = false;
  _pressed = false;

  get interactable() { return this._interactable; }
  set interactable(v: boolean) { this._interactable = v; this.refreshVisual(); }
  get colors() { return this._colors.clone(); }
  set colors(c: ColorBlock) { this._colors = c.clone(); this.refreshVisual(); }

  get isInteractable(): boolean {
    if (!this._interactable) return false;
    let t: Transform | null = this.transform;
    while (t) {
      const g = t.gameObject.GetComponent(CanvasGroup);
      if (g && !g.interactable) return false;
      t = t.parent;
    }
    return true;
  }

  refreshVisual() {
    const g = this.targetGraphic;
    if (isNull(g)) return;
    const state = !this.isInteractable ? 'disabled' : this._pressed ? 'pressed' : this._hover ? 'highlighted' : 'normal';
    if (this.transition === Transition.ColorTint) {
      const c = this._colors;
      const col = state === 'disabled' ? c.disabledColor : state === 'pressed' ? c.pressedColor : state === 'highlighted' ? c.highlightedColor : c.normalColor;
      const m = c.colorMultiplier;
      g!.CrossFadeColor(new Color(col.r * m, col.g * m, col.b * m, col.a * m));
    } else {
      g!.CrossFadeColor(Color.white);
    }
    if (this.transition === Transition.SpriteSwap && g instanceof Image) {
      const s = this.spriteState;
      g.overrideSprite = state === 'pressed' ? s.pressedSprite : state === 'highlighted' ? s.highlightedSprite : state === 'disabled' ? s.disabledSprite : null;
    } else if (g instanceof Image && this.transition !== Transition.SpriteSwap) {
      g.overrideSprite = null;
    }
  }
  OnPointerEnter() { this._hover = true; this.refreshVisual(); }
  OnPointerExit() { this._hover = false; this.refreshVisual(); }
  OnPointerDown() { if (this.isInteractable) { this._pressed = true; this.refreshVisual(); } }
  OnPointerUp() { this._pressed = false; this.refreshVisual(); }
  override onActiveChanged(active: boolean) {
    if (!active) { this._hover = false; this._pressed = false; }
    this.refreshVisual();
  }
}

export class Button extends Selectable {
  onClick = new UnityEvent<void>();
  OnPointerClick() {
    if (!this.isActiveAndEnabled || !this.isInteractable) return;
    this.onClick.Invoke();
  }
}

export enum SliderDirection { LeftToRight = 0, RightToLeft = 1, BottomToTop = 2, TopToBottom = 3 }

export class Slider extends Selectable {
  fillRect: RectTransform | null = null;
  handleRect: RectTransform | null = null;
  direction = SliderDirection.LeftToRight;
  minValue = 0;
  maxValue = 1;
  wholeNumbers = false;
  private _value = 0;
  onValueChanged = new UnityEvent<number>();

  get value() { return this._value; }
  set value(v: number) { this.Set(v, true); }
  SetValueWithoutNotify(v: number) { this.Set(v, false); }
  get normalizedValue() {
    if (this.maxValue === this.minValue) return 0;
    return Math.max(0, Math.min(1, (this._value - this.minValue) / (this.maxValue - this.minValue)));
  }
  private Set(v: number, notify: boolean) {
    let nv = Math.max(this.minValue, Math.min(this.maxValue, v));
    if (this.wholeNumbers) nv = Math.round(nv);
    if (nv === this._value) { this.UpdateVisuals(); return; }
    this._value = nv;
    this.UpdateVisuals();
    if (notify) this.onValueChanged.Invoke(nv);
  }
  get axis() { return this.direction === SliderDirection.LeftToRight || this.direction === SliderDirection.RightToLeft ? 0 : 1; }
  get reverse() { return this.direction === SliderDirection.RightToLeft || this.direction === SliderDirection.TopToBottom; }
  UpdateVisuals() {
    const n = this.normalizedValue;
    if (this.fillRect && !isNull(this.fillRect)) {
      const amin = new Vector2(0, 0), amax = new Vector2(1, 1);
      const img = this.fillRect.gameObject.GetComponent(Image);
      if (img && img.type === ImageType.Filled) img.fillAmount = n;
      else if (this.reverse) (this.axis === 0 ? (amin.x = 1 - n) : (amin.y = 1 - n));
      else (this.axis === 0 ? (amax.x = n) : (amax.y = n));
      this.fillRect.anchorMin = amin;
      this.fillRect.anchorMax = amax;
    }
    if (this.handleRect && !isNull(this.handleRect)) {
      const amin = new Vector2(0, 0), amax = new Vector2(1, 1);
      const v = this.reverse ? 1 - n : n;
      if (this.axis === 0) { amin.x = amax.x = v; } else { amin.y = amax.y = v; }
      this.handleRect.anchorMin = amin;
      this.handleRect.anchorMax = amax;
    }
  }
  /** Arrastar o slider com o mouse (UI de volume) */
  OnPointerDown(ev?: PointerEventData) { super.OnPointerDown(); if (ev) this.UpdateDrag(ev); }
  OnDrag(ev: PointerEventData) { this.UpdateDrag(ev); }
  private UpdateDrag(ev: PointerEventData) {
    if (!this.isInteractable) return;
    const area = (this.handleRect?.parent ?? this.fillRect?.parent ?? this.transform) as RectTransform;
    const r = area.rect;
    const [lx, ly] = area.worldMatrix().invert().apply(ev.position.x, ev.position.y);
    let t = this.axis === 0 ? (lx - r.x) / r.width : (ly - r.y) / r.height;
    t = Math.max(0, Math.min(1, t));
    if (this.reverse) t = 1 - t;
    this.value = this.minValue + t * (this.maxValue - this.minValue);
  }
}

// ───────────────────────────── EventTrigger ─────────────────────────────
export enum EventTriggerType { PointerEnter = 0, PointerExit = 1, PointerDown = 2, PointerUp = 3, PointerClick = 4, Drag = 5 }
export class EventTriggerEntry {
  eventID = EventTriggerType.PointerClick;
  callback = new UnityEvent<PointerEventData | undefined>();
  constructor(init?: Partial<{ eventID: EventTriggerType }>) { if (init?.eventID != null) this.eventID = init.eventID; }
}
export class EventTrigger extends Behaviour {
  triggers: EventTriggerEntry[] = [];
  private fire(t: EventTriggerType, ev?: PointerEventData) {
    for (const e of this.triggers) if (e.eventID === t) e.callback.Invoke(ev);
  }
  OnPointerEnter(ev?: PointerEventData) { this.fire(EventTriggerType.PointerEnter, ev); }
  OnPointerExit(ev?: PointerEventData) { this.fire(EventTriggerType.PointerExit, ev); }
  OnPointerDown(ev?: PointerEventData) { this.fire(EventTriggerType.PointerDown, ev); }
  OnPointerUp(ev?: PointerEventData) { this.fire(EventTriggerType.PointerUp, ev); }
  OnPointerClick(ev?: PointerEventData) { this.fire(EventTriggerType.PointerClick, ev); }
}

export class PointerEventData {
  constructor(public position: Vector2) {}
}

// ───────────────────────────── Layout ─────────────────────────────
export class LayoutGroup extends Behaviour {
  spacing = 0;
  childAlignment = 0; // TextAnchor
  padding = { left: 0, right: 0, top: 0, bottom: 0 };
  childControlWidth = false;
  childControlHeight = false;
  childForceExpandWidth = false;
  childForceExpandHeight = false;
  horizontal = true;

  /** Posiciona os filhos ativos (versão simplificada do HorizontalLayoutGroup da Unity). */
  doLayout() {
    const rt = this.transform as RectTransform;
    const r = rt.rect;
    const kids = rt.children.filter((c) => c.gameObject.activeSelf && c instanceof RectTransform) as RectTransform[];
    if (!kids.length) return;
    const p = this.padding;
    const innerW = r.width - p.left - p.right, innerH = r.height - p.top - p.bottom;
    const main = this.horizontal;
    const sizes = kids.map((k) => {
      let w = k.sizeDelta.x, h = k.sizeDelta.y;
      if (main && this.childControlWidth && this.childForceExpandWidth) w = (innerW - this.spacing * (kids.length - 1)) / kids.length;
      if (!main && this.childControlHeight && this.childForceExpandHeight) h = (innerH - this.spacing * (kids.length - 1)) / kids.length;
      if (main && this.childControlHeight && this.childForceExpandHeight) h = innerH;
      if (!main && this.childControlWidth && this.childForceExpandWidth) w = innerW;
      return [w, h];
    });
    const total = sizes.reduce((s, [w, h]) => s + (main ? w : h), 0) + this.spacing * (kids.length - 1);
    const col = this.childAlignment % 3, row = Math.floor(this.childAlignment / 3);
    const alignX = col / 2, alignY = row / 2; // 0 = esquerda/topo, 0.5 = centro, 1 = direita/base
    let cursor = main ? p.left + (innerW - total) * alignX : p.top + (innerH - total) * alignY;
    kids.forEach((k, i) => {
      const [w, h] = sizes[i];
      k.anchorMin = new Vector2(0, 1);
      k.anchorMax = new Vector2(0, 1);
      k.sizeDelta = new Vector2(w, h);
      let x: number, y: number;
      if (main) {
        x = cursor;
        y = p.top + (innerH - h) * alignY;
        cursor += w + this.spacing;
      } else {
        y = cursor;
        x = p.left + (innerW - w) * alignX;
        cursor += h + this.spacing;
      }
      // posição do canto superior esquerdo → anchoredPosition considerando o pivô
      k.anchoredPosition = new Vector2(x + w * k.pivot.x, -(y + h * (1 - k.pivot.y)));
    });
  }
}
export class HorizontalLayoutGroup extends LayoutGroup { override horizontal = true; }
export class VerticalLayoutGroup extends LayoutGroup { override horizontal = false; }

// ───────────────────────────── EventSystem ─────────────────────────────
export class EventSystem extends Behaviour {
  static get current(): EventSystem | null {
    for (const g of World.objects) {
      if (!g.activeInHierarchy) continue;
      const es = g.GetComponent(EventSystem);
      if (es) return es;
    }
    return null;
  }
}

/** Utilitário equivalente a RectTransformUtility.ScreenPointToLocalPointInRectangle (canvas overlay). */
export const RectTransformUtility = {
  ScreenPointToLocalPointInRectangle(rt: RectTransform, screen: Vector2): Vector2 {
    const [x, y] = rt.worldMatrix().invert().apply(screen.x, screen.y);
    return new Vector2(x, y);
  },
};
