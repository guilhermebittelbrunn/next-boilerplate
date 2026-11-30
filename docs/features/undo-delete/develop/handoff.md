# Handoff do `/develop`: desfazer exclusão no recurso de referência

Implementação do `analyze/plan.md` sem desvio de decisão. D1 a D7 foram seguidas como estão no plano.
Nenhum arquivo desta feature cruza com os de `organization-event-notifications`, que segue no working tree
sem commit.

## Arquivos tocados por esta feature (lista completa)

| camada | arquivo | estado |
|--------|---------|--------|
| `packages/sdk` | `packages/sdk/src/actions/entity/action.ts` | alterado |
| `apps/api` | `apps/api/(shared)/repositories/base.repository.ts` | alterado |
| `apps/api` | `apps/api/(shared)/repositories/entity.repository.ts` | alterado |
| `apps/api` | `apps/api/app/(routes)/entities/[id]/restore/route.ts` | novo |
| `apps/api` | `apps/api/__tests__/baseRepository.test.ts` | alterado |
| `apps/api` | `apps/api/__tests__/entitiesRouteRestore.test.ts` | novo |
| `apps/api` | `apps/api/__tests__/entitiesRouteImpersonation.test.ts` | alterado |
| `apps/api` | `apps/api/__tests__/organizationScope.emulator.test.ts` | alterado |
| `packages/design-system` | `packages/design-system/hooks/useAlert.ts` | alterado |
| `packages/design-system` | `packages/design-system/__tests__/useAlert.test.tsx` | novo |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx` | alterado |
| `apps/app` | `apps/app/__tests__/useEntityCrud.test.tsx` | alterado |
| `packages/internationalization` | `packages/internationalization/translations/apps/app/pages/common/entities.ts` | alterado |
| artefatos | `docs/features/undo-delete/develop/handoff.md`, `docs/features/undo-delete/STATE.md` | novo / alterado |

`specs/features/undo-delete.md` aparece modificado no `git status`, mas a mudança veio da auditoria do
backlog, não deste `/develop`.

## Blueprint para arquivos

- **10.1 Contrato.** `EntityActions.restore(id)` faz `POST /entities/{id}/restore` sem corpo e devolve
  `{ id }`. Nenhum tipo novo. `AlertOptions` exportado de `hooks/useAlert.ts`.
- **10.4 Repositório base.** `findById` e o novo `findByIdIncludingDeleted` dividem um `private
  readDocument(id)`. O filtro de `deletedAt` continua no documento cru, antes do mapper. `restore(id)` grava
  `{ deletedAt: null, updatedAt: new Date() }` direto no documento e devolve `false` quando o Firestore
  responde NOT_FOUND (`isNotFoundError`); qualquer outro erro sobe.
- **10.4 `EntityRepository`.** `findInOrganizationIncludingDeleted(id, organizationId)` com a mesma recusa
  do `organizationId` vazio de `findInOrganization`.
- **10.4 Rota.** `POST` com `requireOrganizationApi<RouteIdParamsContext>`, sem gate de plano nem de papel.
  Registro fora da organização ou inexistente: 404 `ENTITY_NOT_FOUND`. Ativo: 200 sem escrita. `restore`
  devolvendo `false`: 404.
- **10.5 Design system.** `successAlert`/`infoAlert`/`warningAlert`/`errorAlert` aceitam `options?`. Sem
  opções, a chamada ao Sonner é a mesma de antes (`toast[type](message)`). Com ação e sem `duration`, a
  duração é 8000 ms. O comentário cita o padrão de 4 s do Sonner porque ele foi conferido na versão
  instalada: `TOAST_LIFETIME = 4000` em `sonner@2.0.7/dist/index.mjs` (`grep`).
- **10.6 Front.** `restoreEntityMutation` nas opções do `useMutation` (invalida `list`, `detail(id)` e
  `summary`, depois `successAlert(messages.restored)`; erro vai para `errorAlert`). O `onSuccess` do delete
  passa `{ action: { label: messages.undo, onClick: () => restoreEntityMutation.mutate(id) } }`. O hook
  devolve `restoreEntityMutation`. `EntitiesListClient.tsx` não mudou.
- **i18n.** `messages.restored` e `messages.undo` em pt-br, en e es, com os textos da tabela da seção 6 do
  plano.

## Contrato e raio de impacto

- `EntityActions.restore` é adição. Único consumidor: `useEntityCrud`.
- `useAlert` mudou de assinatura só por parâmetro opcional. Os chamadores existentes não foram tocados, e
  as suítes de `app` e `design-system` passaram sem ajuste.
- `BaseRepository.findById` foi reescrito sobre `readDocument`/`toDTO`. Atinge os 16 repositórios que
  estendem a base; a rede são os testes de `findById` já existentes em `baseRepository.test.ts` e a suíte
  inteira da `api` (resultado abaixo).

## Códigos de erro

Nenhum novo. A rota reaproveita `ENTITY_NOT_FOUND`, já presente em `apiErrors` nos três idiomas. A
personificação devolve o `AUTH_REQUEST_IMPERSONATION_READ_ONLY` do guard.

## Desvios

- **Fixture do `db` fake em `baseRepository.test.ts`.** O `update()` do fake rejeitava documento ausente com
  um `Error` sem `code`, e o Firestore real rejeita com `code: 5`. Ajustei o fake para anexar `code: 5`
  (constante `GRPC_NOT_FOUND`), senão o caso "devolve `false` quando o documento sumiu" não teria como ser
  provado no unitário. Nenhum teste existente dependia da mensagem nem do formato do erro (`grep` por
  `No document to update` e `rejects` no arquivo). A semântica real foi conferida também no emulador.
- Nenhum outro. Nenhuma decisão do plano foi considerada errada.

## Decisões em aberto

Nenhuma nova. D2 (sem prazo no servidor) e D7 (manter o diálogo de confirmação) continuam como o plano
registrou, e D7 depende da medição de teclado do `/test`.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/design-system --filter=@repo/sdk --filter=@repo/internationalization` | 5/5 tasks ok |
| testes | `pnpm turbo run typecheck test` com os mesmos filtros | 17/17 tasks ok. `api` 165 arquivos / 2528 testes, `app` 178 / 1645, `design-system` 16 / 252, `sdk` 6 / 35, `internationalization` 7 / 67 (inclui paridade) |
| emulador | `pnpm --filter api test:emulator` com `JAVA_HOME` no Zulu 21 | 15 arquivos / 345 testes ok, inclusive os dois casos novos de `organizationScope.emulator.test.ts` |
| lint | `pnpm check` | 1316 arquivos, nenhum ajuste pendente |

