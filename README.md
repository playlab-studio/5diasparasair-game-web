# 5 Dias para Sair

> Jogo 2D de simulação e sobrevivência psicológica para navegador, desenvolvido em **TypeScript + Canvas 2D** como projeto acadêmico no Instituto de Ensino Superior ICEV – Teresina/PI.
>
> Esta versão web foi criada com base no projeto Unity original do jogo.

---

## Sobre o Jogo

Você controla **Cris**, um estudante universitário que trabalha como atendente de caixa num pequeno supermercado enquanto tenta equilibrar faculdade, trabalho e a busca por um futuro melhor. O chefe monitora cada erro e distração, e o contrato está acabando. Sua missão: sobreviver **5 dias consecutivos** de turno sem ser demitido — e sair desse emprego antes que ele te consuma.

A cada turno (~4 minutos, variando conforme a dificuldade) você precisa atender clientes no caixa *e*, escondido do chefe, avançar sua barra de progresso no LinkedIn. Cada erro aumenta o estresse do patrão; ser pego com o celular na mão dispara uma punição exponencial. É risco e recompensa o tempo todo.

---

## Equipe

| Função | Responsável |
|---|---|
| Game Design | Beatriz Barreto Marreiros Barbosa |
| Desenvolvedor | Anderson Araújo do Vale |
| Desenvolvedor | Gustavo Araújo do Vale |
| Desenvolvedor | Cristovam Paulo de Brito Rocha |
| Game Artist | Guilherme de Assis Rodrigues Bomfim |
| QA/Sound Designer | Lucas César Soares Pereira |

---

## Plataforma e Requisitos

| Item | Detalhe |
|---|---|
| Plataforma | Navegador (Chrome, Firefox, Edge, Safari) |
| Linguagem | TypeScript |
| Renderização | Canvas 2D (letterbox 16:9) |
| Áudio | Web Audio API |
| Input | Teclado e mouse |
| Build | Vite |
| Requisitos de desenvolvimento | Node.js 18+ e npm |

---

## Como Rodar o Projeto

1. Instale o **Node.js 18+** (o npm já vem junto).
2. Clone o repositório:

   ```bash
   git clone git@github.com:playlab-studio/5diasparasair-game-web.git
   cd 5diasparasair-game-web
   ```

3. Instale as dependências e suba o servidor de desenvolvimento:

   ```bash
   npm install
   npm run dev        # http://localhost:5173
   ```

4. Abra `http://localhost:5173` no navegador e clique na tela para começar (os navegadores só liberam o áudio depois de uma interação do usuário).

### Build e Publicação

```bash
npm run build      # typecheck + bundle de produção em dist/
npm run preview    # serve o dist/ localmente
```

O conteúdo de `dist/` é estático e pode ser publicado em qualquer hospedagem de arquivos estáticos (GitHub Pages, Netlify, S3, Nginx etc.). O `vite.config.ts` usa `base: './'`, então o build também funciona em subcaminhos.

### Scripts npm

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com hot reload |
| `npm run build` | Typecheck e build de produção em `dist/` |
| `npm run preview` | Serve o `dist/` localmente |
| `npm run typecheck` | Apenas o `tsc --noEmit` |

---

## Controles

| Ação | Tecla / Botão |
|---|---|
| Mover câmera para esquerda | `A` ou `←` |
| Mover câmera para direita | `D` ou `→` |
| Olhar o monitor do caixa | `W` ou `↑` |
| Voltar para o caixa | `S` ou `↓` |
| Puxar / segurar o celular | `Espaço` (manter pressionado) |
| Arrastar produto para o scanner | Clique e arraste com o mouse |
| Interagir com o cliente | Clique esquerdo no sprite do cliente |
| Pausar o jogo | `ESC` |

> **Atenção:** arrastar um produto e pressionar `Espaço` ao mesmo tempo solta o item automaticamente — você não pode usar o celular enquanto manuseia produtos.

---

## Mecânicas Principais

### Atendimento no Caixa
- Arraste os produtos da esteira até o scanner para registrá-los (`ItemArrastavelTelepot`).
- Após o bip, arraste os itens para a sacola (`Sacola`).
- Alguns itens geram erro no scanner — um mini-game de **swipe de cartão** (`SwipeTask`) será ativado; cancele o item para liberar o cliente.
- Cada cliente tem tempo de paciência na fila e durante o atendimento. Se o tempo zerar, o cliente vai embora furioso e o estresse do patrão sobe.

