// Port de Assets/Scripts/Menu/TutorialIntroController.cs
// Tutorial em slides após a sinopse: imagem, texto explicativo, Voltar / Continuar / Pular.
// No último slide o botão principal vira "Iniciar jogo" e carrega a cena guardada em NivelController.ChaveDestinoAposTutorial.
import {
  Button, Canvas, CanvasScaler, Color, EventSystem, FontStyles, GameObject, GraphicRaycaster, Image, MonoBehaviour, NewGameObject,
  PlayerPrefs, RectTransform, RenderMode, Resources, SceneManager, Sprite, SpriteState, TextMeshProUGUI, Time, Transform, Transition,
  Vector2, Mathf,
} from '../../engine/UnityEngine';
import { fontFamilyFor } from '../../engine/assets';
import { NivelController } from './NivelController';

/** [Serializable] Slide */
export interface Slide { imagem: Sprite | null; texto: string; chaveArquivo: string; }

// TextAlignmentOptions
const ALIGN_TOP = 0x102;
const ALIGN_CENTER = 0x202;

export class TutorialIntroController extends MonoBehaviour {
  // ── Slides (opcional: sobrescreve texto/imagem por slide) ──
  private slides: Slide[] = [];
  // ── Imagens externas ── (não há sistema de arquivos no navegador: mantido como no build sem a pasta)
  private carregarDePastaExterna = false;
  private nomePastaExterna = 'prints';
  // ── Fallback Resources/Tutorial ──
  private carregarImagensDeResources = true;
  private pastaResourcesRelativa = 'Tutorial';
  // ── Visual ──
  private spriteFundo: Sprite | null = null;
  private spriteBotao: Sprite | null = null;
  private spriteBotaoHover: Sprite | null = null;
  private fonte: string | null = null;
  // ── Textos dos botões ──
  private textoBotaoContinuar = 'CONTINUAR';
  private textoBotaoIniciar = 'INICIAR JOGO';
  private textoBotaoVoltar = 'VOLTAR';
  private textoBotaoPular = 'PULAR';

  private _fundo: Image | null = null;
  private _imagem: Image | null = null;
  private _corpo: TextMeshProUGUI | null = null;
  private _btnVoltar: Button | null = null;
  private _btnPrincipal: Button | null = null;
  private _btnPular: Button | null = null;
  private _lblPrincipal: TextMeshProUGUI | null = null;
  private _indice = 0;
  private _slidesEfetivos: Slide[] = [];

  Awake() {
    this.GarantirEventSystem();
    this.MontarInterface();
  }

  Start() {
    this._slidesEfetivos = this.ConstruirSlides();
    this._indice = 0;
    this.AtualizarSlide();
  }

