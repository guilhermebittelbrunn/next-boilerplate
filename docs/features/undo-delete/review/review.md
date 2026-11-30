# Revisão: desfazer exclusão no recurso de referência

Escopo: os arquivos da tabela do `develop/handoff.md`. O working tree também traz
`organization-event-notifications` (já revisada e fechada) e a auditoria em `specs/`; nada disso foi revisado
aqui nem entra no plano de commits abaixo. Conferi hunk a hunk os três testes alterados que esta feature
divide com o working tree (`organizationScope.emulator.test.ts`, `entitiesRouteImpersonation.test.ts`,
`useEntityCrud.test.tsx`): todas as mudanças são desta feature.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-sequential-specs`. O regex de validação responde
  `BRANCH INVALIDA`: o prefixo `guilhermebittelbrunn/` não é projeto e `claude-cycle-sequential-specs` não é
  um `type`.
- Por instrução da rodada do `/cycle`, nenhuma branch foi criada nem trocada.
- Nome proposto: `feat/undo-delete`, a partir da branch atual. A feature toca `sdk`, `api`, `design-system`,
  `app` e `internationalization`, então o projeto fica omitido. O regex responde `OK`.
- A decisão de onde commitar fica com o `/review` (ver "Decisões em aberto").

## Achados

| sev | arquivo:linha | problema | ação |
|-----|---------------|----------|------|
| 🟡 | `apps/api/(shared)/repositories/base.repository.ts:248` | `restore(id)` não validava o id com `isUsableDocumentId`, ao contrário de `findById`/`findByIdIncludingDeleted`. Um id com `/` ou reservado chegava ao Firestore e estourava com erro diferente de NOT_FOUND (500). A rota não é afetada hoje porque lê antes de escrever, mas o método é público em todos os repositórios. | Corrigido: devolve `false` antes de tocar o Firestore. |
| 🟡 | `apps/api/(shared)/repositories/base.repository.ts:248` | `restore` ficou público na base e passa a existir nos 15 repositórios que herdam dela (`user`, `organization-member`, `subscription`…). Nenhum outro chama, mas desfazer a exclusão de um membro removido, por exemplo, contornaria o convite. O `purge` da mesma classe é `protected` justamente para que cada repositório decida quem pode. | Decidido na rodada 2: fica público, como o `delete`. |
| 🟢 | `develop/handoff.md` | O handoff fala em 16 repositórios que estendem a base; `grep -rln "extends BaseRepository"` em `(shared)/repositories` conta 15. | Registrado. |
| ✅ | `apps/api/app/(routes)/entities/[id]/restore/route.ts` | Guard `requireOrganizationApi<RouteIdParamsContext>` igual ao `DELETE`; escopo pelo predicado `findInOrganizationIncludingDeleted(id, ctx.organization.organizationId)`; id inexistente, de outra organização e apagado de vez respondem o mesmo 404 `ENTITY_NOT_FOUND`, sem revelar existência; ativo responde 200 sem escrita; resposta `{ data: { id } }`. | OK |
| ✅ | `apps/api/app/(guards)/common-panel.ts` | Personificação: `POST` é escrita, e `assertReadOnlyWhileImpersonating` recusa antes do handler. O teste novo de `entitiesRouteImpersonation.test.ts` cobre 403 e zero escritas. | OK |
| ✅ | `apps/api/(shared)/repositories/entity.repository.ts:62` | `findInOrganizationIncludingDeleted` recusa `organizationId` vazio, como `findInOrganization`, então registro sem carimbo de organização continua fora do alcance. | OK |
| ✅ | `apps/api/(shared)/repositories/base.repository.ts:164` | `findById` reescrito sobre `readDocument` + `toDTO` tem o mesmo comportamento do anterior: id inválido, inexistente e `deletedAt != null` dão `null`; com e sem mapper o resultado é igual. Nenhum repositório sobrescreve `findById`, `restore` ou `readDocument`. | OK |
| ✅ | rota sem gate de plano (D4) | Diverge do `POST` de criação, que tem `entityPlanRequirement`, e acompanha `PUT`/`DELETE`. O gate é de recurso, sem cota de quantidade, então restaurar não ultrapassa limite. Bate com o corte da spec ("mesma regra de acesso da exclusão"). | OK |
| ✅ | `packages/sdk/src/actions/entity/action.ts:74` | `restore(id)` segue o formato das outras ações, erro propaga cru. | OK |
| ✅ | `packages/design-system/hooks/useAlert.ts` | Sem `options`, a chamada ao Sonner é idêntica à anterior; o tipo `AlertOptions` é genérico; o comentário explica a restrição externa (WCAG 2.2.1, padrão de 4 s do Sonner). | OK |
| ✅ | `useEntityCrud.tsx:186` | `restoreEntityMutation` invalida lista, detalhe e resumo e trata erro com `errorAlert(formatClientError(error))`. Os callbacks estão nas opções do `useMutation`, que o TanStack Query v5 executa mesmo com o componente desmontado. | OK (comportamento real vai para o `/test`) |
| ✅ | i18n | `messages.restored` e `messages.undo` nos três idiomas; nenhum `error.code` novo. | OK |
| ✅ | corte da spec | Os quatro itens do corte de MVP de `specs/features/undo-delete.md` estão implementados; nada do "Fora do corte" entrou. | OK |
| ✅ | segredo em `docs/features/undo-delete/` | `grep` por senha, token, e-mail e segredo não encontrou nada. | OK |

## Correções aplicadas

- `apps/api/(shared)/repositories/base.repository.ts`: `restore(id)` devolve `false` sem tocar o Firestore
  quando `isUsableDocumentId(id)` é falso. O JSDoc passou a dizer "Answers `false` when the id cannot name a
  document or the document no longer exists." A rota não muda de comportamento, porque já respondia 404 na
  leitura para esses ids.

## Raio de impacto

- `BaseRepository`: 15 repositórios herdam `findById` reescrito e ganham `findByIdIncludingDeleted` e
  `restore`. Só `EntityRepository` e a rota de restauração chamam os métodos novos.
- `EntityActions.restore`: adição; único consumidor é `useEntityCrud`.
- `useAlert`: parâmetro opcional novo nas quatro funções; chamadores existentes intactos.

## Verificar no `/test`

1. **Duração e teclado do aviso com ação** (sustenta o critério WCAG e a D7). Excluir uma entidade na lista,
   cronometrar o aviso (alvo 8 s), passar o mouse e confirmar a pausa, alcançar "Desfazer" com Tab ou
   Alt+T e acionar com Enter dentro do prazo.
2. **Restaurar com a lista desmontada.** Excluir, navegar para o dashboard com o aviso aberto e clicar em
   "Desfazer": o aviso "Entidade restaurada." aparece e o contador do dashboard sobe. A leitura do código
   indica que funciona (callbacks nas opções do `useMutation`), mas nenhum teste cobre esse caminho.
3. **Contraste e largura do botão de ação.** O `Toaster` não define `classNames.actionButton`; medir em
   light e dark e em 390 px nos três idiomas.
4. **Rota forçada por `curl` com cookie de sessão:** `POST /entities/<id-de-outra-org>/restore` responde 404
   `ENTITY_NOT_FOUND`; com sessão de personificação responde 403
   `AUTH_REQUEST_IMPERSONATION_READ_ONLY`; `POST /entities/<id-ativo>/restore` responde 200 e não muda o
   `updatedAt`.
5. **Documento apagado de vez no emulador** e clique em "Desfazer": aviso "Entidade não encontrada." no
   idioma da página.
6. **Foco do botão "Desfazer" depois da correção da rodada 2.** Tema claro e depois escuro: excluir uma
   entidade, Alt+T, Tab até o botão. Ler o `box-shadow` computado (tem de ser o anel de 3 px em `--ring`, não
   o `rgba(0,0,0,0.392) 0 0 0 2px` do Sonner) e medir o contraste do anel contra o fundo do aviso. A conta
   feita na leitura dos tokens dá cerca de 6,5:1 no claro e 6,9:1 no escuro; abaixo de 3:1 reprova. Conferir
   também que o clique do mouse não deixa anel e que o botão encolhe ao pressionar.

## Lacunas de teste

- Toaster real renderizando o botão de ação: continua aberta, fica para a passada de browser.
- Restaurar com a lista desmontada: continua aberta, sem teste automatizado (item 2 acima).
- Nova: `restore` com id inválido (`a/b`, `__reserved__`) devolve `false` sem chamar `collection`. A
  correção desta revisão não tem caso em `baseRepository.test.ts`; o `/test` deve acrescentar, no mesmo
  formato do `it.each` de `findByIdIncludingDeleted`.

## Decisões em aberto

1. **Onde commitar.** A branch atual tem nome inválido e mistura outra feature. Recomendação: criar
   `feat/undo-delete` a partir da atual antes do primeiro commit desta feature, ou, se a rodada vai virar
   uma PR única do ciclo, criar uma branch válida para o ciclo inteiro e manter os commits separados por
   feature.
2. **`restore` público na base.** Decidido pelo orquestrador na rodada 2: `restore` continua público, simétrico
   ao `delete` lógico, que também é público. Nada muda no código.

## Gates

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/design-system --filter=@repo/sdk --filter=@repo/internationalization` | 5/5 ok antes da correção; `api` refeito depois dela, 1/1 ok |
| lint | `pnpm check` | 1316 arquivos, nenhum ajuste, antes e depois da correção |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes ok |

