# 5 Dias para Sair — versão Web

Port do jogo **5 Dias para Sair** (projeto da faculdade, feito em Unity 6) para o navegador, em
**TypeScript + Canvas 2D**, sem engine externa. Gráficos, cenas, sons e regras de jogo são os mesmos
do projeto original. As cenas não foram recriadas à mão: elas são **exportadas automaticamente** dos
arquivos `.unity`, `.prefab` e `.asset` do projeto Unity.

## Requisitos

- Node.js 18+ e npm
- Opcional, só para reexportar os assets: Python 3 com PyYAML (`pip install pyyaml`) e o projeto Unity original

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5173
```

Os dados e assets já exportados estão versionados em `public/`, então o projeto Unity **não** é
necessário para rodar, buildar ou publicar o jogo.

Para gerar o build estático:

```bash
npm run build      # typecheck + bundle em dist/
npm run preview    # serve o dist/ localmente
```

O build pode ser publicado em qualquer hospedagem estática, como GitHub Pages, Netlify, S3 ou Nginx.
O `vite.config.ts` usa `base: './'`, então o `dist/` funciona também em subcaminhos.

## Como jogar

| Ação | Controle |
|---|---|
| Navegar entre as telas do caixa | `W` `A` `S` `D` ou setas |
| Abrir/fechar o celular | `Espaço` |
| Pausar | `Esc` |
| Atender o cliente, arrastar itens para o scanner e para a sacola, passar o cartão | mouse |

## Pipeline de assets

```
projeto Unity (Assets/) ──► tools/export_unity.py ──► public/data/*.json + public/assets/**
```

Rode este comando sempre que mudar algo no projeto Unity:

```bash
npm run export-assets
```

Por padrão o comando procura o projeto Unity em `../5diasparasair-game-unity-main`. Se ele estiver
em outro lugar, informe o caminho:

```bash
UNITY_PROJECT=/caminho/para/projeto-unity npm run export-assets
```

O exportador lê as cenas do Build Settings, os prefabs e os ScriptableObjects de `Resources/`, e gera
os seguintes arquivos:

| Arquivo | Conteúdo |
|---|---|
| `public/data/scenes/<cena>.json` | hierarquia, RectTransforms, componentes e campos serializados dos scripts |
| `public/data/prefabs.json` | prefabs instanciados em tempo de execução (itens da esteira, botão da geladeira) |
| `public/data/assets.json` | dificuldades (`Resources/Dificuldades`) e consumíveis (`Resources/Consumiveis`) |
| `public/data/manifest.json` | lista de imagens, áudios e fontes pré-carregados |
| `public/assets/**` | apenas os arquivos realmente referenciados (o export remove o que deixou de ser usado) |

## Arquitetura

```
src/
├── main.ts              carregamento, tela "clique para começar", letterbox 16:9, loop
├── engine/              mini-runtime com a mesma API da Unity
│   ├── core.ts          GameObject, Transform/RectTransform, MonoBehaviour, corrotinas, Destroy
│   ├── loop.ts          ordem de execução: Input → UI → física (0.02s) → Start → Update → corrotinas → LateUpdate
│   ├── render.ts        SpriteRenderer + uGUI (overlay e world space), sorting layers, 9-slice, tint
│   ├── ui.ts / text.ts  Canvas, CanvasScaler, Image, TextMeshPro (rich text, autosize), Button, Slider, EventTrigger
│   ├── uievents.ts      EventSystem: enter/exit, down/up/click, drag
│   ├── components.ts    Camera, Rigidbody2D, BoxCollider2D, AreaEffector2D (esteira), triggers
│   ├── audio.ts         AudioSource/AudioMixer via Web Audio (grupo "Musica", volume exposto)
│   ├── input.ts         Input/KeyCode/Mouse (Input System)
│   └── scene.ts         SceneManager, Instantiate, Resources, PlayerPrefs (localStorage), JsonUtility
└── game/                os scripts C# portados 1:1 (mesmos nomes de classes, campos e métodos)
tools/
└── export_unity.py      exportador Unity → JSON
public/
├── data/                cenas, prefabs e ScriptableObjects exportados
└── assets/              sprites, áudios e fontes usados pelo jogo
```

Os scripts em `src/game/` espelham `Assets/Scripts/` do projeto Unity, então dá para comparar os dois
lado a lado. Os campos públicos e os campos `[SerializeField]` são preenchidos com os valores do
Inspector exportados das cenas.

## Diferenças em relação ao build desktop

- **Cena `runner`**: o splash de 2,5 s virou uma tela de carregamento com "clique para começar",
  porque os navegadores só liberam áudio depois de um gesto do usuário.
- **Sair do jogo**: `Application.Quit()` não faz nada no navegador, que é o mesmo comportamento de um
  build WebGL da Unity.
- **Save**: `PlayerPrefs` é gravado no `localStorage` com o prefixo `5dias:`. Para zerar o progresso,
  apague os dados do site no navegador.
- **Tutorial**: a opção "pasta externa" (`prints/`) não existe no navegador. As imagens vêm de
  `Resources/Tutorial`, como no build.

Alguns comportamentos peculiares do original foram mantidos de propósito, para preservar a jogabilidade:

- O slider de opções controla só a música, porque o parâmetro `VolumeSons` não está exposto no mixer.
- As notificações laterais ficam ocultas, porque o `SistemaNotificacao` está num objeto inativo.
- O cartão começa sobre os sensores do leitor.

## Depuração

Abra o jogo com `?debug` na URL (por exemplo, `http://localhost:5173/?debug`) para expor
`window.__jogo = { World, SceneManager }` no console:

```js
const W = __jogo.World; W.sceneName; [...W.objects].map(o => o.name)
```

## Scripts npm

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento com hot reload |
| `npm run build` | typecheck e build de produção em `dist/` |
| `npm run preview` | serve o `dist/` localmente |
| `npm run typecheck` | só o `tsc --noEmit` |
| `npm run export-assets` | reexporta cenas e assets do projeto Unity |
