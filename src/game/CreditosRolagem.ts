// Port de Assets/Scripts/CreditosRolagem.cs
import { MonoBehaviour, PlayerPrefs, RectTransform, SceneManager, TextMeshProUGUI, Time, Vector2 } from '../engine/UnityEngine';

const TextoSinopse =
  '<size=120%><b>5 DIAS PARA SAIR</b></size>\n\n' +
  'O personagem principal é um estudante universitário que trabalha como atendente de caixa em ' +
  'um pequeno supermercado enquanto tenta equilibrar faculdade, trabalho e ' +
  'a busca por um futuro melhor. O emprego não paga bem, o ambiente é ' +
  'estressante e o chefe monitora constantemente cada erro ou distração ' +
  'durante o expediente.\n\n' +
  'Enquanto atende clientes e lida com a pressão do trabalho, o personagem tenta usar ' +
  'seu celular escondido para procurar novas oportunidades de emprego. Seu ' +
  'objetivo é sobreviver aos próximos cinco dias de trabalho sem ser demitido, ' +
  'enquanto aumenta seu progresso na busca por uma vaga melhor que ' +
  'ofereça melhores condições e menos pressão.';

export class CreditosRolagem extends MonoBehaviour {
  /** PlayerPrefs = 1 quando esta cena é usada como sinopse após escolher dificuldade. */
  static readonly PrefSinopseAtiva = 'SinopseAntesDoJogo';

  private nomeCenaTutorial = 'tutorial';
  // ── Configurações de Movimento ──
  velocidade = 50;
  posicaoFinalY = 1500;
  private velocidadeSinopse = 175;
  // ── Configurações de Cena ──
  nomeDaCenaMenu = 'menu';

  private rectTransform: RectTransform | null = null;
  private terminouDeSubir = false;

  Start() {
    this.rectTransform = this.GetComponent(RectTransform);

    if (PlayerPrefs.GetInt(CreditosRolagem.PrefSinopseAtiva, 0) === 1) {
      const tmp = this.GetComponent(TextMeshProUGUI);
      if (tmp) tmp.text = TextoSinopse;
      this.velocidade = Math.max(1, this.velocidadeSinopse);
      this.posicaoFinalY = 3500;

      const labelTr = this.transform.parent ? this.transform.parent.Find('Sair/Text (TMP)') : null;
      const rotulo = labelTr ? labelTr.GetComponent(TextMeshProUGUI) : null;
      if (rotulo) rotulo.text = 'CONTINUAR';
    }
  }

  Update() {
    if (!this.rectTransform) return;
    if (this.rectTransform.anchoredPosition.y < this.posicaoFinalY) {
      this.rectTransform.anchoredPosition = this.rectTransform.anchoredPosition.add(new Vector2(0, this.velocidade * Time.deltaTime));
    } else if (!this.terminouDeSubir) {
      this.terminouDeSubir = true;
      console.log(PlayerPrefs.GetInt(CreditosRolagem.PrefSinopseAtiva, 0) === 1
        ? '[CreditosRolagem] Sinopse — texto chegou ao fim da rolagem.'
        : '[CreditosRolagem] Créditos — texto chegou ao fim da rolagem.');
    }
  }

  IrParaMenu() {
    if (PlayerPrefs.GetInt(CreditosRolagem.PrefSinopseAtiva, 0) === 1) {
      PlayerPrefs.SetInt(CreditosRolagem.PrefSinopseAtiva, 0);
      PlayerPrefs.Save();
      Time.timeScale = 1;
      SceneManager.LoadScene(this.nomeCenaTutorial.trim() ? this.nomeCenaTutorial : 'tutorial');
      return;
    }
    SceneManager.LoadScene(this.nomeDaCenaMenu);
  }
}
