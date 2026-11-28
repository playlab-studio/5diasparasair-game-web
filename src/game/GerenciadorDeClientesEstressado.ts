// Port de Assets/Scripts/GerenciadorDeClientesEstressado.cs + .Logica.cs (classe parcial unificada)
import {
  AudioClip, AudioSource, BoxCollider2D, Camera, Collider2D, Color, Coroutine, Destroy, FindFirstObjectByType, FindObjectsByType,
  GameObject, IEnumerator, Input, Instantiate, MonoBehaviour, Prefab, Random, Rigidbody2D, RigidbodyType2D, Sprite,
  SpriteRenderer, TextMeshProUGUI, Time, Transform, Vector3, WaitForSeconds, isNull,
} from '../engine/UnityEngine';
import type { EstressePatrao } from './EstressePatrao';
import type { NavegacaoTelasBarraUI } from './NavegacaoTelasBarraUI';
import type { DificuldadeConfig } from './Dificuldadeconfig';
import { SalvamentoProgresso } from './Progresso/SalvamentoProgresso';
import { NivelController } from './Menu/NivelController';
import { SistemaNotificacao } from './SistemaNotificacao';
import { ItemArrastavelTeleport } from './ItemArrastavelTelepot';
import { Sacola } from './Sacola';

/** [System.Serializable] TipoCliente */
export interface TipoCliente {
  nomeDaCategoria: string;
  imagemDoCliente: Sprite | null;
  minimoDeItens: number;
  maximoDeItens: number;
  tempoPacienciaNaFila: number;
  tempoPacienciaAtendimento: number;
  frases: string[];
  frasesDeRaiva: string[];
  frasesDeAgradecimento: string[];
  somVozNormal: AudioClip | null;
  somVozFeliz: AudioClip | null;
  somVozIrritado: AudioClip | null;
}

enum Estado { EsperandoProximo, AguardandoClique, PreparandoAtendimento, Atendendo, Furioso, Saindo }

export class GerenciadorDeClientesEstressado extends MonoBehaviour {
  private estadoAtual = Estado.EsperandoProximo;

  // ── Configurações Visuais e de Spawn ──
  spriteRendererDoCliente: SpriteRenderer | null = null;
  pontoDeSpawnDaEsteira: Transform | null = null;
  // ── UI do Cliente ──
  balaoDeFala: GameObject | null = null;
  textoDoBalao: TextMeshProUGUI | null = null;
  tempoDoBalaoNaTela = 2;
  // ── Os Produtos da Loja ──
  prefabsDeItens: Prefab[] = [];
  // ── Os Tipos de Clientes ──
  tiposDeClientes: TipoCliente[] = [];
  // ── Dificuldade ──
  dificuldade: DificuldadeConfig | null = null;
  tempoEntreItens = 0.5;
  private chanceDeErroNoItem = 0.5;
  // ── Conexões com Outros Sistemas ──
  scriptPatrao: EstressePatrao | null = null;
  telaDoCartao: GameObject | null = null;
  scriptNavegacao: NavegacaoTelasBarraUI | null = null;
  iconeDeAvisoDoBotao: GameObject | null = null;
  botaoCancelarCompra: GameObject | null = null;
  // ── Som da Esteira ──
  somDaEsteira: AudioClip | null = null;
  sourceEsteira: AudioSource | null = null;
  sourceEfeitos: AudioSource | null = null;
  somCampainha: AudioClip | null = null;
  // ── Som de Erro do Produto ──
  sourceErro: AudioSource | null = null;
  somErroProduto: AudioClip | null = null;
  // ── Voz do Cliente ──
  sourceVozCliente: AudioSource | null = null;
  // ── Transporte do Cliente Após Bip ──
  raizDoCliente: Transform | null = null;
  posicaoAposCheckout: Transform | null = null;
  posicaoSpriteAposCheckout: Transform | null = null;
  velocidadeTransporteCliente = 5;

  private spawnRaiz = new Vector3();
  private spawnSprite = new Vector3();
  private sistemaNotificacaoCache: SistemaNotificacao | null = null;
  private rotinaAtiva: Coroutine | null = null;
  private clienteAtual!: TipoCliente;

