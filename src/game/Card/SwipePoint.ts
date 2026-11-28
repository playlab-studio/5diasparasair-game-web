// Port de Assets/Scripts/Card/SwipePoint.cs
import { Collider2D, MonoBehaviour } from '../../engine/UnityEngine';
import type { SwipeTask } from './SwipeTask';
import { swipeTaskClass } from './swipeRegistry';

export class SwipePoint extends MonoBehaviour {
  private _swipeTask: SwipeTask | null = null;

  Awake() { this._swipeTask = this.GetComponentInParent(swipeTaskClass()); }

  OnTriggerEnter2D(_other: Collider2D) { this._swipeTask?.SwipePointTrigger(this); }
}
