// Port de Assets/Scripts/EstressePatrao.cs + EstressePatrao.Logica.cs (classe parcial unificada)
import {
  AudioClip, AudioSource, Color, DontDestroyOnLoad, FindFirstObjectByType, GameObject, IEnumerator, Image, Keyboard,
  Mathf, MonoBehaviour, PlayerPrefs, Random, SceneManager, Slider, TextMeshProUGUI, Time, Transform, Vector2, Vector3,
  WaitForSeconds, WaitForSecondsRealtime, isNull,
} from '../engine/UnityEngine';
import type { NavegacaoTelasBarraUI } from './NavegacaoTelasBarraUI';
import type { MenuPausaController } from './Menupausacontroller';
import type { DificuldadeConfig } from './Dificuldadeconfig';
import type { ItemConsumivelConfig } from './consumiveis/ItemConsumivelConfig';
import { SalvamentoProgresso } from './Progresso/SalvamentoProgresso';
import { NivelController } from './Menu/NivelController';
import { InventarioConsumivel } from './consumiveis/InventarioConsumivel';
import { AnimacaoCelularHUD } from './Celular/AnimacaoCelularHUD';
import { NavegacaoTelasBarraUI as NavCls } from './NavegacaoTelasBarraUI';
import { CreditosRolagem } from './CreditosRolagem';

export class EstressePatrao extends MonoBehaviour {
  // ── Conexões Visuais ──
  sliderEstresse: Slider | null = null;
  sliderLinkedn: Slider | null = null;
  spritePatrao: GameObject | null = null;
  spritePatraoFurioso: GameObject | null = null;
  vinhetaDeAlerta: Image | null = null;
  // ── UI do Tempo ──
  textoCronometro: TextMeshProUGUI | null = null;
  // ── Conexão com a Câmera ──
  scriptNavegacao: NavegacaoTelasBarraUI | null = null;
  // ── Menu de Pausa ──
  menuPausa: MenuPausaController | null = null;
  // ── Telas de Fim de Jogo ──
  painelGameOver: GameObject | null = null;
  painelVitoria: GameObject | null = null;
  /** Painel mostrado APENAS ao completar o último dia (zerar o jogo). */
  painelFinal: GameObject | null = null;
  // ── Configurações de Saída ──
  nomeDoMenu = 'menu';
  nomeCenaGeladeira = 'Geladeira';
  nomeCenaProgresso = 'progresso';
  nomeCenaCreditos = 'creditos';
  tempoEsperaPosDerrota = 5;
  // ── Dificuldade ──
  dificuldade: DificuldadeConfig | null = null;
  // ── Posições de Aparição do Patrão ──
  posicoesDoPatrao: Transform[] = [];
  // ── Configurações de Tempo ──
  private tempoEsperaInicial = 5;
  private intervaloMinimoSumio = 10;
  private intervaloMaximoSumio = 20;
  private intervaloMinimoObservacao = 5;
  private intervaloMaximoObservacao = 10;
  private tempoTotalDaPartida = 240;
  /** Quantas horas o relógio vai mostrar (ex: começa em 4h e cai até 0h) */
  private horasTotaisDoTurno = 4;
  // ── Configurações de Estresse ──
  private velocidadeBaseEstresse = 2;
  private estresseMaximo = 50;
  private velocidadeRecuperacaoEstresse = 5;
  private limiteParaPiscar = 0.75;

  multiplicadorEfeito = 1;
  multiplicadorLinkedin = 1;
  private velocidadeLinkedin = 5;
  private linkedinMaximo = 100;

  // ── Estado Atual (Leitura) ──
  playerComCelular = false;
  estaObservando = false;
  barraEstresse = 0;
  tempoRestantePartida = 0;
  jogoFinalizado = false;
  barraLinkedin = 0;

  // ── Sons do Celular ──
  puxarCelular: AudioClip | null = null;
  sourceEfeitosCelular: AudioSource | null = null;
  carregamentobarra: AudioClip | null = null;
  // ── Sons da Partida ──
  TurnoTerminado: AudioClip | null = null;
  musicaDerrota: AudioClip | null = null;
  sourceDerrota: AudioSource | null = null;
  // ── Som da Vitória Final ──
  musicaVitoriaFinal: AudioClip | null = null;
  sourceVitoriaFinal: AudioSource | null = null;
  somBarraCompleta: AudioClip | null = null;
  // ── Som de Tensão ──
  somBatimentoCardiaco: AudioClip | null = null;
  sourceBatimento: AudioSource | null = null;
  // ── Som Ambiente (Lâmpada) ──
  somLampadaFluorescente: AudioClip | null = null;
  sourceAmbiente: AudioSource | null = null;
  // ── Sons dos Consumíveis ──
  sourceConsumiveis: AudioSource | null = null;
  // ── Voz e Passos do Patrão ──
  sourceVozPatrao: AudioSource | null = null;
  sonsVigilancia: AudioClip[] = [];
  sonsResmungos: AudioClip[] = [];
  somPortaFechando: AudioClip | null = null;
  somCaminhadaUltimato: AudioClip | null = null;
  somGritoUltimato: AudioClip | null = null;

