# Revisão: landing que reconhece a sessão

Rodada autônoma do `/cycle` (passo 4). O diff revisado é o working tree contra `80c44071`. A auditoria do backlog
desta rodada (`specs/`) entrou só na varredura de segredo e no plano de commits.

Segunda passada (2026-12-17 19:58), pedida depois da rodada 1 do `/test`: o QA derrubou a decisão em aberto 1 com um
defeito medido no navegador. A correção está no segundo 🟡 e em "Correções aplicadas".

## Branch

- `feat/app-layout-single-domain`, reutilizada a pedido do usuário. Ela já está no remoto com os commits de
  `app-layout-single-domain` e `single-layout-top-navigation`, as duas dependências desta feature.
- Regex do padrão de `.claude/rules/git-commits.md`: `branch OK: feat/app-layout-single-domain`. A forma sem
  `project` vale porque a feature toca mais de um app.
- Nenhuma branch criada, nada renomeado.

## Revisão: landing-session-awareness

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

- `apps/app/shared/hooks/useSiteLink.ts:42` — no `single`, um clique com Ctrl, Cmd ou Shift em "Voltar ao site"
  personificando chamava `leaveImpersonation()`, que grava o papel `admin` nos cookies e no store sem navegar. Como o
  clique modificado abre a landing em outra aba, o documento atual ficava numa página da área comum com os headers de
  admin no `apiClient` e o cache do sujeito anterior na tela. **Corrigido**: clique modificado segue o caminho do
  `split` (`setPanelEnvironment(ADMIN)`, a aba atual vai para `/admin`). Regra 10 do `docs/AUTH-PANEL.md` atualizada.
- `apps/app/shared/hooks/useSiteLink.ts:52` — o mesmo estado inconsistente aparecia quando o formulário estava
  alterado: o clique gravava os cookies e só depois o navegador mostrava o aviso nativo de saída
  (`useUnsavedChangesGuard.ts:27`). Na primeira passada ficou como decisão em aberto, com a recomendação de aceitar.
  O `/test` (rodada 1) mediu o efeito em `next start` no `single`: quem escolhe ficar vê o seletor em "Administração",
  sem o aviso de somente leitura, com a entidade de outra pessoa no formulário e o "Salvar" habilitado; o `PUT` sai com
  os headers do admin e a API responde 403. **Corrigido na segunda passada**: no `single`, o clique só arma a saída, e
  `leaveImpersonation()` roda no `pagehide` (`apps/app/shared/lib/leaveOnPageHide.ts`). Detalhes em "Correções
  aplicadas".
- `apps/web/proxy.ts:144` — rotas `/api/*` da landing não passam pelo Arcjet (comportamento que já existia para
  `POST`/`DELETE` da mesma rota). O `GET` novo, com um cookie qualquer e `Sec-Fetch-Site: same-origin` forjado por um
  cliente fora do navegador, gera duas chamadas à API por requisição. O rate limit da `apps/api` limita o volume,
  porque vale por ator e por endereço. Sem mudança; registrado para o `/deliver` (parte de segurança).

### 🟢 Sugestão / nit

- `apps/web/app/[locale]/components/header/sessionSlot.tsx:92` — o `DropdownMenuLabel` do e-mail era desenhado mesmo
  com `email` nulo, deixando uma linha vazia no menu. **Corrigido**: só aparece com e-mail.
- `apps/app/shared/components/ui/SidebarSiteLink.tsx:1` — o `sloplint` estático dá 1 `FAIL` 26a (sem
  `focus-visible` no arquivo); o handoff registrou 0 `FAIL`. É falso positivo: o anel vem do
  `sidebarMenuButtonVariants` (`focus-visible:ring-2`, `packages/design-system/components/ui/sidebar.tsx:512`).
- `apps/app/shared/components/ui/Sidebar.tsx:281` — no `split` sem `NEXT_PUBLIC_WEB_URL`, o `SidebarFooter` fica
  vazio, com o padding dele. É atalho aceito no handoff.
