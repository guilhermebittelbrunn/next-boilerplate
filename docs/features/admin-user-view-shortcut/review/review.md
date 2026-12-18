# Revisão: atalho "Ver conta" na lista de usuários do admin

Passo 4 do `/cycle`, rodada autônoma, sem perguntas ao usuário. Diff revisado: working tree contra `3144287`.
Leitura de código e gates estáticos; nada foi executado no navegador e a suíte de testes não rodou.

## Branch

- `feat/app-layout-single-domain`, reutilizada. Foi o usuário quem pediu esta branch para o `/cycle`, e ela já carrega
  as entregas do modo de uso (`app-layout-single-domain`, `single-layout-top-navigation`, `landing-session-awareness`,
  `kickoff-app-layout-decision`). O destino do atalho no modo `single` (`commonHomePath`) só existe aqui.
- Regex do padrão de branch: `branch OK: feat/app-layout-single-domain` (forma sem `project`, aceita para vários apps).
- Nenhuma branch criada ou renomeada.

## Escopo do diff

| Assunto | Arquivos |
|---------|----------|
| (a) feature | `UsersListClient.tsx`, `PanelNavbarControls.tsx`, `shared/lib/impersonationTarget.ts` (novo), 2 testes novos, 3 testes ajustados, `users.ts` do dicionário, `docs/AUTH-PANEL.md`, `docs/features/admin-user-view-shortcut/` |
| (b) auditoria da rodada | `specs/BACKLOG.md`, `specs/reference/AUDIT.md`, `specs/features/{firebase-rules-deploy-ci,firestore-data-migrations,admin-user-view-shortcut}.md` |

O assunto (b) foi lido só para procurar segredo e montar o plano de commits.

## Revisão: admin-user-view-shortcut

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `develop/handoff.md` ("Skills de design") não responde o gate de 6 perguntas de `docs/DESIGN.md` §5 item a item:
  adia o gate inteiro para o `/test` (regra: checklist §5.1, último item). As respostas que a leitura do código
  sustenta estão em "Gate de 6 perguntas" abaixo; o resto ficou em "Verificar no `/test`". Nenhuma mudança de código.

### 🟢 Sugestão / nit

- `apps/app/__tests__/usersListViewAccount.test.tsx:189` chamava `cleanup()` no `beforeEach`, repetindo o
  `afterEach(cleanup)` do `apps/app/vitest.setup.ts:6` (regra: checklist §6, arquivo novo não repete o cleanup).
  Corrigido: a chamada saiu e o Biome removeu o import que sobrou.
- O item navega por `router.push` dentro de um `DropdownMenuItem`, então Cmd/Ctrl+clique não abre em outra aba
  (`web-design-guidelines`, "Links use `<a>`"). Fica como está: a ação grava cookies e troca o sujeito antes de
  navegar, e abrir em outra aba não teria esse efeito. É o mesmo comportamento do seletor de Ambiente.

### ✅ OK

- **A API espelha o que a UI esconde.** A UI oferece o item só quando `record.type === UserType.COMMON`
  (`UsersListClient.tsx:200`), e o servidor decide de forma independente em `resolveAuthRequestContext`:
  - alvo admin: `AUTH_REQUEST_IMPERSONATION_TARGET_INVALID` (`apps/api/(shared)/lib/auth-request-context.ts:72-73`,
    que relê o perfil do alvo no Firestore e exige `type === COMMON`);
  - o próprio admin como alvo: `AUTH_REQUEST_IMPERSONATION_REQUIRED` (`:68-69`);
  - usuário comum forjando os headers: `AUTH_REQUEST_IMPERSONATION_FORBIDDEN` (`:47-52`);
  - perfil arquivado: `findByReferenceId` filtra `deletedAt == null`
    (`apps/api/(shared)/repositories/user.repository.ts:58`), então o alvo cai em `TARGET_INVALID`.