  private celularEstavaNaMao = false;
  private somCompletaJaTocou = false;
  efeitoEnergeticoAtivo = false;
  /** Cronômetro para medir o tempo exato da infração contínua */
  private tempoPegoNoFlagra = 0;

  // Tamanho padrão definido no editor
  private _tamanhoOriginalSprite = Vector3.one;
  private _tamanhoOriginalSpriteFurioso = Vector3.one;

  Start() {
    // 1. MEMORIZA O TAMANHO PADRÃO NO INÍCIO
    if (!isNull(this.spritePatrao)) this._tamanhoOriginalSprite = this.spritePatrao!.transform.localScale.clone();
    if (!isNull(this.spritePatraoFurioso)) this._tamanhoOriginalSpriteFurioso = this.spritePatraoFurioso!.transform.localScale.clone();

    const diaAtual = SalvamentoProgresso.DiaAtual();
    const fatorDia = 1 + 0.15 * (diaAtual - 1);

    const escolhida = NivelController.CarregarDificuldadeSalva();
    if (escolhida) this.dificuldade = escolhida;

    const d = this.dificuldade;
    if (d) {
      this.tempoEsperaInicial = d.tempoEsperaInicial / fatorDia;
      this.intervaloMinimoSumio = d.intervaloMinimoSumio / fatorDia;
      this.intervaloMaximoSumio = d.intervaloMaximoSumio / fatorDia;
      this.intervaloMinimoObservacao = d.intervaloMinimoObservacao * fatorDia;
      this.intervaloMaximoObservacao = d.intervaloMaximoObservacao * fatorDia;
      this.velocidadeBaseEstresse = d.velocidadeBaseEstresse * fatorDia;
      this.velocidadeRecuperacaoEstresse = d.velocidadeRecuperacaoEstresse;
      this.estresseMaximo = d.estresseMaximo;
      this.velocidadeLinkedin = d.velocidadeLinkedin;
      this.tempoTotalDaPartida = d.tempoTotalDaPartida;
    }

    this.tempoRestantePartida = this.tempoTotalDaPartida;
    this.spritePatrao?.SetActive(false);
    this.spritePatraoFurioso?.SetActive(false);
    this.painelGameOver?.SetActive(false);
    this.painelVitoria?.SetActive(false);
    this.painelFinal?.SetActive(false);

    if (this.vinhetaDeAlerta) {
      const corZero = this.vinhetaDeAlerta.color.clone();
      corZero.a = 0;
      this.vinhetaDeAlerta.color = corZero;
    }

    this.sourceBatimento?.Stop();

    if (this.sourceAmbiente && this.somLampadaFluorescente) {
      this.sourceAmbiente.clip = this.somLampadaFluorescente;
      this.sourceAmbiente.loop = true;
      this.sourceAmbiente.volume = 0.3;
      this.sourceAmbiente.Play();
    }

    if (!isNull(InventarioConsumivel.Instancia)) InventarioConsumivel.Instancia!.RestaurarItemDoDiaSalvo();

    this.StartCoroutine(this.CicloDoPatrao());
  }