  private totalDeItens = 0;
  private itensParaColocarNaSacola = 0;
  private itensBipados = 0;
  private itensGuardados = 0;
  private indiceDoItemComErro = -1;
  private itemComErroAtual: GameObject | null = null;
  private esperandoCancelamento = false;
  private cronometro = 0;
  private tempoGastoNoAtendimento = 0;
  private fatorDia = 1;

  Start() {
    const diaAtual = SalvamentoProgresso.DiaAtual();
    this.fatorDia = 1 + 0.15 * (diaAtual - 1);

    const escolhida = NivelController.CarregarDificuldadeSalva();
    if (escolhida) this.dificuldade = escolhida;

    if (this.dificuldade) {
      this.tempoEntreItens = this.dificuldade.tempoEntreItens / this.fatorDia;
      this.chanceDeErroNoItem = Math.max(0, Math.min(1, this.dificuldade.chanceDeErroNoItem * this.fatorDia));
    }

    this.iconeDeAvisoDoBotao?.SetActive(false);
    this.botaoCancelarCompra?.SetActive(false);
    this.telaDoCartao?.SetActive(false);
    if (!this.sistemaNotificacaoCache) this.sistemaNotificacaoCache = FindFirstObjectByType(SistemaNotificacao);
    this.sourceEsteira?.Stop();

    if (this.raizDoCliente) this.spawnRaiz = this.raizDoCliente.position;
    if (this.spriteRendererDoCliente) this.spawnSprite = this.spriteRendererDoCliente.transform.position;

    this.MudarEstadoPara(Estado.EsperandoProximo);
    this.rotinaAtiva = this.StartCoroutine(this.Fase1_ChegadaDoCliente());
  }

  Update() {
    this.VerificarMovimentoDaEsteira();

    if (this.estadoAtual === Estado.AguardandoClique) {
      this.cronometro -= Time.deltaTime;

      if (this.cronometro <= 0) {
        this.MudarEstadoPara(Estado.Saindo);
        this.StopCoroutine(this.rotinaAtiva);
        this.rotinaAtiva = this.StartCoroutine(this.Fase3_SaidaDoCliente(3));
        return;
      }

      if (Input.GetMouseButtonDown(0)) {
        const mousePos = Camera.main!.ScreenToWorldPoint(Input.mousePosition);
        mousePos.z = 0;
        const col = this.spriteRendererDoCliente!.GetComponent(Collider2D);
        if (col && col.OverlapPoint(mousePos)) {
          const multDificuldade = this.dificuldade ? this.dificuldade.multiplicadorPaciencia : 1;
          this.cronometro = this.clienteAtual.tempoPacienciaAtendimento * (multDificuldade / this.fatorDia);
          this.MudarEstadoPara(Estado.PreparandoAtendimento);
          this.StopCoroutine(this.rotinaAtiva);
          this.rotinaAtiva = this.StartCoroutine(this.Fase2_Atendimento());
        }
      }
    }

    if (this.estadoAtual === Estado.Atendendo) {
      this.cronometro -= Time.deltaTime;
      this.tempoGastoNoAtendimento += Time.deltaTime;

      if (this.cronometro <= 0) {
        if (this.esperandoCancelamento) {
          this.esperandoCancelamento = false;
          this.telaDoCartao?.SetActive(false);
          this.iconeDeAvisoDoBotao?.SetActive(false);
          this.botaoCancelarCompra?.SetActive(false);
          if (this.scriptNavegacao && !this.scriptNavegacao.celularBloqueadoPermanente) this.scriptNavegacao.celularBloqueado = false;
        }

        this.MudarEstadoPara(Estado.Furioso);
        this.spriteRendererDoCliente!.color = new Color(1, 0.4, 0.4);
        this.balaoDeFala?.SetActive(true);
        if (this.textoDoBalao) this.textoDoBalao.text = this.PuxarFraseAleatoria(this.clienteAtual.frasesDeRaiva, 'CANCELA ISSO! CHAMA O GERENTE!');
        this.StopCoroutine(this.rotinaAtiva);
        this.rotinaAtiva = this.StartCoroutine(this.Fase3_SaidaDoCliente(0));
      }
    }
  }

