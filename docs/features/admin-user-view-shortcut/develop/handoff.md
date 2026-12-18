# Handoff do /develop: atalho "Ver conta" na lista de usuários do admin

Rodada autônoma do `/cycle`, passo 3. Plano em `analyze/plan.md`. Nenhum desvio de decisão: as duas premissas que o
orquestrador pediu para conferir estão certas no código (ver "Premissas conferidas").

## Blueprint → arquivos

| Item do blueprint | Arquivos |
|-------------------|----------|
| Chave `viewAccount` nos 3 idiomas | `packages/internationalization/translations/apps/app/pages/admin/users.ts` (bloco `list` de pt-br, en e es) |
| Helper `impersonationTargetOf` | `apps/app/shared/lib/impersonationTarget.ts` (novo) |
| Seletor usa o helper | `apps/app/shared/components/ui/PanelNavbarControls.tsx` (sai a constante `REFERENCE_ID_PREVIEW_LENGTH` e a expressão de rótulo duplicada) |
| Item "Ver conta" só em linha `COMMON` | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx` |
| Teste do helper | `apps/app/__tests__/impersonationTarget.test.ts` (novo, 4 casos) |
| Teste do item | `apps/app/__tests__/usersListViewAccount.test.tsx` (novo, 7 casos, store real e `useAuthRequestPanel` real) |
| `vi.mock` do hook nos testes existentes | `usersListArchiveLabels.test.tsx`, `usersListLastAccess.test.tsx`, `usersListSessionsNotRevoked.test.tsx` |
| Documentação | `docs/AUTH-PANEL.md` §5, regra 3 (uma frase sobre a segunda entrada para a troca) |

## Contrato

SDK e API sem mudança. O item consome `setPanelEnvironment` de `useAuthRequestPanel()`, com a assinatura que já existia.
`impersonationTargetOf` é usado por dois consumidores: `PanelNavbarControls` (opções do seletor) e `UsersListClient`
(alvo gravado pelo atalho). Quem mexer na regra de rótulo muda os dois de uma vez.

## Códigos de erro novos

Nenhum. Nenhuma entrada nova em `apiErrors`.

## Premissas conferidas (pedido do orquestrador)

1. **`setPanelEnvironment(COMMON, alvo)` grava o alvo antes do `resetQueries` e da navegação.** Lendo
   `AuthRequestPanelContext.tsx:208-238` e `panelStore.ts:76-90`: `switchSubject` roda `apply()` primeiro.
   `store.setImpersonatedUser` escreve os cookies `bp:*` e o espelho de forma síncrona e chama `set()` do zustand, que
   notifica o assinante `apply` do provider (`AuthRequestPanelContext.tsx:146-154`) no mesmo tick, aplicando os headers
   `x-*` no `apiClient`. Só depois vem `queryClient.resetQueries()` e, fora do `switchSubject`, o `router.push`. A
   primeira query da home (`useEntitySummary`) dispara no efeito do componente montado depois da navegação, com cookies
   e headers já trocados. Sem corrida. O teste `usersListViewAccount.test.tsx` mede a ordem visível por fora: depois do
   `onClick`, cookies com `common` e o `reference_id`, cache antigo descartado, um `push` e nenhum `refresh`.
2. **A auditoria `IMPERSONATION_SESSION` acontece na primeira request.** `requireCommonPanelApi` chama
   `recordImpersonationSession` sempre que `resolved.data.isImpersonating` é verdadeiro (`apps/api/app/(guards)/common-panel.ts:172-182`),
   e `isImpersonating` é `requestUserId !== uid` (`auth-request-context.ts:141`), derivado só dos headers. A home pula
   o prefetch RSC quando personifica (`(common)/(pages)/page.tsx:17-25`), então a primeira request comum sai do cliente
   com os headers certos. Ressalva: o `GET /users` do seletor passa por `requireAdminApi`, não pelo guard comum, e por
   isso não grava auditoria; quem grava é a primeira request que passa por `requireCommonPanelApi` (na home,
   `entity.summary` via `requireOrganizationApi`). Isso vale igual para o seletor. A medição no banco fica para o `/test`.

## Desvios

Nenhum. Detalhe de forma: os 4 `expect` sobre quais linhas mostram o item viraram um `toEqual([true, true, false, false])`
porque o Biome reprova o índice `3` como número mágico (`lint/style/noMagicNumbers`).

## Atalhos deliberados

Nenhum.

## Tela ou componente novo

Nenhum. O diff acrescenta um item a um `ActionsMenu` que já existe, então a `hallmark` e o `sloplint` não rodaram.

## Skills de design

Nenhuma delas foi carregada pela Skill tool nesta rodada. Apliquei o critério de cada uma à mão, sobre um item de menu
que reaproveita o `DropdownMenuItem`:

- `anti-ui-slop`: propósito único (entrar na conta da pessoa), rótulo verbo + objeto, sem estado novo de dado. Nada mudou.
- `emil-design-eng`: press, hover e foco vêm do `DropdownMenuItem` do Radix. Nada mudou.
- `break-ui`: o rótulo do item é fixo; o pior caso (nome longo ou ausente) cai no seletor da home, que já tinha esse
  tratamento. Rótulo sem nome e sem e-mail coberto por teste (`abcdefgh`). Nome longo no seletor compacto do `single`
  fica a verificar no `/test`.
- `web-design-guidelines`: ícone com `aria-hidden`, nome acessível vem do texto do item, teclado pelo Radix. Nada mudou.
- `thinkui-anti-slop` (gate de 6 perguntas): depende de render, fica para o `/test`.
- Movimento (`find-animation-opportunities`, `animate`, `review-animations` e afins): pulado, o diff não tem animação.
- `ask-sonner`: pulado, sem toast. `pick-ui-library`: pulado, sem biblioteca nova. `mobile-native`: o item herda o alvo
  de toque do menu; 390 px fica para o `/test`.

## Decisões em aberto, pendências e bloqueios

Nenhuma. As 6 decisões do plano foram seguidas como estão.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Testes do app | `pnpm --filter app test` | 222 arquivos, 2004 testes, todos passando |
| Testes do recorte | `npx vitest run` nos 7 arquivos tocados ou vizinhos (helper, item, 3 da lista, `panelNavbarControls`, `authRequestPanel`) | 66 testes passando |
| Typecheck | `pnpm --filter app typecheck` | sai 0 |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes passando |
| Lint | `pnpm check` | 1516 arquivos, sem erro (depois de corrigir o `noMagicNumbers` acima) |
| Mutação | troquei `record.type === UserType.COMMON` por `true` e rodei `usersListViewAccount.test.tsx` | 1 falha de 7, como esperado; arquivo restaurado (`git diff --stat` igual ao de antes) |

Não subi app nem emulador: os testes de componente cobrem o que eu precisava para seguir.

## A verificar no `/test` (nos dois modos, `split` e `single`)

Cada item abaixo vale para `NEXT_PUBLIC_APP_LAYOUT=split` e `=single`, passado na linha de comando:

1. Em `/pt-br/admin/users`, o menu de uma linha comum mostra Editar, Ver conta, separador, Arquivar. Linha de admin
   (própria e de outro) sem "Ver conta".
2. "Ver conta" leva a `/pt-br` no `split` e a `/pt-br/dashboard` no `single`, numa navegação só. Instrumento: URL final
   e histórico (voltar leva a `/admin/users`, que redireciona para a área comum).
3. Cookies `bp:panel-request-role=common` e `bp:impersonate-firebase-uid=<reference_id>` no navegador depois do clique.
4. Seletor "Atuando como" com o nome da pessoa no primeiro paint (no `single`, o gatilho compacto do `TopNavbar`). Nome
   longo não quebra o gatilho compacto.
5. Em `/entities`, aviso de somente leitura e ações desligadas; escrita forçada devolve 403
   `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
6. Auditoria: um evento `impersonation.session` com o admin como autor e a pessoa como alvo; repetir o atalho em menos
   de 15 minutos não cria outro.
7. Usuário com "Ativo" desligado: o atalho abre a área sem erro.
8. "Ver o site"/"Voltar ao site" encerra a impersonação; usar o atalho de novo funciona.
9. Teclado: Tab até o gatilho, Enter, setas, Enter no item produz o mesmo resultado.
10. "Pisca" da lista do admin entre o clique e a navegação (o `resetQueries` refaz a lista no contexto comum). Registrar;
    é o mesmo comportamento do seletor de Ambiente.
11. Claro e escuro, 1440 px e 390 px, rótulo nos 3 idiomas ("Ver conta", "View account", "Ver cuenta").

## Lacunas de teste conhecidas

- Nenhum teste prova a auditoria ponta a ponta a partir do atalho. A gravação pelo guard já tem teste próprio na API;
  o elo cliente → header → guard fica para o fluxo 6 do `/test`.
- O teste do item mocka o `ActionsMenu`, então o clique real no `DropdownMenuItem` (e o fechamento do menu no
  `onSelect`) só é medido no navegador.
