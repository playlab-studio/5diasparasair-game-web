// Carregamento de assets exportados da Unity: imagens (sprites recortados), áudio e fontes.
import type { SpriteData } from './types';

export const BASE = import.meta.env.BASE_URL;

/** Codifica cada segmento do caminho (há arquivos com espaços e parênteses). */
export function assetUrl(path: string) {
  return BASE + 'assets/' + path.split('/').map(encodeURIComponent).join('/');
}

const images = new Map<string, HTMLImageElement>();

const imagePromises = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(path: string): Promise<HTMLImageElement> {
  let p = imagePromises.get(path);
  if (p) return p;
  p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { images.set(path, img); resolve(img); };
    img.onerror = () => reject(new Error('Falha ao carregar imagem ' + path));
    img.src = assetUrl(path);
  });
  imagePromises.set(path, p);
  return p;
}

export function getImage(path: string) { return images.get(path) ?? null; }

export class Sprite {
  builtin: string | null = null;
  constructor(
    public name: string,
    public file: string,
    public x: number,
    public y: number,
    public w: number,
    public h: number,
    /** pivô normalizado (0..1) a partir do canto inferior esquerdo, como na Unity */
    public px: number,
    public py: number,
    public ppu: number,
    public border: [number, number, number, number] = [0, 0, 0, 0],
  ) {}
  get image() { return getImage(this.file); }
  /** Tamanho em unidades de mundo */
  get boundsSize() { return { x: this.w / this.ppu, y: this.h / this.ppu }; }
  get rect() { return { width: this.w, height: this.h }; }
  get hasBorder() { return this.border.some((b) => b > 0); }
}

const spriteCache = new Map<string, Sprite>();

export function spriteFromData(d: SpriteData | null | undefined): Sprite | null {
  if (!d) return null;
  if (d.builtin) {
    const key = 'builtin:' + d.builtin;
    let s = spriteCache.get(key);
    if (!s) {
      s = new Sprite(d.builtin, '', 0, 0, 32, 32, 0.5, 0.5, 100, [10, 10, 10, 10]);
      s.builtin = d.builtin;
      if (d.builtin === 'Square' || d.builtin === 'Circle') { s.w = 256; s.h = 256; s.ppu = 256; s.border = [0, 0, 0, 0]; }
      spriteCache.set(key, s);
    }
    return s;
  }
  const key = `${d.file}|${d.x}|${d.y}|${d.w}|${d.h}`;
  let s = spriteCache.get(key);
  if (!s) {
    s = new Sprite(d.name, d.file, d.x, d.y, d.w, d.h, d.px, d.py, d.ppu, d.border ?? [0, 0, 0, 0]);
    spriteCache.set(key, s);
  }
  return s;
}

/** Sprite que cobre a imagem inteira (usado p/ Resources.LoadAll do tutorial) */
export function spriteFromFile(file: string, name: string): Sprite {
  const img = getImage(file);
  const w = img?.naturalWidth ?? 1, h = img?.naturalHeight ?? 1;
  return spriteFromData({ file, name, x: 0, y: 0, w, h, px: 0.5, py: 0.5, ppu: 100, border: [0, 0, 0, 0] })!;
}

// ───────────────────────────── Fontes ─────────────────────────────
export const FONT_JOGO = 'Fontedojogo2';
export const FONT_PADRAO = 'LiberationSansTMP';

export async function loadFonts() {
  const list: [string, string][] = [
    [FONT_JOGO, 'Fonts/Fontedojogo2-Regular.ttf'],
    [FONT_PADRAO, 'TextMesh Pro/Fonts/LiberationSans.ttf'],
  ];
  await Promise.all(list.map(async ([fam, path]) => {
    try {
      const ff = new FontFace(fam, `url("${assetUrl(path)}")`);
      await ff.load();
      document.fonts.add(ff);
    } catch (e) {
      console.warn('Fonte não carregada', path, e);
    }
  }));
}

/** Mapeia o FontAsset do TMP para a família CSS carregada. */
export function fontFamilyFor(fontAssetPath: string | null | undefined) {
  if (fontAssetPath && fontAssetPath.includes('Fontedojogo2')) return FONT_JOGO;
  return FONT_PADRAO;
}
