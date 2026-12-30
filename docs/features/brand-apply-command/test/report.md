# QA: aplicar a marca do kickoff no produto

2026-12-24, branch `feat/brand-apply-command`, HEAD `bdd7c45c`. **Passa.** Não achei defeito que peça retrabalho. Um
critério ficou sem verificação: a oferta do comando dentro do `/kickoff`.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test test:emulator` (linha do CI, com JDK 21) | 31 de 31 tarefas, 18 do cache |
| `pnpm test` antes dos testes novos | 15 de 15 tarefas, sem cache; `app` 2004, `api` 2836 mais 413 no emulador, `web` 502, `design-system` 311 |
| `pnpm kickoff:test` | 117 de 117 (94 anteriores e 23 novos) |
| `pnpm check` | 1521 arquivos, sem erro |
| `pnpm turbo run test typecheck` em `app`, `web`, `design-system` e `email`, com a marca aplicada | 15 de 15 tarefas; `app` 2004, `web` 502, `design-system` 311, `email` 260 |
| `themeContrast.test.ts` e `appIcons.test.ts`, com a marca aplicada | 77 de 77 e 4 de 4 |

Paridade de i18n rodou dentro do `pnpm test` (74 de 74). Nenhuma chave mudou.

Criei `scripts/kickoff/__tests__/brandWrite.test.mjs`. Ele copia `scripts/kickoff` para uma pasta temporária, com um
CSS mínimo e um `pnpm` falso, e roda o comando de lá. Assim cobre a gravação sem tocar no repositório: `--yes`, segunda
execução, respostas do terminal (com `isTTY` forçado), recusa conjunta de cor e logo, `INIT_CWD`, campo no erro de cor,
kickoff inválido, flag desconhecida, teste final com falha, `pnpm` ausente, falha de escrita e SVG com referência
externa. O arquivo é ignorado no Windows.

## Verificar no `/test`

| # | Item | Veredito | O que medi |
|---|------|----------|------------|
| 1 | Favicon e painel respondem com o ícone gerado | confirmado | Com SVG e com PNG em tons de cinza, `/favicon.ico` deu 200 `image/x-icon` com os mesmos bytes do arquivo. `file` mostra PNG RGBA 32x32 dentro do ICO. O painel abriu logado e o log não tem 500. `/pt-br/entities` sem sessão deu 307 |
| 2 | Marca nas telas | confirmado | Ver "Evidências". No item ativo da barra lateral, só o ícone leva a cor; o fundo continua neutro, como em `Sidebar.tsx` |
| 3 | Segunda execução mantém os bytes | confirmado | `shasum` dos sete arquivos igual antes e depois, com e sem `--yes` |
| 4 | Pergunta do terminal | confirmado | Em pseudo-terminal real: Enter, `n`, Ctrl-D e Ctrl-C não gravaram e saíram com 0; `s` e `sim` gravaram |
| 5 | Cor boa com logo 30x20 e `--yes` | confirmado | Código 1, `30x20` na mensagem, nenhum arquivo alterado |
| 6 | Teste final com falha | confirmado | Estraguei `--muted-foreground`: código 1 com o aviso. Colei o `git restore` sugerido e ele restaurou os sete arquivos, os de `[locale]` incluídos |
| 7 | Sem `pnpm` no `PATH` | confirmado | "não encontrei o pnpm para rodar os testes", código 1 |
| 8 | Falha de escrita no meio | confirmado | Com `brand.ts` somente leitura: gravou `globals.css`, listou os seis que faltaram, código 1. Restaurei a permissão |
| 9 | SVG com referência externa | confirmado | `file://` para um PNG vermelho gerou ícone todo transparente; um servidor local em `http://` recebeu 0 requisições |
| 10 | Cor vazia, `red`, `#fff` | confirmado | Código 1 e `brand.primaryColor: "..." não está no formato #rrggbb` |
| 11 | `kickoff:test` e linha do CI | confirmado | 117 de 117 e 31 de 31 |

Do handoff: o item 5 do Passo 2 do `/kickoff` continua não verificável sem uma sessão com pessoa. A falha de disco foi
simulada com permissão, então o caso de `writeFile` truncar um arquivo por disco cheio também segue sem medição.

## Critérios de aceite

| Critério | Status | Meio |
|----------|--------|------|
| Plano antes de gravar | ✅ | `node --test`, pseudo-terminal |
| Cor nos dois temas e nos e-mails | ✅ | `node --test`, `git diff` do comando real |
| Texto por contraste | ✅ | `node --test`, razões medidas no browser |
| Cor reprovada recusada | ✅ | `node --test`, comando real |
| Padrão do formulário preservado | ✅ | `node --test`, comando real |
| Raio aplicado | ✅ | comando real (`none`, `sm`, `lg`, `huge`) e browser |
| Ícones a partir do logo | ✅ | `node --test`, comando real, `curl` |
| Logo inválido recusado | ✅ | `node --test`, comando real |
| Rodar de novo não muda nada | ✅ | `node --test`, `shasum` |
| Kickoff ausente ou inválido | ✅ | `node --test`, comando real |
| Falha depois de gravar | ✅ | `node --test`, comando real |
| `/kickoff` oferece o comando | 🔒 não verificado | só leitura, na revisão |
| Marca nas telas | ✅ | `agent-browser` |

## Decisões de custo de teste

