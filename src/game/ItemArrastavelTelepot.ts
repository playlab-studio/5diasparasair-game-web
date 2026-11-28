// Port de Assets/Scripts/ItemArrastavelTelepot.cs (classe ItemArrastavelTeleport)
import {
  AudioClip, AudioSource, Camera, Collider2D, Destroy, FindFirstObjectByType, FindObjectsByType, GameObject, Input, KeyCode,
  MonoBehaviour, Random, Rigidbody2D, RigidbodyType2D, SpriteRenderer, Time, Transform, Vector2, Vector3, isNull,
} from '../engine/UnityEngine';
import { Sacola } from './Sacola';
import { LeitorScanner } from './LeitorScanner';
import type { GerenciadorDeClientesEstressado } from './GerenciadorDeClientesEstressado';
import { GerenciadorDeClientesEstressado as GerenciadorCls } from './GerenciadorDeClientesEstressado';

export class ItemArrastavelTeleport extends MonoBehaviour {
  private rb!: Rigidbody2D;
  private col!: Collider2D;
  private sr: SpriteRenderer | null = null;

  private isDragging = false;
  private offset = new Vector3();
  private posicaoOriginal = new Vector3();
  private voltandoParaLugar = false;

  // ── Configurações do Item ──
  velocidadeRetorno = 10;

  private naAreaDaSacola = false;
  private foiBipado = false;
  private jaFoiGuardado = false;
  bloqueadoPorErro = false;

  static contadorDeVagas = 0;
  private minhaVaga = -1;
  static pontosDasVagas: Transform[] = [];
  private static algumItemSendoArrastado = false;
  private static sacolaCache: Sacola | null = null;
  private static gerenciadorCache: GerenciadorDeClientesEstressado | null = null;

  // ── Sons do caixa ──
  sonsDeBip: AudioClip[] = [];
  tocaSons: AudioSource | null = null;
  sonsPegarItem: AudioClip | null = null;

  Start() {
    this.rb = this.GetComponent(Rigidbody2D)!;
    this.col = this.GetComponent(Collider2D)!;
    this.sr = this.GetComponent(SpriteRenderer);

    if (this.rb) this.rb.freezeRotation = true;

    const vagas = ItemArrastavelTeleport.pontosDasVagas;
    if (vagas.length > 0 && isNull(vagas[0])) {
      vagas.length = 0;
      ItemArrastavelTeleport.contadorDeVagas = 0;
    }
    if (vagas.length === 0) {
      const container = GameObject.Find('PosicoesDaFila');
      if (container) for (const filho of container.transform) vagas.push(filho);
    }

    if (isNull(ItemArrastavelTeleport.sacolaCache)) ItemArrastavelTeleport.sacolaCache = FindFirstObjectByType(Sacola);
    if (isNull(ItemArrastavelTeleport.gerenciadorCache)) ItemArrastavelTeleport.gerenciadorCache = FindFirstObjectByType(GerenciadorCls);
  }

  Update() {
    const mexendoNoCelular = Input.GetKey(KeyCode.Space);

    if (this.isDragging && mexendoNoCelular) this.SoltarItemForcado();

    if (this.voltandoParaLugar) {
      this.transform.position = Vector3.MoveTowards(this.transform.position, this.posicaoOriginal, this.velocidadeRetorno * Time.deltaTime);
      if (this.transform.position.equals(this.posicaoOriginal)) {
        this.voltandoParaLugar = false;
        if (!this.foiBipado) {
          this.rb.bodyType = RigidbodyType2D.Dynamic;
          this.col.isTrigger = false;
          this.rb.linearVelocity = Vector2.zero;
          this.rb.angularVelocity = 0;
        } else {
          this.rb.bodyType = RigidbodyType2D.Kinematic;
          this.col.isTrigger = false;
        }
      }
      return;
    }

    const mousePos = Camera.main!.ScreenToWorldPoint(Input.mousePosition);
    mousePos.z = 0;

    if (Input.GetMouseButtonDown(0) && !ItemArrastavelTeleport.algumItemSendoArrastado && !mexendoNoCelular) {
      if (this.jaFoiGuardado) return;
      if (this.col.OverlapPoint(mousePos)) {
        this.isDragging = true;
        ItemArrastavelTeleport.algumItemSendoArrastado = true;
        this.rb.bodyType = RigidbodyType2D.Kinematic;
        this.col.isTrigger = true;
        this.rb.linearVelocity = Vector2.zero;
        this.rb.angularVelocity = 0;
        this.offset = this.transform.position.sub(mousePos);
        this.posicaoOriginal = this.transform.position;
        // TOCA SOM DE PEGAR O ITEM
        if (this.tocaSons && this.sonsPegarItem) this.tocaSons.PlayOneShot(this.sonsPegarItem);
      }
    }

    if (this.isDragging && Input.GetMouseButton(0)) this.transform.position = mousePos.add(this.offset);

    if (Input.GetMouseButtonUp(0) && this.isDragging) this.TerminarArrastoNormal();
  }