Suíte de testes não executada nesta etapa.

## Rodada 2

**Defeito (🟡).** O botão "Desfazer" do aviso não tinha foco visível. O `analista-qa` pegou na rodada 1 do
`/test`: no tema escuro, depois de Alt+T e três Tab, o botão ficava com `outline: none` e
`box-shadow: rgba(0,0,0,0.392) 0 0 0 2px`, o padrão do Sonner. Invisível no escuro e perto de 2,8:1 no claro,
abaixo dos 3:1 da WCAG 1.4.11. A revisão da rodada 1 deixou o estilo do botão para o `/test` medir, mas não
leu o CSS do Sonner, que já mostrava o problema.

**Causa.** `packages/design-system/components/ui/sonner.tsx` não definia `toastOptions.classNames.actionButton`.

**Correção, no `Toaster`.** `actionButton` recebe
`pressable transition-[transform,box-shadow]! duration-(--duration-press)! ease-(--ease-out)! focus-visible:ring-[3px]! focus-visible:ring-ring`.

- O Sonner injeta o próprio CSS com `__insertCSS`, num `<style>` sem `@layer`
  (`sonner@2.0.7/dist/index.mjs:2-9`). Os utilitários do Tailwind 4 ficam em `@layer utilities`, e uma regra
  normal fora de camada vence qualquer regra normal em camada, seja qual for a especificidade. Por isso a
  sugestão do QA sem `!` seria código morto: o `box-shadow` de
  `[data-sonner-toast][data-styled=true] [data-button]:focus-visible` continuaria valendo. Com `!`, a
  declaração vira `!important` dentro de camada, e importante em camada vence normal fora de camada.
  Compilei as classes com o `tailwindcss@4.1.16` do repo para confirmar que `ring-[3px]!` gera `box-shadow`
  e `--tw-ring-shadow` com `!important`.
