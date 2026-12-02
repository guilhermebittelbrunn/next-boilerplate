# Handoff do develop: último método de login usado

Plano: [`analyze/plan.md`](../analyze/plan.md). Sem SDK, sem API, sem `error.code` novo.

## Blueprint → arquivos

| Item | Arquivos |
|------|----------|
| 10.1 módulo compartilhado | `packages/auth/last-sign-in-method.ts` (novo), export `./last-sign-in-method` em `packages/auth/package.json` |
| 10.2 gravação no provider | `packages/auth/provider.tsx`: `onSignedInWith(method)` no `onSuccess` de `signIn` (`password`), `signInWithGoogle` (`google.com`) e `signInWithEmailLink` (`emailLink`) |
| 10.3 gravação social na app | `apps/app/shared/lib/socialSignInApi.ts`: `rememberLastSignInMethod(providerId)` logo depois do popup, antes de `exchangeForApiSession` |
| 10.4 leitura no servidor | `apps/app/app/[locale]/(unauthenticated)/sign-in/page.tsx`, `apps/web/app/[locale]/sign-in/page.tsx` (virou `async`), `apps/web/app/[locale]/sign-in/components/sign-in-form.tsx` (repassa a prop) |
| 10.5 selo na app | `components/LastUsedBadge.tsx` (novo), `components/SocialSignInButtons.tsx` (prop `lastUsed`, `relative`), `components/AuthActionLink.tsx` (`relative`), `sign-in/components/SignInForm.tsx` (prop `lastSignInMethod`), todos em `apps/app/app/[locale]/(unauthenticated)/` |
| 10.6 selo na landing | `apps/web/app/[locale]/sign-in/components/LastUsedBadge.tsx` (novo), `sign-in-form-client.tsx` (prop, `relative` no envio e no Google) |
| 10.7 i18n | `packages/internationalization/translations/packages/auth/index.ts` (`lastUsedSignInMethod` nos 3 idiomas); `translations/apps/web/pages/legal/index.ts` (frase do cookie nos 3 idiomas); `__tests__/legalSections.test.ts` (`COOKIE_NAMES`) |
| 10.8 documentação | `docs/PRE-PRODUCTION.md`: duas linhas novas na tabela de cookies e a contagem recontada (nove) |

O cadastro (`SignUpFormClient.tsx`, `sign-up-form-client.tsx`) não mudou. Ele grava o método, porque passa pelas mesmas funções, mas não recebe a prop e não mostra selo.

## Contrato

Nenhum DTO nem action mudou. O contrato novo é o módulo `@repo/auth/last-sign-in-method`: `LAST_SIGN_IN_METHOD_COOKIE`, `PASSWORD_SIGN_IN_METHOD`, `EMAIL_LINK_SIGN_IN_METHOD`, o tipo `SignInMethod`, `parseLastSignInMethod` e `rememberLastSignInMethod`. Quem consome: `packages/auth/provider.tsx`, `apps/app` (`socialSignInApi.ts`, página e componentes de login) e `apps/web` (página e formulário de login). O módulo não importa `firebase` nem tem `"use client"`, então as páginas do servidor importam o parse sem levar o SDK do Firebase.

## Desvios do plano

