# Handoff: busca que enxerga a listagem inteira

A listagem de `entity` passa a buscar no servidor, pelo começo de qualquer palavra do nome. O desenho é o do
plano. Os commits estão na branch `feat/server-side-list-search`.

## Blueprint e arquivos

| item do plano | arquivos |
|---|---|
| Contrato (§4) | `packages/sdk/src/types/pagination/pagination.ts`, `src/actions/entity/action.ts`, `__tests__/entityListAction.test.ts` |
| Algoritmo e declaração (§8.1, §8.2) | `apps/api/(shared)/lib/search-terms.mjs`, `searchable-fields.mjs` |
| Repositórios (§8.3, §8.4) | `base.repository.ts`, `entity.repository.ts` |
| Validação e rota (§8.5) | `(shared)/validation/search.schema.ts`, `app/(routes)/entities/route.ts` |
| Índice (§3.4) | `firestore.indexes.json` |
| Backfill e seed (§8.6) | `scripts/backfill-search-terms.mjs`, `searchTermsPatch.mjs`, `seed-emulator.mjs`, `package.json` |
| `Table` (§8.7) | `packages/design-system/components/ui/table.tsx`, `__tests__/tableControlledSearch.test.tsx` |
| App (§8.8) | `useDebouncedValue.ts`, `pagination.ts`, `queryKeys.ts`, `useListEntities.tsx`, `useEntityCrud.tsx`, `EntitiesListClient.tsx` e testes |
| Textos (§7) | `components/ui/table.ts` (`searchResultsMore`), `pages/common/entities.ts` (placeholder) |
| Docs (§11) | `PRE-PRODUCTION.md` §1.8 e §1.13, `CHANGELOG.md`, `FORKING.md`, `ROPA.md`, `GLOSSARY.md`, `review-checklist.md`, `CLAUDE.md` da API e do app, skill `new-crud` |

## Contrato e quem consome

`SearchablePageQuery` e `LIST_SEARCH_MAX_LENGTH` são novos. `EntityActions.list` aceita `search`. `EntityDTO` e
`PageDTO` não mudaram. Consomem: a rota `GET /entities` e a tela `/entities`. As props novas do `Table`
(`search`, `errorContent`) são opcionais, e quem usa `searchFields` segue igual.

Não há `error.code` novo. A busca usa `VALIDATION_FAILED`, `PAGINATION_CURSOR_INVALID` e
`PAGINATION_INDEX_MISSING`, que já existiam.

## Desvios do plano

- `TableRefreshButton` ganhou `motion-reduce:[animation-duration:3s]` no ícone que gira. O `sloplint` reprovava o
  arquivo por isso, e o `LoadErrorState` já usa a mesma classe.
- Os testes de emulador rodaram contra um emulador do Firestore próprio, na porta 8791, porque a 8080 estava
  ocupada por outra sessão. A configuração temporária do Vitest foi apagada.

## Decisões tomadas sem interlocutor

As decisões D1 a D16 do plano foram seguidas. As novas:

| decisão | regra | produto |
|---|---|---|
| Corrigir o `FAIL` antigo do `sloplint` no botão de atualizar | `repo_pattern` | não |
| Subir um emulador próprio em vez de usar o da porta 8080 | `least_impact` | não |
| Placeholder "Buscar por nome" sem reticências, como o plano fixou (a diretriz da Vercel pede `…`) | `spec` | sim |
| Falha no "Carregar mais" dentro da busca troca as linhas pelo erro, como a listagem sem busca já faz | `repo_pattern` | sim |

## Atalhos deliberados

- Quem limpa o campo e volta a digitar em menos de 300 ms pode disparar uma consulta com o termo anterior. As
  linhas ficam esmaecidas até o termo novo responder. Trocar o hook só se o `/test` achar isso visível.
- O backfill pode gravar termo antigo por cima de um registro renomeado durante a execução. O roteiro manda
  repetir o dry-run até dar 0.
- Sem exceção de índice de campo único para `searchTerms` (D16).

## Skills de design

