// Layout de texto compatível com o subconjunto de rich text do TextMeshPro usado no jogo:
// <b> <i> <size=N%|N> <color=#hex|nome> <br>, quebra de linha por palavra e auto-size.
import { Color } from './math';

export interface TextStyle {
  family: string;
  size: number;
  bold: boolean;
  italic: boolean;
  upper: boolean;
  lower: boolean;
  wrap: boolean;
  maxWidth: number;
  charSpacing: number; // em/100
  lineSpacing: number; // em/100
}

interface Seg { text: string; size: number; bold: boolean; italic: boolean; color: Color | null; width: number; font: string; }
export interface Line { segs: Seg[]; width: number; maxSize: number; }
export interface TextLayout { lines: Line[]; width: number; height: number; }

let measureCtx: CanvasRenderingContext2D | null = null;
function mctx() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')!;
  return measureCtx;
}

export function fontString(size: number, family: string, bold: boolean, italic: boolean) {
  return `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${Math.max(0.5, size).toFixed(2)}px "${family}", sans-serif`;
}

const metricsCache = new Map<string, { asc: number; desc: number }>();
/** ascendente/descendente normalizados pelo tamanho da fonte */
export function fontMetrics(family: string) {
  let m = metricsCache.get(family);
  if (!m) {
    const c = mctx();
    c.font = fontString(100, family, false, false);
    const t = c.measureText('ÁgjpqyHÇ');
    const asc = (t.fontBoundingBoxAscent ?? t.actualBoundingBoxAscent ?? 80) / 100;
    const desc = (t.fontBoundingBoxDescent ?? t.actualBoundingBoxDescent ?? 20) / 100;
    m = { asc: asc || 0.9, desc: desc || 0.22 };
    if (document.fonts.check(`12px "${family}"`)) metricsCache.set(family, m);
  }
  return m;
}