  private MudarEstadoPara(novoEstado: Estado) { this.estadoAtual = novoEstado; }

  private LigarEsteira() {
    if (!this.sourceEsteira || !this.somDaEsteira || this.sourceEsteira.isPlaying) return;
    this.sourceEsteira.clip = this.somDaEsteira;
    this.sourceEsteira.loop = true;
    this.sourceEsteira.Play();
  }

  private DesligarEsteira() {
    if (this.sourceEsteira && this.sourceEsteira.isPlaying) this.sourceEsteira.Stop();
  }

  ItemPassouNoScanner(itemQuePassou: GameObject) {
    if (this.estadoAtual !== Estado.Atendendo) return;
    this.itensBipados++;

    if (this.itensBipados === this.indiceDoItemComErro) {
      this.itemComErroAtual = itemQuePassou;
      const scriptDoItem = this.itemComErroAtual.GetComponent(ItemArrastavelTeleport);
      if (scriptDoItem) scriptDoItem.bloqueadoPorErro = true;
      this.DispararErroNoCaixa();
    }

    if (this.itensBipados === 1 && this.estadoAtual === Estado.Atendendo && this.posicaoAposCheckout) {
      if (this.raizDoCliente) {
        const p = this.raizDoCliente.position;
        this.raizDoCliente.position = new Vector3(this.posicaoAposCheckout.position.x, p.y, p.z);
      }
      if (this.spriteRendererDoCliente) {
        this.spriteRendererDoCliente.gameObject.SetActive(true);
        const destSprite = this.posicaoSpriteAposCheckout ?? this.posicaoAposCheckout;
        const sp = this.spriteRendererDoCliente.transform.position;
        this.spriteRendererDoCliente.transform.position = new Vector3(destSprite.position.x, sp.y, sp.z);
      }
    }
  }

  RegistrarItemGuardado() {
    if (this.estadoAtual !== Estado.Atendendo) return;
    this.itensGuardados++;
    if (SalvamentoProgresso.TemSalvamento()) SalvamentoProgresso.Atualizar((d) => d.itensUsados++);

    if (this.itensGuardados >= this.itensParaColocarNaSacola && !this.esperandoCancelamento) {
      this.MudarEstadoPara(Estado.Saindo);
      this.StopCoroutine(this.rotinaAtiva);
      this.rotinaAtiva = this.StartCoroutine(this.Fase3_SaidaDoCliente(1));
    }
  }

  private DispararErroNoCaixa() {
    this.esperandoCancelamento = true;
    this.balaoDeFala?.SetActive(true);
    if (this.textoDoBalao) this.textoDoBalao.text = 'Deu erro? Cancela esse item, por favor!';
    this.iconeDeAvisoDoBotao?.SetActive(true);
    this.botaoCancelarCompra?.SetActive(true);
    if (!isNull(this.sistemaNotificacaoCache)) this.sistemaNotificacaoCache!.ExibirNotificacao('Item com erro no caixa! Cancele a compra!');

    if (this.sourceErro && this.somErroProduto) this.sourceErro.PlayOneShot(this.somErroProduto);
    if (this.sourceVozCliente && this.clienteAtual.somVozIrritado) this.sourceVozCliente.PlayOneShot(this.clienteAtual.somVozIrritado);
  }

  AbrirTelaDoCartao() {
    if (this.esperandoCancelamento || this.estadoAtual === Estado.Furioso) {
      this.telaDoCartao?.SetActive(true);
      if (this.scriptNavegacao) this.scriptNavegacao.celularBloqueado = true;
    }
  }