- **Somente leitura não tem desvio.** `assertReadOnlyWhileImpersonating` roda antes do handler nos dois guards
  (`apps/api/app/(guards)/common-panel.ts:149`, `apps/api/app/(guards)/admin.ts:65`) e recusa todo método fora de
  `GET`/`HEAD`/`OPTIONS` (`impersonation-read-only.ts:5`, `:23`) com `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
- **Auditoria.** `recordImpersonationSession` é gravada pelo guard comum sempre que `isImpersonating`
  (`common-panel.ts:176`), e `isImpersonating` sai só dos headers (`auth-request-context.ts:141`). O atalho grava o
  mesmo par de cookies e headers que o seletor, então chega ao guard pelo mesmo caminho. Nada no diff toca API, SDK ou
  guard.
- **`security-audit` (modo orientação, focado no diff).** O atalho não cria fronteira nova: é estado do cliente que já
  existia (`setPanelEnvironment`, `AuthRequestPanelContext.tsx:208-238`), agora acionado de mais um lugar. Quem
  consegue chegar à lista é o admin, que já podia fazer a mesma troca pelo seletor. Nenhum principal, recurso ou
  efeito novo. Sem achado.
- **Mesma troca do seletor.** `setPanelEnvironment(COMMON, alvo)` grava o alvo antes do papel, faz `resetQueries` e um
  único `router.push` para `withLocalePath(locale, "/")` (`AuthRequestPanelContext.tsx:213-233`), que resolve para
  `commonHomePath` (`apps/app/shared/lib/localePath.ts:23`). A frase nova da `docs/AUTH-PANEL.md` bate com o código.
- **Helper compartilhado.** `impersonationTargetOf` reproduz a regra de rótulo que estava inline no seletor (nome,
  depois e-mail, depois os 8 primeiros caracteres do `reference_id`); `PanelNavbarControls.tsx:91` passou a usá-lo sem
  mudar o valor gerado.
- **i18n.** `viewAccount` no bloco `list` dos 3 idiomas ("Ver conta", "View account", "Ver cuenta"), lido via
  `adminUsersList`, nome descritivo. Nenhuma string solta no JSX.
- **`web-design-guidelines` no item.** Ícone com `aria-hidden`; o nome acessível vem do texto do item; foco, teclado e
  hover vêm do `DropdownMenuItem` do Radix (`focus:bg-accent`). O `className="size-4"` no ícone segue o mesmo formato
  dos itens extras de `OrganizationMembersTable.tsx` e `OrganizationInvitationsTable.tsx`. Sem `transition-all`, sem
  animação nova. O separador antes de "Arquivar" já existia (`hasLeadingItems` no `ActionsMenu`).
- **Testes.** Os dois arquivos novos importam de `vitest` explicitamente, não usam `toBeInTheDocument` e mockam nas
  bordas (`@/shared/lib/client`, `next/navigation`, design system). O teste do item usa o store real e o
  `useAuthRequestPanel` real, e mede cookies, store, cache descartado e um único `push` nos dois layouts.
- **Comentários.** Nenhum comentário novo no código, nenhuma referência ao fluxo.
- **Corte da spec.** Os 5 itens do corte estão no código ou dependem só do caminho existente (aviso de somente leitura
  e auditoria). Divergência já registrada no `STATE.md`: a spec cita `setImpersonatedUser` e a implementação usa
  `setPanelEnvironment`, que chama o mesmo método do store e navega direto.

### 👁 Verificar no `/test`

Cada item vale para `NEXT_PUBLIC_APP_LAYOUT=split` e `=single`.

1. **Auditoria ponta a ponta (maior risco, sustenta o item 4 do corte).** Repro: entrar como admin, abrir
   `/pt-br/admin/users`, "Ver conta" numa linha comum; conferir no Firestore do emulador um evento
   `impersonation.session` com o admin como autor e a pessoa como alvo. Repetir em menos de 15 minutos e contar que
   não nasceu outro.
2. **Somente leitura na chegada.** Repro: depois do atalho, abrir `/entities`; o aviso aparece e as ações ficam
   desligadas. Forçar um `POST /entities` com os headers da sessão: 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.
3. **Destino e navegação única.** Repro: URL final `/pt-br` no `split` e `/pt-br/dashboard` no `single`; o histórico
   tem uma entrada nova só.
4. **Cookies.** Repro: depois do clique, `bp:panel-request-role=common` e
   `bp:impersonate-firebase-uid=<reference_id>` no navegador.
5. **Seletor "Atuando como" no primeiro paint**, com o nome da pessoa; no `single`, o gatilho compacto do `TopNavbar`
   com um nome longo não quebra.
6. **Menu real.** O teste mocka o `ActionsMenu`. Repro: abrir o menu de uma linha comum e ver Editar, Ver conta,
   separador, Arquivar; linha de admin (própria e de outro) sem "Ver conta"; o menu fecha ao selecionar.
7. **Teclado.** Tab até o gatilho, Enter, setas, Enter em "Ver conta" leva ao mesmo resultado do clique.
8. **Usuário desativado.** O atalho numa linha com "Ativo" desligado abre a área sem erro.
9. **"Pisca" da lista do admin** entre o clique e a navegação (o `resetQueries` refaz a lista no contexto comum).
   Registrar; é o mesmo efeito do seletor de Ambiente.
10. **Visual.** Claro e escuro, 1440 px e 390 px, rótulo nos 3 idiomas; responder as perguntas 2 e 3 do gate.

## Gate de 6 perguntas (`docs/DESIGN.md` §5)

1. Específico: é um item de menu de suporte ligado à impersonação do painel deste boilerplate; não há layout novo.
2. Evidência: passo pulado, sem referência externa. A decisão de posição (entre Editar e Arquivar) seguiu o padrão
   dos outros `ActionsMenu` do repo.
3. Estados: o item não tem estado de dado próprio; a lista já cobre carregando, vazio e erro. Não foi visto
   renderizado (item 10 acima).
4. Conteúdo: nenhum nome de exemplo no markup; os nomes de exemplo estão só nos testes (`example.com`).
5. Hierarquia: "Arquivar" continua isolado pelo separador e em vermelho; "Ver conta" fica no grupo neutro.
6. Limites: nada renderizado nesta etapa; a lista "Verificar no `/test`" é o que falta.

## Correções aplicadas

| Arquivo | O que mudou |
|---------|-------------|
| `apps/app/__tests__/usersListViewAccount.test.tsx` | Saiu o `cleanup()` do `beforeEach` e o import de `cleanup`, que o `vitest.setup.ts` já faz depois de cada teste |

## Raio de impacto

- `impersonationTargetOf` tem dois consumidores: `PanelNavbarControls` (opções do seletor) e `UsersListClient` (alvo
  do atalho). Mudar a regra de rótulo muda os dois.
- `UsersListClient` passou a consumir `useAuthRequestPanel`, o que obrigou o `vi.mock` nos 3 testes existentes da
  lista. Outro teste que renderize a lista sem o provider do painel vai precisar do mesmo mock.
- Chave nova `apps.app.pages.admin.users.list.viewAccount`; nenhuma chave renomeada ou removida.
- SDK, API, `error.code` e design system sem mudança.

## Lacunas de teste

| Lacuna (vinda do handoff) | Veredito |
|---------------------------|----------|
| Nenhum teste prova a auditoria ponta a ponta a partir do atalho | Continua aberta. O guard tem teste próprio na API; o elo cliente → header → guard é o item 1 do `/test` |
| Clique real no `DropdownMenuItem` e fechamento do menu | Continua aberta, item 6 do `/test` |

Nenhuma lacuna nova.

## Decisões em aberto

Nenhuma.

## Gates estáticos

| Gate | Resultado | Origem |
|------|-----------|--------|
| `pnpm check` | 1516 arquivos, sem erro | rodado nesta etapa, depois da correção |
| `pnpm --filter app typecheck` | sai 0 | rodado nesta etapa, depois da correção |
| Paridade de i18n | 8 arquivos, 74 testes passando | número do handoff; o dicionário não mudou nesta etapa |
| `pnpm --filter app test` | 222 arquivos, 2004 testes | número do handoff; não rodado aqui (é do `/test`) |

## Segredo

Varri a pasta da feature e o diff de `specs/` atrás de senha, token, chave e e-mail real. Nada encontrado: as
ocorrências são nomes de variável (`CRON_SECRET`) sem valor e e-mails `@example.com` nos testes.

## Plano de commits

Antes do primeiro: `git diff --cached --stat` precisa sair vazio. O commit 6 nasce do `/spec --close` (passo 5.1);
ele faz `git mv` da spec, que fica no índice, então confira o índice antes de cada commit.

1. `feat(internationalization): add the view account label to the admin users list`
   - `packages/internationalization/translations/apps/app/pages/admin/users.ts`
2. `refactor(app): share the impersonation target label between the picker and the users list`
   - `apps/app/shared/lib/impersonationTarget.ts`
   - `apps/app/__tests__/impersonationTarget.test.ts`
   - `apps/app/shared/components/ui/PanelNavbarControls.tsx`
3. `feat(app): add a view account shortcut to the admin users list`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx`
   - `apps/app/__tests__/usersListViewAccount.test.tsx`
   - `apps/app/__tests__/usersListArchiveLabels.test.tsx`
   - `apps/app/__tests__/usersListLastAccess.test.tsx`
   - `apps/app/__tests__/usersListSessionsNotRevoked.test.tsx`
