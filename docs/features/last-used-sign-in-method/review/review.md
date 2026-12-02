# Revisão: último método de login usado

Escopo: o diff desta feature dentro do working tree de `fix/cycle-backlog-2026-12-02`. Os outros quatro
pacotes da rodada (`account-erasure-purge-followups`, `api-url-missing-handling`,
`web-not-found-and-hygiene`, `web-root-locale-from-cookie`) já tinham revisão própria e não foram revistos
aqui; só conferi sobreposição de arquivo com eles.

## Branch

- `fix/cycle-backlog-2026-12-02`, reutilizada. É a branch da rodada do `/cycle` e já carrega os outros
  quatro pacotes. Nenhuma branch nova.
- Regex do nome: `branch OK: fix/cycle-backlog-2026-12-02`.
- `git diff --cached --stat` saiu vazio no momento da revisão.

## Sobreposição com os outros pacotes

Nenhum arquivo desta feature aparece nos planos de commit dos outros quatro. Conferi hunk a hunk os que
tinham risco de mistura:

- `docs/PRE-PRODUCTION.md`, `packages/internationalization/translations/apps/web/pages/legal/index.ts` e
  `packages/internationalization/__tests__/legalSections.test.ts`: todos os hunks são desta feature, como o
  handoff dizia.
- `apps/app/__tests__/socialSignInApi.test.ts` e `apps/app/__tests__/authPagesRedirect.test.tsx`: só
  hunks desta feature.
- `apps/web/app/[locale]/sign-in/**` e `apps/app/app/[locale]/(unauthenticated)/sign-in/**`: só esta
  feature. O pacote `api-url-missing-handling` mexeu no `sign-up`, não no `sign-in`.
- `packages/internationalization/translations/packages/auth/index.ts`: só a chave
  `lastUsedSignInMethod`.

## Achados

| severidade | arquivo:linha | problema | ação |
|------------|---------------|----------|------|
| 🟡 | `docs/PRE-PRODUCTION.md:600-601` | O parágrafo diz "recontado no código em 2026-12-02", mas três referências de linha da tabela estavam velhas: `x-locale` em `apps/app/proxy.ts:250,254` (hoje 251,255) e `apps/web/proxy.ts:122,126` (hoje 158,162), `x-theme` em `apps/app/app/layout.tsx:25` (hoje 28). | Corrigido. |
| 🟡 | `apps/e2e/support/signIn.ts:17` | `getByRole("button", { name: "Entrar", exact: true })` deixa de achar o botão quando o selo aparece, porque o nome acessível vira "Entrar Usado da última vez". Hoje não quebra (cada teste abre contexto limpo), mas o primeiro teste que entrar duas vezes no mesmo contexto falha ali. | Corrigido: o nome passou a ser `^Entrar\b`, numa constante de módulo, ainda restrito ao `form`. |
| ✅ | `packages/auth/last-sign-in-method.ts:23-26` | O valor do cookie passa por lista fechada (`password`, `emailLink` e os ids de `SOCIAL_PROVIDER_IDS`) antes de virar prop. Valor forjado, caixa diferente, vazio ou cookie ausente viram `null`, e a função não lança. A UI só compara a prop com constantes e nunca imprime o valor, então nada do cookie chega ao DOM. | Nenhuma. |
| ✅ | `apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx:28-31`, `apps/web/app/[locale]/sign-in/page.tsx:22-25` | Leitura no servidor com `cookies()` e repasse como prop, sem `useState` lendo cookie no cliente, que é o padrão do `apps/app/CLAUDE.md` para estado persistido. A página da landing ficou dinâmica; `pricing/page.tsx` já lê `headers()`, então a landing já tinha rota dinâmica e não há `generateStaticParams` no `sign-in`. | Nenhuma. |
| ✅ | `apps/app/shared/lib/displayTimeZone.ts:3`, `apps/app/shared/providers/DisplayTimeZoneProvider.tsx:46` | O `x-timezone` existe e é gravado ali. Recontei os escritores de cookie no código (`setCookie`, `cookieStore.set`, `document.cookie`): são nove nomes, os da tabela. A inclusão do `x-timezone` na política corrige um texto que dizia gravar "apenas" os cookies listados e omitia um. | Nenhuma. |
| ✅ | `packages/auth/provider.tsx:510-516` | Grava no `onSuccess` das três mutações, antes do `onAuthSuccess`. O desvio para o segundo fator acontece dentro do `onAuthSuccess`, então o método fica gravado mesmo quando a pessoa abandona o desafio, como o plano pede. Credencial recusada cai no `onError` e não grava. | Nenhuma. |
| ✅ | `LastUsedBadge.tsx` (app e web) | `DESIGN.md`: usa o `Badge` padrão (`bg-primary/10 text-primary`), que é o único acento; fundo `bg-card` por token; nenhum `transition-all` no diff (o `Badge` tem `transition-[color,box-shadow]`). O selo fica dentro do `Button`, então some junto com o conteúdo no estado `loading` (`opacity-0`) e esmaece no `disabled`. | Nenhuma. |
| 🟢 | `apps/app/.../components/LastUsedBadge.tsx`, `apps/web/.../components/LastUsedBadge.tsx` | Dois componentes de 15 linhas quase iguais, diferentes só no `-top-2.5`/`-top-3`. Mover para `packages/` exigiria levar copy de auth para o design system, o que é pior que a duplicação. | Mantido. |
| 🟢 | `packages/auth/last-sign-in-method.ts:28-34` | Cookie sem `Domain`: com landing em `site.com` e app em `app.site.com`, cada front-end lembra só os logins feitos nele. Decisão registrada no plano (pergunta 2), não defeito. | Mantido. |