### Sistema de Estresse do Patrão (`EstressePatrao`)
- O patrão aparece em posições aleatórias em ciclos definidos pela dificuldade.
- Se ele te ver com o celular, o estresse sobe com **crescimento exponencial** (`2^(tempo_de_flagra / 0.6s)`).
- Guardando o celular a tempo, o estresse diminui gradualmente.
- Estresse máximo = **Game Over**.

### LinkedIn
- Segure `Espaço` enquanto estiver na tela do caixa para carregar a barra.
- A barra precisa ser completada antes do fim do turno para vencer o dia.
- Ao completar, o celular é bloqueado e você foca no atendimento até o fim do turno.

### Sistema de Tempo
- Cada fase dura ~4 minutos reais (definido por `tempoTotalDaPartida` na configuração de dificuldade).
- O relógio no cenário conta de 4h até 0h para representar o turno.

### Progressão Entre Dias (`GeladeiraEntreDias`)
- Ao vencer um dia, você acessa a geladeira do Cris e escolhe 1 consumível entre 3 opções.
- Consumíveis disponíveis (definidos em `public/data/assets.json`):
  - **Energético** — efeito vinheta, altera multiplicadores de estresse/LinkedIn.
  - **Pizza Congelada** — recuperação de estresse.
  - **Bolo** — bônus de velocidade de atendimento.
- O item escolhido fica no inventário (`InventarioConsumivel`, persistente entre cenas) e pode ser usado durante o próximo turno clicando no HUD.

### Dificuldade (`Dificuldadeconfig`)
Três níveis pré-configurados: **Fácil**, **Normal** e **Difícil**. Cada dia também aplica um **fator multiplicador** (`1 + 0.15 × (dia - 1)`) que:
- Reduz os intervalos de ausência do patrão.
- Aumenta o tempo de observação.
- Aumenta a velocidade base de estresse.
- Aumenta a chance de erro nos itens.

---

## Condições de Vitória e Derrota

| Condição | Resultado |
|---|---|
| Barra LinkedIn completa + turno encerrado | **Vitória do dia** → próximo dia |
| Completar os 5 dias | **Vitória final** → tela de créditos |
| Estresse do patrão chega ao máximo | **Game Over** |
| Turno encerra com LinkedIn incompleto | **Game Over** |

Ao perder, o jogo exibe a tela de Game Over e direciona para a tela de **progresso** (`MenuProgressoController`), onde o jogador pode reiniciar do dia atual ou começar um novo jogo.

---

## Guia Visual e Interface

Conheça as principais telas e funcionalidades do jogo que guiarão Cris durante seu árduo turno de trabalho:

**O Relógio do Turno**
> O monitor do caixa exibe o relógio do turno em contagem regressiva para o fim do expediente. Acompanhar esse tempo é crucial para planejar o ritmo de atendimento da fila e gerenciar o tempo gasto no celular, garantindo que sua meta de candidaturas no LinkedIn seja alcançada antes do final da noite.
>
> ![Relógio](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011622.png)

**Gerenciamento da Fila**
> Para avançar ao próximo cliente, navegue a câmera pressionando a tecla `D` ou `→`. Ao visualizar o cliente na fila, clique nele para liberar suas compras na esteira e iniciar oficialmente o atendimento.
>
> ![Chamar Cliente](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011703.png)

**Empacotamento (Sacola)**
> Após o escaneamento, desloque a câmera para a área de empacotamento utilizando `A` ou `←`. Arraste com cuidado cada produto para dentro da sacola. O atendimento do cliente só é validado quando todos os itens estiverem devidamente guardados.
>
> ![Empacotamento](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20023821.png)

**Vigilância do Chefe (Fundo da Loja)**
> Pressione `W` ou `↑` enquanto estiver focando no monitor para observar o fundo do supermercado. Essa visão panorâmica é vital para monitorar a movimentação do seu chefe e prever o melhor momento para acessar o celular em segurança.
>
> ![Fundo do Mercado](public/assets/Resources/Tutorial/Screenshot%20from%202026-05-10%2017-38-59.png)

**Escaneamento e Medidor de Estresse**
> Na esteira, arraste os produtos até a luz vermelha do leitor de código de barras para registrá-los. A agilidade é essencial: clientes impacientes, erros no scanner ou ser pego no celular aumentam drasticamente a barra vertical de estresse do patrão. Dica: fique atento ao som da porta, ele indica a aproximação ou afastamento do gerente!
>
> ![Escaneamento](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011737.png)

