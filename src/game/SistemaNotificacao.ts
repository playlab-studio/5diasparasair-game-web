// Port de Assets/Scripts/SistemaNotificacao.cs
import { Coroutine, IEnumerator, Mathf, MonoBehaviour, RectTransform, TMP_Text, Time, Vector2, WaitForSeconds } from '../engine/UnityEngine';

export class SistemaNotificacao extends MonoBehaviour {
  // ── Referências da UI ──
  painelNotificacao!: RectTransform;
  textoAlerta!: TMP_Text;
  // ── Configurações da Animação ──
  tempoDeSlide = 0.3;
  tempoDeEspera = 2.0;

  private posicaoVisivelX = -300;
  private posicaoEscondidaX = 0;
  private coroutineAnimacaoAtual: Coroutine | null = null;

  Start() {
    this.posicaoEscondidaX = this.painelNotificacao.rect.width + 50;
    this.painelNotificacao.anchoredPosition = new Vector2(this.posicaoEscondidaX, this.painelNotificacao.anchoredPosition.y);
  }

  ExibirNotificacao(mensagem: string) {
    if (this.coroutineAnimacaoAtual) this.StopCoroutine(this.coroutineAnimacaoAtual);
    this.textoAlerta.text = mensagem;
    this.coroutineAnimacaoAtual = this.StartCoroutine(this.RotinaNotificacao());
  }

  private *RotinaNotificacao(): IEnumerator {
    const alturaY = this.painelNotificacao.anchoredPosition.y;
    const posicaoInicialX = this.painelNotificacao.anchoredPosition.x;
    let contador = 0;
    while (contador < this.tempoDeSlide) {
      contador += Time.deltaTime;
      const progresso = Mathf.SmoothStep(0, 1, contador / this.tempoDeSlide);
      this.painelNotificacao.anchoredPosition = new Vector2(Mathf.Lerp(posicaoInicialX, this.posicaoVisivelX, progresso), alturaY);
      yield null;
    }
    this.painelNotificacao.anchoredPosition = new Vector2(this.posicaoVisivelX, alturaY);

    yield new WaitForSeconds(this.tempoDeEspera);

    contador = 0;
    while (contador < this.tempoDeSlide) {
      contador += Time.deltaTime;
      const progresso = Mathf.SmoothStep(0, 1, contador / this.tempoDeSlide);
      this.painelNotificacao.anchoredPosition = new Vector2(Mathf.Lerp(this.posicaoVisivelX, this.posicaoEscondidaX, progresso), alturaY);
      yield null;
    }
    this.painelNotificacao.anchoredPosition = new Vector2(this.posicaoEscondidaX, alturaY);
    this.coroutineAnimacaoAtual = null;
  }
}
