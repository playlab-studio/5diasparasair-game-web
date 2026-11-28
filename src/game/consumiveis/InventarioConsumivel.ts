// Port de Assets/Scripts/consumiveis/InventarioConsumivel.cs
// Gerencia o inventário de consumíveis do jogador. Persiste entre cenas via DontDestroyOnLoad.
import { Destroy, DontDestroyOnLoad, FindFirstObjectByType, MonoBehaviour, isNull } from '../../engine/UnityEngine';
import { TipoConsumivel } from '../Geladeira/TipoConsumivel';
import type { ItemConsumivelConfig } from './ItemConsumivelConfig';
import { SalvamentoProgresso } from '../Progresso/SalvamentoProgresso';
import { EstressePatrao } from '../EstressePatrao';

type Listener = (tipo: TipoConsumivel, qtd: number) => void;

/** Equivalente ao `event Action<T, int>` do C# (+= / -=). */
export class EventoInventario {
  private fns: Listener[] = [];
  add(fn: Listener) { this.fns.push(fn); }
  remove(fn: Listener) { const i = this.fns.lastIndexOf(fn); if (i >= 0) this.fns.splice(i, 1); }
  Invoke(tipo: TipoConsumivel, qtd: number) { for (const f of this.fns.slice()) f(tipo, qtd); }
}

export class InventarioConsumivel extends MonoBehaviour {
  private static _instancia: InventarioConsumivel | null = null;
  static get Instancia(): InventarioConsumivel | null {
    return isNull(InventarioConsumivel._instancia) ? null : InventarioConsumivel._instancia;
  }

  // ── Configurações de itens disponíveis no jogo ──
  private catalogoItens: (ItemConsumivelConfig | null)[] = [];

  private readonly _quantidades = new Map<TipoConsumivel, number>();
  readonly OnInventarioAlterado = new EventoInventario();

  Awake() {
    const inst = InventarioConsumivel.Instancia;
    if (inst && inst !== this) { Destroy(this.gameObject); return; }
    InventarioConsumivel._instancia = this;
    DontDestroyOnLoad(this.gameObject);
  }

  AdicionarItem(tipo: TipoConsumivel) {
    if (tipo === TipoConsumivel.Nenhum) return;
    const cfg = this.ObterConfig(tipo);
    if (!cfg) return;
    const atual = this._quantidades.get(tipo) ?? 0;
    if (cfg.maxAcumulavel > 0 && atual >= cfg.maxAcumulavel) return;
    this._quantidades.set(tipo, atual + 1);
    this.OnInventarioAlterado.Invoke(tipo, atual + 1);
  }

  /** Consome 1 unidade e ACIONA os efeitos e sons no script EstressePatrao. */
  UsarItem(tipo: TipoConsumivel): boolean {
    if (!this.PossuiItem(tipo)) { console.log(`[Inventario] Sem ${TipoConsumivel[tipo]} para usar.`); return false; }
    const cfg = this.ObterConfig(tipo);
    const scriptPatrao = FindFirstObjectByType(EstressePatrao);
    if (scriptPatrao && cfg) scriptPatrao.AplicarEfeitoConsumivel(cfg);

    const q = (this._quantidades.get(tipo) ?? 0) - 1;
    if (q <= 0) this._quantidades.delete(tipo); else this._quantidades.set(tipo, q);
    const restante = this._quantidades.get(tipo) ?? 0;
    this.OnInventarioAlterado.Invoke(tipo, restante);
    console.log(`[Inventario] Usado: ${cfg?.nomeExibido ?? TipoConsumivel[tipo]} → restante: ${restante}`);
    return true;
  }

  PossuiItem(tipo: TipoConsumivel) { return (this._quantidades.get(tipo) ?? 0) > 0; }
  Quantidade(tipo: TipoConsumivel) { return this._quantidades.get(tipo) ?? 0; }

  ObterConfig(tipo: TipoConsumivel): ItemConsumivelConfig | null {
    if (!this.catalogoItens) return null;
    for (const c of this.catalogoItens) if (c && c.tipo === tipo) return c;
    return null;
  }

  Resetar() {
    for (const tipo of [...this._quantidades.keys()]) this.OnInventarioAlterado.Invoke(tipo, 0);
    this._quantidades.clear();
  }

  ItensNoInventario(): TipoConsumivel[] { return [...this._quantidades.keys()]; }

  /** Restaura o item escolhido na Geladeira caso o jogador já não o possua. */
  RestaurarItemDoDiaSalvo() {
    if (!SalvamentoProgresso.TemSalvamento()) return;
    const dados = SalvamentoProgresso.Carregar();
    const tipo = dados.consumivelEntreDias as TipoConsumivel;
    if (tipo === TipoConsumivel.Nenhum) return;
    if (!this.PossuiItem(tipo)) {
      this._quantidades.set(tipo, 1);
      this.OnInventarioAlterado.Invoke(tipo, 1);
      console.log(`[Inventario] Item do dia restaurado: ${TipoConsumivel[tipo]}`);
    }
  }
}
