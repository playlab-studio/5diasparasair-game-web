// Port de Assets/Scripts/Sacola.cs
import { AudioClip, AudioSource, Destroy, GameObject, MonoBehaviour, Random, isNull } from '../engine/UnityEngine';

export class Sacola extends MonoBehaviour {
  // ── Sons da sacola ──
  itensNaSacola: AudioClip[] = [];
  gerarSons: AudioSource | null = null;
  itensGuardados: GameObject[] = [];

  ReceberItem(novoItem: GameObject) {
    this.itensGuardados.push(novoItem);
    novoItem.transform.SetParent(this.transform);
    novoItem.SetActive(false);
    if (this.gerarSons && this.itensNaSacola.length > 0) {
      this.gerarSons.PlayOneShot(this.itensNaSacola[Random.RangeInt(0, this.itensNaSacola.length)]);
    }
  }

  EsvaziarSacola() {
    for (const item of this.itensGuardados) if (!isNull(item)) Destroy(item);
    this.itensGuardados.length = 0;
  }
}