## Correções aplicadas

- `docs/PRE-PRODUCTION.md:600-601`: três referências de linha da tabela de cookies atualizadas para o
  código atual (`apps/app/proxy.ts:251,255`, `apps/web/proxy.ts:158,162`, `apps/app/app/layout.tsx:28`).
- `apps/e2e/support/signIn.ts:7,19`: o botão de envio passa a ser achado por
  `new RegExp(\`^${signInCopy.form.submit}\\b\`)`, guardado em `SUBMIT_BUTTON_NAME`. Antes:
  `{ name: signInCopy.form.submit, exact: true }`. Continua dentro de `locator("form")`, onde o único outro
  botão é o de mostrar a senha, que não começa com "Entrar".

## Raio de impacto

- Contrato novo: o subcaminho `@repo/auth/last-sign-in-method`. Consumidores: `packages/auth/provider.tsx`,
  `apps/app/shared/lib/socialSignInApi.ts`, a página e os componentes de login da app e da landing.
- `packages/auth/provider.tsx` é usado pelas duas apps. A mudança é só o `onSuccess` das três mutações de
  login; `signUp`, `signOut` e o segundo fator ficaram como estavam.
- `SocialSignInButtons` também aparece no cadastro da app; a prop nova é opcional com padrão `null`, então
  o cadastro não mostra selo.
- `AuthActionLink` ganhou `relative`. É usado no login e no cadastro; `relative` sem filho absoluto não
  muda o layout.
- Nenhum DTO, action do SDK ou `error.code` mudou.

## Verificar no `/test`

1. **Selo na app, sobreposição entre botões sociais.** O selo sobe 10 px (`-top-2.5`) e o espaço entre os
   botões é 8 px. Repro: habilitar GitHub e Microsoft, gravar `bp:last-sign-in-method=microsoft.com`, abrir
   `/es/sign-in` a 375 px, light e dark, e olhar a junção dos dois botões.
2. **Selo contra o rótulo no botão mais longo.** Repro: "Continuar con Microsoft" na app e "Continuar con
   Google" na landing, a 320 e 375 px. A landing usa `-top-3` por conta, sem medição.
3. **Contraste do selo** no botão primário ("Entrar", selo metade sobre `bg-primary`) e nos outline, light
   e dark.