- `packages/auth/__tests__/sessionSummaryRoute.test.ts` — falta um caso com `Sec-Fetch-Site: same-site` (subdomínio
  irmão) e outro com `cross-site` sem `Origin` (o que um `<script src>` manda). O código recusa os dois
  (`isSameOriginRequest` só aceita `same-origin`), mas nenhum teste fixa isso.
- `apps/web/proxy.ts:29` — a CSP da landing libera `storage.googleapis.com` sempre, enquanto a do app só libera com
  Storage configurado e inclui o emulador. Com emulador, o avatar enviado gera relatório na landing, sem bloqueio
  (`REPORT_ONLY`). Desvio 2 do handoff, aceito.

### ✅ OK

- `packages/auth/session-routes.ts:214` (`sessionSummaryGET`): a checagem de origem roda antes de ler o cookie; a
  resposta 403 e as duas respostas 200 levam `Cache-Control: private, no-store` e `Vary: Cookie`; nenhum caminho
  escreve ou apaga cookie; sem `Access-Control-*`, então uma leitura cross-origin por `fetch` não passa do CORS do
  navegador, e o JSON não é executável como `<script>` (a requisição chega `cross-site` e recebe 403). Com Next 16 o
  `GET` de route handler não é cacheado, e ele lê `cookies()`.
- Leitura cross-site: `Origin` de outro host, `Origin: null` (o `new URL` lança) e ausência de `Origin` sem
  `Sec-Fetch-Site: same-origin` são recusados (`packages/auth/session.ts:100-112`).
- Dado pessoal: nome, e-mail, URL do avatar e papel, só para o dono do cookie, sem uid, token ou preferência. A URL
  assinada do Storage tem TTL e a resposta é `no-store`.
- Impersonação: o leitor monta um `Client` novo por leitura, com o cookie como Bearer e sem os headers `x-*`, então a
  landing sempre vê o admin como ele mesmo. `/account` aceita o admin sobre a própria conta sem impersonação
  (`acceptsCommonSubjectOrOwnAdmin`, `apps/api/app/(guards)/common-panel.ts:43`). `leaveImpersonation`
  (`AuthRequestPanelContext.tsx:253`) só reduz privilégio: grava `admin` pelo mesmo `setPanelRequestRole` que a troca
  de painel usa, que normaliza o par e descarta o alvo. A impersonação não tem estado no servidor, e a API decide por
  requisição a partir dos headers, então a regra 10 não abre caminho para manter impersonação fora da auditoria.
- O proxy do app trata `/api/*` sem exigir sessão de página (`apps/app/proxy.ts:200`), então o visitante recebe
  `200 { data: null }` e não um redirect para o sign-in.
- `resolvePanelHomeHref` devolve o mesmo valor de antes nos dois modos (`commonHomeSuffix()` é `""` no `split`). Os
  dois consumidores (`clientLayout.tsx`, `sign-in-form-client.tsx`) não mudam; o handoff citou só o primeiro.
- `fetch` cru em `landingSession.ts` vai para a rota da própria origem, não para a API; segue o padrão do
  `@repo/auth/provider`. A API continua só pelo SDK (`createSessionSummaryReader`, irmão de `createSessionAuthority`).
- i18n: `components.header.session` e `apps.app.shared.siteLink` nos três idiomas, mesma estrutura; nenhum
  `error.code` novo.
- `web-design-guidelines` em `sessionSlot.tsx` e `SidebarSiteLink.tsx`: ícones do `lucide-react` 0.548 saem com
  `aria-hidden="true"` por padrão; gatilho do avatar com `aria-label` montado só com as partes presentes; foco visível
  (`focus-visible:ring-[3px]`); entrada atrás de `motion-safe:`; `truncate` no nome e no e-mail; `AvatarImage` com
  `alt=""`. Achado único: o rótulo de e-mail vazio, corrigido.