  CancelarCompraNoCartao() {
    if (this.esperandoCancelamento) {
      this.esperandoCancelamento = false;
      this.balaoDeFala?.SetActive(false);
      this.iconeDeAvisoDoBotao?.SetActive(false);
      this.botaoCancelarCompra?.SetActive(false);
      this.telaDoCartao?.SetActive(false);
      if (this.scriptNavegacao && !this.scriptNavegacao.celularBloqueadoPermanente) this.scriptNavegacao.celularBloqueado = false;

      if (!isNull(this.itemComErroAtual)) Destroy(this.itemComErroAtual);
      this.itensParaColocarNaSacola--;

      if (this.itensGuardados >= this.itensParaColocarNaSacola) {
        this.MudarEstadoPara(Estado.Saindo);
        this.StopCoroutine(this.rotinaAtiva);
        this.rotinaAtiva = this.StartCoroutine(this.Fase3_SaidaDoCliente(1));
      }
    } else if (this.estadoAtual === Estado.Furioso) {
      this.iconeDeAvisoDoBotao?.SetActive(false);
      this.botaoCancelarCompra?.SetActive(false);
      this.telaDoCartao?.SetActive(false);
      if (this.scriptNavegacao && !this.scriptNavegacao.celularBloqueadoPermanente) this.scriptNavegacao.celularBloqueado = false;

      this.MudarEstadoPara(Estado.Saindo);
      this.StopCoroutine(this.rotinaAtiva);
      this.rotinaAtiva = this.StartCoroutine(this.Fase3_SaidaDoCliente(0));
    }
  }

  private *Fase1_ChegadaDoCliente(): IEnumerator {
    this.spriteRendererDoCliente!.gameObject.SetActive(false);
    this.balaoDeFala?.SetActive(false);
    this.esperandoCancelamento = false;

    yield new WaitForSeconds(1);

    if (!this.tiposDeClientes || this.tiposDeClientes.length === 0) return;

    this.itensBipados = 0; this.itensGuardados = 0; this.tempoGastoNoAtendimento = 0;

    if (this.raizDoCliente) this.raizDoCliente.position = this.spawnRaiz;
    if (this.spriteRendererDoCliente) this.spriteRendererDoCliente.transform.position = this.spawnSprite;

    ItemArrastavelTeleport.LimparTodosOsItensDaCena();
    const sacolaScript = FindFirstObjectByType(Sacola);
    sacolaScript?.EsvaziarSacola();

    this.clienteAtual = this.tiposDeClientes[Random.RangeInt(0, this.tiposDeClientes.length)];
    this.totalDeItens = Random.RangeInt(this.clienteAtual.minimoDeItens, this.clienteAtual.maximoDeItens + 1);
    if (this.totalDeItens < 1) this.totalDeItens = 1;

    this.itensParaColocarNaSacola = this.totalDeItens;
    this.indiceDoItemComErro = -1;
    if (Random.value < this.chanceDeErroNoItem) this.indiceDoItemComErro = Random.RangeInt(1, this.totalDeItens + 1);

    const multDificuldade = this.dificuldade ? this.dificuldade.multiplicadorPaciencia : 1;
    this.cronometro = this.clienteAtual.tempoPacienciaNaFila * (multDificuldade / this.fatorDia);

    this.spriteRendererDoCliente!.sprite = this.clienteAtual.imagemDoCliente;
    this.spriteRendererDoCliente!.color = Color.white;
    this.spriteRendererDoCliente!.gameObject.SetActive(true);

    if (!isNull(this.sistemaNotificacaoCache)) this.sistemaNotificacaoCache!.ExibirNotificacao('Novo Cliente Chegou!');
    if (this.sourceEfeitos && this.somCampainha) this.sourceEfeitos.PlayOneShot(this.somCampainha);

    this.MudarEstadoPara(Estado.AguardandoClique);
  }