4. **Cookie compartilhado entre portas.** Repro: entrar com senha em `localhost:3000`, abrir
   `localhost:3001/pt-br/sign-in`; o selo deve aparecer no envio da landing. É a afirmação de maior risco
   do plano (F6) e só foi deduzida de `session.ts`.
5. **Valor forjado não quebra a página.** Repro: no DevTools, `document.cookie =
   "bp:last-sign-in-method=<script>;path=/"` e também `=GitHub.com`, recarregar `/pt-br/sign-in` nas duas
   apps. Esperado: página normal, nenhum selo. A leitura do código diz que sim; é barato confirmar.
6. **Sair não apaga** (F2): entrar, sair pelo menu, voltar ao login. O teste T3 cobre a mutação `signOut`,
   mas não a rota `DELETE /api/auth/session` nem o `proxy`.
7. **Nome acessível no Chrome**: conferir na árvore de acessibilidade que o botão vira "Entrar Usado da
   última vez" com espaço, como o `dom-accessibility-api` mediu nos testes T5 e T6.
8. **E2E de login** depois da troca do seletor: `pnpm e2e` (ou só `tests/signIn.spec.ts`), para confirmar
   que `^Entrar\b` acha o botão com e sem selo.

## Lacunas de teste

- Sem teste de página para `apps/web/app/[locale]/sign-in/page.tsx`: **continua aberta**. Fecha com um
  teste no molde de `apps/app/__tests__/authPagesRedirect.test.tsx` ou com o item 4 acima.
- Login com Google da landing de ponta a ponta: **continua aberta**; o T3 cobre `signInWithGoogle` no
  provider, não o clique na landing.
- Selo sumindo no estado `loading`: **continua aberta**. Pela leitura, o selo é filho do conteúdo que o
  `Button` cobre com `opacity-0` (`packages/design-system/components/ui/button.tsx:78`), então deve sumir;
  falta teste.

## Decisões em aberto

- **`docs(specs): close` e os arquivos de backlog.** O commit 1 do plano consolidado já leva
  `specs/BACKLOG.md` e `specs/reference/AUDIT.md` (auditoria da rodada). Se o `/spec --close` mexer de novo
  nesses dois arquivos, os hunks do fechamento vão para o commit de close e o resto para o commit 1, com
  `git add -p`. Recomendação: o orquestrador confere `git diff --stat specs/` antes do commit 1.

## Gates

| gate | comando | resultado |
|------|---------|-----------|
| Lint | `pnpm check` | 1356 arquivos, nenhuma correção |
| Typecheck | `pnpm turbo run typecheck --filter=app --filter=web --filter=@repo/auth --filter=@repo/internationalization --filter=e2e` | 5/5 ok |
| Paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes ok |

A suíte de `app`, `web` e `@repo/auth` não foi rodada aqui. Os números do handoff valem para o código desta
feature, que a revisão não mudou; a troca no `apps/e2e` fica para o item 8 do `/test`.

## Rodada 2: falha do E2E no cadastro

O `/test` passou 15/15 nos critérios da feature, mas `pnpm e2e` falhou em `apps/e2e/tests/signUp.spec.ts`,
"a new account goes through onboarding and reaches the panel", projeto `chromium`:
`strict mode violation: getByText('Passo 1 de 2') resolved to 2 elements`, logo depois de chegar em
`/pt-br/onboarding`. O QA mediu 2 passadas e 3 falhas com a feature, e 2 passadas e 1 falha com a gravação do
cookie desligada. O `mobile` passou.

### Causa

Não é esta feature, e nenhum pacote da branch mexe no caminho do onboarding. Conferi o diff de `apps/app`
contra `HEAD`: dez arquivos, nenhum em `(authenticated)/onboarding`, no layout do grupo ou no cadastro. As
mudanças em `proxy.ts` só valem para caminho sem idioma (`/pt-br/onboarding` tem), e as de
`useSignedInRedirect.ts:73` e `api/auth/session/route.ts:15` só agem sem `NEXT_PUBLIC_API_URL`, que o E2E
define.

