# Plano: atalho "Ver conta" na lista de usuários do admin

- Spec: [`docs/features/admin-user-view-shortcut/spec.md`](../spec.md) (valor médio, esforço P)
- Branch: `feat/app-layout-single-domain` (a mesma de `app-layout-single-domain`, `single-layout-top-navigation`,
  `landing-session-awareness` e `kickoff-app-layout-decision`)
- Rodada autônoma do `/cycle`, passo 2. As decisões tomadas sem perguntar estão em "Perguntas em aberto", com a opção
  adotada e o motivo.

## Resumo

Cada linha de usuário comum na lista do admin ganha o item "Ver conta" no menu de ações. O item chama
`setPanelEnvironment(UserRoleLevel.COMMON, { uid, label })` do `useAuthRequestPanel()`, que é exatamente o que o seletor
"Ambiente" faz quando o admin troca para a área do usuário: grava o alvo e o papel nos cookies `bp:*`, descarta o cache
do sujeito anterior e navega para `withLocalePath(locale, "/")`, que é `commonHomePath(locale)` (`/{locale}` no `split`,
`/{locale}/dashboard` no `single`). Nenhuma regra nova de autorização, nenhuma mudança na API nem no SDK. A auditoria
continua sendo gravada pelo guard da API na primeira leitura da área comum, como já acontece com o seletor.

O diff toca 1 componente da lista, 1 helper puro novo (o rótulo do alvo, que passa a ser compartilhado com o
`PanelNavbarControls`), 1 chave de i18n nos 3 idiomas, 1 linha da `docs/AUTH-PANEL.md` e os testes.

---

# Etapa 1: análise

## 1. Contexto da tarefa

### Resumo e objetivo

No suporte, o admin chega à pessoa pela lista de usuários (`/admin/users`), mas hoje precisa ir ao topo, trocar o
Ambiente e procurar o mesmo nome de novo no seletor "Atuando como". O atalho leva direto à área da pessoa, no mesmo
estado que o seletor produz.

### Corte de MVP (da spec, não re-litigado)

1. O menu de ações de cada usuário comum tem "Ver conta". Linhas de admin não têm a ação.
2. A ação grava o alvo pelo mesmo caminho do seletor e abre a home do usuário: `/{locale}` em `split`,
   `/{locale}/dashboard` em `single`.
3. Ao chegar, o seletor "Atuando como" mostra a pessoa escolhida, e o aviso de somente leitura aparece nas telas com
   ação, como hoje.
4. O acesso entra na auditoria como qualquer impersonação (`impersonation.session`).
5. O texto da ação está no dicionário nos três idiomas.

### Fora de escopo

- "Ver conta" na tela de edição do usuário (spec, "Fora do corte").
- Qualquer escrita em nome do usuário. A impersonação segue somente leitura (`docs/AUTH-PANEL.md` §5, regra 9).
- Mudar o comportamento do seletor, do aviso de somente leitura ou da saída pela landing (regra 10).
- Corrigir o "pisca" da lista do admin entre o clique e a chegada à área comum (ver Riscos). É o mesmo que o seletor
  de Ambiente já produz nessa tela e fica para o `/test` medir.

### Apps e áreas

| Item | Resposta | Evidência |
|------|----------|-----------|
| Apps impactados | `apps/app` e `packages/internationalization`. `apps/api`, `packages/sdk` e `apps/web` sem mudança | spec, "Impacto por camada" |
| Área do painel | admin (a lista) e comum (o destino, sem mudança de código) | `UsersListClient.tsx:1-258` |
| `NEXT_PUBLIC_PRODUCT_MODE` | indiferente: a lista e a impersonação existem nos dois modos | nenhuma checagem de modo em `UsersListClient.tsx` nem em `AuthRequestPanelContext.tsx` |
| `NEXT_PUBLIC_APP_LAYOUT` | muda só o destino, e quem resolve é o `commonHomeSuffix()` | `packages/next-config/app-layout.ts` (`commonHomeSuffix`), `apps/app/shared/lib/localePath.ts:8-24` |
| Rota nova no contrato das zonas | não. `/admin` e `/dashboard` já estão em `APP_ZONE_LOCALE_SEGMENTS` | `packages/next-config/app-layout.ts` (`APP_ZONE_LOCALE_SEGMENTS`) |
| Assinatura/plano | não depende | |
| Dependência externa ou env nova | nenhuma | |
| Genérico × específico | genérico do core (painel admin do boilerplate), fica em `apps/app` | |

### 1.1 Fontes

- Spec lida por completo. Ela cita `setImpersonatedUser` como "o mesmo caminho do seletor"; o plano usa
  `setPanelEnvironment`, que chama o mesmo `store.setImpersonatedUser` por dentro (pergunta 1).
- `docs/AUTH-PANEL.md` §5 (regras 1 a 10), "Trocar de sujeito: `resetQueries`, e uma navegação só".
- Sem Figma, print ou card de ClickUp. A spec registra um protótipo validado pelo usuário em 2026-12-17, que não está
  no repo (ver "Referências não lidas").

