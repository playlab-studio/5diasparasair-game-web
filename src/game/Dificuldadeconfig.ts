// Port de Assets/Scripts/Dificuldadeconfig .cs (ScriptableObject)
/** Centraliza todos os parâmetros de dificuldade do jogo. */
export class DificuldadeConfig {
  name = '';
  // ─── Cliente ───
  /** Multiplicador sobre a paciência definida em cada TipoCliente. */
  multiplicadorPaciencia = 1;
  /** Tempo (s) entre o spawn de cada item na esteira. */
  tempoEntreItens = 0.5;
  /** Chance (0–1) de um item vir com erro no scanner. */
  chanceDeErroNoItem = 0.3;
  // ─── Patrão ───
  tempoEsperaInicial = 5;
  intervaloMinimoSumio = 10;
  intervaloMaximoSumio = 20;
  intervaloMinimoObservacao = 5;
  intervaloMaximoObservacao = 10;
  // ─── Estresse ───
  velocidadeBaseEstresse = 2;
  velocidadeRecuperacaoEstresse = 5;
  estresseMaximo = 50;
  // ─── LinkedIn / Celular ───
  velocidadeLinkedin = 5;
  // ─── Partida ───
  tempoTotalDaPartida = 240;
}