  private ConstruirSlides(): Slide[] {
    const padrao = TutorialIntroController.SlidesPadrao();
    const resultado: Slide[] = padrao.map((p, i) => {
      const r: Slide = { texto: p.texto, imagem: null, chaveArquivo: p.chaveArquivo };
      const s = this.slides?.[i];
      if (s) {
        if (s.texto && s.texto.trim()) r.texto = s.texto;
        if (s.imagem) r.imagem = s.imagem;
        if (s.chaveArquivo && s.chaveArquivo.trim()) r.chaveArquivo = s.chaveArquivo;
      }
      return r;
    });

    if (this.carregarDePastaExterna) {
      console.warn(`[Tutorial] Pasta externa não encontrada: ${this.nomePastaExterna}`);
    }

    if (this.carregarImagensDeResources) {
      const sprites = Resources.LoadAllSprites(this.pastaResourcesRelativa);
      if (sprites.length > 0) {
        sprites.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); // CompareOrdinal
        TutorialIntroController.AtribuirImagens(resultado, sprites);
      }
    }
    return resultado;
  }

  private static AtribuirImagens(resultado: Slide[], disponiveis: Sprite[]) {
    if (!disponiveis.length) return;
    const usados = new Set<number>();
    for (const r of resultado) {
      if (r.imagem) continue;
      const chave = r.chaveArquivo;
      if (!chave || !chave.trim()) continue;
      for (let j = 0; j < disponiveis.length; j++) {
        if (usados.has(j)) continue;
        if (disponiveis[j].name.toLowerCase().includes(chave.toLowerCase())) {
          r.imagem = disponiveis[j];
          usados.add(j);
          break;
        }
      }
    }
    let proximaSobra = 0;
    for (const r of resultado) {
      if (r.imagem) continue;
      while (proximaSobra < disponiveis.length && usados.has(proximaSobra)) proximaSobra++;
      if (proximaSobra >= disponiveis.length) break;
      r.imagem = disponiveis[proximaSobra];
      usados.add(proximaSobra);
      proximaSobra++;
    }
  }

  private static SlidesPadrao(): { chaveArquivo: string; texto: string }[] {
    return [
      { chaveArquivo: '011622', texto: 'O monitor do caixa mostra quantas horas faltam para terminar o expediente. Use esse relógio para planejar o atendimento aos clientes e o uso do celular.' },
      { chaveArquivo: '011703', texto: 'Para chamar o próximo cliente, clique na tecla "D" ou "→" até chegar nele. Depois, clique no NPC para liberar as compras e iniciar o atendimento.' },
      { chaveArquivo: '023821', texto: 'O jogador deve clicar na tecla "A" ou "←" para ir até a sacola e, em seguida, arrastar cada produto até a sacola para concluir corretamente essa etapa do atendimento.' },
      { chaveArquivo: '17-38-59', texto: 'O jogador deve clicar na tecla "W" ou "↑"  na tela do monitor para ir ver o fundo do mercado, para verficar ser o chefe está por lá ou não.' },
      { chaveArquivo: '011737', texto: 'Arraste cada produto até a área do leitor de código de barras (brilho vermelho) para registrar a compra; demoras geram penalidades. A barra vertical ao lado indica o estresse do chefe: erros, clientes irritados ou ser pego usando o celular aumentam esse medidor. Fique atento ao som da porta abrindo e fechando, pois esse áudio indica quando o chefe está se aproximando ou se afastando.' },
      { chaveArquivo: '23-10-36', texto: 'Essa é aparencia do chefe quando ele está observando o caixa. Se ele estiver olhando, evite usar o celular, para não aumentar o estresse. Se ele se afastar, aproveite para usar o celular e diminuir o estresse acumulado.' },
      { chaveArquivo: '011909', texto: 'Mantenha a tecla ESPAÇO pressionada para usar o celular e avançar na busca por emprego. Solte para esconder o telefone quando o chefe se aproximar.' },
      { chaveArquivo: '011821', texto: 'Quando um cliente desistir da compra, surgirá o aviso "Cancelar Compra". Confirme rapidamente para passar o cartão no mini jogo de cancelamento e evitar que o estresse do chefe aumente.' },
      { chaveArquivo: '011749', texto: 'Se aparecer um aviso como "Muito lento", você precisa executar aquela ação mais rápido na próxima vez para não acumular estresse.' },
      { chaveArquivo: '14-19-23', texto: 'São 3 tipos clintes com cada com sua dificuldade em relação a sua paciencia de espera no atendimento.' },
      { chaveArquivo: '012328', texto: 'Entre uma noite e outra, na geladeira do personagem você escolhe um consumível. Cada item mostra seu efeito (por exemplo, bônus na barra do LinkedIn ou no estresse) e ajuda no turno seguinte.' },
      { chaveArquivo: '030448', texto: 'No canto inferior esquerdo da imagem fica o local dos consumíveis. Clique neles para adquirir os benefícios específicos de cada um.' },
      { chaveArquivo: '030006', texto: 'Essa é a tela de pause. Para chegar nela durante a partida, clique na tecla ESC.' },
    ];
  }

  CliqueVoltar() {
    if (this._indice <= 0) return;
    this._indice--;
    this.AtualizarSlide();
  }

  CliqueContinuarOuIniciar() {
    if (this._indice >= this._slidesEfetivos.length - 1) { this.CliquePular(); return; }
    this._indice++;
    this.AtualizarSlide();
  }

  CliquePular() {
    const destino = PlayerPrefs.GetString(NivelController.ChaveDestinoAposTutorial, 'geladeira');
    PlayerPrefs.DeleteKey(NivelController.ChaveDestinoAposTutorial);
    PlayerPrefs.Save();
    Time.timeScale = 1;
    SceneManager.LoadScene(destino);
  }

  private AtualizarSlide() {
    const s = this._slidesEfetivos;
    if (s.length === 0) return;
    this._indice = Mathf.Clamp(this._indice, 0, s.length - 1);
    const atual = s[this._indice];

    if (this._imagem) {
      this._imagem.sprite = atual.imagem;
      this._imagem.enabled = atual.imagem != null;
      this._imagem.color = atual.imagem ? Color.white : new Color(0.15, 0.15, 0.18, 1);
    }
    if (this._corpo) this._corpo.text = atual.texto ?? '';

    const primeiro = this._indice <= 0;
    if (this._btnVoltar) this._btnVoltar.interactable = !primeiro;

    const ultimo = this._indice >= s.length - 1;
    if (this._lblPrincipal) this._lblPrincipal.text = ultimo ? this.textoBotaoIniciar : this.textoBotaoContinuar;
    this._btnPular?.gameObject.SetActive(!ultimo);
  }

  private GarantirEventSystem() {
    if (EventSystem.current) return;
    NewGameObject('EventSystem').AddComponent(EventSystem);
  }

  private MontarInterface() {
    const canvasGo = NewGameObject('Canvas', true);
    const canvas = canvasGo.AddComponent(Canvas);
    const scaler = canvasGo.AddComponent(CanvasScaler);
    canvasGo.AddComponent(GraphicRaycaster);
    canvas.renderMode = RenderMode.ScreenSpaceOverlay;
    canvas.sortingOrder = 200;
    scaler.uiScaleMode = 1;
    scaler.referenceResolution = new Vector2(1920, 1080);
    scaler.matchWidthOrHeight = 0.5;
    canvas.applyRoot();

    const root = canvasGo.transform as RectTransform;
    TutorialIntroController.StretchFull(root);

    const fundoGo = NewGameObject('Fundo', true);
    this._fundo = fundoGo.AddComponent(Image);
    fundoGo.transform.SetParent(canvasGo.transform, false);
    TutorialIntroController.StretchFull(fundoGo.transform as RectTransform);
    if (this.spriteFundo) {
      this._fundo.sprite = this.spriteFundo;
      this._fundo.preserveAspect = false;
      this._fundo.color = Color.white;
    } else this._fundo.color = new Color(0.06, 0.06, 0.09, 1);

    const imgGo = NewGameObject('AreaImagem', true);
    this._imagem = imgGo.AddComponent(Image);
    imgGo.transform.SetParent(canvasGo.transform, false);
    const imgRt = imgGo.transform as RectTransform;
    imgRt.anchorMin = new Vector2(0.06, 0.42);
    imgRt.anchorMax = new Vector2(0.94, 0.94);
    imgRt.offsetMin = Vector2.zero;
    imgRt.offsetMax = Vector2.zero;
    this._imagem.preserveAspect = true;
    this._imagem.color = new Color(0.12, 0.12, 0.15, 1);

    const txtGo = NewGameObject('Texto', true);
    this._corpo = txtGo.AddComponent(TextMeshProUGUI);
    txtGo.transform.SetParent(canvasGo.transform, false);
    const txtRt = txtGo.transform as RectTransform;
    txtRt.anchorMin = new Vector2(0.08, 0.22);
    txtRt.anchorMax = new Vector2(0.92, 0.40);
    txtRt.offsetMin = Vector2.zero;
    txtRt.offsetMax = Vector2.zero;
    this._corpo.alignment = ALIGN_TOP;
    this._corpo.fontSize = 30;
    this._corpo.color = Color.white;
    this._corpo.enableWordWrapping = true;
    if (this.fonte) this._corpo.fontFamily = fontFamilyFor(this.fonte);

    const barGo = NewGameObject('BarraBotoes', true);
    barGo.transform.SetParent(canvasGo.transform, false);
    const barRt = barGo.transform as RectTransform;
    barRt.anchorMin = new Vector2(0.1, 0.06);
    barRt.anchorMax = new Vector2(0.9, 0.18);
    barRt.offsetMin = Vector2.zero;
    barRt.offsetMax = Vector2.zero;

    this._btnVoltar = this.CriarBotao(barGo.transform, this.textoBotaoVoltar, () => this.CliqueVoltar());
    this._btnPular = this.CriarBotao(barGo.transform, this.textoBotaoPular, () => this.CliquePular());
    this._btnPrincipal = this.CriarBotao(barGo.transform, this.textoBotaoContinuar, () => this.CliqueContinuarOuIniciar());

    const posicionar = (b: Button, x: number) => {
      const rt = b.transform as RectTransform;
      rt.anchorMin = new Vector2(x, 0.5);
      rt.anchorMax = new Vector2(x, 0.5);
      rt.pivot = new Vector2(0.5, 0.5);
      rt.anchoredPosition = Vector2.zero;
      rt.sizeDelta = new Vector2(300, 70);
    };
    posicionar(this._btnVoltar, 0.2);   // Voltar à esquerda (20%)
    posicionar(this._btnPrincipal, 0.5); // Continuar no centro (50%)
    posicionar(this._btnPular, 0.8);     // Pular à direita (80%)

    this._lblPrincipal = this._btnPrincipal.GetComponentInChildren(TextMeshProUGUI);
  }

  private CriarBotao(parent: Transform, rotulo: string, acao: () => void): Button {
    const spriteNormal = this.spriteBotao, spriteHover = this.spriteBotaoHover;
    const bGo = NewGameObject('Botao_' + rotulo, true);
    const img = bGo.AddComponent(Image);
    const btn = bGo.AddComponent(Button);
    bGo.transform.SetParent(parent, false);

    if (spriteNormal) {
      img.sprite = spriteNormal;
      img.preserveAspect = false;
      img.color = Color.white;
    } else img.color = new Color(0.22, 0.35, 0.55, 1);

    btn.targetGraphic = img;
    const cb = btn.colors;
    cb.normalColor = Color.white;
    cb.highlightedColor = spriteHover ? Color.white : new Color(1, 0.54509807, 0.039215688, 1);
    cb.pressedColor = spriteHover ? Color.white : new Color(0.9529412, 0.28235295, 0, 1);
    cb.selectedColor = cb.highlightedColor;
    cb.disabledColor = new Color(1, 1, 1, 0.4);
    btn.colors = cb;

    if (spriteHover) {
      btn.transition = Transition.SpriteSwap;
      const ss = new SpriteState();
      ss.highlightedSprite = spriteHover;
      ss.pressedSprite = spriteHover;
      btn.spriteState = ss;
    } else btn.transition = Transition.ColorTint;
    btn.refreshVisual();

    btn.onClick.AddListener(acao);

    const tGo = NewGameObject('Label', true);
    const tmp = tGo.AddComponent(TextMeshProUGUI);
    tGo.transform.SetParent(bGo.transform, false);
    const trt = tGo.transform as RectTransform;
    trt.anchorMin = Vector2.zero;
    trt.anchorMax = new Vector2(1, 1);
    trt.offsetMin = Vector2.zero;
    trt.offsetMax = Vector2.zero;
    trt.pivot = new Vector2(0.5, 0.5);

    tmp.alignment = ALIGN_CENTER;
    tmp.fontSize = 28;
    tmp.fontStyle = FontStyles.Bold;
    tmp.color = Color.white;
    tmp.enableAutoSizing = true;
    tmp.fontSizeMin = 12;
    tmp.fontSizeMax = 28;
    tmp.enableWordWrapping = false;
    tmp.overflowMode = 1; // Ellipsis
    tmp.margin = [0, 0, 0, 0];
    tmp.raycastTarget = false;
    tmp.text = rotulo;
    if (this.fonte) tmp.fontFamily = fontFamilyFor(this.fonte);
    return btn;
  }

  private static StretchFull(rt: RectTransform) {
    rt.anchorMin = Vector2.zero;
    rt.anchorMax = new Vector2(1, 1);
    rt.offsetMin = Vector2.zero;
    rt.offsetMax = Vector2.zero;
  }
}

export type { GameObject };