## 2. Dados (Firestore)

N/A. Nenhum campo novo, nenhuma consulta nova, nenhum índice. O alvo vive nos cookies `bp:panel-request-role` e
`bp:impersonate-firebase-uid` (`apps/app/shared/lib/panelState.ts:19-20`) e no espelho do `localStorage`, escritos por
`writePanelCookies`/`writePanelMirror` (`apps/app/shared/stores/panelStore.ts:76-90`).

### Origem de cada dado que o atalho usa

| Dado | Origem | Evidência |
|------|--------|-----------|
| uid do alvo | `record.reference_id` do `UserWithAuthDTO`, o mesmo valor que o seletor usa como `value` | `PanelNavbarControls.tsx:91-97`; a API resolve o alvo por `findByReferenceId(requestUserId)` (`auth-request-context.ts:71`) |
| rótulo do alvo | `displayName` aparado, senão `email` aparado, senão os 8 primeiros caracteres do `reference_id` | `PanelNavbarControls.tsx:93-96` |
| tipo da linha | `record.type` (`UserType.COMMON` × `UserType.ADMIN`) | `UsersListClient.tsx:43-46`, `packages/sdk/src/types/user/user.ts:59-62` |
| usuário desativado | `record.disabled` (Firebase Auth) | `packages/sdk/src/types/user/user.ts:121` |

## 3. Contrato `@repo/sdk`

N/A. Nenhum tipo nem action muda.

## 4. API (`apps/api`)

N/A em código. O que já existe e o atalho reaproveita:

| Comportamento | Onde |
|---------------|------|
| Admin em `COMMON` precisa de alvo diferente dele mesmo (`AUTH_REQUEST_IMPERSONATION_REQUIRED`) | `apps/api/(shared)/lib/auth-request-context.ts:67-70` |
| O alvo tem de existir sem `deletedAt` e ser `COMMON` (`AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`, 403) | `auth-request-context.ts:71-74`; `user.repository.ts:54-67` filtra `deletedAt == null` |
| O sujeito do painel comum tem de ser `COMMON` (`COMMON_PANEL_FORBIDDEN`) | `apps/api/app/(guards)/common-panel.ts:39-40`, `:66-88` |
| A exigência de e-mail confirmado não se aplica ao admin personificando | `common-panel.ts:91-109` |
| Somente leitura enquanto personifica | `common-panel.ts:147-153` (`assertReadOnlyWhileImpersonating`) |
| Auditoria `impersonation.session` gravada pelo guard em toda request personificada, deduplicada por janela | `common-panel.ts:172-182`, `audit-recorder.ts:190-237` |
| A listagem de usuários no painel comum é forçada a `common` | `apps/api/app/(routes)/users/route.ts:33-44` |

Nenhum `error.code` novo, nenhuma entrada nova em `apiErrors`.

### Auditoria: continua igual ao seletor?

Sim, e por construção. A gravação não depende de quem trocou o contexto no cliente: o `requireCommonPanelApi`
chama `recordImpersonationSession` sempre que `resolved.data.isImpersonating` é verdadeiro (`common-panel.ts:172-182`),
e `isImpersonating` vem só dos headers `x-*` (`auth-request-context.ts:141`), que o `AuthRequestPanelProvider` deriva do
store (`AuthRequestPanelContext.tsx:67-99`). O atalho escreve o mesmo store, então os headers saem iguais aos do
seletor.

A primeira request personificada da home é `entity.summary` (`(common)/(pages)/(hooks)/useEntitySummary.tsx:7`), que
passa por `requireOrganizationApi` (`apps/api/app/(routes)/entities/summary/route.ts:6`), e esse guard é um
`requireCommonPanelApi` (`apps/api/app/(guards)/organization.ts:44-51`). A home pula o prefetch RSC quando personifica
(`(common)/(pages)/page.tsx:17-25`), então a request sai do cliente, já com os headers certos.

A deduplicação também é a mesma: um documento por par (admin, alvo) a cada 15 minutos (`audit-recorder.ts:13`,
`:190-201`). Quem usa "Ver conta" duas vezes para a mesma pessoa dentro da janela gera uma linha só, igual a escolher a
pessoa duas vezes no seletor.

## 5. Front-end (`apps/app`)

### 5.1 O que "Ver conta" faz

O `onClick` do item chama:

```ts
setPanelEnvironment(UserRoleLevel.COMMON, impersonationTargetOf(record));
```

Passo a passo, tudo já existente em `useAuthRequestPanel()` (`AuthRequestPanelContext.tsx:208-238`):

1. `switchSubject` aplica a troca e chama `queryClient.resetQueries()` (`:188-197`), que descarta o dado do sujeito
   anterior (regra 8 da §5).