  private *Fase2_Atendimento(): IEnumerator {
    this.balaoDeFala?.SetActive(true);
    if (this.textoDoBalao) this.textoDoBalao.text = this.PuxarFraseAleatoria(this.clienteAtual.frases, 'Olá!');
    if (this.sourceVozCliente && this.clienteAtual.somVozNormal) this.sourceVozCliente.PlayOneShot(this.clienteAtual.somVozNormal);

    yield new WaitForSeconds(this.tempoDoBalaoNaTela);
    this.balaoDeFala?.SetActive(false);

    this.LigarEsteira();

    for (let i = 0; i < this.totalDeItens; i++) {
      if (this.prefabsDeItens.length > 0) {
        const sp = this.pontoDeSpawnDaEsteira!.position;
        const pos = new Vector3(sp.x + Random.Range(-0.2, 0.2), sp.y + Random.Range(0, 0.5), sp.z);
        Instantiate(this.prefabsDeItens[Random.RangeInt(0, this.prefabsDeItens.length)], pos);
      }
      yield new WaitForSeconds(this.tempoEntreItens);
    }

    this.DesligarEsteira();
    this.MudarEstadoPara(Estado.Atendendo);
  }

  private *Fase3_SaidaDoCliente(tipoDeSaida: number): IEnumerator {
    ItemArrastavelTeleport.LimparTodosOsItensDaCena();
    const sacolaScript = FindFirstObjectByType(Sacola);
    sacolaScript?.EsvaziarSacola();

    this.DesligarEsteira();
    this.balaoDeFala?.SetActive(true);

    if (tipoDeSaida === 1) {
      this.spriteRendererDoCliente!.color = Color.white;
      if (this.textoDoBalao) this.textoDoBalao.text = this.PuxarFraseAleatoria(this.clienteAtual.frasesDeAgradecimento, 'Obrigado!');
      if (this.sourceVozCliente && this.clienteAtual.somVozFeliz) this.sourceVozCliente.PlayOneShot(this.clienteAtual.somVozFeliz);
      if (SalvamentoProgresso.TemSalvamento()) SalvamentoProgresso.Atualizar((d) => d.clientesAtendidos++);
    } else if (tipoDeSaida === 0) {
      if (this.textoDoBalao) this.textoDoBalao.text = 'FINALMENTE! NUNCA MAIS VOLTO AQUI!';
      if (this.scriptPatrao) { this.scriptPatrao.barraEstresse += 23; this.scriptPatrao.TocarResmungoAleatorio(); }
      if (this.sourceVozCliente && this.clienteAtual.somVozIrritado) this.sourceVozCliente.PlayOneShot(this.clienteAtual.somVozIrritado);
    } else if (tipoDeSaida === 3) {
      this.spriteRendererDoCliente!.color = new Color(1, 0.4, 0.4);
      if (this.textoDoBalao) this.textoDoBalao.text = 'Que demora pra ser atendido! Vou embora!';
      if (this.scriptPatrao) { this.scriptPatrao.barraEstresse += 23; this.scriptPatrao.TocarResmungoAleatorio(); }
      if (this.sourceVozCliente && this.clienteAtual.somVozIrritado) this.sourceVozCliente.PlayOneShot(this.clienteAtual.somVozIrritado);
    }

    yield new WaitForSeconds(1.5);

    this.spriteRendererDoCliente!.gameObject.SetActive(false);
    this.balaoDeFala?.SetActive(false);

    this.MudarEstadoPara(Estado.EsperandoProximo);
    this.rotinaAtiva = this.StartCoroutine(this.Fase1_ChegadaDoCliente());
  }

  private VerificarMovimentoDaEsteira() {
    if (this.estadoAtual === Estado.PreparandoAtendimento) return;
    let algumItemDeslizando = false;
    for (const item of FindObjectsByType(ItemArrastavelTeleport)) {
      const rb = item.GetComponent(Rigidbody2D);
      if (rb && rb.bodyType === RigidbodyType2D.Dynamic && rb.linearVelocity.magnitude > 0.2) { algumItemDeslizando = true; break; }
    }
    if (algumItemDeslizando) this.LigarEsteira(); else this.DesligarEsteira();
  }

  private PuxarFraseAleatoria(listaDeFrases: string[] | null | undefined, fraseReserva: string) {
    if (listaDeFrases && listaDeFrases.length > 0) return listaDeFrases[Random.RangeInt(0, listaDeFrases.length)];
    return fraseReserva;
  }
}

// referências só de tipo (mantidas para documentação do port)
export type { BoxCollider2D };