| skill | o que mudou ou por que não rodou |
|---|---|
| `hallmark` | só o `sloplint` estático. Não há tela nem componente novo. Resultado: 0 `FAIL`, 2 `REFLEX` (`:active` e `:disabled` no `table.tsx`), dispensados porque esses estados vêm do `Button` |
| `anti-ui-slop` | lida; o `Table` e o contrato visual foram mantidos |
| `emil-design-eng` | consultada só pelos títulos; não há clicável nem animação nova |
| `break-ui` | análise estática, sem toggle de demonstração: o termo longo no vazio quebra linha, a contagem 1 não gera plural errado, página vazia com mais resultados oferece "Carregar mais" |
| `web-design-guidelines` | nenhuma mudança além do placeholder registrado acima; o termo fora da URL é a D7 |
| `thinkui-anti-slop` | gate respondido abaixo |
| `thinkui`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | não rodaram: sem tela nova |
| skills de movimento | não rodaram: o diff não tem animação nova |
| `ask-sonner`, `pick-ui-library`, `mobile-native` | não rodaram: sem toast, biblioteca, alvo de toque ou gesto novo |

Gate de 6 perguntas:

1. Específica: o placeholder diz o que é pesquisado (nome). O resto é a tabela do design system. Instrumento:
   leitura do diff.
2. Evidência: não houve consulta ao ThinkUI (sem chave).
3. Estados: vazio, carregando, erro e resposta parcial cobertos por `tableControlledSearch` e
   `entitiesListSearch`. Nome longo na tela: a verificar no `/test`.
4. Conteúdo: nenhum texto de exemplo no código de produção. Instrumento: leitura do diff.
5. Hierarquia: a lista continua sendo o elemento principal; a verificar no `/test`.
6. Limites: nada foi renderizado em navegador.

## Validação

| comando | resultado |
|---|---|
| `pnpm check` | 1530 arquivos, sem erro |
| `pnpm turbo run lint typecheck test` | 30 de 30 tarefas |
| testes: `api` | 187 arquivos, 2881 testes |
| testes: `app` | 224 arquivos, 2013 testes |
| testes: `web`, `design-system`, `sdk`, `internationalization` | 502, 317, 43 e 74 testes |
| Vitest de emulador: `entitySearch`, `entityPlanLimit`, `organizationScope` | 3 arquivos, 14 testes |
| `backfill-search-terms` no emulador, um registro | dry-run 1, `--apply` 1 gravado, novo dry-run 0; `--collection=user` recusado |
| `next build` da `api` | compilou e passou o TypeScript com o import `.mjs`; parou na coleta de páginas por falta das variáveis de ambiente |

Não rodaram: os testes de emulador de Storage e os demais arquivos `*.emulator.test.ts`, `pnpm e2e` e o smoke em
navegador. O `seed-emulator.mjs` também não foi executado.

## A verificar no `/test`

Tudo o que o plano lista na §10. Em especial:

- `pnpm seed` grava `searchTerms` e os registros semeados aparecem na busca.
- Foco no campo durante a troca de termo e depois de limpar pelos dois botões.
- "Atualizar" com a busca em erro: o esperado é o erro sumir enquanto a nova consulta roda.
- Personificação com busca ativa: nenhuma linha do escopo anterior na tela. O teste cobre `resetQueries()` no
  hook, não a troca de conta pela interface.
- Claro, escuro, 390 px, 1440 px e os três idiomas, com um nome de 255 caracteres.
- Exportação da conta sem `searchTerms`, e `PUT` com `searchTerms` no corpo (pelo código, o Zod descarta o
  campo).

## Lacunas de teste

- O emulador não cobra índice composto. O índice publicado e o 503 real só se veem num projeto Firebase.
- Não há teste de componente para o "Carregar mais" dentro da busca na tela `/entities`.

## Passos manuais de infra

Detalhe em `docs/PRE-PRODUCTION.md` §1.13.

1. Publicar o índice novo de `entity` no projeto do fork e esperar ficar pronto.
2. Subir a API, depois o app.
3. `pnpm --filter api backfill-search-terms`, conferir o alvo no cabeçalho, repetir com `--apply` e de novo sem
   ele até informar 0.

Variável de ambiente nova: nenhuma. Dependência nova: nenhuma.