2. Dentro dele, `store.setImpersonatedUser(uid, label)` normaliza o par para `COMMON` + alvo e grava cookies, espelho
   e o rótulo (`panelStore.ts:76-90`); depois `setPanelRequestRole(COMMON)` confirma o papel (`panelStore.ts:62-74`).
3. O provider é assinante do store e reaplica os headers `x-*` na hora (`AuthRequestPanelContext.tsx:146-154`).
4. `router.push(withLocalePath(locale, "/"))` leva à home comum. `withLocalePath(locale, "/")` devolve
   `/${locale}${commonHomeSuffix()}` (`localePath.ts:16-18`), o mesmo valor de `commonHomePath(locale)` (`:23-24`):
   `/pt-br` no `split`, `/pt-br/dashboard` no `single`.
5. No servidor, o layout comum lê os cookies: com `profileKind === "admin"` e impersonação ativa, não redireciona ao
   `/admin` (`(common)/layout.tsx:53-59`). O gate de e-mail e o de onboarding não se aplicam ao admin
   (`lib/server/onboarding.ts:18-29`, `common-panel.ts:91-109`).
6. Na home, o `PanelNavbarControls` lê `impersonatedFirebaseUid` e `impersonatedLabel` do store e mostra o nome no
   seletor antes de a lista carregar (`PanelNavbarControls.tsx:100-116`, `:195-198`). No `single`, a home desenha o
   `TopNavbar` com o seletor compacto (só o gatilho do popover, com o nome da pessoa).

Por que `setPanelEnvironment` e não `setImpersonatedUser` do hook: o segundo faz `router.refresh()` na mesma rota
(`AuthRequestPanelContext.tsx:240-249`). Na lista do admin, isso só chegaria à área comum pelo redirect do layout do
admin (`(admin)/admin/layout.tsx:45-49`), com um salto a mais pelo servidor. `setPanelEnvironment` é a ação que o
seletor de Ambiente dispara ao trocar para a área do usuário (`PanelNavbarControls.tsx:145-156`) e faz uma navegação só,
como pede a §5 ("uma navegação por troca").

### 5.2 Quais linhas mostram a ação

| Linha | "Ver conta"? | Motivo | Evidência |
|-------|--------------|--------|-----------|
| Usuário comum ativo | sim | alvo válido na API | `auth-request-context.ts:71-74` |
| Usuário comum desativado (`disabled: true`) | sim | a API só olha `type` e `deletedAt`; o seletor já oferece essa pessoa, porque a listagem não filtra `disabled` | `user.repository.ts:54-67`, `:365-376`; `PanelNavbarControls.tsx:73-76` |
| Usuário comum sem e-mail confirmado | sim | o guard dispensa a confirmação quando o admin personifica | `common-panel.ts:91-109` |
| Usuário comum sem nome e sem e-mail | sim, com rótulo pelo prefixo do `reference_id` | mesma regra de rótulo do seletor | `PanelNavbarControls.tsx:93-96` |
| Outro admin | não | a API recusa (`AUTH_REQUEST_IMPERSONATION_TARGET_INVALID`) | `auth-request-context.ts:72-73` |
| O próprio admin | não | é linha de admin; a API também recusa (`AUTH_REQUEST_IMPERSONATION_REQUIRED`) | `auth-request-context.ts:68-70`; `isOwnRow` em `UsersListClient.tsx:35-36` |
| Usuário arquivado | não aparece na lista | `findAll` filtra `deletedAt == null` | `base.repository.ts:84-93` |
| Perfil sem conta no Firebase Auth | não aparece na lista | `list()` descarta quem não tem conta | `user.repository.ts:365-376` |

A regra de visibilidade é uma só: `record.type === UserType.COMMON`. Ela espelha a checagem da API e não depende de
estado assíncrono.

### 5.3 Posição no menu e visual

- O item entra em `items` do `ActionsMenu` (`packages/design-system/components/ui/action-menu.tsx:89-95`), que o
  desenha depois de "Editar" e antes do separador e de "Arquivar" (`:193-223`). Ordem final: Editar, Ver conta, linha,
  Arquivar. A ação destrutiva continua por último e separada.
- Ícone `EyeIcon` do `lucide-react`, `aria-hidden` e `size-4`, como no precedente
  `OrganizationInvitationsTable.tsx:80-93`.
- Rótulo "Ver conta" (verbo + objeto, `docs/DESIGN.md` §4 "Conteúdo").
- Nenhuma animação nova. O menu já entra pela origem do gatilho e o item já tem estado de foco e hover do
  `DropdownMenuItem`. A navegação não ganha transição: a tela de destino carrega com o `loading.tsx` que já existe.
- Nenhuma tela nem componente novo, então a `hallmark` não entra no `/develop`. O `/test` audita `/admin/users` (menu
  aberto) e a home comum de chegada com `/impeccable audit`.

### 5.4 Arquivos e dados

- `UsersListClient.tsx` passa a ler `const { setPanelEnvironment } = useAuthRequestPanel();`. É componente cliente
  (`:1`) e já está dentro do `AuthRequestPanelProvider` montado no layout raiz.
