// Port de Assets/Scripts/Celular/AnimacaoCelularHUD.cs
import { Input, KeyCode, Mathf, MonoBehaviour, RectTransform, Time, Vector2 } from '../../engine/UnityEngine';
import type { NavegacaoTelasBarraUI } from '../NavegacaoTelasBarraUI';

export class AnimacaoCelularHUD extends MonoBehaviour {
  // ── Conexão com a Câmera ──
  scriptNavegacao: NavegacaoTelasBarraUI | null = null;
  // ── A Imagem do Celular ──
  painelCelular: RectTransform | null = null;
  // ── Posições (Eixo Y) ──
  posicaoVisivelY = 0;
  posicaoEscondidaY = -800;
  // ── Configurações ──
  velocidadeDeslize = 15;

  Start() {
    if (this.painelCelular) this.painelCelular.anchoredPosition = new Vector2(this.painelCelular.anchoredPosition.x, this.posicaoEscondidaY);
  }

  Update() {
    if (!this.painelCelular || !this.scriptNavegacao) return;
    const podeSubir = Input.GetKey(KeyCode.Space) && this.scriptNavegacao.TaNaTelaPrincipal();
    const destinoY = podeSubir ? this.posicaoVisivelY : this.posicaoEscondidaY;
    const novoY = Mathf.Lerp(this.painelCelular.anchoredPosition.y, destinoY, Time.deltaTime * this.velocidadeDeslize);
    this.painelCelular.anchoredPosition = new Vector2(this.painelCelular.anchoredPosition.x, novoY);
  }
}