  Update() {
    if (this.jogoFinalizado) return;
    if (this.menuPausa && this.menuPausa.Pausado) return;

    if (this.tempoRestantePartida > 0) {
      this.tempoRestantePartida -= Time.deltaTime;
      if (this.tempoRestantePartida < 0) this.tempoRestantePartida = 0;
    }

    this.AtualizarTextoCronometro();

    if (this.tempoRestantePartida <= 0) {
      if (this.barraLinkedin >= this.linkedinMaximo) this.VencerPartida();
      else this.GameOver();
    }

    {
      const segurandoEspaco = Keyboard.current.spaceKey.isPressed;
      const bloqueado = !!this.scriptNavegacao && this.scriptNavegacao.celularBloqueado;

      if (!bloqueado) {
        if (this.scriptNavegacao) this.playerComCelular = segurandoEspaco && this.scriptNavegacao.TaNaTelaPrincipal();
        else this.playerComCelular = segurandoEspaco;
      } else this.playerComCelular = false;

      if (this.playerComCelular && !this.celularEstavaNaMao) {
        if (this.sourceEfeitosCelular) {
          if (this.puxarCelular) this.sourceEfeitosCelular.PlayOneShot(this.puxarCelular);
          if (this.carregamentobarra) {
            this.sourceEfeitosCelular.clip = this.carregamentobarra;
            this.sourceEfeitosCelular.loop = true;
            this.sourceEfeitosCelular.Play();
          }
        }
      } else if (!this.playerComCelular && this.celularEstavaNaMao) {
        if (this.sourceEfeitosCelular && !this.somCompletaJaTocou) {
          this.sourceEfeitosCelular.loop = false;
          this.sourceEfeitosCelular.Stop();
        }
      }

      this.celularEstavaNaMao = this.playerComCelular;
      if (this.playerComCelular) this.CarregandoLinkedn();
    }

    const patraoVendoCelular = this.estaObservando && this.playerComCelular;
    if (patraoVendoCelular) this.tempoPegoNoFlagra += Time.deltaTime;
    else {
      this.tempoPegoNoFlagra = 0;
      this.DiminuindoEstresse();
    }

    if (this.sourceBatimento && this.somBatimentoCardiaco) {
      if (this.efeitoEnergeticoAtivo && patraoVendoCelular) {
        if (!this.sourceBatimento.isPlaying) {
          this.sourceBatimento.clip = this.somBatimentoCardiaco;
          this.sourceBatimento.loop = true;
          this.sourceBatimento.Play();
        }
      } else if (this.sourceBatimento.isPlaying) this.sourceBatimento.Stop();
    }

    this.AtualizarBarrasVisuais();
    this.AtualizarVinhetaDeAlerta();
  }

  private AtualizarTextoCronometro() {
    if (!this.textoCronometro) return;
    const porcentagemTempo = this.tempoRestantePartida / this.tempoTotalDaPartida;
    const horasRestantes = Mathf.CeilToInt(porcentagemTempo * this.horasTotaisDoTurno);
    this.textoCronometro.text = `${Number.isFinite(horasRestantes) ? horasRestantes : 0}h`;
    this.textoCronometro.color = Color.white;
  }

  private AtualizarVinhetaDeAlerta() {
    if (!this.vinhetaDeAlerta) return;
    const corAtual = this.vinhetaDeAlerta.color.clone();
    let alvoAlpha = 0;
    if (this.efeitoEnergeticoAtivo && this.estaObservando && this.playerComCelular) {
      const porcentagemEstresse = this.barraEstresse / this.estresseMaximo;
      if (porcentagemEstresse >= this.limiteParaPiscar) alvoAlpha = 0.5 + Mathf.Sin(Time.time * 15) * 0.3;
      else alvoAlpha = 0.35;
    }
    corAtual.a = Mathf.Lerp(corAtual.a, alvoAlpha, Time.deltaTime * 5);
    this.vinhetaDeAlerta.color = corAtual;
  }

  private AtualizarBarrasVisuais() {
    if (this.sliderEstresse) this.sliderEstresse.value = this.barraEstresse / this.estresseMaximo;
    if (this.sliderLinkedn) this.sliderLinkedn.value = this.barraLinkedin / this.linkedinMaximo;
  }

  private *CicloDoPatrao(): IEnumerator {
    yield new WaitForSeconds(this.tempoEsperaInicial);
    while (this.tempoRestantePartida > 0) {
      this.estaObservando = true;
      if (this.posicoesDoPatrao && this.posicoesDoPatrao.length > 0) {
        const indiceSorteado = Random.RangeInt(0, this.posicoesDoPatrao.length);
        const posicaoEscolhida = this.posicoesDoPatrao[indiceSorteado];
        // 0.5 (metade) se for posicao3 (fundo da loja), senão tamanho original
        const multiplicador = posicaoEscolhida.name === 'posicao3' ? 0.5 : 1.0;
        if (this.spritePatrao) {
          this.spritePatrao.transform.position = posicaoEscolhida.position;
          this.spritePatrao.transform.localScale = this._tamanhoOriginalSprite.mul(multiplicador);
        }
        if (this.spritePatraoFurioso) {
          this.spritePatraoFurioso.transform.position = posicaoEscolhida.position;
          this.spritePatraoFurioso.transform.localScale = this._tamanhoOriginalSpriteFurioso.mul(multiplicador);
        }
      }

      if (this.sourceVozPatrao && this.sonsVigilancia && this.sonsVigilancia.length > 0) {
        this.sourceVozPatrao.PlayOneShot(this.sonsVigilancia[Random.RangeInt(0, this.sonsVigilancia.length)]);
      }

      const tempoObservacaoFixa = Random.Range(this.intervaloMinimoObservacao, this.intervaloMaximoObservacao);
      let cronometroObs = 0;
      while (cronometroObs < tempoObservacaoFixa || this.playerComCelular) {
        if (this.menuPausa && this.menuPausa.Pausado) { yield null; continue; }
        if (this.playerComCelular) {
          this.spritePatrao?.SetActive(false);
          this.spritePatraoFurioso?.SetActive(true);
          this.CarregandoEstresse();
        } else {
          this.spritePatrao?.SetActive(true);
          this.spritePatraoFurioso?.SetActive(false);
        }
        if (this.barraEstresse >= this.estresseMaximo) { this.GameOver(); return; }
        cronometroObs += Time.deltaTime;
        yield null;
      }
      this.estaObservando = false;
      this.spritePatrao?.SetActive(false);
      this.spritePatraoFurioso?.SetActive(false);

      if (this.sourceVozPatrao && this.somPortaFechando) this.sourceVozPatrao.PlayOneShot(this.somPortaFechando);

      yield new WaitForSeconds(Random.Range(this.intervaloMinimoSumio, this.intervaloMaximoSumio));
    }
  }