- Helper puro novo `apps/app/shared/lib/impersonationTarget.ts` com `impersonationTargetOf(user)`, que devolve
  `{ uid: user.reference_id, label }` com a regra de rótulo de `PanelNavbarControls.tsx:93-96`. O `PanelNavbarControls`
  passa a montar as opções com ele, para o nome que o atalho grava no store e o nome que o seletor mostra depois de
  carregar a lista virem da mesma função.
- Sem prefetch, sem `queryKeys`, sem hook novo, sem `loading.tsx` novo, sem entrada em `paths.ts`/`routes.tsx`/
  `sidebar.tsx`, sem registro em `PANEL_PAGE_TITLES`.

### 5.5 Estados

| Estado | Comportamento |
|--------|---------------|
| Lista carregando, vazia ou com erro | inalterado (`Container` com `loading`/`loadError`, `Table` com `emptyText`) |
| Clique | o menu fecha no `onSelect` do Radix, então não existe segundo clique no mesmo item; a navegação começa no mesmo tick |
| Entre o clique e a chegada | a lista do admin pode refazer a busca no contexto comum por causa do `resetQueries` (ver Riscos) |
| Chegada | home comum com o nome no seletor; telas com ação mostram o `ImpersonationReadOnlyNotice` |
| Alvo virou inválido entre carregar a lista e clicar (arquivado ou promovido a admin em outra aba) | a API responde 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` e o seletor troca para o primeiro usuário comum, pela regra 2 da §5 (`PanelNavbarControls.tsx:161-177`). O nome no seletor passa a ser o da pessoa que está de fato na tela (pergunta 4) |

## 6. i18n

Uma chave em `apps.app.pages.admin.users.list`
(`packages/internationalization/translations/apps/app/pages/admin/users.ts`), nos blocos `list` de pt-br (`:3`),
en (`:65`) e es (`:126`):

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `viewAccount` | Ver conta | View account | Ver cuenta |

Nenhum `apiErrors` novo. O teste de paridade (`packages/internationalization/__tests__/parity.test.ts`) cobre a
estrutura.

## 7. Autorização e segurança

- Nenhuma regra nova. A UI esconde a ação das linhas de admin, e a API recusa esses alvos de qualquer forma
  (`auth-request-context.ts:67-75`). O atalho não abre caminho que o seletor e um header forjado já não tivessem.
- A rota `/admin/users` só abre para admin (`requireAdmin` em `(admin)/admin/layout.tsx:43`), e o layout manda para a
  área comum quem já está personificando (`:47-49`). Logo a lista, e o atalho, só existem para admin fora da
  impersonação.
- Somente leitura segue garantido no servidor (`common-panel.ts:147-153`) e espelhado na UI pelo `isImpersonating`.
- Regra 10 (ir ao site encerra a impersonação) não muda. Quem entra pelo atalho e vai à landing volta a ser admin;
  para atender a mesma pessoa de novo, usa o atalho outra vez.
- Os cookies `bp:*` valem para todas as abas do navegador. Abrir "Ver conta" numa aba troca o contexto das outras na
  próxima request delas. É o mesmo comportamento do seletor, documentado como "cookie manda" no `apps/app/CLAUDE.md`.
- Nenhum dado sensível novo em DTO, log ou URL. O uid do alvo não entra na URL.

## 8. Testes

| Teste | Nível | O que prova |
|-------|-------|-------------|
| `apps/app/__tests__/impersonationTarget.test.ts` (novo) | unit puro | `impersonationTargetOf` devolve `reference_id` como uid; rótulo por nome aparado, senão e-mail aparado, senão 8 caracteres do `reference_id`; nome só com espaços cai no e-mail |
| `apps/app/__tests__/usersListViewAccount.test.tsx` (novo) | componente (jsdom) com o store real | linha comum (ativa e desativada) recebe o item `view-account` com o rótulo do dicionário; linha de admin e a do próprio admin não recebem; clicar grava `bp:panel-request-role=common` e `bp:impersonate-firebase-uid=<reference_id>`, deixa o rótulo no store, descarta o cache e faz um `push` só, para `/pt-br` com `NEXT_PUBLIC_APP_LAYOUT=split` e para `/pt-br/dashboard` com `single`, sem `refresh` |
| `usersListArchiveLabels.test.tsx`, `usersListLastAccess.test.tsx`, `usersListSessionsNotRevoked.test.tsx` (ajuste) | componente | continuam passando: ganham `vi.mock("@/shared/providers/AuthRequestPanelContext")` porque o componente passa a usar o hook, e eles renderizam sem provider nem `QueryClientProvider` |
| `panelNavbarControls.test.tsx` (sem mudança) | componente | regressão do rótulo do seletor depois da troca para o helper |
| `authRequestPanel.test.tsx` (sem mudança) | hook | já prova que `setPanelEnvironment(COMMON, alvo)` descarta o cache, grava o alvo e faz `push("/pt-br")` sem `refresh` (`:122-139`) |

Como montar o teste novo: o padrão de mocks de `usersListArchiveLabels.test.tsx` (espião no `ActionsMenu` e `Table`
simplificado, `:7-92`), sem mockar `AuthRequestPanelContext`. O render embrulha `UsersListClient` em
`QueryClientProvider` + `PanelStoreContext.Provider` com `createPanelStore({ profileKind: "admin", panelRequestRole:
ADMIN, impersonatedFirebaseUid: null })`. `next/navigation` mockado com `push`/`refresh` espiões e
`useParams: () => ({ locale: "pt-br" })`. O layout troca com `vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", ...)`, como em
`siteLinkImpersonationExit.test.tsx:83`. O teste chama `items.find((i) => i.key === "view-account").onClick()`.

