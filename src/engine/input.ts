// Input no estilo Unity (Input legado + Keyboard.current/Mouse.current do Input System).
// Coordenadas do mouse seguem a convenção da Unity: pixels da tela virtual 1920x1080, origem embaixo à esquerda.
import { Screen } from './core';
import { Vector2, Vector3 } from './math';

/** Nomes compatíveis com KeyCode da Unity → KeyboardEvent.code */
export const KeyCode = {
  Space: 'Space',
  Escape: 'Escape',
  Return: 'Enter',
  W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD',
  UpArrow: 'ArrowUp', DownArrow: 'ArrowDown', LeftArrow: 'ArrowLeft', RightArrow: 'ArrowRight',
} as const;
export type KeyCodeValue = (typeof KeyCode)[keyof typeof KeyCode];

/** KeyCode numérico serializado pela Unity (ex.: teclaAtalhoJogar = 13) */
export function keyCodeFromUnity(n: number): string {
  const map: Record<number, string> = { 13: 'Enter', 27: 'Escape', 32: 'Space' };
  return map[n] ?? 'Enter';
}

const held = new Set<string>();
const downThisFrame = new Set<string>();
const upThisFrame = new Set<string>();
const pendingDown = new Set<string>();
const pendingUp = new Set<string>();

const mouseHeld = [false, false, false];
const mouseDown = [false, false, false];
const mouseUp = [false, false, false];
const pendingMouseDown = [false, false, false];
const pendingMouseUp = [false, false, false];
let mouseX = 0, mouseY = 0;
/** Último evento de ponteiro (para o EventSystem da UI) */
export let pointerInside = false;

let canvasEl: HTMLCanvasElement;

export function initInput(canvas: HTMLCanvasElement, onGesture: () => void) {
  canvasEl = canvas;
  const block = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']);
  window.addEventListener('keydown', (e) => {
    onGesture();
    if (block.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (!held.has(e.code)) pendingDown.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (block.has(e.code)) e.preventDefault();
    held.delete(e.code);
    pendingUp.add(e.code);
  });
  window.addEventListener('blur', () => {
    for (const k of held) pendingUp.add(k);
    held.clear();
    for (let i = 0; i < 3; i++) if (mouseHeld[i]) { mouseHeld[i] = false; pendingMouseUp[i] = true; }
  });

  const updatePos = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * Screen.width;
    mouseY = Screen.height - ((e.clientY - r.top) / r.height) * Screen.height;
    pointerInside = true;
  };
  canvas.addEventListener('pointermove', updatePos);
  canvas.addEventListener('pointerdown', (e) => {
    onGesture();
    canvas.focus();
    updatePos(e);
    canvas.setPointerCapture(e.pointerId);
    const b = e.button === 2 ? 1 : e.button === 1 ? 2 : 0;
    mouseHeld[b] = true;
    pendingMouseDown[b] = true;
    e.preventDefault();
  });
  const up = (e: PointerEvent) => {
    updatePos(e);
    const b = e.button === 2 ? 1 : e.button === 1 ? 2 : 0;
    if (mouseHeld[b]) { mouseHeld[b] = false; pendingMouseUp[b] = true; }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Chamado no início de cada frame: consolida eventos recebidos desde o último frame. */
export function beginFrameInput() {
  downThisFrame.clear();
  upThisFrame.clear();
  for (const k of pendingDown) downThisFrame.add(k);
  for (const k of pendingUp) upThisFrame.add(k);
  pendingDown.clear();
  pendingUp.clear();
  for (let i = 0; i < 3; i++) {
    mouseDown[i] = pendingMouseDown[i];
    mouseUp[i] = pendingMouseUp[i];
    pendingMouseDown[i] = false;
    pendingMouseUp[i] = false;
  }
}

export const Input = {
  GetKey(code: string) { return held.has(code) || downThisFrame.has(code); },
  GetKeyDown(code: string) { return downThisFrame.has(code); },
  GetKeyUp(code: string) { return upThisFrame.has(code); },
  GetMouseButtonDown(b: number) { return mouseDown[b]; },
  GetMouseButton(b: number) { return mouseHeld[b] || mouseDown[b]; },
  GetMouseButtonUp(b: number) { return mouseUp[b]; },
  get mousePosition() { return new Vector3(mouseX, mouseY, 0); },
};

/** Equivalentes do novo Input System usados nos scripts */
export const Keyboard = {
  current: {
    spaceKey: { get isPressed() { return Input.GetKey(KeyCode.Space); } },
  },
};
export const Mouse = {
  current: {
    position: { ReadValue: () => new Vector2(mouseX, mouseY) },
  },
};

export function setCursorVisible(v: boolean) {
  if (canvasEl) canvasEl.style.cursor = v ? 'auto' : 'none';
}
