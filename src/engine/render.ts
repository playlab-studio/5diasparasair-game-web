// Renderização Canvas 2D reproduzindo a ordem de desenho da Unity (URP 2D):
// sorting layer → order in layer → hierarquia; canvases World Space entram na ordenação;
// canvases Screen Space Overlay são desenhados por cima, por sortingOrder.
// Também gera a lista de alvos de raycast usada pelo EventSystem.
import { GameObject, RectTransform, Screen, Transform, World, isNull } from './core';
import { Camera, SpriteRenderer } from './components';
import { Color, Mat } from './math';
import { Sprite } from './assets';
import {
  Canvas, CanvasGroup, Graphic, GraphicRaycaster, Image, ImageType, LayoutGroup, RenderMode, Text, TextAnchor, TextMeshProUGUI, FontStyles,
} from './ui';
import { TextStyle, drawTextLayout, layoutText, TextLayout } from './text';

const SORTING_LAYERS: Record<number, number> = { 0: 0, 1828425405: 1 };

export interface RaycastTarget { graphic: Graphic; screen: Mat; canvas: Canvas; blocks: boolean; overlay: boolean; order: number; }
export let raycastTargets: RaycastTarget[] = [];

const FLIP = new Mat(1, 0, 0, -1, 0, 0);

// ───────────────────────────── Tint (multiplicação de cor) ─────────────────────────────
const tintCache = new Map<string, HTMLCanvasElement>();
function q(v: number) { return Math.round(Math.max(0, Math.min(1, v)) * 255); }

function tinted(sprite: Sprite, col: Color): { src: CanvasImageSource; sx: number; sy: number } | null {
  const img = sprite.image;
  if (!img || !img.complete || !img.naturalWidth) return null;
  if (col.isWhiteRGB()) return { src: img, sx: sprite.x, sy: sprite.y };
  const key = `${sprite.file}|${sprite.x}|${sprite.y}|${sprite.w}|${sprite.h}|${q(col.r)},${q(col.g)},${q(col.b)}`;
  let cv = tintCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(sprite.w));
    cv.height = Math.max(1, Math.round(sprite.h));
    const c = cv.getContext('2d')!;
    c.drawImage(img, sprite.x, sprite.y, sprite.w, sprite.h, 0, 0, sprite.w, sprite.h);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = `rgb(${q(col.r)},${q(col.g)},${q(col.b)})`;
    c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(img, sprite.x, sprite.y, sprite.w, sprite.h, 0, 0, sprite.w, sprite.h);
    if (tintCache.size > 300) tintCache.delete(tintCache.keys().next().value!);
    tintCache.set(key, cv);
  }
  return { src: cv, sx: 0, sy: 0 };
}

function setM(ctx: CanvasRenderingContext2D, m: Mat) { ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f); }