Nenhum teste de API: nada muda lá, e a auditoria por impersonação já tem cobertura própria. Nenhum teste com emulador:
o objeto deste trabalho não é infra. Nenhum E2E novo; a passada no navegador é do `/test` (seção abaixo).

Comandos: `pnpm --filter app test`, `pnpm --filter @repo/internationalization test`, `pnpm --filter app typecheck`,
`pnpm check`.

## 9. O que o `/test` vai percorrer

Dados: o seed local (`pnpm seed` com os emuladores) traz um admin e ao menos um usuário comum. Para o caso
"desativado", o QA desliga o switch "Ativo" de um usuário comum na própria lista antes do fluxo. Para o caso "sem nome",
basta um usuário criado pelo admin sem nome de exibição.

Fluxos, nos dois modos (`split` e `single`, como nas rodadas anteriores desta branch):

1. **Atalho a partir da lista.** Admin em `/pt-br/admin/users`, abre o menu de uma linha comum, escolhe "Ver conta".
   Esperado: URL final `/pt-br` (`split`) ou `/pt-br/dashboard` (`single`), seletor com o nome da pessoa (no `single`, o
   gatilho compacto do `TopNavbar`), Ambiente "Painel do usuário" (`split`) ou "Área do usuário" (`single`).
2. **Somente leitura na chegada.** Da home, ir a `/entities`: o aviso "Modo somente leitura / Atuando como" aparece e as
   ações de escrita estão desligadas.
3. **Auditoria.** Voltar ao admin pelo seletor de Ambiente e abrir a tela de auditoria: há uma linha "Acesso à conta de
   outro usuário" com o admin como autor e a pessoa como alvo. Repetir o atalho para a mesma pessoa em menos de 15
   minutos não cria segunda linha (mesma janela do seletor).
4. **Linhas sem a ação.** Abrir o menu da linha do próprio admin e de outro admin (se o seed tiver): só "Editar" (e
   "Arquivar" no outro admin).
5. **Usuário desativado.** "Ver conta" numa linha com "Ativo" desligado leva à área da pessoa sem erro.
6. **Saída pela landing (regra 10).** Depois de entrar pelo atalho, "Ver o site"/"Voltar ao site" encerra a
   impersonação; voltar ao `/admin/users` e usar o atalho de novo funciona.
7. **Teclado.** Tab até o gatilho do menu, Enter, setas até "Ver conta", Enter: mesmo resultado do clique, sem animação
   extra.
8. **Pisca entre clique e chegada.** Observar se a lista do admin perde as linhas de admin por um instante antes da
   navegação (Riscos). Registrar o que se vê; não reprova se for igual ao seletor de Ambiente na mesma tela.

Combinações: claro e escuro, 1440 px e 390 px (no mobile, o menu de ações abre dentro da tabela com rolagem
horizontal), os 3 idiomas no rótulo do item ("Ver conta", "View account", "Ver cuenta").

`/impeccable audit` em `/admin/users` com o menu aberto e na home comum de chegada. Gate de 6 perguntas da
`docs/DESIGN.md` §5.

Nada aqui depende de infra externa além dos emuladores locais.

## 10. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **"Ver conta" aparece só em linhas de usuário comum**
  Na lista `/admin/users`, o menu de ações de toda linha com tipo "Usuário" tem o item "Ver conta", entre "Editar" e
  "Arquivar". Linhas com tipo "Administrador", inclusive a do próprio admin logado, não têm o item. A regra depende só
  do tipo da linha e já vale no primeiro render, sem esperar nenhuma request.

- [ ] **Usuário desativado ou sem e-mail confirmado mostra a ação**
  Uma linha comum com o switch "Ativo" desligado continua com "Ver conta", e o atalho abre a área da pessoa sem erro,
  porque a API aceita o alvo (só recusa admin e arquivado). O mesmo vale para quem ainda não confirmou o e-mail: o guard
  dispensa essa exigência quando o admin personifica.

- [ ] **O atalho abre a home do usuário no `split`**
  Com `NEXT_PUBLIC_APP_LAYOUT` ausente ou `split`, escolher "Ver conta" leva a `/{locale}` (ex.: `/pt-br`) numa navegação
  só, sem passar por `/admin` de novo. Os cookies `bp:panel-request-role` e `bp:impersonate-firebase-uid` ficam com
  `common` e o `reference_id` da pessoa.