4. `docs: describe the view account shortcut in AUTH-PANEL`
   - `docs/AUTH-PANEL.md`
5. `docs(specs): audit the backlog after the kickoff layout decision`
   - `specs/BACKLOG.md`
   - `specs/reference/AUDIT.md`
   - `specs/features/firebase-rules-deploy-ci.md`
   - `specs/features/firestore-data-migrations.md`
   - `specs/features/admin-user-view-shortcut.md`
6. `docs(specs): close admin-user-view-shortcut` (gerado pelo `/spec --close`)
   - `specs/features/admin-user-view-shortcut.md` → `docs/features/admin-user-view-shortcut/spec.md`
   - `specs/BACKLOG.md`, `specs/reference/AUDIT.md` (o que o fechamento mexer)
7. `docs(features): admin-user-view-shortcut`
   - `docs/features/admin-user-view-shortcut/STATE.md`
   - `docs/features/admin-user-view-shortcut/analyze/plan.md`
   - `docs/features/admin-user-view-shortcut/develop/handoff.md`
   - `docs/features/admin-user-view-shortcut/review/review.md`
   - `docs/features/admin-user-view-shortcut/test/*` (do `/test`)
   - sem o `spec.md`, que vai no commit 6

Título de PR sugerido: `feat(app): view account shortcut on the admin users list`. A branch carrega outras entregas e
ainda não tem PR; se a PR for aberta para a branch inteira, o título fica com quem abrir.

Commits realizados: _(preenchido pelo orquestrador)_