  private VencerPartida() { if (!this.jogoFinalizado) this.StartCoroutine(this.SequenciaFimDeJogo(this.painelVitoria)); }
  private GameOver() { if (!this.jogoFinalizado) this.StartCoroutine(this.SequenciaFimDeJogo(this.painelGameOver)); }

  SairDaPartidaParaMenu() {
    if (this.jogoFinalizado) return;
    this.SinalizarSaidaDaPartidaEmAndamento();
    this.jogoFinalizado = true;
    Time.timeScale = 1;
    SceneManager.LoadScene(this.nomeDoMenu);
  }

  OnApplicationQuit() { this.SinalizarSaidaDaPartidaEmAndamento(); }

  private SinalizarSaidaDaPartidaEmAndamento() {
    if (!this.jogoFinalizado && SalvamentoProgresso.TemSalvamento()) SalvamentoProgresso.SinalizarSaidaDaPartidaParaMenu();
  }

  TocarResmungoAleatorio() {
    if (!this.jogoFinalizado && this.sourceVozPatrao && this.sonsResmungos.length > 0)
      this.sourceVozPatrao.PlayOneShot(this.sonsResmungos[Random.RangeInt(0, this.sonsResmungos.length)]);
  }

  private *SequenciaFimDeJogo(painelParaAtivar: GameObject | null): IEnumerator {
    this.sourceBatimento?.Stop();
    this.sourceAmbiente?.Stop();
    this.jogoFinalizado = true;
    const venceu = painelParaAtivar === this.painelVitoria;
    const diaAtual = PlayerPrefs.GetInt('DiaParaExibir', 1);
    const proximoDia = diaAtual + 1;
    Time.timeScale = 0;

    if (!venceu) {
      SalvamentoProgresso.Atualizar((d) => d.demitidos++);
      if (this.sourceVozPatrao && this.somCaminhadaUltimato) {
        this.sourceVozPatrao.PlayOneShot(this.somCaminhadaUltimato);
        yield new WaitForSecondsRealtime(this.somCaminhadaUltimato.length);
      }
      this.spritePatraoFurioso?.SetActive(true);
      if (this.sourceVozPatrao && this.somGritoUltimato) this.sourceVozPatrao.PlayOneShot(this.somGritoUltimato);
      if (this.sourceDerrota && this.TurnoTerminado) this.sourceDerrota.PlayOneShot(this.TurnoTerminado);
      yield new WaitForSecondsRealtime(2);
      if (this.sourceDerrota && this.musicaDerrota) { this.sourceDerrota.clip = this.musicaDerrota; this.sourceDerrota.Play(); }
      yield new WaitForSecondsRealtime(2);
    } else {
      if (this.sourceEfeitosCelular && this.TurnoTerminado) this.sourceEfeitosCelular.PlayOneShot(this.TurnoTerminado);
      if (diaAtual >= 5) {
        yield new WaitForSecondsRealtime(2);
        if (this.sourceVitoriaFinal && this.musicaVitoriaFinal) {
          this.sourceVitoriaFinal.gameObject.name = 'RadioVitoriaFinal_Imortal';
          DontDestroyOnLoad(this.sourceVitoriaFinal.gameObject);
          this.sourceVitoriaFinal.clip = this.musicaVitoriaFinal;
          this.sourceVitoriaFinal.Play();
        }
      }
    }

    painelParaAtivar?.SetActive(true);

    if (venceu && diaAtual >= 5) {
      this.painelVitoria?.SetActive(false);
      this.painelFinal?.SetActive(true);
      SalvamentoProgresso.IniciarNovoJogo();
      yield new WaitForSecondsRealtime(3);
      Time.timeScale = 1;
      PlayerPrefs.SetInt(CreditosRolagem.PrefSinopseAtiva, 0);
      PlayerPrefs.DeleteKey(NivelController.ChaveDestinoAposTutorial);
      PlayerPrefs.Save();
      SceneManager.LoadScene(this.nomeCenaCreditos);
    } else {
      yield new WaitForSecondsRealtime(this.tempoEsperaPosDerrota);
      Time.timeScale = 1;
      if (venceu) {
        PlayerPrefs.SetInt('DiaParaExibir', proximoDia);
        SalvamentoProgresso.Atualizar((d) => (d.diaAtual = proximoDia));
        SceneManager.LoadScene(this.nomeCenaGeladeira);
      } else {
        SalvamentoProgresso.SinalizarSaidaDaPartidaParaMenu();
        SceneManager.LoadScene(this.nomeCenaProgresso);
      }
    }
  }