- [ ] **O atalho abre a home do usuário no `single`**
  Com `NEXT_PUBLIC_APP_LAYOUT=single`, o mesmo clique leva a `/{locale}/dashboard`, dentro da zona do painel, com o
  `TopNavbar` da área comum. Os cookies ficam iguais aos do `split`, e a landing em `/{locale}` não é visitada no
  caminho.

- [ ] **O seletor mostra a pessoa escolhida na chegada**
  Ao chegar, o seletor "Atuando como" mostra o nome da pessoa da linha clicada, já no primeiro paint, antes de a lista
  de usuários do seletor carregar. Sem nome de exibição, mostra o e-mail; sem os dois, os 8 primeiros caracteres do
  identificador, exatamente como o seletor faria.

- [ ] **Estado idêntico ao do seletor**
  Entrar pelo atalho e entrar pelo seletor (Ambiente "Painel do usuário"/"Área do usuário" e a mesma pessoa em
  "Atuando como") produzem os mesmos cookies, o mesmo nome no seletor e as mesmas telas. O cache de dados do sujeito
  anterior é descartado nos dois casos.

- [ ] **Somente leitura na chegada**
  Na área da pessoa, as telas com ação de escrita (ex.: `/entities`) mostram o aviso de somente leitura e as ações ficam
  desligadas. Uma escrita forçada pela rede continua recusada pela API com 403
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY`, como já acontece com o seletor.

- [ ] **Acesso registrado na auditoria**
  O primeiro acesso pela home gera um evento `impersonation.session` com o admin como autor e a pessoa como alvo,
  visível na tela de auditoria como "Acesso à conta de outro usuário" (en: "Acted on another user's account", es:
  "Acceso a la cuenta de otro usuario"). Repetir o atalho para a mesma pessoa dentro de 15 minutos não cria linha nova,
  igual ao seletor.

- [ ] **Clique repetido não dispara duas trocas**
  O menu fecha ao escolher o item, então não há como clicar duas vezes no mesmo "Ver conta". O histórico do navegador
  ganha uma entrada só para a home comum, e o botão "voltar" leva a `/admin/users`, que manda de volta à área comum
  enquanto a impersonação estiver ativa (comportamento existente do layout do admin).

- [ ] **Alvo que deixou de ser válido**
  Se a pessoa foi arquivada ou promovida a admin em outra aba depois de a lista carregar, o clique ainda navega; a API
  responde 403 `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` e o seletor passa ao primeiro usuário comum, pela regra
  existente de nunca ficar vazio. O nome no seletor é sempre o da pessoa cujos dados estão na tela.

- [ ] **Ir ao site encerra a impersonação**
  Depois de entrar pelo atalho, "Ver o site" (`split`) ou "Voltar ao site" (`single`) devolve o admin ao painel admin,
  como manda a regra 10. Voltar à lista e usar "Ver conta" de novo leva à mesma pessoa.

- [ ] **Texto nos três idiomas**
  O item mostra "Ver conta" em pt-br, "View account" em en e "Ver cuenta" em es, lido do dicionário. O teste de
  paridade passa e nenhuma string fica solta no JSX.

- [ ] **Teclado e foco**
  Com o teclado (Tab até o gatilho, Enter, setas, Enter), o atalho funciona como o clique. O item tem foco visível do
  `DropdownMenuItem` e nada anima por causa da ação de teclado.

- [ ] **Tema e responsivo**
  Em claro e escuro, a 1440 px e a 390 px, o item tem ícone e texto legíveis, sem corte, e o menu abre ancorado no
  gatilho da linha. A home de chegada não quebra com nome de exibição longo no seletor (compacto no `single`).

---

# Etapa 2: blueprint técnico

## 10.1 Contrato

Sem mudança no SDK. Assinatura usada, já existente (`AuthRequestPanelContext.tsx:39-42`):

```ts
setPanelEnvironment: (
    role: UserRoleLevel,
    target?: { uid: string; label: string | null }
) => void;
```

## 10.2 API

Sem rota nova. Tabela de erros que o fluxo pode encontrar (todos existentes, com entrada em `apiErrors`):

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` | 403 | alvo arquivado ou promovido a admin depois de a lista carregar |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | escrita forçada enquanto personifica (`apps/api/(shared)/lib/impersonation-read-only.ts:27-30`) |

## 10.3 Persistência

N/A.

## 10.4 Front

Árvore de arquivos:

```
apps/app/
  shared/lib/impersonationTarget.ts                       (novo)
  shared/components/ui/PanelNavbarControls.tsx            (usa o helper nas opções)
  app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx
  __tests__/impersonationTarget.test.ts                   (novo)
  __tests__/usersListViewAccount.test.tsx                 (novo)
  __tests__/usersListArchiveLabels.test.tsx               (mock do hook)
  __tests__/usersListLastAccess.test.tsx                  (mock do hook)
  __tests__/usersListSessionsNotRevoked.test.tsx          (mock do hook)
packages/internationalization/translations/apps/app/pages/admin/users.ts
docs/AUTH-PANEL.md                                        (uma frase na regra 3 da §5)
```

### `apps/app/shared/lib/impersonationTarget.ts` (novo)

```ts
import type { UserWithAuthDTO } from "@repo/sdk/src/types";

const REFERENCE_ID_PREVIEW_LENGTH = 8;

export type ImpersonationTarget = { uid: string; label: string };

export function impersonationTargetOf(
    user: Pick<UserWithAuthDTO, "reference_id" | "displayName" | "email">
): ImpersonationTarget {
    return {
        uid: user.reference_id,
        label:
            user.displayName?.trim() ||
            user.email?.trim() ||
            user.reference_id.slice(0, REFERENCE_ID_PREVIEW_LENGTH),
    };
}
```

### `PanelNavbarControls.tsx` (pseudo-diff)

```diff
-const REFERENCE_ID_PREVIEW_LENGTH = 8;
+import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";
 ...
-        return Array.from(uniqueUsersByReferenceId.values()).map((user) => ({
-            value: user.reference_id,
-            label:
-                user.displayName?.trim() ||
-                user.email?.trim() ||
-                user.reference_id.slice(0, REFERENCE_ID_PREVIEW_LENGTH),
-        }));
+        return Array.from(uniqueUsersByReferenceId.values()).map((user) => {
+            const target = impersonationTargetOf(user);
+            return { value: target.uid, label: target.label };
+        });
```

### `UsersListClient.tsx` (pseudo-diff)

```diff
+import { UserRoleLevel } from "@repo/auth/types";
+import { EyeIcon } from "lucide-react";
+import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";
+import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
 ...
     const { user: signedInUser } = useAuth();
+    const { setPanelEnvironment } = useAuthRequestPanel();
 ...
             render: (_: unknown, record: UserWithAuthDTO) => (
                 <ActionsMenu
                     deleteLabels={{ ... }}
+                    items={
+                        record.type === UserType.COMMON
+                            ? [
+                                  {
+                                      icon: <EyeIcon aria-hidden className="size-4" />,
+                                      key: "view-account",
+                                      label: adminUsersList.viewAccount,
+                                      onClick: () =>
+                                          setPanelEnvironment(
+                                              UserRoleLevel.COMMON,
+                                              impersonationTargetOf(record)
+                                          ),
+                                  },
+                              ]
+                            : undefined
+                    }
                     onDelete={...}
                     onEdit={...}
                 />
```

Ponto de atenção: o `ActionsMenu` só desenha o separador antes de "Arquivar" quando há item antes dele
(`action-menu.tsx:164`, `:211`). Com "Editar" sempre presente, nada muda nas linhas de admin.

### Teste de componente (esqueleto)

```tsx
// apps/app/__tests__/usersListViewAccount.test.tsx
const { pushMock, refreshMock, actionsMenuSpy, listUsersMock, authMock } = vi.hoisted(...);
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock, refresh: refreshMock }),
    useParams: () => ({ locale: "pt-br" }),
}));
// mesmos mocks de useListUsers, useUserCrud, @repo/auth/provider e design-system de usersListArchiveLabels

function renderList() {
    const queryClient = new QueryClient();
    const store = createPanelStore({ profileKind: "admin", panelRequestRole: UserRoleLevel.ADMIN, impersonatedFirebaseUid: null });
    render(
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={store}><UsersListClient /></PanelStoreContext.Provider>
        </QueryClientProvider>
    );
    return { queryClient, store };
}

it.each([
    ["split", "/pt-br"],
    ["single", "/pt-br/dashboard"],
])("Ver conta no %s grava o alvo e abre %s", (layout, path) => {
    vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
    givenUsers([user({ reference_id: "uid-ana", displayName: "Ana" })]);
    const { store } = renderList();
    viewAccountItem().onClick();
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith(path);
    expect(refreshMock).not.toHaveBeenCalled();
    expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.COMMON);
    expect(cookie(IMPERSONATE_UID_COOKIE)).toBe("uid-ana");
    expect(store.getState().impersonatedLabel).toBe("Ana");
});
```

## 10.5 i18n

```ts
// packages/internationalization/translations/apps/app/pages/admin/users.ts
"pt-br": { list: { ..., viewAccount: "Ver conta", ... } },
en:      { list: { ..., viewAccount: "View account", ... } },
es:      { list: { ..., viewAccount: "Ver cuenta", ... } },
```

## 10.6 Documentação

`docs/AUTH-PANEL.md` §5, regra 3, ganha uma frase: o "Ver conta" da lista de usuários do admin é outra entrada para a
mesma troca (`setPanelEnvironment(COMMON, alvo)`), só aparece em linha de usuário comum e chega à home comum de cada
modo. Sem isso, a próxima pessoa que mexer no seletor não sabe que existe um segundo ponto de entrada.