**Comportamento do Patrão**
> Cuidado com o olhar fuzilante do chefe! Se ele estiver de olho no caixa, evite a todo custo sacar o celular, ou a barra de estresse disparará. Aguarde ele virar as costas ou se afastar para retomar sua busca por emprego.
>
> ![Chefe Observando](public/assets/Resources/Tutorial/Screenshot%20from%202026-05-12%2023-10-36.png)

**Busca por Emprego (Celular / LinkedIn)**
> Mantenha a tecla `ESPAÇO` pressionada para puxar o celular e preencher a barra de progresso do LinkedIn. Lembre-se que é um jogo de furtividade: solte a tecla imediatamente para esconder o aparelho caso pressinta a aproximação do seu patrão.
>
> ![Uso do Celular](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011909.png)

**Minigame de Cancelamento de Compra**
> Quando um item der erro no leitor ou um cliente desistir da compra, um aviso de "Cancelar Compra" surgirá. Arraste rapidamente o cartão magnético de gerente na tela (Swipe) para confirmar o cancelamento, liberando o cliente antes que a demora penalize seu medidor de estresse.
>
> ![Minigame Cartão](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011821.png)

**Feedback Dinâmico na Tela**
> Preste atenção nas notificações flutuantes na HUD, como o alerta de "Muito lento!". Eles são indicativos visuais imediatos de que suas ações precisam ser aceleradas nas próximas tarefas para evitar punições severas no estresse.
>
> ![Notificação Lento](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20011749.png)

**Tipos de Clientes**
> Você enfrentará 3 arquétipos de clientes diferentes. Cada um possui sua própria barra de paciência e tolerância à fila, exigindo que você adapte a prioridade e a velocidade do atendimento para não deixá-los furiosos.
>
> ![Tipos de Clientes](public/assets/Resources/Tutorial/Screenshot%20from%202026-05-10%2014-19-23.png)

**Progresso Entre Dias (A Geladeira)**
> Entre o descanso de uma noite e outra, você terá acesso à geladeira de Cris. Escolha sabiamente um item consumível para o próximo turno. Cada iguaria (como pizza ou energético) concede vantagens temporárias exclusivas, como recuperar estresse ou acelerar seus multiplicadores.
>
> ![Geladeira](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20012328.png)

**Inventário Rápido de Consumíveis**
> Durante o expediente, o consumível escolhido na noite anterior ficará disponível no canto inferior esquerdo da tela. Clique nele no momento de maior necessidade para ativar seu benefício e garantir sua sobrevivência no jogo.
>
> ![HUD Consumíveis](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20030448.png)

**Menu de Pausa**
> A qualquer momento da partida, pressione a tecla `ESC` para acessar o Menu de Pausa. Nele, você pode tomar um fôlego, retomar a partida em segurança ou optar por reiniciar o turno atual.
>
> ![Tela de Pausa](public/assets/Resources/Tutorial/Captura%20de%20tela%202026-05-10%20030006.png)

---

## Estrutura do Projeto

