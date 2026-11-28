// Port de Assets/Scripts/Card/SwipeTask.cs
import { AudioClip, AudioSource, GameObject, IEnumerator, MonoBehaviour, TMP_Text, Time, WaitForSeconds } from '../../engine/UnityEngine';
import type { GerenciadorDeClientesEstressado } from '../GerenciadorDeClientesEstressado';
import type { SwipePoint } from './SwipePoint';
import { setSwipeTaskClass } from './swipeRegistry';

export class SwipeTask extends MonoBehaviour {
  _swipePoints: SwipePoint[] = [];
  tempoMinimo = 0.4;
  tempoMaximo = 1.0;
  _greenOn: GameObject | null = null;
  _redOn: GameObject | null = null;
  textoFeedback: TMP_Text | null = null;
  // ── Conexão com o Caixa ──
  gerenciador: GerenciadorDeClientesEstressado | null = null;
  // ── Sons do Cartão ──
  somSucesso: AudioClip | null = null;
  somErro: AudioClip | null = null;
  sourceCartao: AudioSource | null = null;

  private _currentSwipePointIndex = 0;
  private _tempoAtual = 0;
  private _isProcessing = false;

  OnEnable() {
    this._isProcessing = false;
    this._currentSwipePointIndex = 0;
    this._tempoAtual = 0;
    this._greenOn?.SetActive(false);
    this._redOn?.SetActive(false);
    if (this.textoFeedback) this.textoFeedback.text = 'Passe o cartão';
  }

  Update() {
    if (this._isProcessing) return;
    if (this._currentSwipePointIndex > 0) {
      this._tempoAtual += Time.deltaTime;
      if (this._tempoAtual > this.tempoMaximo) {
        this._currentSwipePointIndex = 0;
        this.textoFeedback!.text = 'Muito lento. Tente novamente.';
        this.StartCoroutine(this.FinishTask(false));
      }
    }
  }

  private *FinishTask(wasSuccessful: boolean): IEnumerator {
    this._isProcessing = true;
    if (wasSuccessful) {
      this._greenOn!.SetActive(true);
      this.textoFeedback!.text = 'Compra Cancelada!';
      this.TocarSom(this.somSucesso);
    } else {
      this._redOn!.SetActive(true);
      this.TocarSom(this.somErro);
    }

    yield new WaitForSeconds(1.5);

    this._greenOn!.SetActive(false);
    this._redOn!.SetActive(false);
    this.textoFeedback!.text = '';
    this._isProcessing = false;

    if (wasSuccessful) {
      this.gerenciador?.CancelarCompraNoCartao();
      this.gameObject.SetActive(false);
    }
  }

  SwipePointTrigger(swipePoint: SwipePoint) {
    if (this._isProcessing) return;
    if (swipePoint === this._swipePoints[this._currentSwipePointIndex]) {
      this._currentSwipePointIndex++;
      if (this._currentSwipePointIndex === 1) {
        this._tempoAtual = 0;
        this.textoFeedback!.text = 'Lendo...';
      }
    }
    if (this._currentSwipePointIndex >= this._swipePoints.length) {
      this._currentSwipePointIndex = 0;
      if (this._tempoAtual < this.tempoMinimo) {
        this.textoFeedback!.text = 'Muito rápido. Tente novamente.';
        this.StartCoroutine(this.FinishTask(false));
      } else this.StartCoroutine(this.FinishTask(true));
    }
  }

  private TocarSom(clip: AudioClip | null) {
    if (this.sourceCartao && clip) this.sourceCartao.PlayOneShot(clip);
  }
}
setSwipeTaskClass(SwipeTask);
