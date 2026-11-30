# Handoff do `/develop`: aviso de alterações não salvas

Implementação do `analyze/plan.md` sem desvio de decisão: D1 a D7 seguidas como estão. Escopo em `apps/app` e
`packages/internationalization`; SDK, API, `apps/web` e design system não mudaram.

O working tree também traz `organization-event-notifications` e `undo-delete` sem commit. Esta feature
cruza com elas em um arquivo só, `NotificationItem.tsx` (hunks listados abaixo). `useEntityCrud.tsx` não foi
tocado aqui.

## Conferência da premissa do plano (`Link onNavigate`)

Conferido no Next instalado (`next@16.4.6`, em
`node_modules/.pnpm/next@16.4.6_…/node_modules/next/dist/client/app-dir/link.js`):

- `onNavigate` existe no tipo (`link.d.ts:170`) e é desestruturado das props (`link.js:98`).
- No `onClick` do `Link`, o `onClick` do usuário roda primeiro (`link.js:297`), e `linkClicked` só é chamado se
  `e.defaultPrevented` for falso (`link.js:306-309`).
- `linkClicked` sai antes de `onNavigate` quando o clique tem modificador (Ctrl/Cmd/Shift/Alt, botão do meio,
  `target` diferente de `_self`) ou o link tem `download` (`link.js:56`), e quando a URL não é local
  (`link.js:61`).
- Para URL local, chama `e.preventDefault()` no clique nativo e depois `onNavigate({ preventDefault })`; se o
  handler chamar `preventDefault`, a função retorna sem navegar (`link.js:70-80`).

A premissa do plano confere, inclusive o ponto de que o `onClick` da notificação roda antes do bloqueio.

## Arquivos desta feature (lista completa)

| camada | arquivo | estado |
|--------|---------|--------|
| `apps/app` | `apps/app/shared/providers/UnsavedChangesProvider.tsx` | novo |
| `apps/app` | `apps/app/shared/hooks/useUnsavedChangesGuard.ts` | novo |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/layout.tsx` | alterado |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(admin)/admin/layout.tsx` | alterado |
| `apps/app` | `apps/app/shared/components/ui/Sidebar.tsx` | alterado |
| `apps/app` | `apps/app/shared/components/ui/ProfileDropdown.tsx` | alterado |
| `apps/app` | `apps/app/shared/components/notifications/NotificationItem.tsx` | alterado (parcial, ver abaixo) |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page.tsx` | alterado |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx` | alterado |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountProfileForm.tsx` | alterado |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPreferencesForm.tsx` | alterado |
| `apps/app` | `apps/app/__tests__/unsavedChangesGuard.test.tsx` | novo |
| `apps/app` | `apps/app/__tests__/entityFormUnsavedGuard.test.tsx` | novo |
| `packages/internationalization` | `packages/internationalization/translations/apps/app/shared/unsavedChanges.ts` | novo |
| `packages/internationalization` | `packages/internationalization/translations/apps/app/shared/index.ts` | alterado |
| artefatos | `docs/features/unsaved-changes-guard/develop/handoff.md`, `docs/features/unsaved-changes-guard/STATE.md` | novo / alterado |

Nenhum outro arquivo da lista aparece nos handoffs das outras duas features.

### `NotificationItem.tsx`: hunks desta feature

O diff do arquivo tem 5 hunks. Três são desta feature:

```diff
@@ -28,0 +29 @@ import {
+import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";
@@ -66,0 +68 @@ export function NotificationItem({
+    const guardNavigation = useGuardedLinkNavigate();
@@ -98,0 +101 @@ export function NotificationItem({
+                            onNavigate={guardNavigation(href)}
```

Os outros dois (`NotificationDTO` → `NotificationListItemDTO` no import e na prop, e
`[overflow-wrap:anywhere]` no `ItemDescription`) são de `organization-event-notifications`. O commit desta
feature que leva o arquivo tem de vir depois do commit daquela, ou separar com `git add -p`.

## Blueprint → arquivos

