// Port de Assets/Scripts/Menu/IntroDiaController.cs
import { IEnumerator, Input, KeyCode, MonoBehaviour, PlayerPrefs, SceneManager, TextMeshProUGUI, WaitForSecondsRealtime } from '../../engine/UnityEngine';
import { SalvamentoProgresso } from '../Progresso/SalvamentoProgresso';

export class IntroDiaController extends MonoBehaviour {
  // ── Interface ──
  private textoDoDia: TextMeshProUGUI | null = null;
  // ── Fluxo ──
  private nomeProximaCena = 'v1.0-gameplay';
  private duracaoNaTelaSegundos = 2.5;
  private permitirPularComCliqueOuEspaco = true;

  private jaFoiParaProxima = false;

  Start() {
    const diaDoSave = SalvamentoProgresso.DiaAtual();
    const diaDaPrefs = PlayerPrefs.GetInt('DiaParaExibir', diaDoSave);
    const diaParaExibir = SalvamentoProgresso.TemSalvamento() ? diaDoSave : diaDaPrefs;
    if (diaParaExibir !== diaDaPrefs) {
      PlayerPrefs.SetInt('DiaParaExibir', diaParaExibir);
      PlayerPrefs.Save();
    }
    if (this.textoDoDia) this.textoDoDia.text = 'Dia ' + diaParaExibir;
    else console.warn('IntroDiaController: TextDia não atribuído no Inspector!');
    this.StartCoroutine(this.AguardarEAvancar());
  }

  Update() {
    if (!this.permitirPularComCliqueOuEspaco || this.jaFoiParaProxima) return;
    if (Input.GetMouseButtonDown(0) || Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.Return)) this.IrParaProximaCena();
  }

  private *AguardarEAvancar(): IEnumerator {
    yield new WaitForSecondsRealtime(this.duracaoNaTelaSegundos);
    this.IrParaProximaCena();
  }

  private IrParaProximaCena() {
    if (this.jaFoiParaProxima) return;
    this.jaFoiParaProxima = true;
    this.StopAllCoroutines();
    if (!this.nomeProximaCena || !this.nomeProximaCena.trim()) {
      console.error('IntroDiaController: nomeProximaCena vazio. Configure no Inspector!');
      return;
    }
    SceneManager.LoadScene(this.nomeProximaCena);
  }
}