const NAMED: Record<string, string> = { red: '#ff0000', white: '#ffffff', black: '#000000', yellow: '#ffff00', green: '#00ff00', blue: '#0000ff', orange: '#ff8000' };
function parseColor(v: string): Color | null {
  let hex = v.replace(/["']/g, '');
  if (NAMED[hex.toLowerCase()]) hex = NAMED[hex.toLowerCase()];
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return new Color(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, m[2] ? parseInt(m[2], 16) / 255 : 1);
}

interface Run { text: string; size: number; bold: boolean; italic: boolean; color: Color | null; }

function parseRich(src: string, st: TextStyle): Run[] {
  const runs: Run[] = [];
  const sizeStack: number[] = [st.size];
  const colorStack: (Color | null)[] = [null];
  let bold = st.bold, italic = st.italic;
  const re = /<(\/?)(b|i|size|color|br|u|s)(?:=([^>]*))?>/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  const push = (t: string) => {
    if (!t) return;
    if (st.upper) t = t.toUpperCase();
    else if (st.lower) t = t.toLowerCase();
    runs.push({ text: t, size: sizeStack[sizeStack.length - 1], bold, italic, color: colorStack[colorStack.length - 1] });
  };
  while ((m = re.exec(src))) {
    push(src.slice(last, m.index));
    last = re.lastIndex;
    const close = m[1] === '/', tag = m[2].toLowerCase(), val = m[3];
    if (tag === 'b') bold = !close ? true : st.bold;
    else if (tag === 'i') italic = !close ? true : st.italic;
    else if (tag === 'br') push('\n');
    else if (tag === 'size') {
      if (close) { if (sizeStack.length > 1) sizeStack.pop(); }
      else if (val) {
        const base = st.size;
        const v = val.trim();
        let s = base;
        if (v.endsWith('%')) s = (base * parseFloat(v)) / 100;
        else if (/^[+-]/.test(v)) s = base + parseFloat(v);
        else s = parseFloat(v);
        sizeStack.push(Number.isFinite(s) ? s : base);
      }
    } else if (tag === 'color') {
      if (close) { if (colorStack.length > 1) colorStack.pop(); }
      else colorStack.push(val ? parseColor(val) : null);
    }
  }
  push(src.slice(last));
  return runs;
}

export function layoutText(src: string, st: TextStyle): TextLayout {
  const c = mctx();
  const runs = parseRich(src.replace(/\r/g, ''), st);
  const lines: Line[] = [];
  let cur: Line = { segs: [], width: 0, maxSize: 0 };
  const spacingPx = (size: number) => (st.charSpacing * size) / 100;

  const measure = (text: string, r: Run) => {
    c.font = fontString(r.size, st.family, r.bold, r.italic);
    return c.measureText(text).width + spacingPx(r.size) * text.length;
  };
  const newLine = (size: number) => {
    if (!cur.maxSize) cur.maxSize = size;
    lines.push(cur);
    cur = { segs: [], width: 0, maxSize: 0 };
  };
  const addSeg = (text: string, r: Run, w: number) => {
    const lastSeg = cur.segs[cur.segs.length - 1];
    const font = fontString(r.size, st.family, r.bold, r.italic);
    if (lastSeg && lastSeg.font === font && lastSeg.color === r.color) { lastSeg.text += text; lastSeg.width += w; }
    else cur.segs.push({ text, size: r.size, bold: r.bold, italic: r.italic, color: r.color, width: w, font });
    cur.width += w;
    cur.maxSize = Math.max(cur.maxSize, r.size);
  };

  for (const r of runs) {
    const parts = r.text.split('\n');
    parts.forEach((part, pi) => {
      if (pi > 0) newLine(r.size);
      // tokens: palavras e espaços preservando a ordem
      const tokens = part.match(/\s+|[^\s]+/g) ?? [];
      for (const tok of tokens) {
        const w = measure(tok, r);
        const isSpace = /^\s+$/.test(tok);
        if (st.wrap && !isSpace && cur.width + w > st.maxWidth + 0.01 && cur.width > 0) {
          // remove espaço no fim da linha antes de quebrar
          const ls = cur.segs[cur.segs.length - 1];
          if (ls && /\s+$/.test(ls.text)) {
            const trimmed = ls.text.replace(/\s+$/, '');
            const removedW = ls.width - (trimmed ? measure(trimmed, ls) : 0);
            ls.text = trimmed; ls.width -= removedW; cur.width -= removedW;
          }
          newLine(r.size);
        }
        if (isSpace && cur.width === 0 && lines.length > 0 && st.wrap) continue; // sem espaço no início de linha quebrada
        addSeg(tok, r, w);
      }
      if (part.length === 0) cur.maxSize = Math.max(cur.maxSize, r.size);
    });
  }
  if (!cur.maxSize) cur.maxSize = st.size;
  lines.push(cur);

  const fm = fontMetrics(st.family);
  const lh = fm.asc + fm.desc;
  let height = 0, width = 0;
  lines.forEach((l, i) => {
    height += l.maxSize * lh + (i > 0 ? (st.lineSpacing * l.maxSize) / 100 : 0);
    width = Math.max(width, l.width);
  });
  return { lines, width, height };
}

/** Desenha o layout no contexto (coordenadas do canvas: y para baixo) dentro do retângulo dado. */
export function drawTextLayout(
  ctx: CanvasRenderingContext2D, lay: TextLayout, st: TextStyle,
  box: { x: number; y: number; w: number; h: number },
  hAlign: number, vAlign: number, baseColor: Color, alpha: number,
) {
  const fm = fontMetrics(st.family);
  const lh = fm.asc + fm.desc;
  let y: number;
  if (vAlign & 512 || vAlign & 4096) y = box.y + (box.h - lay.height) / 2;
  else if (vAlign & 1024) y = box.y + box.h - lay.height;
  else y = box.y;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  lay.lines.forEach((l, i) => {
    if (i > 0) y += (st.lineSpacing * l.maxSize) / 100;
    const baseline = y + l.maxSize * fm.asc;
    let x: number;
    if (hAlign & 2 || hAlign & 32) x = box.x + (box.w - l.width) / 2;
    else if (hAlign & 4) x = box.x + box.w - l.width;
    else x = box.x;
    for (const s of l.segs) {
      ctx.font = s.font;
      const col = s.color ? s.color : baseColor;
      ctx.fillStyle = col.css(alpha * (s.color ? baseColor.a : 1));
      if ('letterSpacing' in ctx) (ctx as any).letterSpacing = `${(st.charSpacing * s.size) / 100}px`;
      ctx.fillText(s.text, x, baseline);
      x += s.width;
    }
    y += l.maxSize * lh;
  });
  if ('letterSpacing' in ctx) (ctx as any).letterSpacing = '0px';
}