- O `TopNavbar` só aparece na área comum do `single`, onde o link nunca abre aba nova; por isso o ícone não precisa
  do aviso de nova aba que o menu e a barra lateral têm.
- Gate de 6 perguntas respondido no handoff; skills de design puladas têm motivo.
- `docs/features/landing-session-awareness/` e o diff de `specs/` sem segredo: o único e-mail é `ana@example.com`,
  dado de exemplo do plano.

### 👁 Verificar no `/test`

- **Cabeçalhos de cache na resposta real** (maior risco: sustenta a garantia de que nenhuma CDN guarda a sessão de
  uma pessoa para outra). Repro: `curl -i -H 'Sec-Fetch-Site: same-origin' http://localhost:3001/api/auth/session`
  com e sem `Cookie`, e sem o cabeçalho (403). Conferir `Cache-Control: private, no-store` e `Vary: Cookie` nas três;
  no `single`, a mesma chamada pela porta 3001 tem de ser respondida pela `apps/app`.
- **Navegador manda `Sec-Fetch-Site: same-origin` no `GET` do cabeçalho.** Repro: aba de rede da home logada, nos dois
  modos; a requisição sai depois do load e volta 200 com `data` preenchido.
- **Admin vê nome e avatar na landing** (o `/account` sem headers `x-*` só foi provado com axios mockado). Repro:
  logar como admin com nome e foto, abrir a landing, conferir menu e iniciais.
- **Conta comum sem e-mail confirmado continua logada na landing** (`/auth/me` aceita, `/account` recusa). Repro:
  cadastro sem confirmar, abrir a landing.
- **Impersonação encerrada ao ir ao site.** Repro `single`: personificar, "Voltar ao site", a landing mostra o admin,
  "Área admin" leva ao `/admin` com barra lateral. Repro `split`: "Ver o site" abre aba nova e a aba do painel vai ao
  `/admin`. No `single`, Ctrl/Cmd+clique em "Voltar ao site" personificando deve levar a aba atual ao `/admin` e abrir
  a landing em outra aba. Remedir depois da segunda passada, porque no `single` a saída agora acontece no `pagehide`.
- **Formulário alterado + "Voltar ao site" + escolher ficar (remedir; derrubado na rodada 1).** Repro, `single` com
  `next start`: personificar, Entidades, editar uma entidade da pessoa personificada, alterar o Nome, clicar em
  "Voltar ao site" e escolher ficar. O `agent-browser` aceita o aviso sozinho, então simule "ficar" como na rodada 1
  (listener de clique em `window` que chama `preventDefault()` no link depois do `onClick`). Esperado: seletor ainda em
  "Área do usuário", aviso "Atuando como" visível, "Salvar" desabilitado, cookies `bp:panel-request-role=common` e
  `bp:impersonate-firebase-uid` com o uid da pessoa. Depois, clicar de novo em "Voltar ao site" e aceitar o aviso: a
  landing mostra o admin e os cookies ficam `admin`, sem o uid. Por último, na landing, voltar pelo botão do navegador:
  a aba deve ir ao `/admin` (com ou sem bfcache).
- **CLS da troca menor que 0,01** na home logada, 390 e 1440 px, três idiomas; caso apertado `es` com admin.
- **Lighthouse depois**, contra a tabela de base do handoff (home 87/100/100/100, CLS 0).
- **Sair pela landing derruba o app** (T12 nunca rodou): `DELETE` 200, cabeçalho volta ao visitante, foco em "Entrar"
  ou no `#main-content` abaixo de 768 px, painel manda ao sign-in na carga seguinte.
- **Firebase fora da landing**: aba de rede sem chunk do Firebase nem chamada a `identitytoolkit`/`securetoken`;
  build mantendo as páginas da landing como `●`.
