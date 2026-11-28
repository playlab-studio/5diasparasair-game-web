// Port de Assets/Scripts/Progresso/DadosProgressoJogo.cs
/** Dados persistidos quando o jogador já jogou antes (perfil + progresso + estatísticas). */
export class DadosProgressoJogo {
  nomeJogador = 'CRIS';
  nivelDesafio = 'NORMAL';
  diaAtual = 1;
  diasTotal = 5;
  demitidos = 0;
  clientesAtendidos = 0;
  itensUsados = 0;
  /** Último consumível escolhido na geladeira entre dias (TipoConsumivel; 0 = nenhum). */
  consumivelEntreDias = 0;

  static NovoPerfilPadrao() { return new DadosProgressoJogo(); }
}