```text
src/
├── main.ts                                 # Carregamento, tela "clique para começar", letterbox 16:9, game loop
│
├── engine/                                 # Mini-engine própria sobre Canvas 2D
│   ├── core.ts                             # Objetos de jogo, transforms, componentes, corrotinas
│   ├── loop.ts                             # Ordem de execução: input → UI → física → update → corrotinas
│   ├── render.ts                           # Sprites, UI, camadas de ordenação, 9-slice, tint
│   ├── ui.ts / text.ts                     # Canvas de UI, imagens, textos (rich text, autosize), botões, sliders
│   ├── uievents.ts                         # Eventos de UI: hover, clique, arrastar
│   ├── components.ts                       # Câmera, corpos e colisores 2D, esteira, triggers
│   ├── audio.ts                            # Música e efeitos via Web Audio API
│   ├── input.ts                            # Teclado e mouse
│   └── scene.ts                            # Gerência de cenas, instanciação, save em localStorage
│
└── game/
    ├── EstressePatrao.ts                   # Sistema de estresse, core loop, LinkedIn e fim de turno
    ├── GerenciadorDeClientesEstressado.ts  # Spawn, ciclo de vida e estados dos clientes
    ├── ItemArrastavelTelepot.ts            # Drag & drop de produtos, scanner, sacola
    ├── NavegacaoTelasBarraUI.ts            # Navegação de câmera (Principal/Esq/Dir/Monitor/Celular)
    ├── Sacola.ts                           # Recebe e esvazia itens após o checkout
    ├── LeitorScanner.ts                    # Visual do laser do scanner (pisca ao bipar)
    ├── SistemaNotificacao.ts               # Toast de notificações na HUD (slide-in/out)
    ├── Menupausacontroller.ts              # Pausa (ESC), reinício, ir para progresso
    ├── CreditosRolagem.ts                  # Rolagem de créditos (reutilizado como sinopse)
    ├── Dificuldadeconfig.ts                # Configuração de dificuldade
    ├── registry.ts                         # Registro dos componentes do jogo
    │
    ├── Card/
    │   ├── SwipeCard.ts                    # Drag do cartão no mini-game de cancelamento
    │   ├── SwipePoint.ts                   # Trigger de ponto do swipe
    │   ├── SwipeTask.ts                    # Lógica do mini-game (tempo mínimo/máximo)
    │   └── swipeRegistry.ts                # Registro dos pontos de swipe
    │
    ├── Celular/
    │   └── AnimacaoCelularHUD.ts           # Animação de slide do painel do celular na HUD
    │
    ├── Geladeira/
    │   ├── GeladeiraEntreDias.ts           # Tela entre dias: escolha de consumível
    │   └── TipoConsumivel.ts               # Tipos de consumível
    │
    ├── Menu/
    │   ├── IntroDiaController.ts           # Tela de transição "Dia X"
    │   ├── NivelController.ts              # Seleção de dificuldade antes de começar
    │   ├── TelaInicioController.ts         # Menu principal (Jogar / Continuar / Créditos)
    │   └── TutorialIntroController.ts      # Tutorial em slides antes do 1º dia
    │
    ├── Progresso/
    │   ├── DadosProgressoJogo.ts           # Perfil + estatísticas salvas
    │   ├── MenuProgressoController.ts      # Tela de progresso (estatísticas, continuar)
    │   └── SalvamentoProgresso.ts          # Persistência do progresso em JSON
    │
    └── consumiveis/
        ├── HUDConsumivel.ts                # HUD visual dos slots de consumíveis
        ├── InventarioConsumivel.ts         # Inventário persistente entre cenas
        ├── ItemConsumivelConfig.ts         # Definição de consumível
        └── SlotConsumivelUI.ts             # Slot individual no HUD

public/
├── data/                                   # Cenas, prefabs, dificuldades e consumíveis em JSON
└── assets/                                 # Sprites, áudios e fontes do jogo
```

---

## Fluxo de Cenas

```
menu
 └─► nivel              (escolha de dificuldade)
      └─► creditos      (sinopse – rola o texto antes do tutorial)
           └─► tutorial (slides explicativos)
                └─► TelaDias / IntroDia  (transição "Dia X")
                     └─► gameplay        (turno no supermercado)
                          ├─► geladeira  (vitória do dia → escolher consumível)
                          │    └─► TelaDias  (próximo dia)
                          └─► progresso  (derrota → estatísticas / reiniciar)
                               └─► menu / nivel
```

---

## Salvamento

O progresso é salvo automaticamente no `localStorage` do navegador, em JSON, na chave `5dias:GroceryProgresso_v1`. Os dados persistidos incluem:

- Nome do jogador e nível de desafio escolhido
- Dia atual (1–5)
- Estatísticas: demissões, clientes atendidos, itens usados
- Último consumível escolhido entre dias

Para apagar o save, inicie um **Novo Jogo** no menu principal ou limpe os dados do site no navegador.

---

## Depuração

Abra o jogo com `?debug` na URL (por exemplo, `http://localhost:5173/?debug`) para expor o estado do jogo no console do navegador:

```js
const W = __jogo.World; W.sceneName; [...W.objects].map(o => o.name)
```

---

## Ferramentas Utilizadas

| Ferramenta | Uso |
|---|---|
| TypeScript | Linguagem principal |
| Canvas 2D + Web Audio API | Renderização e áudio no navegador |
| Vite | Servidor de desenvolvimento e build |
| Krita | Arte 2D (personagens, cenários, UI) |
| Audacity | Manuseamento e edição de sons |
| GitHub + Git | Controle de versão |

---

## Licença

Projeto acadêmico desenvolvido para o **Instituto de Ensino Superior ICEV** — Teresina, PI.
Todos os assets visuais e de áudio são de propriedade da equipe ou de uso livre para fins educacionais.