  private CarregandoLinkedn() {
    this.barraLinkedin += this.velocidadeLinkedin * this.multiplicadorLinkedin * Time.deltaTime;
    this.barraLinkedin = Mathf.Clamp(this.barraLinkedin, 0, this.linkedinMaximo);

    if (this.barraLinkedin >= this.linkedinMaximo && !this.somCompletaJaTocou) {
      this.somCompletaJaTocou = true;
      if (this.sourceEfeitosCelular) {
        this.sourceEfeitosCelular.loop = false;
        this.sourceEfeitosCelular.Stop();
        if (this.somBarraCompleta) this.sourceEfeitosCelular.PlayOneShot(this.somBarraCompleta);
      }

      const animCelular = FindFirstObjectByType(AnimacaoCelularHUD);
      if (animCelular) {
        if (animCelular.painelCelular) {
          const ap = animCelular.painelCelular.anchoredPosition;
          animCelular.painelCelular.anchoredPosition = new Vector2(ap.x, animCelular.posicaoEscondidaY);
        }
        animCelular.enabled = false;
      }

      const nav = FindFirstObjectByType(NavCls);
      if (nav) {
        nav.celularBloqueado = true;
        nav.celularBloqueadoPermanente = true;
        nav.VoltarParaPrincipal();
      }
    }
  }

  private CarregandoEstresse() {
    const multiplicadorPunicao = Mathf.Pow(2, this.tempoPegoNoFlagra / 0.6);
    this.barraEstresse += this.velocidadeBaseEstresse * 2 * multiplicadorPunicao * Time.deltaTime;
    this.barraEstresse = Mathf.Clamp(this.barraEstresse, 0, this.estresseMaximo);
  }

  private DiminuindoEstresse() {
    if (this.barraEstresse > 0) {
      this.barraEstresse -= this.velocidadeRecuperacaoEstresse * this.multiplicadorEfeito * Time.deltaTime;
      this.barraEstresse = Mathf.Clamp(this.barraEstresse, 0, this.estresseMaximo);
    }
  }

  AplicarEfeitoConsumivel(item: ItemConsumivelConfig) { this.StartCoroutine(this.RotinaSonsEEfeitos(item)); }

  private *RotinaSonsEEfeitos(item: ItemConsumivelConfig): IEnumerator {
    let tempoEsperaSom = 0;
    if (this.sourceConsumiveis && item.somAoUsar) {
      this.sourceConsumiveis.PlayOneShot(item.somAoUsar);
      tempoEsperaSom = item.somAoUsar.length;
    }

    if (item.duracaoEfeito > 0) {
      this.multiplicadorEfeito = item.multiplicadorEstresse;
      this.multiplicadorLinkedin = item.multiplicadorLinkedin;
      if (item.ativarEfeitoVinheta) this.efeitoEnergeticoAtivo = true;
    }

    if (tempoEsperaSom > 0) yield new WaitForSeconds(tempoEsperaSom);
    if (this.sourceConsumiveis && item.somEfeitoColateral) this.sourceConsumiveis.PlayOneShot(item.somEfeitoColateral);

    if (item.duracaoEfeito > 0) {
      const tempoRestanteDoEfeito = item.duracaoEfeito - tempoEsperaSom;
      if (tempoRestanteDoEfeito > 0) yield new WaitForSeconds(tempoRestanteDoEfeito);
      this.multiplicadorEfeito = 1;
      this.multiplicadorLinkedin = 1;
      if (item.ativarEfeitoVinheta) this.efeitoEnergeticoAtivo = false;
    }
  }
}
