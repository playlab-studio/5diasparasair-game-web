// Port de Assets/Scripts/Progresso/SalvamentoProgresso.cs
// Persistência via PlayerPrefs (localStorage no navegador) + JsonUtility.
import { JsonUtility, PlayerPrefs, SceneManager, Time } from '../../engine/UnityEngine';
import { DadosProgressoJogo } from './DadosProgressoJogo';

const ChaveJson = 'GroceryProgresso_v1';
const ChaveDia = 'DiaParaExibir';
const ChaveAbrirPainel = 'AbrirProgressoAoEntrar';

export const SalvamentoProgresso = {
  TemSalvamento: () => PlayerPrefs.HasKey(ChaveJson),

  Salvar(dados: DadosProgressoJogo | null) {
    if (!dados) return;
    PlayerPrefs.SetString(ChaveJson, JsonUtility.ToJson(dados));
    PlayerPrefs.Save();
  },

  Carregar(): DadosProgressoJogo {
    if (!SalvamentoProgresso.TemSalvamento()) return DadosProgressoJogo.NovoPerfilPadrao();
    try {
      return JsonUtility.FromJson(PlayerPrefs.GetString(ChaveJson), DadosProgressoJogo);
    } catch (e) {
      console.warn(`SalvamentoProgresso: JSON inválido, usando padrão. ${e}`);
      return DadosProgressoJogo.NovoPerfilPadrao();
    }
  },

  Apagar() {
    PlayerPrefs.DeleteKey(ChaveJson);
    PlayerPrefs.Save();
  },

  /** Carrega, aplica mudanças e salva de volta. */
  Atualizar(mutar: (d: DadosProgressoJogo) => void) {
    const d = SalvamentoProgresso.Carregar();
    mutar?.(d);
    SalvamentoProgresso.Salvar(d);
  },

  /** Apaga save existente, cria perfil limpo do dia 1 e sinaliza o dia no PlayerPrefs. */
  IniciarNovoJogo() {
    SalvamentoProgresso.Apagar();
    const perfil = DadosProgressoJogo.NovoPerfilPadrao();
    SalvamentoProgresso.Salvar(perfil);
    PlayerPrefs.SetInt(ChaveDia, perfil.diaAtual);
    PlayerPrefs.DeleteKey(ChaveAbrirPainel);
    PlayerPrefs.Save();
  },

  /** Define o dia no PlayerPrefs a partir do save e carrega a cena. */
  IrParaCena(nomeCena: string) {
    if (SalvamentoProgresso.TemSalvamento()) {
      const dados = SalvamentoProgresso.Carregar();
      PlayerPrefs.SetInt(ChaveDia, dados.diaAtual);
      PlayerPrefs.Save();
    }
    Time.timeScale = 1;
    SceneManager.LoadScene(nomeCena);
  },

  /** Retorna o dia atual do save (ou 1 se não houver save). */
  DiaAtual(): number {
    return SalvamentoProgresso.TemSalvamento() ? SalvamentoProgresso.Carregar().diaAtual : 1;
  },

  SinalizarSaidaDaPartidaParaMenu() {
    PlayerPrefs.SetInt(ChaveAbrirPainel, 1);
    PlayerPrefs.Save();
  },

  CancelarAberturaPainelNoMenu() {
    PlayerPrefs.DeleteKey(ChaveAbrirPainel);
    PlayerPrefs.Save();
  },

  /** Lê e apaga a sinalização de saída da partida. */
  ConsumirSinalizacaoDeSaidaDaPartida(): boolean {
    const veio = PlayerPrefs.GetInt(ChaveAbrirPainel, 0) === 1;
    if (veio) SalvamentoProgresso.CancelarAberturaPainelNoMenu();
    return veio;
  },
};