- **Ícone do `TopNavbar`** a 1024 e 1280 px sem overflow; abaixo do breakpoint, item no `Sheet`.
- **Avatar do Google e avatar enviado** no menu da landing sem relatório de CSP.

## Correções aplicadas

| Arquivo | O que mudou |
|---------|-------------|
| `apps/app/shared/hooks/useSiteLink.ts` | `onClick` recebe o evento; clique com Ctrl, Cmd ou Shift no `single` chama `setPanelEnvironment(ADMIN)` em vez de `leaveImpersonation()`. Tipo `SiteLink.onClick` passou a `(event: MouseEvent<HTMLAnchorElement>) => void`. |
| `apps/web/app/[locale]/components/header/sessionSlot.tsx` | rótulo do e-mail só aparece quando há e-mail. |
| `docs/AUTH-PANEL.md` | regra 10 descreve o clique modificado no `single` e, na segunda passada, a saída no `pagehide`. |
| `apps/app/shared/lib/leaveOnPageHide.ts` (novo, segunda passada) | arma `leave` para o `pagehide`; a próxima `pointerdown` ou `keydown` na página desarma; `pagehide` com `persisted` deixa um `pageshow` que chama `restore` se a página voltar do bfcache. Só uma saída armada por vez. |
| `apps/app/shared/hooks/useSiteLink.ts` (segunda passada) | no `single`, clique sem modificador chama `leaveOnPageHide({ leave: leaveImpersonation, restore: () => setPanelEnvironment(ADMIN) })` em vez de `leaveImpersonation()`. |
| `apps/app/shared/providers/AuthRequestPanelContext.tsx` (segunda passada) | o comentário de `leaveImpersonation` deixou de dizer que ela roda no clique. |
| `apps/app/__tests__/siteLinkImpersonationExit.test.tsx` (novo, segunda passada) | contrato pelos cookies reais, com o store e o `useSiteLink` verdadeiros (6 casos). |
| `apps/app/__tests__/profileDropdownSiteLink.test.tsx` (segunda passada) | o caso do `single` passa a esperar `leaveImpersonation` só depois do `pagehide`. |

Antes e depois da correção de comportamento:

```ts
// antes
if (sameTab) {
    leaveImpersonation();
    return;
}
setPanelEnvironment(UserRoleLevel.ADMIN);

// depois
const keepsDocument = event.metaKey || event.ctrlKey || event.shiftKey;
if (sameTab && !keepsDocument) {
    leaveImpersonation();
    return;
}
setPanelEnvironment(UserRoleLevel.ADMIN);
```

Clique com o botão do meio não dispara `click`: abre a landing em outra aba e a impersonação continua na aba do
painel, que segue coerente.

### Segunda passada: a impersonação só termina quando o documento sai

O defeito que o `/test` mediu vinha da ordem dos eventos. No `single`, o `onClick` rodava antes do `beforeunload`, então
o cookie já estava trocado quando o navegador perguntava se a pessoa queria sair. Nenhum evento avisa que ela escolheu
ficar, e por isso o clique não pode decidir. O `pagehide` só dispara quando o documento sai de fato.

```ts
// antes (primeira passada)
if (sameTab && !keepsDocument) {
    leaveImpersonation();
    return;
}

// depois
if (sameTab && !keepsDocument) {
    leaveOnPageHide({
        leave: leaveImpersonation,
        restore: () => setPanelEnvironment(UserRoleLevel.ADMIN),
    });
    return;
}
```

Os quatro casos:

- **Navegação concluída**: o `pagehide` chama `leaveImpersonation()` e os cookies ficam `admin`, sem o alvo. A primeira
  requisição ao painel depois disso, que é o "Área admin" da landing, já sai sem impersonação. A landing não lê os
  cookies do painel (o leitor de sessão não manda headers `x-*`), então gravar no `pagehide` em vez do clique não muda o
  que ela mostra.
