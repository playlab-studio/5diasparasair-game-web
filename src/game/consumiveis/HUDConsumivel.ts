// Port de Assets/Scripts/consumiveis/HUDConsumivel.cs
import {
  Button, Canvas, CanvasScaler, Color, Destroy, FindFirstObjectByType, GameObject, GraphicRaycaster, HorizontalLayoutGroup,
  Image, Instantiate, MonoBehaviour, NewGameObject, Prefab, RectTransform, RenderMode, Resources, Sprite, Text, TextAnchor, Vector2,
} from '../../engine/UnityEngine';
import { TipoConsumivel } from '../Geladeira/TipoConsumivel';
import { InventarioConsumivel } from './InventarioConsumivel';
import { SlotConsumivelUI } from './SlotConsumivelUI';

export class HUDConsumivel extends MonoBehaviour {
  // ── Referências ──
  private inventario: InventarioConsumivel | null = null;
  private prefabSlot: Prefab | null = null;
  private painelSlots: RectTransform | null = null;
  // ── Criação automática de layout ──
  private usarLayoutAutomatico = true;
  // ── Assets Gerados via Código ──
  private spriteBackgroundCirculo: Sprite | null = null;

  private readonly _slots = new Map<TipoConsumivel, SlotConsumivelUI>();
  private readonly atualizarSlotFn = (t: TipoConsumivel, q: number) => this.AtualizarSlot(t, q);

  Start() {
    if (!this.inventario) this.inventario = InventarioConsumivel.Instancia;
    if (!this.inventario) this.inventario = FindFirstObjectByType(InventarioConsumivel, true);
    if (!this.inventario) { console.error('[HUDConsumivel] Inventário não encontrado.'); return; }
    console.log(`[HUDConsumivel] Inventário encontrado: ${this.inventario.name}`);

    if (this.usarLayoutAutomatico && !this.painelSlots) this.CriarLayoutAutomatico();

    this.inventario.OnInventarioAlterado.add(this.atualizarSlotFn);

    let count = 0;
    for (const tipo of this.inventario.ItensNoInventario()) {
      count++;
      const qtd = this.inventario.Quantidade(tipo);
      console.log(`[HUDConsumivel] Sincronizando: ${TipoConsumivel[tipo]} x${qtd}`);
      this.AtualizarSlot(tipo, qtd);
    }
    console.log(`[HUDConsumivel] Total de tipos no inventário: ${count}`);
  }

  OnDestroy() { this.inventario?.OnInventarioAlterado.remove(this.atualizarSlotFn); }

  private AtualizarSlot(tipo: TipoConsumivel, quantidade: number) {
    if (quantidade <= 0) {
      const slot = this._slots.get(tipo);
      if (slot) { Destroy(slot.gameObject); this._slots.delete(tipo); }
      return;
    }
    let slotExistente = this._slots.get(tipo);
    if (!slotExistente) { slotExistente = this.CriarSlot(tipo); this._slots.set(tipo, slotExistente); }
    slotExistente.Atualizar(this.inventario!.ObterConfig(tipo), quantidade);
  }

  private CriarSlot(tipo: TipoConsumivel): SlotConsumivelUI {
    const go = this.prefabSlot ? Instantiate(this.prefabSlot, this.painelSlots) : this.CriarSlotPorCodigo(tipo);
    go.transform.SetParent(this.painelSlots, false);
    const ui = go.GetComponent(SlotConsumivelUI) ?? go.AddComponent(SlotConsumivelUI);
    ui.tipo = tipo;
    ui.inventario = this.inventario;
    return ui;
  }

  private CriarLayoutAutomatico() {
    const canvas = this.GetComponentInParent(Canvas);
    if (!canvas) {
      const cvGo = NewGameObject('CanvasHUD', true);
      const cv = cvGo.AddComponent(Canvas);
      const sc = cvGo.AddComponent(CanvasScaler);
      cvGo.AddComponent(GraphicRaycaster);
      cv.renderMode = RenderMode.ScreenSpaceOverlay;
      cv.sortingOrder = 50;
      sc.uiScaleMode = 1;
      sc.referenceResolution = new Vector2(1920, 1080);
      cv.applyRoot();
      this.transform.SetParent(cvGo.transform, false);
    }

    const painel = NewGameObject('PainelSlots', true);
    const hlg = painel.AddComponent(HorizontalLayoutGroup);
    painel.transform.SetParent(this.transform, false);

    const ps = painel.transform as RectTransform;
    this.painelSlots = ps;
    ps.anchorMin = new Vector2(0, 0);
    ps.anchorMax = new Vector2(0, 0);
    ps.pivot = new Vector2(0, 0);
    ps.anchoredPosition = new Vector2(24, 24);
    ps.sizeDelta = new Vector2(400, 90);

    hlg.spacing = 12;
    hlg.childAlignment = TextAnchor.LowerLeft;
    hlg.childControlHeight = hlg.childControlWidth = false;
    hlg.childForceExpandHeight = hlg.childForceExpandWidth = false;
  }

  private CriarSlotPorCodigo(tipo: TipoConsumivel): GameObject {
    const go = NewGameObject(`Slot_${TipoConsumivel[tipo]}`, true);
    const imgFundo = go.AddComponent(Image);
    const btn = go.AddComponent(Button);
    btn.targetGraphic = imgFundo;
    const rt = go.transform as RectTransform;
    rt.sizeDelta = new Vector2(100, 100);

    if (this.spriteBackgroundCirculo) {
      imgFundo.sprite = this.spriteBackgroundCirculo;
      imgFundo.color = new Color(0.1, 0.1, 0.1, 0.8);
    } else imgFundo.color = new Color(0.1, 0.1, 0.1, 0);

    // Ícone
    const iconeGo = NewGameObject('Icone', true);
    const imgIcone = iconeGo.AddComponent(Image);
    iconeGo.transform.SetParent(go.transform, false);
    const rtI = iconeGo.transform as RectTransform;
    rtI.anchorMin = new Vector2(0.2, 0.2);
    rtI.anchorMax = new Vector2(0.8, 0.8);
    rtI.offsetMin = rtI.offsetMax = Vector2.zero;
    imgIcone.color = Color.white;
    imgIcone.preserveAspect = true;

    // Contador
    const textoGo = NewGameObject('Contador', true);
    const tx = textoGo.AddComponent(Text);
    textoGo.transform.SetParent(go.transform, false);
    const rtT = textoGo.transform as RectTransform;
    rtT.anchorMin = new Vector2(0, -0.1);
    rtT.anchorMax = new Vector2(1, 0.15);
    rtT.offsetMin = rtT.offsetMax = Vector2.zero;
    tx.alignment = TextAnchor.LowerCenter;
    tx.fontSize = 24;
    tx.horizontalOverflow = 1; // Overflow
    tx.verticalOverflow = 1;
    tx.color = Color.white;
    tx.fontFamily = Resources.GetBuiltinFont();

    return go;
  }
}
