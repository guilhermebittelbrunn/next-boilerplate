# Revisão: aviso de alterações não salvas

Revisão feita dentro de um `/cycle` autônomo, por leitura de código e gates estáticos. Ninguém subiu app nem
rodou a suíte nesta etapa. O escopo são os arquivos listados no `develop/handoff.md`; em
`NotificationItem.tsx`, só os três hunks desta feature. `organization-event-notifications`, `undo-delete` e a
auditoria em `specs/` ficaram fora.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-sequential-specs`. O regex do padrão reprova esse nome
  (`INVALIDA`): o prefixo `guilhermebittelbrunn` não é projeto e falta o `type`.
- O mandato do `/cycle` proíbe criar ou trocar branch, então nada foi renomeado.
- Proposta: `app/feat/unsaved-changes-guard`, criada a partir da branch atual. O regex aprova (`OK`). O
  `project` é `app` porque o código está em `apps/app`; o i18n acompanha a feature.
- A branch atual carrega trabalho de outras features sem commit. Quem commitar decide se esta feature sai numa
  branch própria ou junto da branch do ciclo.

## Achados

| severidade | arquivo:linha | problema | ação |
|------------|---------------|----------|------|
| 🟡 | `apps/app/__tests__/unsavedChangesGuard.test.tsx:84`, `apps/app/__tests__/entityFormUnsavedGuard.test.tsx:99` | `afterEach(cleanup)` repetido. O `apps/app/vitest.setup.ts:6` já faz isso para todo arquivo (checklist §6). | Corrigido: removidos a chamada e os imports `cleanup`/`afterEach`. |
| 🟡 | `apps/app/shared/components/ui/LanguageSwitcher.tsx:56` | Trocar de idioma com formulário alterado navega por `router.push` sem passar pelo guard. O segmento `[locale]` muda, a árvore abaixo dele remonta e a edição some sem aviso. | Sem mudança. O plano tirou a troca de idioma do corte (D4, tabela 5.1). Registrado em "Decisões". |
| 🟢 | `apps/app/shared/providers/UnsavedChangesProvider.tsx:144` | Com formulário alterado, clicar no link da própria página abre o diálogo (questão aberta do handoff). | Decidido: manter. Ver "Decisões". |
| 🟢 | `apps/app/shared/components/notifications/NotificationItem.tsx:100` | O `onClick={followLink}` roda antes do `onNavigate`, então a notificação fica lida mesmo quando a pessoa escolhe ficar. | Aceito pelo plano (pergunta 5): marcar como lida não perde dado. |

Nenhum achado 🔴.

### ✅ Conferido por leitura

- `beforeunload` (`useUnsavedChangesGuard.ts:18-30`): o listener só entra com `isDirty` verdadeiro e o cleanup do
  efeito o remove em toda mudança de `isDirty` e na desmontagem. Não vaza. Com dois formulários montados, cada
  um registra o seu, o que é inofensivo.
- Registro no provider: `register(id, false)` no cleanup libera o bloqueio ao desmontar. `register` devolve o
  mesmo `Set` quando o estado não muda, então não há render a mais.
- Re-render do layout: o provider recebe o layout como `children`. Uma mudança de `dirtyIds` re-renderiza o
  provider, mas o elemento `children` é o mesmo, e o React só re-renderiza quem consome o contexto: os itens do
  `Sidebar`, o `ProfileDropdown`, cada `NotificationItem` e os formulários ligados. Isso acontece na transição
  limpo/alterado, não a cada tecla, porque o `value` só muda quando o tamanho do conjunto muda.
- Redirecionamento pós-salvar: `create/page.tsx:66` e `EditEntityClient.tsx:87` chamam `router.push` direto,
  sem passar pelo guard, e navegação client-side não dispara `beforeunload`. O formulário continua alterado até
  desmontar, mas nada intercepta esse caminho. O mesmo vale para preferências (`AccountPreferencesForm.tsx`,
  `router.push` no `onSuccess`).
- Perfil depois de salvar: `updateProfileMutation` espera o `invalidateQueries` de `account.me` antes do toast
  (`useAccountMutations.tsx`), e o `useEffect` faz `form.reset` quando `account` muda. Entre o sucesso e o
  refetch, o formulário ainda conta como alterado. A medição fica para o `/test` (item 3).
- Diálogo (`DESIGN.md`, checklist §5.1): é o `AlertDialog` do design system, que já traz token, sombra e
  movimento; a confirmação usa `variant="destructive"`; o cancelar é `AlertDialogCancel` (outline) e o Radix
  põe o foco inicial nele. Os quatro textos vêm do dicionário.
- Foco ao fechar: `handleCloseAutoFocus` devolve o foco à origem só se ela ainda estiver no documento
  (`isConnected`), o que cobre o item do `DropdownMenu`, que some ao fechar.
- `Link onNavigate`: só roda em navegação local sem modificador (premissa do handoff conferida contra
  `link.js` do Next 16.4.6). URL externa e Ctrl/Cmd+clique passam direto.
- i18n: `unsavedChanges.ts` tem as mesmas quatro chaves em pt-br, en e es; `shared/index.ts` só ganhou as três
  linhas desta feature.
- Testes novos: imports explícitos de `vitest`, mock na borda (`next/navigation`, `@/env`), sem
  `toBeInTheDocument`.

## Correções aplicadas

- `apps/app/__tests__/unsavedChangesGuard.test.tsx`: removidos `afterEach(cleanup)` e os imports que ficaram
  sem uso; o Biome juntou o import do Testing Library numa linha.
- `apps/app/__tests__/entityFormUnsavedGuard.test.tsx`: a mesma remoção.

Nenhuma correção mexe em código de produção.

## Raio de impacto

Nenhum contrato do SDK, da API ou do design system mudou. O contrato novo é interno do `apps/app`:

- `useGuardedLinkNavigate` é consumido por `Sidebar.tsx` (item folha e subitem), `ProfileDropdown.tsx` e
  `NotificationItem.tsx`. Sem provider acima (onboarding, testes isolados), a fábrica devolve `undefined` e o
  `Link` se comporta como antes.
- `useUnsavedChangesGuard` é usado nos quatro formulários do corte. Sem provider, `confirmNavigation` navega
  direto e o `beforeunload` continua.
- `UnsavedChangesProvider` está nos layouts `(common)` e `(admin)/admin`, abaixo do `SidebarProvider`.

## Decisões

1. **Link da própria página com formulário alterado.** Adotado: manter o comportamento atual, em que o diálogo
   abre. É a opção de menor raio, porque não muda código. Também é a mais segura: "a mesma página" nem sempre
   preserva o formulário. Em `/account?tab=preferences`, "Minha conta" aponta para `/account` sem `tab`, o
   `AccountTabs` volta para a aba padrão e o formulário de preferências desmonta. Nesse caso o aviso evita
   perda real. Quando a URL é idêntica, o custo é um clique em "Continuar editando".
   Alternativa descartada: comparar o `href` com `pathname` + `search` em `useGuardedLinkNavigate` e liberar
   quando batem. Exigiria normalizar o prefixo de locale e a query, e erraria no caso das abas da conta.
2. **Troca de idioma sem aviso.** Mantida fora, como no plano (D4). Ligar o guard no `LanguageSwitcher.tsx:56`
   custa poucas linhas (ler o contexto e chamar `requestNavigation`), mas o componente também aparece fora do
   painel, e a troca de idioma tem semântica própria. Fica como pergunta para o relatório do ciclo: vale cobrir
   no corte ou abrir achado no backlog?

## Verificar no `/test`

Nada abaixo foi medido no navegador. A ordem segue o risco.

1. **`Link` real do Next intercepta.** É o que sustenta a feature; os testes chamam o handler direto. Repro:
   editar uma `entity`, mudar o nome, clicar em outro item do menu lateral. Esperado: diálogo, URL igual.
   "Sair sem salvar" navega; "Continuar editando" mantém o texto digitado.
2. **Aviso falso ao abrir.** Com storage ligado, abrir criar/editar `entity` e o perfil sem tocar em nada e
   clicar no menu. Esperado: navega sem diálogo. O `HookFormImageUpload` não foi montado em nenhum teste.
3. **Perfil depois de salvar.** Alterar o nome, salvar, esperar o toast, clicar no menu. Esperado: sem diálogo.
   Salvar com erro da API: o diálogo continua aparecendo.
4. **Preferências.** Salvar no mesmo idioma volta a `?tab=preferences`; o formulário fica limpo e o menu navega
   sem diálogo. Salvar trocando o idioma não abre diálogo.
5. **Troca de idioma com formulário alterado** (decisão 2). Registrar o que acontece: esperado pela leitura é
   navegar sem aviso e perder a edição.
6. **Aviso nativo.** F5 e clique no breadcrumb com alteração mostram o aviso do navegador; sem alteração, nada.
7. **Mobile.** Menu lateral em `Sheet` (390 px), com alteração, tocar num item. O `Sidebar.tsx` não fecha o
   `Sheet` no clique, então os dois diálogos ficam abertos juntos. Conferir se o `AlertDialog` fica por cima,
   recebe foco e é operável, e o que acontece com o `Sheet` depois de cada botão.
8. **Notificação.** Com alteração, abrir o sino e clicar num link: diálogo. Registrar se o popover do sino fecha
   e se a notificação fica lida ao escolher ficar.
9. **Link da própria página** (decisão 1). Em `/account?tab=preferences` alterado, "Minha conta" abre o diálogo;
   em criar `entity` alterado, um link para a mesma URL também abre.
10. **Ctrl/Cmd+clique** num item do menu com alteração: abre aba nova sem diálogo.
11. **Admin.** `/admin/account`, perfil alterado, clicar no menu do admin: diálogo.
12. **Copy e tema.** Três idiomas, light, dark e 390 px; botão de sair em `destructive`, foco inicial em
    "Continuar editando".

## Lacunas de teste

- Formulários de conta sem teste com provider (handoff): **continua aberta**. A ligação é uma linha cada e o
  hook está coberto; o `/test` mede pelos itens 3 e 4.
- `Sidebar`, `ProfileDropdown` e `NotificationItem` sem teste que dispare o `onNavigate` pelo `Link` (handoff):
  **continua aberta**. No jsdom, o `Link` não navega sem `AppRouterContext`; o item 1 acima cobre no navegador.
- Nenhum E2E novo (handoff): **continua aberta**, fora do corte do plano.
- A revisão não abriu lacuna nova.

## Gates

| gate | comando | resultado |
|------|---------|-----------|
| lint/format | `pnpm check` | 1321 arquivos, sem correção pendente (depois do `biome check --write` nos dois testes) |
| typecheck | `pnpm --filter app typecheck` | sem erro |
| paridade de i18n | não rodado de novo | as correções não tocaram i18n; o handoff mediu 7 arquivos e 67 testes passando |

A suíte do `apps/app` não foi rodada aqui. As correções só removeram cleanup duplicado, e o `/test` roda a
suíte.

## Plano de commits

Branch proposta: `app/feat/unsaved-changes-guard`. Título de PR sugerido:
`feat(app): warn before leaving a form with unsaved changes`.

`NotificationItem.tsx` também tem hunks de `organization-event-notifications`. O commit 3 só pode entrar
depois do commit daquela feature, ou com `git add -p` levando apenas os três hunks desta.

1. `feat(app): add unsaved changes guard provider and hook`
   - `apps/app/shared/providers/UnsavedChangesProvider.tsx`
   - `apps/app/shared/hooks/useUnsavedChangesGuard.ts`
   - `apps/app/__tests__/unsavedChangesGuard.test.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx`
2. `feat(app): guard sidebar and profile menu links against unsaved changes`
   - `apps/app/shared/components/ui/Sidebar.tsx`
   - `apps/app/shared/components/ui/ProfileDropdown.tsx`
3. `feat(app): guard notification links against unsaved changes`
   - `apps/app/shared/components/notifications/NotificationItem.tsx` (só os três hunks desta feature)
4. `feat(app): warn before leaving entity and account forms with unsaved changes`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx`
   - `apps/app/__tests__/entityFormUnsavedGuard.test.tsx`
5. `feat(internationalization): add unsaved changes dialog copy`
   - `packages/internationalization/translations/apps/app/shared/unsavedChanges.ts`
   - `packages/internationalization/translations/apps/app/shared/index.ts`
6. `docs(specs): close unsaved-changes-guard` (placeholder; os arquivos saem do `/spec --close`)
7. `docs(features): unsaved-changes-guard`
   - `docs/features/unsaved-changes-guard/` (varrido: sem senha, token nem e-mail real)

O commit 1 deixa o build quebrado sem o 5, porque o provider lê `dictionary.apps.app.shared.unsavedChanges`. A
ordem segue a regra do repo (`apps` antes de `internationalization`); se o histórico precisar compilar commit a
commit, o 5 sobe para antes do 1.

### Commits realizados

(preenchido pelo orquestrador)