1. **Nome do arquivo (o plano estava errado).** O plano pedia `packages/auth/lastSignInMethod.ts` exportado como `./last-sign-in-method`. Com isso os testes Vitest de `apps/app` falharam com `Failed to resolve import "@repo/auth/last-sign-in-method"`: o alias `@repo` dos `vitest.config.mts` aponta direto para `packages/` e resolve o subcaminho como caminho de arquivo, sem ler o `exports`. O arquivo se chama `last-sign-in-method.ts`, igual ao subcaminho, como já acontece com `session-routes.ts`. O `typecheck` passava nos dois casos; só o Vitest quebrava.
2. **Alias `@repo` no `packages/auth/vitest.config.mts`.** O módulo importa `@repo/shared/utils/helpers/cookies`, que não está no `exports` de `@repo/shared`. O pacote `auth` não tinha alias e o T1 falhou com `Missing "./utils/helpers/cookies" specifier`. Copiei o bloco `resolve.alias` do `packages/sdk/vitest.config.mts`, com o mesmo comentário.
3. **TTL.** No lugar de recalcular `180 * 24 * 60 * 60`, o módulo usa `PREFERENCE_COOKIE_MAX_AGE_SECONDS`, que `cookies.ts` já exporta com o mesmo valor.
4. **`x-timezone` faltava no inventário e na política (correção feita no caminho).** Ao contar os cookies no código antes de escrever o número, como o próprio `PRE-PRODUCTION.md` pede, apareceu o `x-timezone` (`apps/app/shared/lib/displayTimeZone.ts:3`, gravado por `DisplayTimeZoneProvider.tsx:46`). Ele não estava na tabela nem na seção "Cookies que usamos" da política, que diz gravar "apenas" os cookies listados. Entrou nos dois lugares, nos 3 idiomas e em `COOKIE_NAMES`. Com isso a contagem foi de sete para nove, e não para oito como o plano previa. O `x-timezone` está na mesma frase da política que o cookie novo, então não dá para separar em hunk próprio. No commit de i18n, cite as duas inclusões.
5. **Selo da landing em `-top-3`.** O plano sugeria `-top-2.5`, que a app manteve. Os botões da landing têm 36 px (tamanho `default`), contra 44 px (`lg`) na app, e com `-top-2.5` a base do selo ficaria rente ao topo do texto do botão do Google em 320 px. Isso é conta de layout, não medição: ver "A verificar no `/test`".
6. **Teste de página.** `apps/app/__tests__/authPagesRedirect.test.tsx` quebrou porque a página de login passou a chamar `cookies()` fora de requisição. Ganhou um mock de `next/headers` e quatro casos novos: lê o método do cookie, descarta valor desconhecido, sem cookie entrega `null`, e o cadastro não recebe a prop.

## Arquivos de outros pacotes

Nenhum arquivo da lista compartilhada foi tocado (`useSignedInRedirect.ts`, `sign-up/**`, `signUp*.test.tsx`, `shared/utils.ts`, `apps/web/proxy.ts`, `docs/ROPA.md`, `docs/SETUP.md`, `docs/AUTH-PANEL.md`). `docs/PRE-PRODUCTION.md` e `legal/index.ts` estavam limpos no working tree antes desta etapa.

## Decisões em aberto / pendências

