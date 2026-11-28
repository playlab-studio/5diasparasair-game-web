// Registro dos scripts do jogo pelo nome do arquivo .cs (como aparecem nos dados exportados das cenas)
// e das fábricas de ScriptableObjects carregados via Resources.
import { registerAssetType, registerScript } from '../engine/UnityEngine';
import { EstressePatrao } from './EstressePatrao';
import { GerenciadorDeClientesEstressado } from './GerenciadorDeClientesEstressado';
import { ItemArrastavelTeleport } from './ItemArrastavelTelepot';
import { NavegacaoTelasBarraUI } from './NavegacaoTelasBarraUI';
import { Sacola } from './Sacola';
import { LeitorScanner } from './LeitorScanner';
import { SistemaNotificacao } from './SistemaNotificacao';
import { MenuPausaController } from './Menupausacontroller';
import { CreditosRolagem } from './CreditosRolagem';
import { SwipeCard } from './Card/SwipeCard';
import { SwipePoint } from './Card/SwipePoint';
import { SwipeTask } from './Card/SwipeTask';
import { AnimacaoCelularHUD } from './Celular/AnimacaoCelularHUD';
import { HUDConsumivel } from './consumiveis/HUDConsumivel';
import { InventarioConsumivel } from './consumiveis/InventarioConsumivel';
import { SlotConsumivelUI } from './consumiveis/SlotConsumivelUI';
import { GeladeiraEntreDias } from './Geladeira/GeladeiraEntreDias';
import { IntroDiaController } from './Menu/IntroDiaController';
import { NivelController } from './Menu/NivelController';
import { TelaInicioController } from './Menu/TelaInicioController';
import { TutorialIntroController } from './Menu/TutorialIntroController';
import { MenuProgressoController } from './Progresso/MenuProgressoController';
import { DificuldadeConfig } from './Dificuldadeconfig';
import { ItemConsumivelConfig } from './consumiveis/ItemConsumivelConfig';

export function registrarScriptsDoJogo() {
  const scripts: Record<string, new () => any> = {
    EstressePatrao,
    GerenciadorDeClientesEstressado,
    ItemArrastavelTelepot: ItemArrastavelTeleport,
    NavegacaoTelasBarraUI,
    Sacola,
    LeitorScanner,
    SistemaNotificacao,
    Menupausacontroller: MenuPausaController,
    CreditosRolagem,
    SwipeCard,
    SwipePoint,
    SwipeTask,
    AnimacaoCelularHUD,
    HUDConsumivel,
    InventarioConsumivel,
    SlotConsumivelUI,
    GeladeiraEntreDias,
    IntroDiaController,
    NivelController,
    TelaInicioController,
    TutorialIntroController,
    MenuProgressoController,
  };
  for (const [nome, cls] of Object.entries(scripts)) registerScript(nome, cls);

  const preencher = <T extends object>(obj: T, fields: Record<string, unknown>) => {
    const o = obj as Record<string, unknown>;
    for (const [k, v] of Object.entries(fields)) {
      if (typeof o[k] === 'boolean' && typeof v === 'number') o[k] = v !== 0;
      else o[k] = v;
    }
    return obj;
  };
  const nomeDe = (path: string) => path.split('/').pop()!.replace(/\.asset$/, '');
  registerAssetType('Resources/Dificuldades', (f, path) => Object.assign(preencher(new DificuldadeConfig(), f), { name: nomeDe(path) }));
  registerAssetType('Resources/Consumiveis', (f, path) => Object.assign(preencher(new ItemConsumivelConfig(), f), { name: nomeDe(path) }));
}