  private SoltarItemForcado() {
    this.isDragging = false;
    ItemArrastavelTeleport.algumItemSendoArrastado = false;
    this.voltandoParaLugar = true;
    console.log('Item solto porque o celular foi puxado!');
  }

  private TerminarArrastoNormal() {
    this.isDragging = false;
    ItemArrastavelTeleport.algumItemSendoArrastado = false;

    if (this.naAreaDaSacola && this.foiBipado) {
      if (this.bloqueadoPorErro) { this.voltandoParaLugar = true; return; }
      if (this.jaFoiGuardado) return;
      this.jaFoiGuardado = true;

      ItemArrastavelTeleport.gerenciadorCache?.RegistrarItemGuardado();

      if (!isNull(ItemArrastavelTeleport.sacolaCache)) ItemArrastavelTeleport.sacolaCache!.ReceberItem(this.gameObject);
      else Destroy(this.gameObject);
    } else {
      if (this.foiBipado) {
        const vagas = ItemArrastavelTeleport.pontosDasVagas;
        if (this.minhaVaga >= 0 && this.minhaVaga < vagas.length) this.posicaoOriginal = vagas[this.minhaVaga].position;
        this.voltandoParaLugar = true;
      } else this.voltandoParaLugar = true;
    }
  }

  OnTriggerEnter2D(collision: Collider2D) {
    if (collision.CompareTag('Sacola')) this.naAreaDaSacola = true;

    if (collision.CompareTag('Scanner')) {
      if (!this.foiBipado && !this.jaFoiGuardado) {
        if (ItemArrastavelTeleport.contadorDeVagas < ItemArrastavelTeleport.pontosDasVagas.length) {
          this.foiBipado = true;
          this.minhaVaga = ItemArrastavelTeleport.contadorDeVagas;
          ItemArrastavelTeleport.contadorDeVagas++;

          if (this.tocaSons && this.sonsDeBip.length > 0) {
            this.tocaSons.PlayOneShot(this.sonsDeBip[Random.RangeInt(0, this.sonsDeBip.length)]);
          }

          ItemArrastavelTeleport.gerenciadorCache?.ItemPassouNoScanner(this.gameObject);

          let leitor = collision.GetComponent(LeitorScanner);
          if (!leitor) leitor = collision.GetComponentInParent(LeitorScanner);
          leitor?.AtivarLaserVisual();
        }
      }
    }
  }

  OnTriggerExit2D(collision: Collider2D) {
    if (collision.CompareTag('Sacola')) this.naAreaDaSacola = false;
  }

  static ZerarVagasDoCaixa() { ItemArrastavelTeleport.contadorDeVagas = 0; }

  static LimparTodosOsItensDaCena() {
    for (const item of FindObjectsByType(ItemArrastavelTeleport)) Destroy(item.gameObject);
    ItemArrastavelTeleport.ZerarVagasDoCaixa();
    ItemArrastavelTeleport.algumItemSendoArrastado = false;
  }
}
