// Port de Assets/Scripts/Menupausacontroller.cs (classe MenuPausaController)
import {
  AudioClip, AudioSource, GameObject, IEnumerator, Input, KeyCode, MonoBehaviour, SceneManager, Time, WaitForSecondsRealtime,
} from '../engine/UnityEngine';
import type { EstressePatrao } from './EstressePatrao';
import { SalvamentoProgresso } from './Progresso/SalvamentoProgresso';

export class MenuPausaController extends MonoBehaviour {
  // ── Painel de Pausa ──
  painelPausa: GameObject | null = null;
  // ── Referência ao Jogo ──
  estressePatrao: EstressePatrao | null = null;
  // ── Configurações de Cena ──
  nomeCenaProgresso = 'progresso';
  // ── Sons (Opcional) ──
  sourceEfeitos: AudioSource | null = null;
  somAbrirPausa: AudioClip | null = null;
  somFecharPausa: AudioClip | null = null;
  somClique: AudioClip | null = null;

  private _pausado = false;
  get Pausado() { return this._pausado; }

  Update() {
    if (Input.GetKeyDown(KeyCode.Escape)) {
      if (this._pausado) this.Continuar(); else this.AbrirPausa();
    }
  }

  AbrirPausa() {
    if (this.estressePatrao && this.estressePatrao.jogoFinalizado) return;
    if (this._pausado) return;
    this._pausado = true;
    Time.timeScale = 0;
    this.painelPausa?.SetActive(true);
    this.TocarSom(this.somAbrirPausa);
  }

  Continuar() {
    if (!this._pausado) return;
    this.TocarSom(this.somFecharPausa);
    this._pausado = false;
    Time.timeScale = 1;
    this.painelPausa?.SetActive(false);
  }

  ReiniciarPartida() {
    this.TocarSom(this.somClique);
    this.StartCoroutine(this.RotinaReiniciar());
  }

  private *RotinaReiniciar(): IEnumerator {
    yield new WaitForSecondsRealtime(0.15);
    this._pausado = false;
    Time.timeScale = 1;
    SceneManager.LoadScene(SceneManager.GetActiveScene().name);
  }

  IrParaProgresso() {
    this.TocarSom(this.somClique);
    this.StartCoroutine(this.RotinaIrParaProgresso());
  }

  private *RotinaIrParaProgresso(): IEnumerator {
    yield new WaitForSecondsRealtime(0.15);
    if (this.estressePatrao) SalvamentoProgresso.SinalizarSaidaDaPartidaParaMenu();
    this._pausado = false;
    Time.timeScale = 1;
    SceneManager.LoadScene(this.nomeCenaProgresso);
  }

  private TocarSom(clip: AudioClip | null) {
    if (this.sourceEfeitos && clip) this.sourceEfeitos.PlayOneShot(clip);
  }
}
