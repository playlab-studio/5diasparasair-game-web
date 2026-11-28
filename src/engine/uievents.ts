// Processamento de ponteiro da UI no estilo EventSystem/ExecuteEvents da Unity:
// enter/exit em toda a cadeia de ancestrais, down/up/click no primeiro handler da hierarquia e drag.
import { Behaviour, Component, GameObject, safeCall } from './core';
import { Input } from './input';
import { Vector2 } from './math';
import { raycastUI } from './render';
import { EventSystem, PointerEventData } from './ui';

let hoverChain: GameObject[] = [];
let pressGO: GameObject | null = null;
let clickGO: GameObject | null = null;
let dragGO: GameObject | null = null;
let lastPos = new Vector2(-1, -1);

function chainOf(go: GameObject | null): GameObject[] {
  const out: GameObject[] = [];
  let t = go?.transform ?? null;
  while (t) { out.push(t.gameObject); t = t.parent; }
  return out;
}

function handlers(go: GameObject, method: string): Component[] {
  if (!go.activeInHierarchy || go.destroyed) return [];
  return go.components.filter((c) => typeof (c as any)[method] === 'function' && (!(c instanceof Behaviour) || c.enabled));
}

function execute(go: GameObject | null, method: string, ev: PointerEventData) {
  if (!go) return;
  for (const c of handlers(go, method)) safeCall(c, method, ev);
}

function firstWith(chain: GameObject[], method: string) {
  return chain.find((g) => handlers(g, method).length > 0) ?? null;
}

export function resetUIEvents() {
  hoverChain = [];
  pressGO = clickGO = dragGO = null;
}

export function processUIEvents() {
  const es = EventSystem.current;
  const pos = Input.mousePosition;
  const ev = new PointerEventData(new Vector2(pos.x, pos.y));
  if (!es || !es.enabled) {
    for (const g of hoverChain) execute(g, 'OnPointerExit', ev);
    resetUIEvents();
    return;
  }
  const hit = raycastUI(pos.x, pos.y);
  const chain = chainOf(hit?.gameObject ?? null);

  // enter / exit
  for (const g of hoverChain) if (!chain.includes(g)) execute(g, 'OnPointerExit', ev);
  for (const g of chain) if (!hoverChain.includes(g)) execute(g, 'OnPointerEnter', ev);
  hoverChain = chain;

  if (Input.GetMouseButtonDown(0)) {
    pressGO = firstWith(chain, 'OnPointerDown') ?? firstWith(chain, 'OnPointerClick');
    clickGO = firstWith(chain, 'OnPointerClick');
    dragGO = firstWith(chain, 'OnDrag');
    execute(pressGO, 'OnPointerDown', ev);
    lastPos = ev.position;
  }
  if (dragGO && Input.GetMouseButton(0) && (ev.position.x !== lastPos.x || ev.position.y !== lastPos.y)) {
    execute(dragGO, 'OnDrag', ev);
    lastPos = ev.position;
  }
  if (Input.GetMouseButtonUp(0)) {
    execute(pressGO, 'OnPointerUp', ev);
    if (clickGO && chain.includes(clickGO)) execute(clickGO, 'OnPointerClick', ev);
    pressGO = clickGO = dragGO = null;
  }
}
