// Port de Assets/Scripts/NavegacaoTelasBarraUI.cs
import { GameObject, Input, KeyCode, MonoBehaviour, Time, Vector2, Vector3 } from '../engine/UnityEngine';

enum EstadoTela { Principal, Esquerda, Direita, Monitor, Celular }

export class NavegacaoTelasBarraUI extends MonoBehaviour {
  // ── Posições Centrais das Telas (X, Y) ──
  telaPrincipal = new Vector2();
  telaEsquerda = new Vector2();
  telaDireita = new Vector2();
  telaMonitor = new Vector2();
  telaCelular = new Vector2();
  // ── Controle de UI ──
  meuCanvas: GameObject | null = null;
  // ── Configurações ──
  velocidade = 40;
  delayTempo = 0.5;

  private telaAtual = EstadoTela.Principal;
  private telaAntesDoCelular = EstadoTela.Principal;
  private destino = new Vector3();
  private temporizadorBloqueio = 0;

  celularBloqueado = false;
  celularBloqueadoPermanente = false;

  Start() {
    this.transform.position = new Vector3(this.telaPrincipal.x, this.telaPrincipal.y, this.transform.position.z);
    this.destino = this.transform.position;
    this.meuCanvas?.SetActive(true);
  }

  Update() {
    if (this.temporizadorBloqueio > 0) this.temporizadorBloqueio -= Time.deltaTime;

    const segurandoEspaco = Input.GetKey(KeyCode.Space);
    const t = this.telaAtual;
    const podeOlharCelular = !this.celularBloqueado && (t === EstadoTela.Principal || t === EstadoTela.Esquerda || t === EstadoTela.Direita);

    // 1. Celular (de qualquer lugar)
    if (podeOlharCelular && segurandoEspaco && this.temporizadorBloqueio <= 0) {
      this.telaAntesDoCelular = this.telaAtual;
      const posicaoAtual = this.PegarPosicaoDaTela(this.telaAtual);
      this.MudarDestino(EstadoTela.Celular, new Vector2(posicaoAtual.x, this.telaCelular.y));
    } else if (this.telaAtual === EstadoTela.Celular && !segurandoEspaco) {
      this.MudarDestino(this.telaAntesDoCelular, this.PegarPosicaoDaTela(this.telaAntesDoCelular));
    }

    // 2. Outras telas
    if (this.temporizadorBloqueio <= 0 && this.telaAtual !== EstadoTela.Celular) {
      const k = (a: string, b: string) => Input.GetKeyDown(a) || Input.GetKeyDown(b);
      if (this.telaAtual === EstadoTela.Principal) {
        if (k(KeyCode.W, KeyCode.UpArrow)) this.MudarDestino(EstadoTela.Monitor, this.telaMonitor);
        else if (k(KeyCode.D, KeyCode.RightArrow)) this.MudarDestino(EstadoTela.Direita, this.telaDireita);
        else if (k(KeyCode.A, KeyCode.LeftArrow)) this.MudarDestino(EstadoTela.Esquerda, this.telaEsquerda);
      } else if (this.telaAtual === EstadoTela.Direita) {
        if (k(KeyCode.A, KeyCode.LeftArrow)) this.MudarDestino(EstadoTela.Principal, this.telaPrincipal);
      } else if (this.telaAtual === EstadoTela.Esquerda) {
        if (k(KeyCode.D, KeyCode.RightArrow)) this.MudarDestino(EstadoTela.Principal, this.telaPrincipal);
      } else if (this.telaAtual === EstadoTela.Monitor) {
        if (k(KeyCode.S, KeyCode.DownArrow)) this.MudarDestino(EstadoTela.Principal, this.telaPrincipal);
      }
    }

    this.MoverCamara();
    this.VerificarChegadaNaPrincipal();
  }

  private PegarPosicaoDaTela(estado: EstadoTela): Vector2 {
    if (estado === EstadoTela.Esquerda) return this.telaEsquerda;
    if (estado === EstadoTela.Direita) return this.telaDireita;
    if (estado === EstadoTela.Monitor) return this.telaMonitor;
    return this.telaPrincipal;
  }

  private MudarDestino(novoEstado: EstadoTela, novaPosicao: Vector2) {
    const estadoAnterior = this.telaAtual;
    this.telaAtual = novoEstado;
    this.destino = new Vector3(novaPosicao.x, novaPosicao.y, this.transform.position.z);
    if (novoEstado !== EstadoTela.Celular && estadoAnterior !== EstadoTela.Celular) this.temporizadorBloqueio = this.delayTempo;
    if (novoEstado !== EstadoTela.Principal) this.meuCanvas?.SetActive(false);
  }

  private VerificarChegadaNaPrincipal() {
    if (this.telaAtual === EstadoTela.Principal && this.meuCanvas) {
      if (Vector3.Distance(this.transform.position, this.destino) < 0.1) this.meuCanvas.SetActive(true);
    }
  }

  private MoverCamara() {
    this.transform.position = Vector3.MoveTowards(this.transform.position, this.destino, this.velocidade * Time.deltaTime);
  }

  TaNaTelaPrincipal() { return this.telaAtual === EstadoTela.Principal || this.telaAtual === EstadoTela.Celular; }

  VoltarParaPrincipal() { this.MudarDestino(EstadoTela.Principal, this.telaPrincipal); }
}
