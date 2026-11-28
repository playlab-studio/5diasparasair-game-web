// Port de Assets/Scripts/consumiveis/ItemConsumivelConfig.cs (ScriptableObject)
import type { AudioClip, Sprite } from '../../engine/UnityEngine';
import { TipoConsumivel } from '../Geladeira/TipoConsumivel';

export class ItemConsumivelConfig {
  name = '';
  /** Deve bater com GeladeiraEntreDias.TipoConsumivel */
  tipo = TipoConsumivel.Nenhum;
  /** Nome exibido no HUD e na geladeira. */
  nomeExibido = 'Item';
  /** Descrição curta mostrada ao passar o mouse. */
  descricao = '';
  icone: Sprite | null = null;
  /** Som tocado ao consumir este item (ex: mastigar, beber). */
  somAoUsar: AudioClip | null = null;
  /** Som tocado logo após o item ser consumido (ex: arroto, poder). */
  somEfeitoColateral: AudioClip | null = null;
  /** Duração do efeito em segundos. 0 = sem efeito temporário. */
  duracaoEfeito = 0;
  /** Multiplicador da velocidade de diminuição do estresse do patrão. */
  multiplicadorEstresse = 1;
  /** Multiplicador da velocidade de carregamento do LinkedIn. */
  multiplicadorLinkedin = 1;
  /** Ativa o efeito visual vermelho (vinheta) na tela. */
  ativarEfeitoVinheta = false;
  /** Máximo de unidades acumuláveis no inventário. 0 = sem limite. */
  maxAcumulavel = 5;
}
