# Handoff: lista de usuários do admin em páginas

Plano: `../analyze/plan.md`. Nada foi commitado. O app não foi executado nem aberto em browser; tudo o que
está medido aqui veio de teste ou de gate estático.

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| Contrato | `packages/sdk/src/types/user/user.ts` (`UserListQuery`), `packages/sdk/src/actions/user/user/action.ts`, `packages/sdk/__tests__/userListAction.test.ts` |
| Índices e repositório | `firestore.indexes.json`, `apps/api/(shared)/repositories/user.repository.ts` (`listPage`, `findByEmail`, `withAuthUsers`; `list()` e `mergeWithAuthUser` saíram), testes `userRepositoryList`, `baseRepository` e `userListPage.emulator` |
| Rota | `apps/api/app/(routes)/users/route.ts`, `apps/api/(shared)/validation/user-admin.schema.ts` (`parseUserEmailFilter`), `usersRoute.test.ts` |
| Hook, chaves, cache | `shared/hooks/useListUsers.ts` (com `findFirstCommonUser`), `shared/lib/queryKeys.ts`, `shared/lib/pagination.ts`, `users/(hooks)/useUserCrud.tsx` |
| Lista | `users/(pages)/(home)/UsersListClient.tsx` e `page.tsx` |
| Busca e seletor | `shared/lib/userSearch.ts`, `shared/components/ui/UserPicker.tsx` |
| Seletor do topo | `shared/components/ui/PanelNavbarControls.tsx` |
| Auditoria | `audit/(components)/AuditFilters.tsx` |
| Feature flags | `feature-flags/(components)/FeatureFlagAccountsField.tsx` e `FeatureFlagForm.tsx` |
| Textos | `shared/userPicker.ts` (novo) e `shared/index.ts`, `pages/admin/users.ts`, `pages/admin/featureFlags.ts`, `pages/navbar/index.ts`, `packages/shared/utils.ts` |
| Documentação | `docs/PRE-PRODUCTION.md` (§1.8 e §1.18), `docs/AUTH-PANEL.md` (§5 e §8), `docs/ROPA.md` |

`CHANGELOG.md` não foi editado: o plano deixa isso para o `/spec --close` (texto proposto na §9).

## Contrato

`apiClient.user.list(query?: UserListQuery)` devolve `PageDTO<UserWithAuthDTO>` em vez de array. Quem consome:
`useListUsers`, `findFirstCommonUser` e o prefetch de `/admin/users`. `useListUsers` agora devolve só as
páginas carregadas.

Nenhum código de erro novo. O texto de `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` mudou nos 3 idiomas.
Nenhuma dependência nem variável de ambiente nova.

## Desvios do plano

- A conta escolhida nas feature flags fica em estado do `FeatureFlagForm`, e não do campo de contas. O campo
  desmonta quando o admin olha outro modo, e o rótulo sumia com a escolha ainda no formulário.
  `featureFlagsClient.test.tsx` ("keeps the chosen person...") falhou com o estado no campo.
- Chave nova `shared.userPicker.allExcluded`, fora da tabela da §6. Sem ela, o seletor das feature flags
  diria "Nenhuma pessoa cadastrada" quando todas já foram adicionadas.
- Saiu a chave `pages.admin.users.messages.listLoadError`, que ficou sem uso. A lista mostra o texto do
  `error.code`, como `entities`.
- O nome no item do seletor usa `impersonationTargetOf`, para conta sem nome e sem e-mail não virar item vazio.
- `useListUsers` devolve também `isPending`, usado pelo esqueleto do seletor.
- `overscroll-contain` na lista do seletor e `hit-area` no gatilho.

## Atalhos deliberados

- `completeEmailOf` usa um regex mais frouxo que o `email()` do Zod. Um termo como `a..b@x.com` vai ao
  servidor e volta `400`, mostrado como erro. Revisar se alguém reclamar.
- Na lista, falha ao carregar mais troca a tabela pelo erro com "Tentar de novo", que refaz as páginas já
  carregadas. É o comportamento de `entities`. No seletor as linhas continuam.
- `findFirstCommonUser` não tem teto de páginas. Só anda além da primeira quando a página inteira é de
  perfis sem conta no Auth.

## Hallmark (`UserPicker`)

Escopo de componente, com `docs/DESIGN.md` travado; sem tema, scaffold, carimbo ou log. Escolhas: gatilho
`outline` com rótulo truncado, popover com busca no topo e lista abaixo, estados sob a lista, sem animação
além da entrada do `Popover`.

`sloplint` sem `--render`:

