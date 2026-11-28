// Port de Assets/Scripts/Geladeira/GeladeiraEntreDias.cs
import {
  AudioClip, AudioSource, Button, Destroy, EventSystem, EventTrigger, EventTriggerEntry, EventTriggerType, FindFirstObjectByType,
  GameObject, IEnumerator, Image, Instantiate, MonoBehaviour, Mouse, NewGameObject, Prefab, Random, SceneManager, TextMeshProUGUI,
  Transform, Vector2, Vector3, WaitForSecondsRealtime,
} from '../../engine/UnityEngine';
import { TipoConsumivel } from './TipoConsumivel';
import type { ItemConsumivelConfig } from '../consumiveis/ItemConsumivelConfig';
import { SalvamentoProgresso } from '../Progresso/SalvamentoProgresso';
import { InventarioConsumivel } from '../consumiveis/InventarioConsumivel';

export class GeladeiraEntreDias extends MonoBehaviour {
  static readonly TipoConsumivel = TipoConsumivel;

  // ── UI — Grupos e Prefabs ──
  private grupoFechado: GameObject | null = null;
  private grupoAberto: GameObject | null = null;
  private botaoAbrir: Button | null = null;
  private containerItens: Transform | null = null;
  private prefabBotaoItem: Prefab | null = null;
  // ── Catálogo de Itens ──
  private itensDisponiveis: (ItemConsumivelConfig | null)[] = [];
  // ── Tooltip ──
  private painelTooltip: GameObject | null = null;
  private textoNomeTooltip: TextMeshProUGUI | null = null;
  private textoDescricaoTooltip: TextMeshProUGUI | null = null;
  // ── Configurações de Cena ──
  private registrarEscolhaNoSave = true;
  private atrasoAntesFecharSegundos = 0.12;
  private nomeCenaGameplay = 'gameplay';
  private atrasoExtraAntesTrocarCena = 0;
  // ── Sons ──
  private tocaSons: AudioSource | null = null;
  private somAbrirGeladeira: AudioClip | null = null;
  private sourceEfeitos: AudioSource | null = null;
  private somPegarItem: AudioClip | null = null;
  private somLuzGeladeira: AudioClip | null = null;

  private _aberta = false;
  private _jaEscolheu = false;

  Awake() {
    this.ConfigurarEventSystemSeNecessario();
    this.grupoAberto?.SetActive(false);
    this.grupoFechado?.SetActive(true);
    this.botaoAbrir?.onClick.AddListener(() => this.AbrirGeladeira());
    this.EsconderTooltip();
  }

  Start() { this.GerarBotoesAleatorios(); }

  Update() {
    if (this.painelTooltip && this.painelTooltip.activeSelf) {
      const posicaoMouse = Mouse.current.position.ReadValue();
      const recuo = new Vector2(0, -40);
      const p = posicaoMouse.add(recuo);
      this.painelTooltip.transform.position = new Vector3(p.x, p.y, this.painelTooltip.transform.position.z);
    }
  }

  private GerarBotoesAleatorios() {
    if (!this.containerItens || !this.prefabBotaoItem || this.itensDisponiveis.length === 0) {
      console.warn('[Geladeira] Faltam referências ou itens na lista para gerar os botões.');
      return;
    }
    for (const child of this.containerItens) Destroy(child.gameObject);

    // OrderBy(x => Random.value).Take(2)
    const itensSorteados = this.itensDisponiveis
      .filter((i): i is ItemConsumivelConfig => i != null)
      .map((i) => ({ i, k: Random.value }))
      .sort((a, b) => a.k - b.k)
      .slice(0, 2)
      .map((x) => x.i);

    for (const config of itensSorteados) {
      const novoBotao = Instantiate(this.prefabBotaoItem, this.containerItens);
      novoBotao.name = 'Botao_' + config.nomeExibido;

      const img = novoBotao.GetComponent(Image) ?? novoBotao.GetComponentInChildren(Image);
      if (img && config.icone) { img.sprite = config.icone; img.preserveAspect = true; }

      const btn = novoBotao.GetComponent(Button);
      btn?.onClick.AddListener(() => this.EscolherPorTipo(config.tipo, config));

      const trigger = novoBotao.GetComponent(EventTrigger) ?? novoBotao.AddComponent(EventTrigger);
      const entryEnter = new EventTriggerEntry({ eventID: EventTriggerType.PointerEnter });
      entryEnter.callback.AddListener(() => this.MostrarTooltip(config));
      trigger.triggers.push(entryEnter);
      const entryExit = new EventTriggerEntry({ eventID: EventTriggerType.PointerExit });
      entryExit.callback.AddListener(() => this.EsconderTooltip());
      trigger.triggers.push(entryExit);
    }
  }

  private MostrarTooltip(config: ItemConsumivelConfig) {
    if (!this.painelTooltip) return;
    if (this.textoNomeTooltip) this.textoNomeTooltip.text = config.nomeExibido;
    if (this.textoDescricaoTooltip) this.textoDescricaoTooltip.text = config.descricao;
    this.painelTooltip.SetActive(true);
  }

  private EsconderTooltip() { this.painelTooltip?.SetActive(false); }

  AbrirGeladeira() {
    if (this._jaEscolheu || this._aberta) return;
    if (this.tocaSons && this.somAbrirGeladeira) this.tocaSons.PlayOneShot(this.somAbrirGeladeira);
    if (this.sourceEfeitos && this.somLuzGeladeira) {
      this.sourceEfeitos.clip = this.somLuzGeladeira;
      this.sourceEfeitos.loop = true;
      this.sourceEfeitos.Play();
    }
    this._aberta = true;
    this.grupoFechado?.SetActive(false);
    this.grupoAberto?.SetActive(true);
  }

  private EscolherPorTipo(tipo: TipoConsumivel, cfg: ItemConsumivelConfig) {
    if (!this._aberta || this._jaEscolheu) return;
    this._jaEscolheu = true;
    console.log(`[Geladeira] Escolheu: ${cfg.nomeExibido}`);
    this.EsconderTooltip();

    if (this.registrarEscolhaNoSave && SalvamentoProgresso.TemSalvamento())
      SalvamentoProgresso.Atualizar((d) => { d.consumivelEntreDias = tipo; });

    InventarioConsumivel.Instancia?.AdicionarItem(tipo);
    this.StartCoroutine(this.FecharEDispararEventos());
  }

  private *FecharEDispararEventos(): IEnumerator {
    yield new WaitForSecondsRealtime(this.atrasoAntesFecharSegundos);
    this.grupoAberto?.SetActive(false);
    this.grupoFechado?.SetActive(true);
    if (this.sourceEfeitos && this.sourceEfeitos.clip === this.somLuzGeladeira) {
      this.sourceEfeitos.loop = false;
      this.sourceEfeitos.Stop();
    }
    yield new WaitForSecondsRealtime(this.atrasoExtraAntesTrocarCena);
    SceneManager.LoadScene(this.nomeCenaGameplay);
  }

  private ConfigurarEventSystemSeNecessario() {
    if (FindFirstObjectByType(EventSystem)) return;
    NewGameObject('EventSystem').AddComponent(EventSystem);
  }
}
