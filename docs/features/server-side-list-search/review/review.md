# Revisão: busca que enxerga a listagem inteira

Escopo: `git diff origin/main...HEAD`, 49 arquivos, lidos inteiros. Nenhum achado bloqueia a entrega.

## Branch

`feat/server-side-list-search`, criada e nomeada pelo board a partir de `main`. Reutilizada. O nome passou no regex de
validação (forma sem projeto, aceita quando o diff toca mais de um app).

## Achados

| severidade | onde | problema | ação |
|---|---|---|---|
| 🟡 | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient.tsx:56` | Trocar o usuário personificado pela barra do topo, em `/entities` e com uma busca na tela, chama `resetQueries()` e mantém a rota. A consulta fica sem linhas e sem linhas provisórias, `isSearchPending` dava falso, e a tabela dizia "Nenhum resultado" antes de a resposta chegar | corrigido |
| 🟢 | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useListEntities.tsx:30` | Se a mesma troca acontece com a busca ainda em voo, as linhas do usuário anterior continuam na tela, esmaecidas, até a resposta nova. O React Query reaproveita as linhas provisórias que já exibia (`queryObserver.ts:490-497` do query-core 5.90.20) e não olha o estado zerado | registrado, ver Decisões |
| 🟢 | `apps/app/__tests__/entitiesListSearch.test.tsx` | `cleanup()` repetido no `beforeEach`; o `vitest.setup.ts` da app já desmonta depois de cada teste | corrigido |
| 🟢 | `docs/feature-analysis-guide.md:212` | O guia de análise ainda mandava usar só `searchFields`, enquanto o checklist de revisão já separava os dois modos | corrigido |
| 🟢 | `apps/api/scripts/backfill-search-terms.mjs:113` | O lote grava sem conferir se o registro mudou desde a leitura. Um registro renomeado nesse intervalo fica com termo antigo; um apagado de vez derruba o lote com erro | mantido: o script e o roteiro mandam repetir até dar 0, e rodar de novo é seguro |

Nenhuma correção mudou contrato, consulta ou gravação.

## Correções aplicadas

- `EntitiesListClient.tsx`: `isSearchPending` também é verdadeiro enquanto `isLoading`. Nesse intervalo a tabela mostra o
  esqueleto e não anuncia resultado.
- `entitiesListSearch.test.tsx`: `cleanup` removido do import e do `beforeEach`. O teste não foi executado nesta etapa.
- `docs/feature-analysis-guide.md`: a linha da lista cita `search` para listagem paginada pelo servidor.

## O que foi conferido no código

**Paginação da busca** (`base.repository.ts:173-225`)

- Página cheia: o cursor é o último item devolvido, e os que sobraram são lidos de novo na página seguinte. Não há item
  pulado nem repetido.
- Teto de 300 leituras: o cursor é o último documento lido. Tudo o que combinava antes dele já foi devolvido.
- Página vazia com `nextCursor` só ocorre depois de 300 leituras. O `Table` mostra "Carregue mais para continuar a
  busca" e mantém o botão.
- Se o total de documentos lidos for exatamente 300, a última página vem vazia e sem cursor. É uma chamada a mais, sem
  erro.

**Normalização.** API, seed e backfill importam as mesmas funções de `search-terms.mjs`, e a consulta usa o mesmo
`toSearchWords`. O corte em 20 caracteres existe nos dois lados; palavra maior é conferida inteira em `matchesSearch`.

**Gravação.** `create`, `createWithinLimit` e `createBulk` passam por `stampNew`. O `update` só refaz os termos quando o
patch traz `name`. Excluir, desfazer e o carimbo de organização não tocam neles.

**Índice.** A entrada em `firestore.indexes.json` tem as duas igualdades, o `CONTAINS` e `createdAt DESC`, na forma da
consulta. O desempate por `__name__ DESC` é implícito, como no índice da listagem.

**React Query.** Cada termo tem a própria chave, então uma resposta atrasada não troca a tela. Sem termo, a chave é a do
prefetch do servidor. Criar, editar, excluir e desfazer invalidam por prefixo e alcançam as buscas. O toggle altera e
desfaz todas as listas em cache.

**Segurança** (`security-audit`, modo de orientação). Nenhum achado.

- O escopo da busca vem de `ctx.organization`, nunca da query. O cursor só fornece uma posição em `createdAt`; a consulta
  continua filtrada pela organização. A diferença entre 200 e 400 para cursor de outra organização já existia em
  `paginate`.
- `searchTerms` sai em `toEntity`, em `toDTO` sem mapper e em `toCreatedDTO`. O `entityMapper` e a exportação da conta
  usam lista fechada de campos. O schema do `PUT` descarta o campo.
- O log de bloqueio da API grava só o caminho (`apps/api/proxy.ts:156`), e o relator de erros corta a query. O log de
  acesso da plataforma pode guardar o termo, como a `ROPA.md` avisa.
- Uma requisição lê no máximo 300 documentos.

**Interface** (`web-design-guidelines`). O diff não traz violação nova. O placeholder sem reticências e o termo fora da
URL são decisões do plano. O `sloplint` deu 0 `FAIL` nos dois arquivos; os 2 `REFLEX` do `table.tsx` são os que o handoff
dispensou.

**Corte de MVP.** O implementado corresponde aos seis itens da spec.

## Raio de impacto