Nenhum teste da faixa cara. O objeto é um script local, e o processo em pasta temporária prova código de saída e
gravação sem emulador nem app. Contraste e matemática de cor já têm cobertura em `color.test.mjs`, `brand.test.mjs` e
`themeContrast.test.ts`.

## Evidências

Marca temporária: `#c60113`, raio `lg`, logo SVG quadrado. Os prints ficam em `test/e2e/`, que o git ignora; enviei 12
ao board.

| Tela | Claro | Escuro |
|------|-------|--------|
| Botão do login ("Entrar") | `#f9fafc` sobre `#c60013`, 5,90:1 | `#0b111f` sobre `#f47c70`, 7,15:1 |
| Link "Esqueci minha senha" | 6,16:1 | 6,86:1 |
| Link "Cadastrar" | 5,89:1 | 7,33:1 |
| "Criar conta" na landing | 5,90:1 | 7,15:1 |
| Item ativo da barra lateral (texto) | 14,46:1 | 14,88:1 |

O navegador devolve `#c60013` para o `oklch` gravado; o e-mail usa o hex `#c60113` e mostrou `rgb(198, 1, 19)` com
texto branco nos modelos `welcome` e `action-link`.

`--radius` mediu `1rem`, e botões e campo de e-mail mediram 14 px de canto. Em 390 px, a sobra horizontal foi 0 no
login, no painel, em Entidades e na landing. O Tab passou por idioma, tema, e-mail, senha, mostrar senha, link e botão,
todos com anel de 3 px na cor nova a 70%. Login conferido em pt-br, en e es; o diff não muda texto.

No painel, a primeira barra do gráfico, o contador de notificações, o botão "Novo" e as chaves ligadas usam a cor. O
ícone da aba não aparece num browser sem janela, então conferi pelo `<link rel="icon">` e pelos bytes servidos. A
landing não tem `favicon.ico` e responde 404 nessa URL; ela declara `icon.png`, que já vem do comando.

Elemento que vence cada tela: no login em 1440 px, o painel lateral preenchido com a cor, acima do botão "Entrar"; no
painel, o gráfico; em Entidades, o botão "Novo"; na landing, o título e depois "Criar conta"; no e-mail, o botão.

## Impeccable

`/impeccable audit`, só leitura. O detector mecânico voltou sem achados. O contexto avisa que não há `PRODUCT.md`;
usei `docs/DESIGN.md` como contrato e não gravei o relatório da skill. Não medi desempenho, e o diff não muda animação
nem componente.

| Tela | Acessibilidade | Desempenho | Tema | Responsivo | Integridade |
|------|----------------|------------|------|------------|-------------|
| Login | 3 | não medido | 4 | 3 | 4 |
| Painel | 3 | não medido | 4 | 3 | 4 |
| Entidades | 3 | não medido | 4 | 3 | 4 |
| Landing | 3 | não medido | 4 | 4 | 4 |
| E-mail de boas-vindas | 3 | não medido | 3 | não medido | 4 |

Nenhum P0 ou P1. O `sloplint` não se aplica: o diff não tem `.tsx`.

### Sugestões de design

- P2, anterior à feature: em Entidades a 390 px, a chave mede 32x18, o menu de ações 32x32 e os botões do topo 36x36,
  abaixo dos 44 px. O diff não muda tamanho.
- P3: com marca vermelha, botão principal e chave ligada ficam perto da cor de ação destrutiva. O plano já previa.
- P3: o `--logo` troca os ícones, mas não o símbolo desenhado no login, na barra lateral e no cabeçalho da landing. O
  corte da spec pede só ícones.
- P3: se o caminho até o repositório passa por um link simbólico e o script é chamado por esse caminho
  (`node /link/scripts/kickoff/brand.mjs`), ele sai com 0 sem imprimir nada. `pnpm kickoff:brand` não passa por isso, e
  `server.mjs` usa a mesma guarda.
- P3: na segunda execução, o comando imprime o plano inteiro (com `Cantos: 1rem -> 1rem`) antes de "Nada a mudar".

## Ambiente

Subi `app` (3000), `web` (3001), `api` (3002), o preview de e-mail (3003) e os emuladores (9099, 8080, 9199, 4001), todos
em portas livres. Não reutilizei nada. Derrubei só esses processos e conferi as portas vazias, 4400, 4500 e 9150
incluídas. Os três apps rodaram com o ambiente montado a partir do `.env.example`, apontando para os emuladores.

Login com a conta comum do seed, que só existe no emulador. Não criei conta em projeto real.

No fim, restaurei os sete arquivos com `git restore` e apaguei o `docs/product/kickoff.json` que criei (a pasta não
existia). Sobraram no working tree o teste novo e `test/`.

## Lacunas

| Lacuna herdada | Veredito |
|----------------|----------|
| Gravação, confirmação, `runChecks` e `writeAll` sem teste | fechada |
| Caso de cor malformada não conferia o campo | fechada |
| Nenhum caso de processo com `--logo`; recusa conjunta sem teste | fechada |
| `kickoff:test` fora do CI | fora de escopo; item 26 das tarefas diretas do `BACKLOG.md` |
| Bytes dos ícones medidos só em macOS arm64 | continua aberta |

Também continuam sem verificação: o e-mail num cliente real, o `/kickoff` interativo e o Windows. O anel de foco sobre
`--sidebar`, que a revisão apontou para algumas cores, segue sem tarefa.