- **Navegação cancelada**: nada muda no clique. A saída fica armada e a próxima `pointerdown` ou `keydown` na página
  desarma; o próximo clique no link arma de novo.
- **Volta pelo bfcache**: a página volta com o estado anterior na memória, mas com a impersonação já encerrada pelo
  `pagehide`. O `pageshow` com `persisted` chama `setPanelEnvironment(ADMIN)`: o cache do sujeito anterior é descartado
  e a aba vai ao `/admin`, o mesmo destino do `split`.
- **Ctrl, Cmd ou Shift** e **`split`**: sem mudança, `setPanelEnvironment(ADMIN)` no clique.

Limites conhecidos, aceitos:

- Se a pessoa cancelar o aviso e fechar a aba sem tocar na página, o `pagehide` ainda encerra a impersonação. O efeito
  é a próxima abertura do painel cair no admin, o que só reduz privilégio.
- Se a pessoa clicar em outro lugar da página enquanto a landing carrega, a saída é desarmada e ela chega à landing
  ainda personificando no cookie. "Área admin" então devolve para a área comum, como antes desta feature.

**Medição** (estática, como cabe a esta etapa):

- `apps/app/__tests__/siteLinkImpersonationExit.test.tsx`, com `useSiteLink`, `useAuthRequestPanel` e o store reais e
  `document.cookie` do jsdom: 6 de 6 passam. Os casos são clique sem mudança de cookie, `pagehide` limpando o alvo,
  cancelamento seguido de interação sem mudança, bfcache levando ao `/admin`, Ctrl+clique no `single` e o `split`.
- Prova de que o teste pega o defeito: com o `useSiteLink` trocado temporariamente pelo código da primeira passada
  (`leaveImpersonation()` no clique), 3 dos 6 falham (clique, cancelamento e bfcache). O arquivo foi restaurado em
  seguida.
- O navegador real fica com o `/test`, no 👁 de formulário alterado acima.

## Raio de impacto

- `@repo/auth/types`: tipos novos (`SessionSummary`, `SessionSummaryReader`); nenhum tipo existente mudou.
- `@repo/auth/session-routes`: export novo `sessionSummaryGET`, consumido pelas duas rotas `app/api/auth/session`.
- `@repo/sdk`: módulo novo de servidor `src/client/sessionSummary.ts`; nenhuma action, DTO ou endpoint novo.
- `apps/web/shared/lib/pricingCta.ts`: `resolvePanelHref` novo; `resolvePanelHomeHref` com o mesmo valor para
  `clientLayout.tsx` e `sign-in-form-client.tsx`.
- `AuthRequestPanelContextValue.leaveImpersonation` e `SiteLink.onClick` (assinatura nova): consumidores só dentro da
  `apps/app` (`ProfileDropdown`, `SidebarSiteLink`, `TopNavbar`), todos passando o evento do `<a>`.
- `GlobalSidebar.footer` opcional; sem a prop, nada muda.
- CSP da landing: `img-src` com duas origens novas; `connect-src` igual.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Estado logado nunca renderizado em navegador real (CLS, tema, largura) | aberta, para o `/test` |
| T12 (`crossAppSignOut.spec.ts`) nunca rodou | aberta, para o `/test` ou o job `e2e` do CI |
| `authApi.me()` + `account.me()` contra a API real (admin, conta sem confirmação) | aberta, vira 👁 acima |
| Clique modificado no `single` personificando (correção desta revisão) | fechada: o `/test` adicionou Ctrl, Cmd e Shift em `profileDropdownSiteLink.test.tsx`, e `siteLinkImpersonationExit.test.tsx` cobre Ctrl pelos cookies |
| Cancelamento do aviso de saída e volta pelo bfcache | fechada no unitário (`siteLinkImpersonationExit.test.tsx`); o navegador real continua no 👁 |
| `Sec-Fetch-Site: same-site` e `cross-site` sem `Origin` no `sessionSummaryGET` | nova, aberta: dois casos em `sessionSummaryRoute.test.ts` |