| Arquivo | Resultado | Por que dispensado |
|---|---|---|
| `UserPicker.tsx` (`--scope component`) | 1 FAIL (26a), 2 REFLEX (26b) | o foco, o press e o desabilitado vêm de `Button` e `CommandItem`, que o lint não lê |
| `AuditFilters`, `FeatureFlagAccountsField`, `PanelNavbarControls` (`--scope app`) | 1 FAIL e 2 REFLEX cada | mesmo motivo |
| `UsersListClient` (`--scope app`) | 1 FAIL (19) | o travessão é o marcador de célula vazia, que já existia |

## Skills de design

| Skill | Situação |
|---|---|
| `hallmark` | rodou; só o lint, sem mudança no código |
| `web-design-guidelines` | regras de `references/command.md` lidas e aplicadas: entrou `overscroll-contain`. Placeholder sem reticências, porque o texto vem do plano |
| `break-ui` | lido só o `SKILL.md`, sem o catálogo nem o alternador de dados. Saíram o nome de reserva no item e o texto para "todos já adicionados" |
| `mobile-native`, `emil-design-eng` | não carregadas. O campo a 16 px e o item de 44 px vieram do plano |
| `anti-ui-slop`, `thinkui-anti-slop`, `thinkui` | não carregadas; o gate abaixo seguiu a §5 do `DESIGN.md` |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | puladas: o plano já fixava a direção (§5.9) |
| skills de movimento | puladas: não há animação nova |
| `ask-sonner`, `pick-ui-library` | puladas: o toast usa `useAlert()` e não entrou biblioteca |

Gate da §5:

1. Específico: o seletor trata personificação, auditoria e acesso por flag, e o texto diz o alcance da busca.
2. Evidência: nenhuma referência externa consultada.
3. Estados: cobertos por `userPicker.test.tsx`; nenhum foi visto renderizado.
4. Conteúdo: sem nome ou número de exemplo no markup.
5. Hierarquia: a verificar no `/test`.
6. Limites: nada renderizado em browser.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 2181 arquivos, sem erro |
| `pnpm --filter <app, api, web, @repo/sdk> typecheck` | sem erro |
| `pnpm --filter @repo/internationalization test` | 108 testes, 13 arquivos |
| `pnpm test:changed` (JDK 21) | saída 0: app 2310 (140 arquivos), api 1130 (128), api no emulador 680 (38), mais dois pacotes com 39 e 33 |
| `vitest run` em `userPicker`, `panelNavbarControls` e `topNavbar`, depois do último ajuste num teste | 56 testes |
| `pnpm unused` | nenhuma dependência apontada entre as mudanças; `fetchUsersList` aparece como export sem uso (aviso), mantido pela convenção de hooks |

`firestoreIndexes.test.ts` passou sem edição, e `userListPage.emulator.test.ts` confere ordem, desempate,
cursor e filtro por tipo no emulador, com o Auth dublado. O emulador não prova que os índices estão publicados.

## A verificar no `/test`

Nenhum smoke foi feito.

1. `/admin/users` com mais de 20 contas: primeira página vinda do prefetch sem segundo `GET /users`,
   "Carregar mais", aviso da busca parcial, e-mail completo de conta fora da página, toggle na segunda página.
2. Seletor do topo: do admin ao painel comum sem escolha; escolher conta antiga por e-mail, recarregar e
   continuar nela; localStorage apagado mostra o nome; repetir em `NEXT_PUBLIC_APP_LAYOUT=single`.
3. Seletor dentro do popover do celular: Escape fecha só o de dentro, foco volta ao gatilho, o outro popover
   continua aberto. Em 390 px, o teclado virtual que abre com o foco no campo não pode cobrir a lista.
4. Arquivar a pessoa personificada em outra sessão: mensagem nova no seletor e volta para Administração.
5. `/admin/audit` sem `GET /users` ao abrir; abrir pela ficha com a pessoa na URL.
6. `/admin/feature-flags`: liberar conta fora da primeira página; trocar de modo e voltar mantém a escolha.
7. API parada: erro e "Tentar de novo" na lista, no seletor e em "Carregar mais".
8. Claro e escuro, 390 e 1440 px, 3 idiomas. Alinhamento do gatilho novo com o `Select` de ambiente ao lado.
9. `apps/e2e` (`panelSwitch`, `a11yDark`) não rodou. Pelos seletores lidos, o filtro por texto do combobox de
   ambiente continua único, salvo se o nome de uma pessoa contiver o rótulo do ambiente.

## Lacunas de teste

- Nenhum teste renderiza `page.tsx` com o prefetch.
- `UsersListClient` não tem teste da busca por e-mail, do aviso de alcance nem do estado de página vazia.
- Nenhum teste usa o `UserPicker` real dentro da auditoria, das feature flags ou do seletor do topo.

## Pendências de infra

Publicar os dois índices de `user` antes do deploy e subir API e app juntos (`PRE-PRODUCTION.md` §1.18).
