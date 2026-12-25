# QA: gerador de CRUD (`pnpm crud`)

Resultado: nenhum defeito do gerador encontrado. Critérios em `criterios-aceite.md`.

## Testes

| Comando | Onde | Resultado |
|---|---|---|
| `pnpm turbo run lint typecheck test --continue` | worktree, sem recurso gerado | 32 de 32 (29 em cache). `api` 2842, `app` 2004, `web` 502, i18n 74, `@repo/generators` 40 |
| `pnpm --filter api test:emulator` | cópia sem recurso gerado, mesmo código, `firebase.json` com outras portas | 19 arquivos, 413 testes |
| `pnpm exec vitest run` em `turbo/generators`, com os casos novos | worktree | 45 testes |
| `pnpm check` | worktree, depois dos casos novos | 1548 arquivos, sem erro |

A primeira execução dos gates saiu 1: um teste da `web` ("Sair encerra a sessão...") falhou com a máquina em carga acima de 150. A segunda passou. O diff não toca a `web`.

`pnpm test` do root não foi chamado pelo nome: as duas primeiras linhas cobrem as mesmas tasks. `pnpm crud:check` não foi repetido (o `/review` mediu com o código atual). `pnpm build` não rodou.

Testes criados, todos unitários: nomes `root`, `actions`, `constructor` e `toString` recusados (`answers.test.ts`) e `purchaseRefund` recusado (`usedNames.test.ts`). Nenhum teste de emulador novo.

## Lista "Verificar no `/test`"

| # | Item | Veredito |
|---|---|---|
| 1 | Telas geradas em claro, escuro, celular e três idiomas | confirmado |
| 2 | Exclusão e exportação de conta com recurso gerado | confirmado |
| 3 | Correções 5, 6 e 7 na tela | confirmado |
| 4 | Perguntas do terminal e cancelamento | confirmado |
| 5 | `test:emulator` com JDK 21 | confirmado (413 de 413, na cópia) |
| 6 | `lint typecheck test` sem recurso gerado | confirmado |
| 7 | Tempo do job `generator` no GitHub Actions | não medível aqui |
| 8 | Data `2026-01-01` em fuso de São Paulo | confirmado |

### Item 4

Ctrl+C durante as perguntas: saída 1 e hash da árvore igual antes e depois. Num pseudo-terminal, um recurso `widget` com texto, seleção com duas opções e switch ligado, respondido pelas perguntas, saiu idêntico (`diff -r`) ao gerado pelo arquivo de respostas equivalente. O Ctrl+C foi dado na primeira pergunta de opção.

## Observado no navegador

- `product`: lista vazia, criação, edição, switch persistido após recarregar, exclusão com "Registro excluído." e "Desfazer", registro restaurado.
- `gadget` (texto e data obrigatórios, texto longo obrigatório, segundo texto opcional): asteriscos em "Título", "Observações", "Prazo" e "Peso".
- Em 375 px: página com 375 de largura, sem rolagem horizontal; a coluna "Apelido" com 160 px quebra um texto sem espaços em linhas legíveis.
- Número `0,0004` na lista e no formulário; `1.234.567,891` após editar. O leitor de acessibilidade do navegador de teste anuncia `0.00039999998989515007`, mas o valor do input é `0.0004`.
- Data `01/01/2026` com o fuso `America/Sao_Paulo`.
- en e es: títulos, colunas, placeholders, botões e erros de campo traduzidos.
- Erro de listagem (500 forçado na rota da cópia): mensagem com código e "Tentar de novo". Edição de id inexistente: "The record could not be loaded.".
- Elemento que vence cada tela: o botão primário ("Novo" na lista, "Salvar" no formulário).

## API e conta

Ler, alterar e excluir produto de outra organização: 404 (`PRODUCT_NOT_FOUND` na leitura e na exclusão). Sem token: 401. Admin sem personificação: `COMMON_PANEL_FORBIDDEN`.

Exportação da pessoa A: três produtos (um ativo, um em soft delete, um criado na organização de B) e um `gadget`, `truncated` falso. Exclusão: 200; sobraram o registro de B e o que A criou na organização de B. Como o convite de membros está desligado, esse último foi gravado direto no emulador.

## Design

`/impeccable audit` e `critique` não rodaram, por prazo. Sem nota por dimensão. O `sloplint` estático já tinha rodado no `/review`; o modo renderizado não rodou.

Sugestões P3, sem bloquear:

- Em 375 px o placeholder da busca ("Buscar por título ou apelido ou obse...") é cortado quando o recurso tem vários textos.
- No formulário em 375 px, inputs e botões medem 36 px de altura. São os componentes compartilhados, não o template.

## Fora do escopo, para alguém olhar

Com a API parada e uma sessão aberta, o painel entra em `ERR_TOO_MANY_REDIRECTS` em vez de mostrar erro. Visto em `/pt-br/gadgets` e nos `GET /pt-br` 307 repetidos do log da `app`. Vem do shell do painel, que o diff não altera. Não reproduzi em `main`.

## Lacunas herdadas

| Lacuna | Situação |
|---|---|
| Recurso gerado sem teste de emulador nem E2E | aberta; o fluxo foi percorrido uma vez à mão |
| `pnpm build` com recurso gerado | aberta |
| `sloplint` nos `.tsx` gerados | fechada no `/review` |
| `root`, `actions`, `constructor` recusados | fechada |
| `purchaseRefund` recusado | fechada |
| Nome de 40 caracteres e rótulos com aspas, crase e quebra de linha | aberta |
| Rollback de arquivo novo gravado pela metade | aberta |

Também sem cobertura: admin personificando, modo `simple`, esqueleto de carregamento, navegação por Tab e `prefers-reduced-motion`.

## Ambiente

Subidos e derrubados por esta etapa, a partir de uma cópia em `/tmp/qa-crud-bQrN`: emuladores Auth 19099, Firestore 18080, Storage 19199 (hub 14400, logging 14500, websocket 19150), `api` 3302 e `app` 3300. Todas as portas saíram livres. Nada foi reutilizado. O emulador de outra execução na 8080 não foi usado nem derrubado. O worktree não recebeu arquivo gerado.

Dados: usuários do seed, que morreram com o emulador. Nada em projeto Firebase real.

Os 12 prints foram enviados ao board; cópias em `test/e2e/`, ignoradas pelo git.

Pendência de infra no core: nenhuma. No fork, cada recurso gerado pede um índice do Firestore.
