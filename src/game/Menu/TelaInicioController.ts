// Port de Assets/Scripts/Menu/TelaInicioController.cs
import {
  Application, AudioClip, AudioListener, AudioMixer, AudioSource, Color, Destroy, DontDestroyOnLoad, EventSystem, GameObject,
  IEnumerator, Image, Input, KeyCode, MonoBehaviour, NewGameObject, PlayerPrefs, SceneManager, Slider, Sprite, Time,
  WaitForSecondsRealtime, isNull, keyCodeFromUnity, setCursorVisible,
} from '../../engine/UnityEngine';
import { SalvamentoProgresso } from '../Progresso/SalvamentoProgresso';
import { InventarioConsumivel } from '../consumiveis/InventarioConsumivel';
import { CreditosRolagem } from '../CreditosRolagem';
import { NivelController } from './NivelController';

export class TelaInicioController extends MonoBehaviour {
  // ── Configuração de Cenas ──
  private nomeCenaNovoJogo = 'nivel';
  private nomeCenaContinuar = 'TelaDias';
  private nomeCenaCreditos = 'creditos';
  // ── Conexões da Interface ──
  painelOpcoes: GameObject | null = null;
  painelProgresso: GameObject | null = null;
  objetoMascara: GameObject | null = null;
  // ── Efeitos Visuais ──
  imagemCorpo: Image | null = null;
  corEscurecida = new Color(0.2, 0.2, 0.2, 1);
  // ── Transição Novo Jogo ──
  spriteSombraCris: Sprite | null = null;
  private duracaoTransicaoNovoJogo = 3;
  // ── Interação ──
  private teclaAtalhoJogar: number | string = KeyCode.Return;
  // ── Som dos Botões ──
  somClique: AudioClip | null = null;
  somGritoSinitro: AudioClip | null = null;
  sourceMenu: AudioSource | null = null;
  audioMusic: AudioClip | null = null;
  // ── Controle de Volume (Mixer) ──
  audioMixer: AudioMixer | null = null;
  sliderSons: Slider | null = null;

  private atalhoJogarHabilitado = true;
  private static musicaMenuPersistente: AudioSource | null = null;
  private vaiRedirecionarParaProgresso = false;

  private get tecla(): string {
    return typeof this.teclaAtalhoJogar === 'number' ? keyCodeFromUnity(this.teclaAtalhoJogar) : this.teclaAtalhoJogar;
  }

  Awake() {
    // Lê a intenção antes que o MenuProgressoController consuma a chave no Start() dele.
    this.vaiRedirecionarParaProgresso = PlayerPrefs.GetInt('AbrirProgressoAoEntrar', 0) === 1;
  }

  Start() {
    this.painelOpcoes?.SetActive(false);
    this.objetoMascara?.SetActive(false);
    setCursorVisible(true);

    if (this.audioMusic && !this.vaiRedirecionarParaProgresso) {
      if (isNull(TelaInicioController.musicaMenuPersistente)) {
        const radio = NewGameObject('RadioMusicaMenu_Invisivel');
        DontDestroyOnLoad(radio);
        const m = radio.AddComponent(AudioSource);
        TelaInicioController.musicaMenuPersistente = m;
        m.clip = this.audioMusic;
        m.loop = true;
        if (this.sourceMenu) {
          m.outputAudioMixerGroup = this.sourceMenu.outputAudioMixerGroup;
          m.volume = this.sourceMenu.volume;
        }
        m.Play();
      }
    }

    if (this.sourceMenu) { this.sourceMenu.clip = null; this.sourceMenu.Stop(); }

    const radioVitoria = GameObject.Find('RadioVitoriaFinal_Imortal');
    if (radioVitoria) Destroy(radioVitoria);

    this.CarregarVolumesSalvos();
  }

  Update() {
    if (this.atalhoJogarHabilitado && Input.GetKeyDown(this.tecla)) this.NovoJogo();
  }

  private TocarClique() {
    if (this.sourceMenu && this.somClique) this.sourceMenu.PlayOneShot(this.somClique);
  }

  private static MatarRadio(zerar: boolean) {
    const m = TelaInicioController.musicaMenuPersistente;
    if (!isNull(m)) Destroy(m!.gameObject);
    if (zerar) TelaInicioController.musicaMenuPersistente = null;
  }

