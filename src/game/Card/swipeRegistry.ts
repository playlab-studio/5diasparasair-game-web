// Evita import circular SwipePoint ⇄ SwipeTask mantendo a busca por tipo (GetComponentInParent<SwipeTask>).
import type { SwipeTask } from './SwipeTask';
let cls: (new () => SwipeTask) | null = null;
export function setSwipeTaskClass(c: new () => SwipeTask) { cls = c; }
export function swipeTaskClass(): new () => SwipeTask { return cls!; }