O texto "Passo 1 de 2" existe uma vez só no componente (`OnboardingClient.tsx:156-161`). A segunda cópia
vem do streaming. A rota tem `loading.tsx`, então a página chega por trás de uma fronteira de Suspense:
o servidor manda primeiro o esqueleto e depois o conteúdo dentro de `<div hidden id="S:0">`, que o script
`$RC` do React move para o lugar do esqueleto. No React 19.2 (`apps/app/package.json`) essa troca é
agrupada e pode esperar alguns frames. O trace do QA mostra o conteúdo dentro do `S:0`. Se o React já
renderizou a fronteira no cliente quando o pedaço chega (o `OnboardingClient` lê `useMyAccount`, que
depende do estado de auth montado nessa hora), por um instante o DOM tem a cópia visível e a cópia `hidden`
que o `$RC` ainda não removeu. `getByText` conta nós escondidos, e violação de modo estrito em `expect` não
é repetida: o teste falha na hora. A janela depende de tempo, por isso a falha vai e volta e aparece com e
sem a gravação do cookie.

A parte "o React já renderizou a fronteira no cliente" é inferência a partir do trace e do código, não
medição. O que está medido: duas ocorrências, uma delas dentro do `S:0`.

### Defeito de produção?

Não. A cópia extra é `hidden`, não aparece para quem usa nem entra na árvore de acessibilidade, e some
quando o `$RC` roda. Mexer na fronteira (tirar o `loading.tsx` ou atrasar o estado de auth) mudaria o
carregamento da tela inteira para resolver uma corrida que só o teste enxerga.

### Correção

`apps/e2e/tests/signUp.spec.ts:37-44,56`: as asserções do onboarding passam a partir de
`page.getByRole("main")`. `getByRole` ignora nós escondidos por padrão, então só resolve o `<main>` visível
do `OnboardingClient`, que é o único landmark `main` da tela (o grupo `(authenticated)` não desenha outro).
O `getByLabel` do nome de exibição foi escopado também, porque o campo existe nas duas cópias e quebraria
do mesmo jeito. O comentário no teste diz o porquê, sem citar o fluxo. A sugestão do QA estava certa.

Gates: `pnpm check` (1357 arquivos, nenhuma correção) e `pnpm turbo run typecheck --filter=e2e
--filter=app` (2/2). E2E não rodado aqui.

### Verificar no `/test` (rodada 2)

- `pnpm --filter e2e exec playwright test tests/signUp.spec.ts --project=chromium --repeat-each=10`:
  10 de 10, sem violação de modo estrito. Rodar também `--project=mobile --repeat-each=5`.
- Depois, `pnpm e2e` inteiro uma vez, para a contagem total voltar ao valor da rodada anterior.

## Plano de commits

Os commits desta feature entram no plano consolidado da branch, mantido no `review.md` de
`web-root-locale-from-cookie`. São estes, na numeração consolidada:

- 4. `feat(auth): remember the last used sign-in method`
- 8. `feat(internationalization): add the last used sign-in method label`
- 13. `feat(app): remember the social sign-in method`
- 14. `feat(app): show a last used badge on the sign-in screen`
- 19. `feat(web): show a last used badge on the landing sign-in`
- 20. `test(e2e): match the sign-in submit button by its leading label`
- 21. `test(e2e): scope the onboarding assertions to the visible main landmark` (rodada 2)
- 22. `fix(internationalization): list x-timezone and bp:last-sign-in-method in the cookie policy`
- 26. `docs: add x-timezone and bp:last-sign-in-method to the cookie inventory`
- 27. `docs(specs): close last-used-sign-in-method` (produzido pelo `/spec --close`)
- 32. `docs(features): last-used-sign-in-method`

A pasta `docs/features/last-used-sign-in-method/` foi varrida: sem senha, token ou e-mail de pessoa.

Commits realizados: (preenchido pelo orquestrador)