- `Table` com `searchFields`: usuários e auditoria no admin, membros e convites da organização, playground. Sem a prop
  `search`, filtro, anúncios, vazio e paginação seguem o mesmo caminho de antes.
- `TableRefreshButton`: com movimento reduzido, o ícone passa a girar mais devagar em todas as tabelas que têm o botão.
- `BaseRepository`: só `entity` declara campo de busca. Para os demais repositórios, `searchPatch` devolve `{}`, o
  `update` faz a mesma gravação única de antes, e `paginate` mantém assinatura e ordem.
- `@repo/sdk`: tipos aditivos. `PageQuery`, `PageDTO` e `EntityDTO` não mudaram.
- A busca de `entity` deixa de achar pela descrição e pelo meio da palavra. A spec aceita, e o `CHANGELOG.md` avisa.

## Verificar no `/test`

1. Personificação em `/entities` com busca respondida: trocar de usuário no seletor do topo com a rede lenta. Esperado:
   esqueleto, sem "Nenhum resultado" antes da resposta e sem linha do usuário anterior.
2. A mesma troca com a busca em voo (segurar o `GET /entities?search=`). Medir por quanto tempo as linhas do usuário
   anterior ficam esmaecidas na tela.
3. `pnpm seed` grava `searchTerms`, e "acme" encontra o registro semeado. O handoff não executou o seed.
4. Backfill com mais de 100 registros sem termos, um deles excluído. O handoff rodou com um só, então a troca de página do
   script nunca foi exercitada. Esperado: dry-run conta todos, `--apply` grava, novo dry-run dá 0, `updatedAt` igual.
5. 45 resultados: páginas de 20, 20 e 5 pela tela. Mais de 300 registros da palavra mais longa sem a segunda: resposta
   vazia com `nextCursor`, texto de continuar e o botão retomando do ponto certo.
6. Falha no "Carregar mais" dentro da busca: o erro toma o lugar das linhas, e "Tentar de novo" as traz de volta.
7. Erro na busca, com 503 forçado: o campo fica na tela; "Atualizar" e "Tentar de novo" somem com o erro enquanto a nova
   consulta roda. Conferir para onde vai o foco.
8. Foco no campo durante a troca de termo e ao limpar pelos dois botões. Limpar e voltar a digitar em menos de 300 ms.
9. Toggle dentro da busca, limpar e conferir a linha na lista; repetir com a API recusando.
10. `PUT` com `searchTerms` no corpo não muda o gravado. `GET`, `POST` e a exportação da conta não trazem o campo.
11. Leitor de tela: a região de status não anuncia a cada tecla. Medir as mudanças de texto no DOM.
12. Claro, escuro, 390 px, 1440 px e os três idiomas, com nome de 255 caracteres e termo longo no estado vazio.
13. Uma tela com `searchFields` (usuários ou membros): filtro, vazio e contagem iguais aos de `main`.
14. Os demais `*.emulator.test.ts`, que o handoff não rodou.

## Lacunas de teste

| lacuna | veredito |
|---|---|
| O emulador não cobra índice composto (do handoff) | continua aberta; só um projeto Firebase real mostra |
| "Carregar mais" dentro da busca na tela `/entities` (do handoff) | continua aberta |
| `resetQueries()` com busca ativa, na tela: esqueleto, e não "Nenhum resultado" | aberta; cobre a correção desta etapa em `entitiesListSearch` |
| Paginação do `backfill-search-terms.mjs` acima de 100 registros | aberta; hoje só `buildSearchTermsPatch` tem teste |

## Decisões

| decisão | regra |
|---|---|
| Corrigir o "Nenhum resultado" falso com `isLoading`, sem mexer no hook | `least_impact` |
| Não corrigir as linhas provisórias que sobrevivem à troca de usuário com a busca em voo: a janela é a de uma requisição, as linhas já estavam na tela do mesmo admin, e o switch e a exclusão ficam bloqueados | `least_impact` |
| Manter o backfill sem precondição de versão; o roteiro já repete o dry-run | `spec` |
| Alinhar o guia de análise ao checklist | `repo_pattern` |

Nenhuma ficou em aberto.

## Gates

| comando | resultado |
|---|---|
| `pnpm check` | 1530 arquivos, sem erro |
| `pnpm turbo run typecheck` | 15 de 15 tarefas |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |

A suíte não rodou aqui. Os números de teste do handoff são anteriores às correções desta etapa.

## Pendências de infra

1. Publicar o índice novo de `entity` e esperar ficar pronto, antes do deploy.
2. Subir a API antes do app.
3. Rodar `backfill-search-terms` depois do deploy e repetir o dry-run até dar 0.

O roteiro está em `docs/PRE-PRODUCTION.md` §1.13.

## Plano de commits

1. `fix(app): show the search as loading after the subject changes`: `EntitiesListClient.tsx`.
2. `test(app): drop redundant cleanup from the entities search test`: `entitiesListSearch.test.tsx`.
3. `docs: mention caller-controlled search in the analysis guide`: `docs/feature-analysis-guide.md`.
4. `docs(features): review server-side-list-search`: `review/review.md` e `STATE.md`.

Commits realizados:

- `bce55077` fix(app): show the search as loading after the subject changes
- `c1f14303` test(app): drop redundant cleanup from the entities search test
- `3883d11f` docs: mention caller-controlled search in the analysis guide

Esta revisão entra no commit seguinte, `docs(features)`. Todos vão para `origin/feat/server-side-list-search`.