| item do blueprint | arquivos |
|-------------------|----------|
| Provider + diálogo + `useGuardedLinkNavigate` | `UnsavedChangesProvider.tsx` |
| Hook do formulário (`register`, `beforeunload`, `confirmNavigation`) | `useUnsavedChangesGuard.ts` |
| Provider nos dois layouts do painel | `(common)/layout.tsx`, `(admin)/admin/layout.tsx` |
| `onNavigate` no menu lateral (folha e subitem) | `Sidebar.tsx` |
| `onNavigate` em "Minha conta" | `ProfileDropdown.tsx` |
| `onNavigate` no link da notificação | `NotificationItem.tsx` (3 hunks acima) |
| Criar/editar `entity` com "Voltar" protegido | `create/page.tsx`, `EditEntityClient.tsx` |
| Perfil e preferências | `AccountProfileForm.tsx`, `AccountPreferencesForm.tsx` |
| i18n do diálogo | `unsavedChanges.ts`, `shared/index.ts` |
| Testes | `unsavedChangesGuard.test.tsx`, `entityFormUnsavedGuard.test.tsx` |

## Contrato

Nenhum DTO nem action do SDK mudou. Contrato novo e interno do `apps/app`:

- `useUnsavedChangesGuard(isDirty: boolean): { confirmNavigation(href: string): void }`
- `useGuardedLinkNavigate(): (href: string) => ((event) => void) | undefined`
- `UnsavedChangesProvider`, montado acima do `SidebarCommon`/`SidebarAdmin`.

Sem provider acima (onboarding, testes que renderizam componentes isolados), o link fica sem handler,
`confirmNavigation` navega direto e o `beforeunload` continua ativo enquanto houver alteração.

## Códigos de erro novos

Nenhum. Sem entrada nova em `apiErrors`.

## i18n

Chaves novas em `apps.app.shared.unsavedChanges` (`title`, `description`, `stay`, `leave`) em pt-br, en e es,
com o texto do item 10.6 do plano. A paridade passa (ver Validação).

## Desvios em relação ao plano

Nenhum de decisão. Ajustes de forma:

- `useGuardedLinkNavigate` devolve a fábrica sempre e a fábrica devolve `undefined` sem provider. O plano
  descrevia o mesmo comportamento com outra forma de código.
- O foco só volta ao elemento de origem se ele ainda estiver no documento (`isConnected`); senão o Radix
  decide. O plano previa isso em prosa.
- O teste de página de `entity`, marcado como opcional no plano, entrou. Ele usa os campos reais
  (`EntityFormFields` sem stub), o que mede o risco de aviso falso nos dois formulários de `entity`.

## Decisões em aberto

As cinco perguntas do plano continuam como estão; nada do `/develop` as muda. Uma observação nova, sem
decisão tomada:

