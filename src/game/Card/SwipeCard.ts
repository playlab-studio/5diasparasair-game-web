// Port de Assets/Scripts/Card/SwipeCard.cs (IDragHandler)
import { Canvas, MonoBehaviour, PointerEventData, RectTransform, RectTransformUtility } from '../../engine/UnityEngine';

export class SwipeCard extends MonoBehaviour {
  private _canvas: Canvas | null = null;

  Awake() { this._canvas = this.GetComponentInParent(Canvas); }

  OnDrag(eventData: PointerEventData) {
    if (!this._canvas) return;
    const rt = this._canvas.transform as RectTransform;
    const pos = RectTransformUtility.ScreenPointToLocalPointInRectangle(rt, eventData.position);
    const p = rt.TransformPoint(pos);
    p.z = this.transform.position.z;
    this.transform.position = p;
  }
}
