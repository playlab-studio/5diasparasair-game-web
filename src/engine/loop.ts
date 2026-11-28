// Loop principal com a mesma ordem de execução da Unity:
// Input → EventSystem → Física (passo fixo) → Start → Update → Corrotinas → LateUpdate → Destroy → troca de cena → Render.
import { MonoBehaviour, Time, World, flushDestroyQueue, safeCall } from './core';
import { beginFrameInput } from './input';
import { physicsStep } from './components';
import { processUIEvents } from './uievents';
import { renderFrame } from './render';
import { performPendingSceneLoad } from './scene';

const FIXED_DT = 0.02;
let fixedAccum = 0;
let lastT = 0;

function behaviours(): MonoBehaviour[] {
  const out: MonoBehaviour[] = [];
  for (const g of World.objects) {
    if (!g.activeInHierarchy) continue;
    for (const c of g.components) if (c instanceof MonoBehaviour && c.enabled && !c.destroyed) out.push(c);
  }
  return out;
}

function runStarts() {
  const list = World.pendingStart;
  World.pendingStart = [];
  for (const b of list) {
    if (b.destroyed || b._started) continue;
    if (!b.isActiveAndEnabled) { World.pendingStart.push(b); continue; }
    b._started = true;
    safeCall(b, 'Start');
  }
}

function runCoroutines() {
  const list = World.coroutines.slice();
  for (const co of list) {
    if (co.done) continue;
    if (co.owner.destroyed || !co.owner.gameObject.activeInHierarchy) { co.done = true; continue; }
    if (co.lastStepFrame === Time.frameCount) continue;
    if (co.ready()) co.step();
  }
  World.coroutines = World.coroutines.filter((c) => !c.done);
}

export function tick(ctx: CanvasRenderingContext2D, nowMs: number) {
  const now = nowMs / 1000;
  const raw = lastT ? Math.min(now - lastT, 0.1) : 1 / 60;
  lastT = now;
  Time.frameCount++;
  Time.unscaledDeltaTime = raw;
  Time.unscaledTime += raw;
  Time.deltaTime = raw * Time.timeScale;
  Time.time += Time.deltaTime;

  beginFrameInput();
  processUIEvents();

  fixedAccum += Time.deltaTime;
  let steps = 0;
  while (fixedAccum >= FIXED_DT && steps < 5) { physicsStep(FIXED_DT); fixedAccum -= FIXED_DT; steps++; }
  if (steps >= 5) fixedAccum = 0;

  runStarts();
  for (const b of behaviours()) if (b._started && b.isActiveAndEnabled) safeCall(b, 'Update');
  runCoroutines();
  for (const b of behaviours()) if (b._started && b.isActiveAndEnabled) safeCall(b, 'LateUpdate');

  flushDestroyQueue();
  performPendingSceneLoad();
  renderFrame(ctx);
}