- Com formulário alterado, clicar no item do menu da **própria** página também abre o diálogo, porque o
  `Link` trata o mesmo `href` como navegação. Não medido no navegador.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck test --filter=app --filter=@repo/internationalization` | 11/11 tasks ok |
| testes do app | idem | 180 arquivos, 1659 testes, todos passando |
| testes de i18n (paridade) | idem | 7 arquivos, 67 testes, todos passando |
| lint | `pnpm check` | 1321 arquivos, sem correção pendente |
| teste novo isolado | `pnpm exec vitest run __tests__/unsavedChangesGuard.test.tsx` | 10/10 |
| teste novo isolado | `pnpm exec vitest run __tests__/entityFormUnsavedGuard.test.tsx` | 4/4 |

Os testes do guard provam algo: com o `if (context.isBlocking)` do provider trocado por `if (false && …)`,
5 dos 10 casos de `unsavedChangesGuard.test.tsx` falharam. O arquivo foi restaurado em seguida.

O que os testes medem (jsdom, Vitest):

- limpo: o `onNavigate` não chama `preventDefault` e o diálogo não abre;
- alterado: chama `preventDefault` uma vez e o diálogo abre com título e descrição do dicionário pt-br;
- "Continuar editando" fecha sem `router.push`; "Sair sem salvar" chama `router.push(href)` uma vez;
- o foco inicial do diálogo fica em "Continuar editando";
- `beforeunload` sai com `defaultPrevented` só enquanto há alteração, e desmontar o formulário libera o
  bloqueio;
- digitar num campo do React Hook Form passa a bloquear (prova que `formState.isDirty` inscreve o render);
- criar e editar `entity` com os campos reais: sem alteração, "Voltar" chama `router.push` da lista; com o
  nome alterado, abre o diálogo e não navega. Na edição, o `form.reset(entity)` com `birthdate` preenchido
  não deixou o formulário sujo.

Nenhum smoke no navegador foi feito nesta etapa.

## A verificar no `/test`

Nada abaixo foi medido no navegador.

1. **Link real do Next.** Os testes chamam o handler de `onNavigate` direto; o `Link` no jsdom não navega sem
   `AppRouterContext`. Repro: editar uma `entity`, mudar o nome, clicar em outro item do menu lateral. Esperado:
   diálogo, URL igual.
2. **Aviso falso com upload de imagem.** O teste de `entity` roda sem storage (`env` vazio), então o
   `HookFormImageUpload` não foi montado; o perfil da conta também não teve teste de "limpo ao abrir". Repro:
   com storage ligado, abrir criar/editar `entity` e o perfil sem tocar em nada e clicar no menu.
3. **Salvar e sair.** Perfil: salvar, esperar o toast, clicar no menu, sem diálogo (depende do `reset` após o
   `invalidateQueries`). Salvar com erro da API: diálogo continua.
4. **Preferências.** Salvar no mesmo idioma volta para `?tab=preferences`; conferir que o formulário fica limpo
   depois do refetch.
5. **Aviso nativo.** F5 e clique no breadcrumb com alteração mostram o aviso do navegador; sem alteração, nada.
6. **Notificação.** Com alteração, abrir o sino e clicar num link: diálogo. Registrar se a notificação ficou
   marcada como lida ao escolher ficar (esperado: sim, pelo `link.js:297`).
7. **Mobile.** Menu lateral em `Sheet`: com alteração, tocar num item; o diálogo tem de ficar visível e
   operável. O diálogo é renderizado fora da árvore do `Sheet`, e não foi conferido como os dois se empilham.
8. **Ctrl/Cmd+clique** num item do menu com alteração: aba nova, sem diálogo.
9. **Admin.** `/admin/account`, aba perfil alterada, clicar no menu do admin: diálogo.
10. **Copy e tema.** Três idiomas, light, dark e 390 px; botão de sair em `destructive`.
11. **Mesmo item do menu** (decisão em aberto acima): registrar o comportamento.

## Gate de design (`docs/DESIGN.md` §5)

1. Específico: é o `AlertDialog` do design system com quatro textos; não há layout próprio a julgar. Instrumento:
   leitura do código.
2. Evidência: nenhuma referência externa consultada; o padrão de diálogo controlado vem de
   `TransferOwnershipDialog.tsx`. Passo de ThinkUI/Uizze pulado.
3. Estados: o diálogo não tem vazio, carregando nem erro. O estado aberto foi visto só no jsdom.
4. Conteúdo: sem dado de exemplo no markup; textos vêm do dicionário.
5. Hierarquia: o botão destrutivo "Sair sem salvar" é a ação primária visual; o foco inicial fica em
   "Continuar editando" (medido no teste). Se um estranho apontaria o mesmo: a verificar no `/test`.
6. Limites: nada foi renderizado no navegador. Tema, mobile, empilhamento com o `Sheet` e os três idiomas
   ficam para o `/test`.

## Lacunas de teste conhecidas

- Formulários de conta (perfil e preferências) sem teste com provider; a ligação é uma linha cada e a mecânica
  está coberta pelo teste do hook.
- `Sidebar`, `ProfileDropdown` e `NotificationItem` sem teste que dispare o `onNavigate` pelo `Link`; os
  testes existentes deles passam sem provider.
- Nenhum E2E novo.