// ───────────────────────────── Sprites de mundo ─────────────────────────────
function drawSpriteRenderer(ctx: CanvasRenderingContext2D, sr: SpriteRenderer, view: Mat) {
  const s = sr.sprite;
  if (!s || sr.color.a <= 0.001) return;
  let m = view.mul(sr.transform.worldMatrix());
  if (sr.flipX || sr.flipY) m = m.mul(Mat.scale(sr.flipX ? -1 : 1, sr.flipY ? -1 : 1));
  const W = s.w / s.ppu, H = s.h / s.ppu;
  const left = -s.px * W, bottom = -s.py * H;
  setM(ctx, m.mul(FLIP));
  ctx.globalAlpha = Math.min(1, sr.color.a);
  if (s.builtin) {
    ctx.fillStyle = sr.color.css(1);
    if (s.builtin === 'Circle') { ctx.beginPath(); ctx.ellipse(left + W / 2, -(bottom + H / 2), W / 2, H / 2, 0, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(left, -(bottom + H), W, H);
  } else {
    const t = tinted(s, sr.color);
    if (t) ctx.drawImage(t.src, t.sx, t.sy, s.w, s.h, left, -(bottom + H), W, H);
  }
  ctx.globalAlpha = 1;
}

// ───────────────────────────── UI ─────────────────────────────
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawImageComp(ctx: CanvasRenderingContext2D, img: Image, M: Mat, alpha: number) {
  const rt = img.rectTransform;
  const r = rt.rect;
  const col = img.color.mul(img.tintColor);
  const a = col.a * alpha;
  if (a <= 0.001 || r.width === 0 || r.height === 0) return;
  setM(ctx, M.mul(FLIP));
  // destino em coords "flipadas" (y para baixo): topo = -(y + h)
  let x = r.x, y = r.y, w = r.width, h = r.height;
  const s = img.activeSprite;
  ctx.globalAlpha = Math.min(1, a);
  if (!s) {
    ctx.fillStyle = col.css(1);
    ctx.fillRect(x, -(y + h), w, h);
    ctx.globalAlpha = 1;
    return;
  }
  if (s.builtin) {
    // O sprite embutido "Background" da Unity é cinza-claro (~#D9D9D9), não branco
    ctx.fillStyle = s.builtin === 'Background' ? col.mul(new Color(0.851, 0.851, 0.851, 1)).css(1) : col.css(1);
    if (s.builtin === 'Knob' || s.builtin === 'Circle') {
      ctx.beginPath(); ctx.ellipse(x + w / 2, -(y + h / 2), Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.builtin === 'Square') {
      ctx.fillRect(x, -(y + h), w, h);
    } else {
      roundRect(ctx, x, -(y + h), w, h, 6);
      ctx.fill();
      if (s.builtin === 'InputFieldBackground' || s.builtin === 'Background') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    return;
  }
  const t = tinted(s, col);
  if (!t) { ctx.globalAlpha = 1; return; }
  if (img.preserveAspect && (img.type === ImageType.Simple || img.type === ImageType.Filled)) {
    const sr = s.w / s.h, rr = w / h;
    if (rr > sr) { const ow = w; w = h * sr; x += (ow - w) * rt.pivot.x; }
    else { const oh = h; h = w / sr; y += (oh - h) * rt.pivot.y; }
  }
  if (img.type === ImageType.Sliced && s.hasBorder) {
    const k = 100 / s.ppu / (img.pixelsPerUnitMultiplier || 1); // pixels do sprite → unidades do canvas
    let [bl, bb, br, bt] = s.border.map((b) => b * k);
    const sx = Math.min(1, w / Math.max(0.0001, bl + br)), sy = Math.min(1, h / Math.max(0.0001, bb + bt));
    bl *= sx; br *= sx; bb *= sy; bt *= sy;
    const [pl, pb, pr, pt] = s.border;
    const srcX = [0, pl, s.w - pr, s.w], srcY = [0, pt, s.h - pb, s.h];
    const dX = [x, x + bl, x + w - br, x + w], dY = [-(y + h), -(y + h) + bt, -y - bb, -y];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1 && !img.fillCenter) continue;
      const sw = srcX[i + 1] - srcX[i], sh = srcY[j + 1] - srcY[j];
      const dw = dX[i + 1] - dX[i], dh = dY[j + 1] - dY[j];
      if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) continue;
      ctx.drawImage(t.src, t.sx + srcX[i], t.sy + srcY[j], sw, sh, dX[i], dY[j], dw, dh);
    }
  } else if (img.type === ImageType.Filled && img.fillAmount < 1) {
    const f = Math.max(0, Math.min(1, img.fillAmount));
    if (img.fillMethod === 0) ctx.drawImage(t.src, t.sx, t.sy, s.w * f, s.h, x, -(y + h), w * f, h);
    else if (img.fillMethod === 1) ctx.drawImage(t.src, t.sx, t.sy + s.h * (1 - f), s.w, s.h * f, x, -(y + h * f), w, h * f);
    else ctx.drawImage(t.src, t.sx, t.sy, s.w, s.h, x, -(y + h), w, h);
  } else {
    ctx.drawImage(t.src, t.sx, t.sy, s.w, s.h, x, -(y + h), w, h);
  }
  ctx.globalAlpha = 1;
}

// cache de layout por componente de texto
const layoutCache = new WeakMap<Graphic, { key: string; lay: TextLayout; st: TextStyle }>();

function tmpStyle(t: TextMeshProUGUI, size: number, maxWidth: number): TextStyle {
  return {
    family: t.fontFamily, size,
    bold: !!(t.fontStyle & FontStyles.Bold), italic: !!(t.fontStyle & FontStyles.Italic),
    upper: !!(t.fontStyle & FontStyles.UpperCase), lower: !!(t.fontStyle & FontStyles.LowerCase),
    wrap: t.enableWordWrapping, maxWidth, charSpacing: t.characterSpacing, lineSpacing: t.lineSpacing,
  };
}

function layoutTMP(t: TextMeshProUGUI, boxW: number, boxH: number) {
  const key = `${t.text}|${t.fontSize}|${t.fontFamily}|${t.fontStyle}|${boxW.toFixed(2)}|${boxH.toFixed(2)}|${t.enableAutoSizing}|${t.fontSizeMin}|${t.fontSizeMax}|${t.enableWordWrapping}`;
  const c = layoutCache.get(t);
  if (c && c.key === key) return c;
  let size = t.fontSize;
  let st = tmpStyle(t, size, boxW);
  let lay = layoutText(t.text, st);
  if (t.enableAutoSizing) {
    // busca o maior tamanho que caiba no retângulo
    let lo = t.fontSizeMin, hi = t.fontSizeMax;
    const fits = (sz: number) => {
      const s2 = tmpStyle(t, sz, boxW);
      const l2 = layoutText(t.text, s2);
      const ok = l2.height <= boxH + 0.01 && l2.width <= boxW + 0.01;
      return { ok, s2, l2 };
    };
    let best = fits(lo);
    for (let i = 0; i < 12 && hi - lo > 0.05; i++) {
      const mid = (lo + hi) / 2;
      const r = fits(mid);
      if (r.ok) { lo = mid; best = r; } else hi = mid;
    }
    const top = fits(t.fontSizeMax);
    if (top.ok) best = top;
    st = best.s2; lay = best.l2; size = st.size;
  }
  t._resolvedSize = size;
  const res = { key, lay, st };
  layoutCache.set(t, res);
  return res;
}

function drawTMP(ctx: CanvasRenderingContext2D, t: TextMeshProUGUI, M: Mat, alpha: number) {
  if (!t.text) return;
  const r = t.rectTransform.rect;
  const [ml, mt, mr, mb] = t.margin;
  const boxW = r.width - ml - mr, boxH = r.height - mt - mb;
  const { lay, st } = layoutTMP(t, boxW, boxH);
  const col = t.color.mul(t.tintColor);
  if (col.a * alpha <= 0.001) return;
  setM(ctx, M.mul(FLIP));
  drawTextLayout(ctx, lay, st, { x: r.x + ml, y: -(r.y + r.height) + mt, w: boxW, h: boxH }, t.horizontalAlignment, t.verticalAlignment, col, alpha);
}

function drawLegacyText(ctx: CanvasRenderingContext2D, t: Text, M: Mat, alpha: number) {
  if (!t.text) return;
  const r = t.rectTransform.rect;
  const st: TextStyle = { family: t.fontFamily, size: t.fontSize, bold: false, italic: false, upper: false, lower: false, wrap: false, maxWidth: r.width, charSpacing: 0, lineSpacing: 0 };
  const lay = layoutText(t.text, st);
  const a = t.alignment;
  const h = [TextAnchor.UpperLeft, TextAnchor.MiddleLeft, TextAnchor.LowerLeft].includes(a) ? 1 : [TextAnchor.UpperRight, TextAnchor.MiddleRight, TextAnchor.LowerRight].includes(a) ? 4 : 2;
  const v = a <= 2 ? 256 : a <= 5 ? 512 : 1024;
  const col = t.color.mul(t.tintColor);
  setM(ctx, M.mul(FLIP));
  drawTextLayout(ctx, lay, st, { x: r.x, y: -(r.y + r.height), w: r.width, h: r.height }, h, v, col, alpha);
}

function drawUITree(
  ctx: CanvasRenderingContext2D, t: Transform, view: Mat, alpha: number, blocks: boolean,
  canvas: Canvas, overlay: boolean, raycastable: boolean,
) {
  const go = t.gameObject;
  if (!go.activeSelf || go.destroyed) return;
  const group = go.GetComponent(CanvasGroup);
  if (group) { alpha *= group.alpha; if (!group.blocksRaycasts) blocks = false; }
  const M = view.mul(t.worldMatrix());
  for (const c of go.components) {
    if (!(c instanceof Graphic) || !c.enabled) continue;
    if (c instanceof Image) drawImageComp(ctx, c, M, alpha);
    else if (c instanceof TextMeshProUGUI) drawTMP(ctx, c, M, alpha);
    else if (c instanceof Text) drawLegacyText(ctx, c, M, alpha);
    if (raycastable && c.raycastTarget && blocks) raycastTargets.push({ graphic: c, screen: M, canvas, blocks, overlay, order: canvas.sortingOrder });
  }
  for (const ch of t.children) drawUITree(ctx, ch, view, alpha, blocks, canvas, overlay, raycastable);
}

/** Visão de tela para canvas overlay: coordenadas Unity (y para cima) → canvas (y para baixo) */
const OVERLAY_VIEW = new Mat(1, 0, 0, -1, 0, Screen.height);

function hierarchyOrder(): Map<GameObject, number> {
  const order = new Map<GameObject, number>();
  let i = 0;
  const visit = (t: Transform) => { order.set(t.gameObject, i++); for (const c of t.children) visit(c); };
  for (const g of World.objects) if (!g.transform.parent) visit(g.transform);
  return order;
}

export function runLayoutGroups() {
  for (const g of World.objects) {
    if (!g.activeInHierarchy) continue;
    for (const c of g.components) if (c instanceof LayoutGroup && c.enabled) c.doLayout();
  }
}

export function renderFrame(ctx: CanvasRenderingContext2D) {
  runLayoutGroups();
  raycastTargets = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cam = Camera.main;
  const bg = cam ? cam.backgroundColor : Color.black;
  ctx.fillStyle = `rgb(${q(bg.r)},${q(bg.g)},${q(bg.b)})`;
  ctx.fillRect(0, 0, Screen.width, Screen.height);

  const order = hierarchyOrder();
  type Item = { layer: number; ord: number; z: number; h: number; draw: () => void };
  const world: Item[] = [];
  const overlays: Canvas[] = [];

  for (const g of World.objects) {
    if (!g.activeInHierarchy) continue;
    for (const c of g.components) {
      if (c instanceof SpriteRenderer && c.enabled && c.sprite && cam) {
        const view = cam.viewMatrix();
        world.push({ layer: SORTING_LAYERS[c.sortingLayerID] ?? 0, ord: c.sortingOrder, z: c.transform.worldZ(), h: order.get(g) ?? 0, draw: () => drawSpriteRenderer(ctx, c, view) });
      } else if (c instanceof Canvas && c.enabled && c.isRootCanvas) {
        if (c.renderMode === RenderMode.ScreenSpaceOverlay) overlays.push(c);
        else if (cam) {
          const view = cam.viewMatrix();
          const rc = !!g.GetComponent(GraphicRaycaster);
          world.push({ layer: SORTING_LAYERS[c.sortingLayerID] ?? 0, ord: c.sortingOrder, z: c.transform.worldZ(), h: order.get(g) ?? 0, draw: () => drawUITree(ctx, c.transform, view, 1, true, c, false, rc) });
        }
      }
    }
  }
  world.sort((a, b) => a.layer - b.layer || a.ord - b.ord || b.z - a.z || a.h - b.h);
  for (const it of world) it.draw();

  overlays.sort((a, b) => a.sortingOrder - b.sortingOrder || (order.get(a.gameObject) ?? 0) - (order.get(b.gameObject) ?? 0));
  for (const c of overlays) {
    c.applyRoot();
    drawUITree(ctx, c.transform, OVERLAY_VIEW, 1, true, c, true, !!c.gameObject.GetComponent(GraphicRaycaster));
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}

/** Raycast da UI: retorna o Graphic mais ao topo sob o ponto (coordenadas Unity de tela). */
export function raycastUI(x: number, y: number): Graphic | null {
  const cx = x, cy = Screen.height - y;
  // overlay primeiro (maior sortingOrder), depois world; dentro do canvas, o último desenhado fica por cima
  const list = raycastTargets.map((r, i) => ({ r, i }));
  list.sort((a, b) => (Number(b.r.overlay) - Number(a.r.overlay)) || (b.r.order - a.r.order) || (b.i - a.i));
  for (const { r } of list) {
    const g = r.graphic;
    if (isNull(g) || !g.isActiveAndEnabled) continue;
    const rect = (g.transform as RectTransform).rect;
    const [lx, ly] = r.screen.invert().apply(cx, cy);
    if (lx >= rect.x && lx <= rect.x + rect.width && ly >= rect.y && ly <= rect.y + rect.height) return g;
  }
  return null;
}
