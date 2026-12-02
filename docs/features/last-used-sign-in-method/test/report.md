# Relatório de QA: último método de login usado

Data: 2026-12-02. Branch: `fix/cycle-backlog-2026-12-02` (não protegida). Critérios em
[`criterios-aceite.md`](criterios-aceite.md).

Resultado: os 15 critérios passaram. Não achei defeito de produção nesta feature. O `pnpm e2e` falhou num
teste de cadastro (`signUp.spec.ts`, só no desktop) que não tem relação com esta feature; o diagnóstico está
em "Falha do E2E". O login social com provedor real ficou 🔒, sem credencial; o popup do emulador cobriu o
fluxo.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm turbo run test --filter=app --filter=web --filter=@repo/auth --filter=@repo/internationalization` | app 195 arquivos / 1758 testes; web 43 / 400; `@repo/auth` 18 / 260; `@repo/internationalization` 7 / 67 (paridade e seções legais). Tudo passou |
| `pnpm test` (raiz, JDK 21) | 15/15 tasks. api 2595, `api:test:emulator` 348, email 234, e2e (vitest) 41, os demais pacotes verdes |
| `pnpm --filter web exec vitest run __tests__/signInPageLastMethod.test.tsx` (novo) | 9 testes passaram |
| `pnpm --filter web test` depois do teste novo | 44 arquivos / 409 testes |
| `pnpm test` (raiz) depois do teste novo | 15/15 tasks, 13 do cache |
| `pnpm --filter web typecheck` e `biome check` no arquivo novo | sem erro |
| `pnpm e2e` (JDK 21) | 44 passaram, 1 falhou: `signUp.spec.ts` no projeto `chromium` |
| `playwright test tests/signUp.spec.ts tests/signIn.spec.ts --project=chromium --repeat-each=2` | `signIn` 8/8; `signUp` 0/2 |

Não rodei `--force`: nada indicava cache sujo. `pnpm check` e o typecheck de app, `@repo/auth`, i18n e e2e
vêm do `/review`; só acrescentei um arquivo de teste na web, cujo typecheck e lint rodei.

### Teste criado

- `apps/web/__tests__/signInPageLastMethod.test.tsx`: a página de login da landing lê o cookie com
  `cookies()` e repassa o método ao formulário (`password`, `google.com`, `github.com`, `emailLink`),
  entrega `null` sem cookie e descarta `xyz`, `GitHub.com`, vazio e `<script>`. Fecha a lacuna "sem teste de
  página na `apps/web`".

## Decisões de custo de teste

Nenhum teste da faixa cara foi criado. O objeto da feature é um cookie de navegador e um selo, sem
Firestore, rules nem sessão.

- `packages/auth/last-sign-in-method.ts`: T1 cobre o parse; nada a acrescentar.
- `packages/auth/provider.tsx`: T3 cobre a gravação nas três mutações e o `signOut`; o browser confirmou
  senha, link e Google.
- `apps/app/shared/lib/socialSignInApi.ts`: T4; o browser confirmou o GitHub pelo popup do emulador.
- Página de login da app: `authPagesRedirect.test.tsx` já cobria. Página da landing: teste novo, unitário.
- Selo na app e na landing: T5 e T6 cobrem o nome acessível; layout, tema e contraste só se medem no
  browser.

## Verificar no `/test` (lista do `review.md`)

| # | item | veredito | o que medi |
|---|------|----------|------------|
| 1 | selo sobre o botão de cima na app | **derrubado** (a estimativa) | a sobreposição é 0 px em todas as larguras: o topo do selo coincide com a borda inferior do botão anterior. O handoff estimava 2 px. Nenhum defeito visual |
| 2 | selo contra o rótulo no botão mais longo | **confirmado** | em 320 e 375 px, es, "Continuar con Microsoft" (app) e "Continuar con Google" (landing): a base do selo encosta no topo da caixa de linha do rótulo (0 a 1 px), sem cobrir as letras. Selo dentro do cartão em 168/168 medições |
| 3 | contraste do selo | **confirmado** | 5,54:1 no light, 5,68:1 no dark, igual no botão primário e nos outline; texto de 12 px |
| 4 | cookie compartilhado entre portas | **confirmado** | login com senha em `localhost:3000`, depois `localhost:3001/pt-br/sign-in`: o botão "Entrar Usado da última vez" apareceu na landing |
| 5 | valor forjado | **confirmado** | `xyz`, `GitHub.com`, `PASSWORD`, vazio, `<img onerror>` e `<script>` cru e codificado: 200, `h1` "Entrar", zero selos, zero erros no console nas duas apps; o payload RSC traz `lastSignInMethod: null` |
| 6 | sair não apaga | **confirmado** | sair pelo menu da app e pelo botão "Sair" da landing removeu o `access-token` e manteve o cookie (testado após senha, link, GitHub e Google) |
| 7 | nome acessível no Chrome | **confirmado** | árvore do `agent-browser`: "Entrar Usado da última vez", "Continue with Google Last used", "Recibir un enlace de acceso por correo Usado por última vez", com espaço |
| 8 | E2E de login com `^Entrar\b` | **confirmado** | `signIn.spec.ts` 4/4 no desktop e 4/4 no mobile no `pnpm e2e`, mais 8/8 na repetição. Os testes abrem contexto limpo, então o selo não aparece neles; a regex casa com o nome medido no item 7 |

## Evidências e2e

Tudo no build de produção (`next build` + `next start`) da app e da landing, com a API em `next dev`, todas
apontando para o emulador (env montada por `buildStackEnv` do `apps/e2e`, mais `GITHUB_SIGN_IN_ENABLED`,
`MICROSOFT_SIGN_IN_ENABLED`, `EMAIL_LINK_SIGN_IN_ENABLED=true` e uma chave fictícia do Resend na API).

- **F1 senha.** Login na app gravou `bp:last-sign-in-method=password` (`path=/`, `SameSite=Lax`, sem
  `HttpOnly`, expira em 180 dias). Depois de sair, o login listou "Entrar Usado da última vez" e os outros
  quatro botões sem selo.
- **F2 sair.** Ver item 6 acima.
- **F3 link por e-mail.** "Enviar link" levou a "Confira seu e-mail"; o emulador registrou um `EMAIL_SIGNIN`
  para a conta de QA. Abrir `/pt-br/sign-in/email-link?oobCode=…` entrou no painel e gravou `emailLink`.
  Depois de sair, o link "Receber link de acesso por e-mail Usado da última vez" era o único marcado.
- **F4 social.** O popup do Auth emulator funcionou: GitHub na app gravou `github.com` e, depois do
  onboarding e de sair, "Continuar com GitHub Usado da última vez". Google na landing gravou `google.com`, e o
  selo apareceu no login da landing e da app (en: "Continue with Google Last used"). Provedor real: 🔒.
- **F4b renderização.** Matriz com o cookie gravado à mão: 5 métodos na app e 3 na landing × 3 idiomas × 4
  larguras (320, 375, 390, 1280) × 2 temas = 192 medições. Um selo por página em todas as combinações
  esperadas; zero na landing com `github.com`. Nenhuma rolagem horizontal.
- **F5 cadastro.** Zero selos em `/pt-br/sign-up` da app e da landing com cada um dos 5 métodos.
- **F6 landing.** Ver item 4. Login com senha feito na própria landing também gravou `password`.
- **F7/F8.** Ver item 5. Cookie apagado: nenhum selo.
- **Carregando.** Com senha errada, a opacidade efetiva do selo foi a 0 enquanto o botão ficou
  `aria-busy="true"` e voltou a 1 ao fim. O cookie com `github.com` continuou `github.com` depois da senha
  recusada.
- **Foco.** Tab até o envio com selo (en, dark, 390 px): `:focus-visible` ativo e o anel visível em volta do
  botão; o selo cobre só o trecho do anel atrás dele.
- **Hierarquia (pergunta 5 do gate).** Em cada tela de login, o elemento que vence é o botão primário
  "Entrar"; o selo é `text-xs` em tom claro e não desloca o rótulo.
- **Movimento.** O diff não acrescenta animação nem transição.

Prints de apoio em `test/e2e/` (descartados pelo `.gitignore`): `01-app-ptbr-password-dark-1280.png`,
`02-web-ptbr-password-light-1280.png`, `03-app-es-microsoft-dark-320.png`, `04-app-es-microsoft-light-375.png`,
`05-app-es-emaillink-light-320.png`, `06-web-es-google-dark-320.png`, `07-app-en-password-dark-390-focus.png`.

## Falha do E2E (`signUp.spec.ts`, fora do escopo desta feature)

`a new account goes through onboarding and reaches the panel` falhou no projeto `chromium` com
`strict mode violation: getByText('Passo 1 de 2') resolved to 2 elements`, logo depois da navegação de
cadastro para `/pt-br/onboarding`. O mesmo teste passou no projeto `mobile`. O trace mostra o conteúdo da
página dentro do `<div id="S:0">` do streaming do React, o que sugere duas cópias passageiras do cartão
durante a hidratação em `next dev`.

Para saber se o cookie novo era a causa, troquei temporariamente o `onSuccess` da mutação `signIn` de volta
para `onAuthSuccess` em `packages/auth/provider.tsx` (o cadastro da app chama esse login) e restaurei o
arquivo depois, conferido por `shasum`. Resultado:

| código | execuções de `signUp.spec.ts` (`chromium`) |
|--------|---------------------------------------------|
| com a feature | 2 passaram, 3 falharam |
| sem a gravação do método | 2 passaram, 1 falhou |

A falha aparece com e sem a gravação, então ela vem de instabilidade do spec ou de outro pacote da branch,
não desta feature. O `/test` de `api-url-missing-handling` (01:27 de hoje) registrou `pnpm e2e` com 45
testes passando; o CI roda com `retries: 1` e `failOnFlakyTests`, então um teste instável derruba o job
`e2e` da PR. Recomendo triar antes do push. Uma correção barata no spec seria
`page.getByRole("main").getByText(progressLabel(1))`, mas a decisão é de quem cuidar da branch.

## O que falta testar / lacunas

- Teste de página da landing: **fechada** com `signInPageLastMethod.test.tsx` e com o item 4 no browser.
- Login com Google da landing de ponta a ponta: **fechada** no browser, pelo popup do emulador.
- Selo sumindo no estado `loading`: **fechada** no browser (opacidade 0 durante o envio). Continua sem teste
  automatizado.
- Login social com provedor real: **continua aberta**, 🔒 sem credencial.
- Envio real do link por e-mail pelo Resend: **saiu de escopo**; o fluxo de login com o código foi testado.
- Segundo fator: **continua só no unitário** (T3, T4); nenhuma conta com MFA no emulador.

## Achados fora do escopo

- Em 320 px, es, o rótulo "Recibir un enlace de acceso por correo" sai do botão e do cartão na app, e
  "Continuar con Microsoft" encosta na borda do botão. O botão é `whitespace-nowrap` e o texto não depende do
  selo; o diff só acrescentou `relative` ao link. Vale um item de backlog.
- No cabeçalho da landing em 320 px, es, o botão "Registrarse" encosta no ícone do menu. Também anterior.

## Ambiente do e2e

- Todas as portas (3000, 3001, 3002, 8080, 9099, 9199, 4001, 4400, 4500) estavam livres no início; nada do
  usuário foi reutilizado.
- O `pnpm e2e` e as repetições subiram e derrubaram o próprio ambiente pelo `webServer` do Playwright.
- Na passada manual subi o emulador (`pnpm emulators`), a API em `next dev` e a app e a landing em
  `next start`, guardei os PIDs e encerrei todos ao fim (emulador com `SIGINT`). As portas voltaram a ficar
  livres, conferidas com `lsof`.
- `next build` regravou `apps/app/.next` e `apps/web/.next` com a env do emulador. O próximo `pnpm dev`
  recompila normalmente.
- O harness temporário (scripts de env e medição, trace descompactado) ficou fora do repositório e foi
  apagado.

## Dados de QA e estado de dev

Contas criadas só no emulador, que morreram com o processo: `qa-last-used@example.com` (senha gerada na hora,
não gravada em arquivo), `qa-last-used-github@example.com` e `qa-last-used-google@example.com` (contas falsas
do popup do emulador), além das contas `e2e-*@example.com` que o `signUp.spec.ts` cria. Nenhuma conta em
projeto Firebase real, nenhuma mudança em `docs/PRE-PRODUCTION.md`.

## Rodada 2 (2026-12-02 10:22)

O `/review` limitou as asserções do onboarding em `apps/e2e/tests/signUp.spec.ts` a `page.getByRole("main")`,
supondo que a segunda cópia de "Passo 1 de 2" era o nó `hidden` do streaming (`S:0`) antes do React revelar o
conteúdo. Medi com a mudança no working tree, sem tocar em código de produção:

| comando (JDK 21) | resultado |
|------------------|-----------|
| `pnpm --filter e2e exec playwright test tests/signUp.spec.ts --project=chromium --repeat-each=10` | 10/10 passaram (mais os 4 do setup), 1,5 min |
| `pnpm --filter e2e exec playwright test tests/signUp.spec.ts --project=mobile --repeat-each=5` | 5/5 passaram (mais os 4 do setup), 1,1 min |
| `pnpm e2e` | 45/45 passaram, 3,4 min, nenhum flaky |

Antes da mudança, o mesmo spec no `chromium` tinha falhado 4 de 6 vezes nesta máquina. Depois dela, passou 11
de 11 (10 repetições e a execução do `pnpm e2e`). A hipótese não foi provada no DOM, mas o resultado bate com
ela: o seletor restrito ao `main` deixa de enxergar a cópia escondida, e a falha some. Não colhi trace porque
nada falhou.

O Playwright subiu e derrubou o próprio ambiente nas três execuções. As portas 3000 a 3003, 8080, 9099, 9199,
4001, 4400 e 4500 estavam livres antes e continuaram livres depois, conferidas com `lsof`.