  NovoJogo() {
    TelaInicioController.MatarRadio(true);

    if (this.sourceMenu && this.somGritoSinitro) this.sourceMenu.PlayOneShot(this.somGritoSinitro);
    else this.TocarClique();

    this.atalhoJogarHabilitado = false;
    const es = EventSystem.current;
    if (es) es.enabled = false;
    setCursorVisible(false);

    SalvamentoProgresso.IniciarNovoJogo();
    InventarioConsumivel.Instancia?.Resetar();

    this.StartCoroutine(this.SequenciaSombraCrisENovoJogo());
  }

  private *SequenciaSombraCrisENovoJogo(): IEnumerator {
    if (this.imagemCorpo && this.spriteSombraCris) {
      this.imagemCorpo.sprite = this.spriteSombraCris;
      this.imagemCorpo.color = Color.white;
    }
    yield new WaitForSecondsRealtime(this.duracaoTransicaoNovoJogo);
    TelaInicioController.MatarRadio(false);
    this.CarregarCenaNovoJogo();
  }

  ContinuarJogo() {
    this.TocarClique();
    this.atalhoJogarHabilitado = false;
    if (!SalvamentoProgresso.TemSalvamento()) { this.NovoJogo(); return; }
    TelaInicioController.MatarRadio(true);
    SalvamentoProgresso.IrParaCena(this.nomeCenaContinuar);
  }

  AlternarOpcoes() {
    this.TocarClique();
    if (this.painelOpcoes) this.painelOpcoes.SetActive(!this.painelOpcoes.activeSelf);
  }

  AbrirCreditos() {
    this.TocarClique();
    if (!this.nomeCenaCreditos || !this.nomeCenaCreditos.trim()) {
      console.error('TelaInicioController: O nome da cena de Créditos está vazio no Inspector!');
      return;
    }
    PlayerPrefs.SetInt(CreditosRolagem.PrefSinopseAtiva, 0);
    PlayerPrefs.DeleteKey(NivelController.ChaveDestinoAposTutorial);
    PlayerPrefs.Save();
    SceneManager.LoadScene(this.nomeCenaCreditos);
  }

  // ── Volume separado ──
  AlterarVolumeMusica(valor: number) {
    this.audioMixer?.SetFloat('VolumeMusica', Math.log10(valor) * 20);
    PlayerPrefs.SetFloat('VolumeMusicaSalvo', valor);
  }

  AlterarVolumeSons(valor: number) {
    // "VolumeSons" não é exposto no MixedGeral.mixer original → SetFloat não tem efeito (igual à Unity)
    this.audioMixer?.SetFloat('VolumeSons', Math.log10(valor) * 20);
    PlayerPrefs.SetFloat('VolumeSonsSalvo', valor);
  }

  private CarregarVolumesSalvos() {
    if (this.sliderSons) {
      const volMusica = PlayerPrefs.GetFloat('VolumeMusicaSalvo', 0.5);
      this.sliderSons.value = volMusica;
      this.AlterarVolumeMusica(volMusica);
    }
    if (this.sliderSons) {
      const volSons = PlayerPrefs.GetFloat('VolumeSonsSalvo', 0.8);
      this.sliderSons.value = volSons;
      this.AlterarVolumeSons(volSons);
    }
  }

  AtualizarVolume(valor: number) { AudioListener.volume = valor; }

  SairDoJogo() {
    this.TocarClique();
    console.log('Encerrando jogo...');
    Application.Quit();
  }

  MostrarMascara() {
    this.objetoMascara?.SetActive(true);
    if (this.imagemCorpo) this.imagemCorpo.color = this.corEscurecida;
  }

  EsconderMascara() {
    this.objetoMascara?.SetActive(false);
    if (this.imagemCorpo) this.imagemCorpo.color = Color.white;
  }

  private CarregarCenaNovoJogo() {
    if (!this.nomeCenaNovoJogo || !this.nomeCenaNovoJogo.trim()) {
      console.error('TelaInicioController: Nome da cena de Novo Jogo está vazio no Inspector!');
      return;
    }
    setCursorVisible(true);
    Time.timeScale = 1;
    SceneManager.LoadScene(this.nomeCenaNovoJogo);
  }
}
