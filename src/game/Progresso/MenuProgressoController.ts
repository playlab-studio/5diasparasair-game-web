// Port de Assets/Scripts/Progresso/MenuProgressoController.cs
import {
  AudioClip, AudioSource, GameObject, IEnumerator, MonoBehaviour, SceneManager, Slider, TextMeshProUGUI, Time, WaitForSecondsRealtime,
} from '../../engine/UnityEngine';
import { SalvamentoProgresso } from './SalvamentoProgresso';
import { InventarioConsumivel } from '../consumiveis/InventarioConsumivel';

export class MenuProgressoController extends MonoBehaviour {
  // ── Configurações de Cena ──
  private nomeCenaTransicao = 'TelaDias';
  private nomeCenaMenu = 'menu';
  private nomeCenaProgresso = 'progresso';
  private nomeCenaNovoJogo = 'nivel';
  // ── Janelas ──
  painelSave: GameObject | null = null;
  // ── Textos de Estatísticas ──
  txtDesafio: TextMeshProUGUI | null = null;
  txtDiaProgresso: TextMeshProUGUI | null = null;
  txtDemitidos: TextMeshProUGUI | null = null;
  txtItensUsados: TextMeshProUGUI | null = null;
  txtClientesAtendidos: TextMeshProUGUI | null = null;
  // ── Barra de Progresso ──
  barraProgresso: Slider | null = null;
  // ── Sons da Interface ──
  sourceEfeitos: AudioSource | null = null;
  somCliqueMouse: AudioClip | null = null;

  Start() {
    this.painelSave?.SetActive(false);
    this.AtualizarInterfaceDeProgresso();
    if (SalvamentoProgresso.ConsumirSinalizacaoDeSaidaDaPartida()) this.AbrirCenaProgressoOuPainel();
  }

  private AbrirCenaProgressoOuPainel() {
    if (this.nomeCenaProgresso && this.nomeCenaProgresso.trim() && SceneManager.GetActiveScene().name !== this.nomeCenaProgresso) {
      Time.timeScale = 1;
      SceneManager.LoadScene(this.nomeCenaProgresso);
      return;
    }
    this.painelSave?.SetActive(true);
  }

  AtualizarInterfaceDeProgresso() {
    if (!SalvamentoProgresso.TemSalvamento()) return;
    const dados = SalvamentoProgresso.Carregar();
    const diasCompletos = Math.max(0, dados.diaAtual - 1);
    if (this.txtDesafio) this.txtDesafio.text = `Desafio: ${dados.nivelDesafio}`;
    if (this.txtDiaProgresso) this.txtDiaProgresso.text = `${diasCompletos} / ${dados.diasTotal}`;
    if (this.txtDemitidos) this.txtDemitidos.text = `Demitidos: ${dados.demitidos}`;
    if (this.txtItensUsados) this.txtItensUsados.text = `Itens Usados: ${dados.itensUsados}`;
    if (this.txtClientesAtendidos) this.txtClientesAtendidos.text = `Clientes Atendidos: ${dados.clientesAtendidos}`;
    if (this.barraProgresso) {
      this.barraProgresso.minValue = 0;
      this.barraProgresso.maxValue = 1;
      this.barraProgresso.value = diasCompletos / Math.max(1, dados.diasTotal);
    }
  }

  private TocarCliqueMouse() {
    if (this.sourceEfeitos && this.somCliqueMouse) this.sourceEfeitos.PlayOneShot(this.somCliqueMouse);
  }

  BotaoContinuar() { this.StartCoroutine(this.RotinaContinuar()); }

  private *RotinaContinuar(): IEnumerator {
    this.TocarCliqueMouse();
    yield new WaitForSecondsRealtime(0.2);
    SalvamentoProgresso.IrParaCena(this.nomeCenaTransicao);
  }

  BotaoNovoJogo() { this.StartCoroutine(this.RotinaNovoJogo()); }

  private *RotinaNovoJogo(): IEnumerator {
    this.TocarCliqueMouse();
    yield new WaitForSecondsRealtime(0.2);
    SalvamentoProgresso.IniciarNovoJogo();
    InventarioConsumivel.Instancia?.Resetar();
    SalvamentoProgresso.IrParaCena(this.nomeCenaNovoJogo);
  }

  FecharPainel() {
    this.TocarCliqueMouse();
    if (this.painelSave && this.painelSave.activeSelf) { this.painelSave.SetActive(false); return; }
    if (this.nomeCenaMenu && this.nomeCenaMenu.trim()) this.StartCoroutine(this.RotinaIrParaMenu());
  }

  private *RotinaIrParaMenu(): IEnumerator {
    yield new WaitForSecondsRealtime(0.2);
    Time.timeScale = 1;
    SceneManager.LoadScene(this.nomeCenaMenu);
  }
}
