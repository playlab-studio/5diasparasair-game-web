// Port de Assets/Scripts/LeitorScanner.cs
import { GameObject, IEnumerator, MonoBehaviour, WaitForSeconds } from '../engine/UnityEngine';

export class LeitorScanner extends MonoBehaviour {
  // ── Objetos do Laser ──
  laserNormal: GameObject | null = null;
  laserAtivo: GameObject | null = null;
  // ── Configuração ──
  tempoDoBipe = 0.2;

  AtivarLaserVisual() {
    this.StopAllCoroutines();
    this.StartCoroutine(this.PiscarLaserCoroutine());
  }

  private *PiscarLaserCoroutine(): IEnumerator {
    this.laserNormal?.SetActive(false);
    this.laserAtivo?.SetActive(true);
    yield new WaitForSeconds(this.tempoDoBipe);
    this.laserNormal?.SetActive(true);
    this.laserAtivo?.SetActive(false);
  }
}
