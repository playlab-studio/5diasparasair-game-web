// Port de Assets/Scripts/Menu/NivelController.cs
import { Application, Button, Color, FontStyles, GameObject, MonoBehaviour, PlayerPrefs, Resources, SceneManager, TextMeshProUGUI, Time } from '../../engine/UnityEngine';
import type { DificuldadeConfig } from '../Dificuldadeconfig';
import { SalvamentoProgresso } from '../Progresso/SalvamentoProgresso';
import { InventarioConsumivel } from '../consumiveis/InventarioConsumivel';
import { CreditosRolagem } from '../CreditosRolagem';

export class NivelController extends MonoBehaviour {
  // ── Cenas ──
  private nomeCenaProxima = 'geladeira';
  private nomeCenaMenu = 'menu';
  private nomeCenaSinopse = 'creditos';
  // ── Assets de Dificuldade ──
  private configFacil: DificuldadeConfig | null = null;
  private configNormal: DificuldadeConfig | null = null;
  private configDificil: DificuldadeConfig | null = null;
  // ── Textos dos Botões de Dificuldade ──
  private textoFacil: TextMeshProUGUI | null = null;
  private textoNormal: TextMeshProUGUI | null = null;
  private textoDificil: TextMeshProUGUI | null = null;
  // ── Botões ──
  private botaoFacil: Button | null = null;
  private botaoNormal: Button | null = null;
  private botaoDificil: Button | null = null;
  // ── Cores de Seleção ──
  private corTextoSelecionado = new Color(1, 0.54509807, 0.039215688, 1);
  private corTextoPadrao = Color.white;
  private corBotaoSelecionado = new Color(1, 0.54509807, 0.039215688, 1);
  private corBotaoPadrao = Color.white;

  static readonly ChaveDificuldade = 'DificuldadeEscolhida';
  /** Cena carregada após o tutorial (ex.: geladeira). Definido ao confirmar dificuldade. */
  static readonly ChaveDestinoAposTutorial = 'DestinoAposTutorial';
  private _selecaoAtual: DificuldadeConfig | null = null;

  Start() {
    if (!this.configFacil && !this.configNormal && !this.configDificil) { this.enabled = false; return; }
    this.VincularReferenciasSeNecessario();
    this._selecaoAtual = this.configNormal;
    this.AtualizarVisual();
  }

  private VincularReferenciasSeNecessario() {
    [this.botaoFacil, this.textoFacil] = NivelController.VincularOpcao('Facil', this.botaoFacil, this.textoFacil);
    [this.botaoNormal, this.textoNormal] = NivelController.VincularOpcao('Medio', this.botaoNormal, this.textoNormal);
    [this.botaoDificil, this.textoDificil] = NivelController.VincularOpcao('Dificil', this.botaoDificil, this.textoDificil);
  }

  private static VincularOpcao(nomeObjeto: string, botao: Button | null, texto: TextMeshProUGUI | null): [Button | null, TextMeshProUGUI | null] {
    if (botao && texto) return [botao, texto];
    const go = GameObject.Find(nomeObjeto);
    if (!go) return [botao, texto];
    return [botao ?? go.GetComponent(Button), texto ?? go.GetComponent(TextMeshProUGUI)];
  }

  EscolherFacil() { this._selecaoAtual = this.configFacil; this.AtualizarVisual(); }
  EscolherNormal() { this._selecaoAtual = this.configNormal; this.AtualizarVisual(); }
  EscolherDificil() { this._selecaoAtual = this.configDificil; this.AtualizarVisual(); }

  private AtualizarVisual() {
    this.AtualizarBotao(this.botaoFacil, this.textoFacil, this.configFacil);
    this.AtualizarBotao(this.botaoNormal, this.textoNormal, this.configNormal);
    this.AtualizarBotao(this.botaoDificil, this.textoDificil, this.configDificil);
  }

  private AtualizarBotao(botao: Button | null, texto: TextMeshProUGUI | null, config: DificuldadeConfig | null) {
    const selecionado = config != null && this._selecaoAtual === config;
    if (texto) {
      texto.color = selecionado ? this.corTextoSelecionado : this.corTextoPadrao;
      texto.fontStyle = selecionado ? FontStyles.Bold : FontStyles.Normal;
    }
    if (botao) {
      const cb = botao.colors;
      const corBase = selecionado ? this.corBotaoSelecionado : this.corBotaoPadrao;
      cb.normalColor = corBase;
      cb.selectedColor = corBase;
      cb.highlightedColor = selecionado ? corBase : this.corTextoSelecionado;
      botao.colors = cb;
      if (botao.targetGraphic) botao.targetGraphic.color = corBase;
    }
  }

  Confirmar() {
    if (!this._selecaoAtual) this._selecaoAtual = this.configNormal;
    if (!this._selecaoAtual) { console.error('🚨 ERRO: Os arquivos de Dificuldade não foram colocados no Inspector!'); return; }

    const nomeDificuldade = this._selecaoAtual.name.replace('Dificuldade_', '').toUpperCase();
    PlayerPrefs.SetString(NivelController.ChaveDificuldade, this._selecaoAtual.name);
    PlayerPrefs.Save();

    SalvamentoProgresso.IniciarNovoJogo();
    SalvamentoProgresso.Atualizar((d) => { d.nivelDesafio = nomeDificuldade; });

    InventarioConsumivel.Instancia?.Resetar();

    PlayerPrefs.SetInt(CreditosRolagem.PrefSinopseAtiva, 1);
    PlayerPrefs.SetString(NivelController.ChaveDestinoAposTutorial, this.nomeCenaProxima);
    PlayerPrefs.Save();

    console.log(`[NivelController] Confirmado! Sinopse → tutorial → ${this.nomeCenaProxima}`);
    Time.timeScale = 1;
    SceneManager.LoadScene(this.nomeCenaSinopse);
  }

  Voltar() { Time.timeScale = 1; SceneManager.LoadScene(this.nomeCenaMenu); }

  Sair() { Application.Quit(); }

  static CarregarDificuldadeSalva(): DificuldadeConfig | null {
    const nome = PlayerPrefs.GetString(NivelController.ChaveDificuldade, '');
    if (!nome) return null;
    return Resources.Load(`Dificuldades/${nome}`) as DificuldadeConfig | null;
  }
}