- Nada bloqueou. As seis perguntas do plano ficaram como adotadas.
- **Seletor do E2E frágil.** `apps/e2e/support/signIn.ts:17` procura o botão com `{ name: "Entrar", exact: true }`. Com o selo, o nome acessível passa a ser "Entrar Usado da última vez". Hoje nenhum teste quebra: cada teste do Playwright abre contexto novo e entra uma vez só (conferido lendo `tests/signIn.spec.ts`, `global.setup.ts`, `crossAppSignOut.spec.ts` e `organizationOwnership.spec.ts`). Um teste futuro que entre, saia e entre de novo no mesmo contexto vai falhar ali. Não mexi no E2E porque não rodei a suíte; fica para o `/review` decidir se troca para `^Entrar\b`.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm turbo run typecheck --filter=app --filter=web --filter=@repo/auth --filter=@repo/internationalization` | 4/4 tasks ok |
| Testes | `pnpm turbo run test --filter=app --filter=web --filter=@repo/auth --filter=@repo/internationalization` | app 195 arquivos / 1758 testes; web 43 arquivos / 400; `@repo/auth` 18 / 260; `@repo/internationalization` 7 / 67 (paridade + seções legais) |
| Lint | `pnpm check` | 1356 arquivos, nenhuma correção |

Testes novos ou estendidos:

- T1 `packages/auth/__tests__/lastSignInMethod.test.ts`: aceita os 5 tokens; `null` para vazio, `undefined`, `null`, valor desconhecido e caixa diferente.
- T2 `apps/app/__tests__/lastSignInMethodCookie.test.ts`: grava `bp:last-sign-in-method` legível por `getCookie`; gravação nova sobrescreve.
- T3 `apps/app/__tests__/authProviderLastSignInMethod.test.tsx`: senha grava `password`, Google grava `google.com`, link grava `emailLink`, segundo fator grava antes do desafio, credencial recusada não grava, `signOut` não apaga.
- T4 `apps/app/__tests__/socialSignInApi.test.ts`: os 3 provedores gravam o id, popup fechado não grava, `SecondFactorRequiredError` grava.
- T5 `apps/app/__tests__/signInLastUsedBadge.test.tsx`: nome acessível exato `"Continuar com GitHub Usado da última vez"` (o espaço antes do selo funciona), só um elemento marcado por vez para `github.com`/`password`/`emailLink`, nenhum com `null` ou com provedor desligado. Roda em pt-br: sem `LocaleProvider` o `getDictionary` desse harness cai em pt-br mesmo com `useParams` em `en`.
- T6 `apps/web/__tests__/signInLastUsedBadge.test.tsx`: Google marcado nos 3 idiomas com o nome acessível exato, `password` marca o envio, `github.com`/`microsoft.com`/`emailLink` não mostram selo.
- T7 `legalSections.test.ts`: `bp:last-sign-in-method` e `x-timezone` nos 3 idiomas.
- Página: `authPagesRedirect.test.tsx`, ver desvio 6.

Smoke de runtime: nenhum. Não subi app nem browser.

## Gate de design (`docs/DESIGN.md` §5)

1. **Específico.** É um selo de texto sobre um botão existente, com a copy do produto. Não há tela nova a julgar.
2. **Evidência.** Pulado: não abri ThinkUI nem Uizze. A referência é o Clerk citado na spec e o selo "Esta sessão" de `AccountSessionsPanel.tsx`, com o mesmo `Badge` variante `default`.
3. **Estados.** Sem método, valor inválido, provedor desligado e botão carregando (o `Button` esconde o conteúdo com `opacity-0`, e o selo some junto) foram tratados no código. Os três primeiros têm teste (T5, T6, página). O estado carregando não foi medido.
4. **Conteúdo.** Nenhum texto de exemplo. O selo vem de `packages.auth.lastUsedSignInMethod`.
5. **Hierarquia.** O rótulo do botão continua vencendo: o selo é `text-xs` em `bg-primary/10`, fora do fluxo (absoluto), e não desloca o rótulo. A verificar no `/test`.
6. **Limites.** Nada foi renderizado. Posição em 320/375 px, contraste nos dois temas e a sobreposição com o botão de cima ficam para o `/test`.

## A verificar no `/test`

- **Sobreposição do selo.** Na app, o selo fica 10 px acima do botão (`-top-2.5`). Entre os botões sociais o espaço é 8 px (`gap-2`), então o fundo `bg-card` do selo deve cobrir uns 2 px da borda inferior do botão de cima. Repro: gravar `bp:last-sign-in-method=microsoft.com` com GitHub e Microsoft habilitados, abrir `/es/sign-in` a 375 px e olhar a junção entre os dois botões.
- **Selo × rótulo no botão mais longo.** "Continuar con Microsoft" na app e "Continuar con Google" na landing, a 320 e 375 px: o selo não pode encostar no texto. Na landing usei `-top-3` por conta (desvio 5), sem medir.
- **Contraste do selo** em light e dark, no botão primário ("Entrar", metade do selo sobre `bg-primary`) e nos outline.
- **Cookie compartilhado entre portas** (F6 do plano): entrar na app em `localhost:3000` e abrir `localhost:3001/pt-br/sign-in`. A premissa vem de `session.ts`, e não medi.
- **Sair não apaga** (F2) em runtime. O T3 cobre a mutação `signOut`, mas não a rota `DELETE /api/auth/session` nem o `proxy`.
- **Página da landing lendo o cookie.** Não há teste de página na `apps/web` (o da app existe). Repro: F6/F8 no browser.
- **Nome acessível na árvore real do browser.** O T5/T6 mede com `dom-accessibility-api`. Falta conferir no `agent-browser` se o Chrome também separa as palavras.

## Lacunas de teste conhecidas

- Sem teste de página para `apps/web/app/[locale]/sign-in/page.tsx`. Fecha no F6/F8 do `/test` ou com um teste igual ao `authPagesRedirect.test.tsx`.
- O login com Google da landing grava pelo `onSuccess` do provider (T3 cobre `signInWithGoogle`), mas nenhum teste da landing dispara o clique de ponta a ponta.
- O selo sumindo durante o envio (`loading`) não tem teste.