- `focus-visible:ring-ring` fica sem `!` porque só define `--tw-ring-color`, que o Sonner não toca.
- O mesmo vale para `transition`: o atalho do Sonner (`opacity .4s, box-shadow .2s`) passaria por cima do
  `pressable`. As três classes com `!` repõem a transição curta do `pressable` (140 ms, `--ease-out`). O
  `pressable` sem `!` continua na lista para o `scale(0.97)` no `:active` e para casar com a regra de
  `prefers-reduced-motion` em `globals.css`, que mira `.pressable:active`.
- **Desvio do `docs/DESIGN.md`.** O padrão de foco é `ring-ring/40`. Calculei o contraste do anel contra o
  fundo do aviso (`--popover`) a partir dos tokens de `globals.css`: com 40% de opacidade dá 1,9:1 no claro e
  2,2:1 no escuro, reprovado; com `--ring` cheio dá 6,5:1 e 6,9:1. O botão usa o anel cheio, e o motivo está
  num comentário no `Toaster`.
- Achado fora de escopo, para o backlog: o mesmo `ring-ring/40` do `button.tsx` deve ficar abaixo de 3:1
  contra `--background` pela mesma conta. Não mexi, porque atinge todos os botões do design system.

**Gates da rodada 2.** `pnpm turbo run typecheck --filter=@repo/design-system --filter=app`: 2/2 ok.
`pnpm check`: 1316 arquivos, nenhum ajuste (o arquivo fica fora do Biome, em `components/ui`).

## Plano de commits

Ordem `sdk` → `api` → `design-system` → `app` → `internationalization`, depois o fechamento da spec e os
artefatos.

1. `feat(sdk): add entity restore action`
   - `packages/sdk/src/actions/entity/action.ts`
2. `feat(api): add soft-delete restore to the base repository`
   - `apps/api/(shared)/repositories/base.repository.ts`
   - `apps/api/__tests__/baseRepository.test.ts`
3. `feat(api): add entity restore route`
   - `apps/api/(shared)/repositories/entity.repository.ts`
   - `apps/api/app/(routes)/entities/[id]/restore/route.ts`
   - `apps/api/__tests__/entitiesRouteRestore.test.ts`
   - `apps/api/__tests__/entitiesRouteImpersonation.test.ts`
   - `apps/api/__tests__/organizationScope.emulator.test.ts`
4. `feat(design-system): accept an action in alert toasts`
   - `packages/design-system/hooks/useAlert.ts`
   - `packages/design-system/__tests__/useAlert.test.tsx`
   - `packages/design-system/components/ui/sonner.tsx`
5. `feat(app): offer undo on the entity delete toast`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx`
   - `apps/app/__tests__/useEntityCrud.test.tsx`
6. `feat(internationalization): add entity restore and undo copy`
   - `packages/internationalization/translations/apps/app/pages/common/entities.ts`
7. `docs(specs): close undo-delete` (placeholder, montado pelo `/spec --close`)
   - `specs/features/undo-delete.md` → `docs/features/undo-delete/spec.md`, mais `specs/BACKLOG.md` e
     `specs/reference/AUDIT.md` só no trecho desta spec
8. `docs(features): undo-delete`
   - `docs/features/undo-delete/` (`analyze/plan.md`, `develop/handoff.md`, `review/review.md`, `STATE.md`
     e o que o `/test` acrescentar)

Fora do plano: todos os arquivos de `organization-event-notifications`, `docs/FORKING.md`,
`docs/features/checkout-trial-promotion-codes/spec.md` e o restante da auditoria em `specs/`.

Commits realizados: (preenchido pelo `/review`)