O que os testes provam, por instrumento:

- `restore` grava `deletedAt: null` como campo presente e o registro volta a `listByOrganization` e a
  `summaryByOrganization` (`total` 1 para 2, `enabled` 2, `byType.franchise` 1) contra o Firestore do
  emulador. `restore` de id inexistente devolve `false` no emulador.
- Rota: 200 com `restore` chamado para excluído; 200 sem escrita para ativo; 404 `ENTITY_NOT_FOUND` sem
  escrita para fora da organização; 404 quando `restore` devolve `false` (`entitiesRouteRestore.test.ts`).
- Personificação: 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` e zero escritas
  (`entitiesRouteImpersonation.test.ts`).
- Hook: o aviso de exclusão recebe `{ action: { label: "undo" } }`; `onClick` chama
  `apiClient.entity.restore("1")`; o sucesso invalida as três chaves e mostra `restored`; o erro chama
  `errorAlert` (`useEntityCrud.test.tsx`).
- `useAlert`: sem opções, `toast.success` recebe só a mensagem; com ação, `duration: 8000`; `duration`
  explícita vence; sem ação, `duration` fica `undefined` (`useAlert.test.tsx`).

Não subi app nem browser. A mudança de UI é só o conteúdo do toast, e os testes acima cobrem a chamada.

## Gate de 6 perguntas (`docs/DESIGN.md` §5), sobre o aviso com "Desfazer"

1. **Específico.** Não há tela nova. O aviso usa o Sonner já tematizado do design system; o que é do
   produto é o texto da mensagem e do botão. Instrumento: leitura de `components/ui/sonner.tsx`.
2. **Evidência.** Passo pulado: nenhuma referência ThinkUI/Uizze foi consultada. O padrão de "desfazer no
   toast" vem da spec.
3. **Estados.** Sucesso e erro da restauração cobertos por teste de hook. A aparência do aviso com botão
   não foi renderizada: a verificar no `/test`.
4. **Conteúdo.** Nenhum texto de exemplo no markup; os rótulos vêm do dicionário nos três idiomas.
5. **Hierarquia.** O botão de ação do Sonner deve vencer dentro do aviso. Não medido: a verificar no
   `/test`.
6. **Limites.** Não renderizei o aviso em light, dark, 390 px nem nos três idiomas, e não medi a duração
   real nem o foco por teclado.

## A verificar no `/test`

- Duração real do aviso com ação: cronometrar do aparecimento ao sumiço (alvo 8 s) e confirmar a pausa com
  o mouse sobre ele.
- Teclado: alcançar "Desfazer" com Tab ou Alt+T e acionar com Enter dentro dos 8 s; registrar se o foco no
  aviso pausa o tempo (critério WCAG 2.2.1 da spec; isso decide D7).
- Estilo do botão de ação: o `Toaster` não define `classNames.actionButton`, então o botão usa o estilo
  padrão do Sonner sobre `--normal-bg`/`--normal-text`. Medir contraste em light e dark e conferir que o
  aviso não estoura a largura em 390 px nos três idiomas.
- Restaurar depois de navegar para o dashboard com o aviso aberto: o contador tem de atualizar. O teste de
  hook prova a invalidação, não o comportamento com o componente da lista desmontado.
- Erro com documento apagado no emulador: aviso "Entidade não encontrada." no idioma da página.
- `POST /entities/{id}/restore` forçado com sessão de personificação (403) e com id de outra organização
  (404), por `curl` com cookie de sessão.

## Lacunas de teste conhecidas

- Nenhum teste de componente renderiza o `Toaster` real com ação. Fica para a passada de browser do `/test`.
- O caso "restaurar com a lista desmontada" não tem teste automatizado.
