// Port de Assets/Scripts/consumiveis/SlotConsumivelUI.cs
// Estrutura: SlotRoot (Image + Button + SlotConsumivelUI) ├── Icone (Image) └── Contador (Text)
import { Button, FindFirstObjectByType, IEnumerator, Image, MonoBehaviour, Text, WaitForSeconds } from '../../engine/UnityEngine';
import { TipoConsumivel } from '../Geladeira/TipoConsumivel';
import type { InventarioConsumivel } from './InventarioConsumivel';
import type { ItemConsumivelConfig } from './ItemConsumivelConfig';
import { EstressePatrao } from '../EstressePatrao';

export class SlotConsumivelUI extends MonoBehaviour {
  tipo = TipoConsumivel.Nenhum;
  inventario: InventarioConsumivel | null = null;

  private _icone: Image | null = null;
  private _contador: Text | null = null;

  Awake() {
    this._icone = this.transform.Find('Icone')?.GetComponent(Image) ?? null;
    this._contador = this.transform.Find('Contador')?.GetComponent(Text) ?? null;
    const btn = this.GetComponent(Button);
    btn?.onClick.AddListener(() => this.OnClicar());
  }

  Atualizar(cfg: ItemConsumivelConfig | null, quantidade: number) {
    if (this._icone && cfg?.icone) {
      this._icone.sprite = cfg.icone;
      this._icone.preserveAspect = true;
    }
    if (this._contador) this._contador.text = quantidade > 1 ? String(quantidade) : '';
  }

  private OnClicar() {
    if (!this.inventario) return;
    const cfg = this.inventario.ObterConfig(this.tipo);
    const usado = this.inventario.UsarItem(this.tipo);
    if (usado && cfg) {
      this.AplicarEfeito(cfg);
      console.log(`[SlotConsumivel] Item ${TipoConsumivel[this.tipo]} consumido pelo jogador.`);
    }
  }

  private AplicarEfeito(cfg: ItemConsumivelConfig) {
    if (cfg.duracaoEfeito <= 0) return;
    const patrao = FindFirstObjectByType(EstressePatrao);
    if (!patrao) return;
    this.StartCoroutine(this.EfeitoTemporario(patrao, cfg));
  }

  private *EfeitoTemporario(patrao: EstressePatrao, cfg: ItemConsumivelConfig): IEnumerator {
    if (cfg.multiplicadorEstresse !== 1) patrao.multiplicadorEfeito = cfg.multiplicadorEstresse;
    if (cfg.multiplicadorLinkedin !== 1) patrao.multiplicadorLinkedin = cfg.multiplicadorLinkedin;
    console.log(`[SlotConsumivel] Efeito ativo: estresse x${cfg.multiplicadorEstresse}, linkedin x${cfg.multiplicadorLinkedin} por ${cfg.duracaoEfeito}s`);
    yield new WaitForSeconds(cfg.duracaoEfeito);
    if (cfg.multiplicadorEstresse !== 1) patrao.multiplicadorEfeito = 1;
    if (cfg.multiplicadorLinkedin !== 1) patrao.multiplicadorLinkedin = 1;
    console.log(`[SlotConsumivel] Efeito de ${cfg.nomeExibido} encerrado.`);
  }
}