## Decisões em aberto

Nenhuma. A decisão 1 da primeira passada foi resolvida na segunda: o `/test` mostrou dado errado na tela com a opção
(a), e a correção adotou a (b).

### Resolvida

1. **Impersonação encerrada antes do aviso de saída.** No `single`, com formulário alterado, o clique em "Voltar ao
   site" já gravou os cookies de admin quando o navegador pergunta se a pessoa quer sair. Se ela ficar, o painel
   mostra a página comum com headers de admin. Opções: (a) aceitar, porque formulário alterado sob impersonação é raro
   (a impersonação é só leitura) e o próximo clique de navegação conserta; (b) encerrar a impersonação no `pagehide`
   em vez do clique, com o custo de um listener que precisa ser removido se a navegação for cancelada.
   A primeira passada recomendou (a). O `/test` achou dado errado na tela, e a segunda passada implementou (b) com o
   desarme na próxima interação, que resolve o listener esquecido.

## Gates

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm turbo run typecheck --filter=@repo/auth --filter=@repo/sdk --filter=web --filter=app --filter=@repo/internationalization --filter=e2e` | 6/6 ok (4 do cache, `web` e `app` executados depois das correções) |
| Lint | `pnpm check` | `Checked 1510 files in 1671ms. No fixes applied.` |
| Paridade i18n | `pnpm turbo run test --filter=@repo/internationalization` | 8 arquivos, 74 testes ok (cache; i18n não mudou) |
| `sloplint` estático | `sloplint.mjs <tsx> --scope component` | `sessionSlot.tsx` 0 FAIL, 2 REFLEX; `SidebarSiteLink.tsx` 1 FAIL (falso positivo, ver 🟢), 1 REFLEX |

Segunda passada, depois da correção do `pagehide`:

| Gate | Comando | Resultado |
|------|---------|-----------|
| Lint | `pnpm check` | `Checked 1512 files in 846ms. No fixes applied.` |
| Typecheck | `pnpm --filter app typecheck` | ok, sem erro |
| Testes do app afetados | `vitest run` em `siteLinkImpersonationExit`, `profileDropdownSiteLink`, `sidebarSiteLink`, `topNavbar`, `authRequestPanel` | 5 arquivos, 50 testes ok |

A suíte inteira não rodou aqui (é do `/test`). Os números do handoff valem para o código antes das correções:
web 502 testes, app 1984, auth 280, sdk 41.

## Plano de commits

Ordem: `auth` antes do `sdk`, porque `packages/sdk/src/client/sessionSummary.ts` importa `SessionSummaryReader` de
`@repo/auth/types`, e o commit do SDK não passaria no typecheck sem ele. O i18n vem antes dos apps, porque
`sessionSlot.tsx`, `header/index.tsx` e `useSiteLink.ts` leem `components.header.session` e
`apps.app.shared.siteLink`, e o `e2e` lê a cópia do cabeçalho; assim cada commit fica verde sozinho.

1. `feat(auth): add the session summary route handler`
   - `packages/auth/types.ts`
   - `packages/auth/session-routes.ts`
   - `packages/auth/__tests__/sessionSummaryRoute.test.ts`
2. `feat(sdk): add a server-side session summary reader`
   - `packages/sdk/src/client/sessionSummary.ts`
   - `packages/sdk/__tests__/sessionSummary.test.ts`
3. `feat(internationalization): add the landing session and site link copy`
   - `packages/internationalization/translations/components/header/index.ts`
   - `packages/internationalization/translations/apps/app/shared/siteLink.ts`
   - `packages/internationalization/translations/apps/app/shared/index.ts`
4. `feat(app): answer the session summary on GET /api/auth/session`
   - `apps/app/app/api/auth/session/route.ts`
   - `apps/app/lib/server/sessionSummaryReader.ts`
5. `feat(app): end impersonation when the panel links to the site`
   - `apps/app/shared/lib/siteHomeUrl.ts`
   - `apps/app/shared/lib/leaveOnPageHide.ts`
   - `apps/app/shared/hooks/useSiteLink.ts`
   - `apps/app/shared/providers/AuthRequestPanelContext.tsx`
   - `apps/app/__tests__/siteHomeUrl.test.ts`
   - `apps/app/__tests__/authRequestPanel.test.tsx`
   - `apps/app/__tests__/siteLinkImpersonationExit.test.tsx`
6. `feat(app): link the panel back to the site from the menu, sidebar and top bar`
   - `apps/app/shared/components/ui/ProfileDropdown.tsx`
   - `apps/app/shared/components/ui/Sidebar.tsx`
   - `apps/app/shared/components/ui/SidebarSiteLink.tsx`
   - `apps/app/shared/components/ui/TopNavbar.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/sidebar.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/sidebar.tsx`
   - `apps/app/__tests__/profileDropdownSiteLink.test.tsx`
   - `apps/app/__tests__/profileDropdownHelpLink.test.tsx`
   - `apps/app/__tests__/sidebarSiteLink.test.tsx`
   - `apps/app/__tests__/topNavbar.test.tsx`
7. `feat(web): answer the session summary on GET /api/auth/session`
   - `apps/web/app/api/auth/session/route.ts`
   - `apps/web/shared/lib/sessionSummaryReader.ts`
8. `feat(web): show the signed-in session in the landing header`
   - `apps/web/shared/lib/landingSession.ts`
   - `apps/web/shared/lib/pricingCta.ts`
   - `apps/web/app/[locale]/components/header/useLandingSession.ts`
   - `apps/web/app/[locale]/components/header/sessionSlot.tsx`
   - `apps/web/app/[locale]/components/header/index.tsx`
   - `apps/web/__tests__/headerSession.test.tsx`
   - `apps/web/__tests__/landingSessionLinks.test.ts`
9. `feat(web): allow account avatar origins in the landing CSP`
   - `apps/web/proxy.ts`
   - `apps/web/__tests__/securityPolicySources.test.ts`
10. `test(e2e): sign out from the landing header`
    - `apps/e2e/tests/crossAppSignOut.spec.ts`
11. `docs: describe the session summary route and the link back to the site`
    - `docs/AUTH-SSO.md`
    - `docs/AUTH-PANEL.md`
    - `docs/SETUP.md`
12. `docs(specs): audit the backlog after the top navigation`
    - `specs/BACKLOG.md`
    - `specs/reference/AUDIT.md`
    - `specs/features/admin-user-view-shortcut.md`
    - `specs/features/client-error-reporting.md`
    - `specs/features/firestore-data-migrations.md`
    - `specs/features/kickoff-app-layout-decision.md`
    - `specs/features/landing-session-awareness.md` (status `in-progress` e resumo, gravados pelo `/analyze`)
13. `docs(specs): close landing-session-awareness`: sai do `/spec --close` (passo 5.1), depois do `/test`. Arquivos
    definidos por aquela etapa (o `git mv` da spec para `docs/features/landing-session-awareness/spec.md` e as linhas
    de `specs/BACKLOG.md` e `specs/reference/AUDIT.md`).
14. `docs(features): landing-session-awareness`, por último
    - `docs/features/landing-session-awareness/` (`STATE.md`, `analyze/plan.md`, `develop/handoff.md`,
      `review/review.md` e o que o `/test` gravar em `test/`)

Antes do commit 1, `git diff --cached --stat` tem de sair vazio (saiu vazio nesta revisão). Título de PR sugerido,
se a branch virar PR com as três features: `feat: single-domain layout, top navigation and session-aware landing`.

### Commits realizados

(preenchido pelo orquestrador)