## 10.7 Ordem de implementação e commit

O `/review` decide o plano final de commits. A ordem sugerida, um commit por pacote e com cada commit verde:

1. `feat(internationalization): add the view account label to the admin users list` (a chave nos 3 idiomas; entra
   antes do app para o typecheck do app passar no commit seguinte).
2. `refactor(app): share the impersonation target label between the picker and the users list` (helper + teste +
   `PanelNavbarControls`).
3. `feat(app): open a common user's account from the admin users list` (`UsersListClient`, teste novo e mocks nos 3
   testes existentes).
4. `docs: describe the view account shortcut in AUTH-PANEL`.
5. `docs(features): admin-user-view-shortcut` (artefatos do fluxo, por último).

## 10.8 Env e config

Nenhuma variável nova. O fork não configura nada para ter o atalho.

---

## Riscos

| Risco | Impacto | Mitigação |
|-------|---------|-----------|
| O `resetQueries` refaz a lista do admin no contexto comum antes de a navegação terminar, e as linhas de admin podem sumir por um instante | visual, por frações de segundo; nenhum dado errado chega à home | comportamento idêntico ao do seletor de Ambiente na mesma tela; o `/test` registra (fluxo 8). Corrigir é mudar o `switchSubject`, fora do corte |
| Os 3 testes existentes da lista quebram porque o componente passa a usar `useAuthRequestPanel` | CI vermelho | o plano inclui o `vi.mock` do hook nos três |
| Alvo velho (arquivado/promovido em outra aba) cai no primeiro usuário comum | o admin vê outra pessoa, com o nome certo no seletor | regra 2 da §5, já existente; pergunta 4 |
| Rótulo do seletor e do atalho divergirem | nome diferente antes e depois de a lista carregar | helper único `impersonationTargetOf` |

## Pré-requisitos manuais de infra

Nenhum. Sem env, índice, regra do Firestore, webhook ou serviço novo. Nada vai para `docs/PRE-PRODUCTION.md`.

## Referências não lidas

- O protótipo que o usuário validou em 2026-12-17 (citado na spec, "Evidência de mercado"). Não está no repo. O plano
  segue o texto da spec; posição e ícone do item vêm do padrão do `ActionsMenu` e do precedente dos convites.
- ThinkUI e Uizze não foram consultados: sem chave nesta rodada, e a mudança é um item num menu que já existe.

## Perguntas em aberto

Rodada autônoma: cada item traz a opção adotada e o porquê. O usuário pode revisar depois.

1. **Qual ação do painel o atalho chama?**
   Adotada: `setPanelEnvironment(UserRoleLevel.COMMON, alvo)`. É o que o seletor de Ambiente dispara ao trocar para a
   área do usuário, chama o mesmo `store.setImpersonatedUser` que a spec cita e faz um `push` direto ao
   `commonHomePath`. Descartada: `setImpersonatedUser` do hook, que faz `router.refresh()` na própria lista e depende do
   redirect do layout do admin, com um salto a mais pelo servidor. Critério: padrão do repo ("uma navegação por
   troca", §5).

2. **Usuário desativado mostra "Ver conta"?**
   Adotada: sim. A API aceita o alvo (só olha `type` e `deletedAt`) e o seletor já oferece essa pessoa. Segue a
   recomendação da spec. Descartada: esconder, que criaria uma regra que nem a API nem o seletor têm.

3. **Extrair o rótulo do alvo para um helper compartilhado?**
   Adotada: sim, `impersonationTargetOf` em `shared/lib/impersonationTarget.ts`, usado pelo seletor e pela lista. Sem
   isso, a regra de rótulo fica copiada em dois lugares e o nome pode mudar quando a lista do seletor termina de
   carregar. Custo: 6 linhas a menos no `PanelNavbarControls`. Descartada: duplicar a expressão na lista.

4. **Alvo que deixou de ser válido entre o carregamento da lista e o clique.**
   Adotada: nenhum tratamento novo. O seletor já troca para o primeiro usuário comum (regra 2 da §5) e mostra o nome
   de quem está na tela. Descartada: validar o alvo antes de navegar, que exigiria uma request nova ou uma mensagem
   nova para um caso de corrida raro. Critério: menor raio de impacto.

5. **Ícone e posição do item.**
   Adotada: `EyeIcon`, entre "Editar" e "Arquivar" (a posição que o `ActionsMenu` dá a `items`). Descartada: um botão
   próprio na linha, fora do menu, que mudaria a coluna de ações de todas as linhas e foge do padrão do `ActionsMenu`.

6. **Documentar o atalho na `docs/AUTH-PANEL.md`?**
   Adotada: sim, uma frase na regra 3 da §5. É a fonte da regra de negócio da impersonação, e o atalho é uma segunda
   entrada para a mesma troca. Descartada: deixar só no código.
