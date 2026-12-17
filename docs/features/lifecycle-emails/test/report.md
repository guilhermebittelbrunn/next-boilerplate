# Relatório do `/test` — lifecycle-emails

Rodada autônoma do `/cycle`. Branch atual: `guilhermebittelbrunn/spec-passive-income-systems` (não
protegida; o nome reprova no regex, decisão em aberto no `review.md`). Nada foi commitado nem criado de
branch.

**Veredito final (rodada 2): `done`.** A rodada 1 bloqueou a feature porque o boas-vindas saía sempre em
pt-br. A revisão corrigiu o idioma e o token órfão, e a rodada 2 remediu os dois no mesmo ambiente. Nenhum
critério ficou ❌. Os 🔒 que sobram dependem de infra (Resend real, Vercel, índice publicado, GA
configurado).

## Rodada 2

Mesmo setup da rodada 1: emuladores em portas alternativas (19099/18080/19199) com `firebase.json`
temporário no scratchpad, provedor de e-mail falso via `RESEND_BASE_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`
vazio. Subi `api` e `app`; a `web` não foi necessária.

### Testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run test --filter=api --filter=app` | `api` 2792 testes em 181 arquivos, `app` 1865 em 205; 12/12 tarefas |

### Remedição

1. **Cadastro em `/en/sign-up` com código, pela UI.** ✅ O código chegou como "Your confirmation code for
   next-boilerplate" e o boas-vindas como "Welcome to next-boilerplate", `lang="en"`, botão para
   `http://localhost:3000/en`. **Cadastro em es com confirmação por link** (`POST /auth/sign-up` com
   `locale: "es"`, `POST /auth/email-verification/send`, `oobCode` lido do e-mail "Confirma tu correo",
   `POST /auth/email-verification/confirm`): ✅ "Bienvenido a next-boilerplate", `lang="es"`, botão para
   `/es`.
2. **`POST /auth/sign-up` com `locale: "es"` e confirmação por código.** ✅ "Bienvenido a
   next-boilerplate", `lang="es"`, botão para `/es`. O perfil ficou com `lifecycleEmails: { locale: "es",
   welcome: "sent" }` e sem `preferences`.
3. **Primeiro login Google em en.** ✅ por API, 🔒 pela UI. O popup do emulador abriu a partir de
   `/en/sign-in`, mas o retorno para a aba de origem não aconteceu no `agent-browser` (a aba ficou em
   `/en/sign-in` e nenhum perfil foi criado). Refiz o caminho que o app faz: `signInWithIdp` no emulador e
   `POST /auth/sign-in/provider` com `locale: "en"`, que é o que `signInWithProviderViaApi` manda (coberto
   por `socialSignInApi.test.ts`). Primeiro login: 200 e "Welcome to next-boilerplate", `lang="en"`,
   botão para `/en`; perfil com `lifecycleEmails.locale: "en"` e sem `preferences`. Segundo login, com
   `locale: "es"`: 200 e nenhum e-mail. `locale: "fr"`: `400 VALIDATION_FAILED`.
   **Sem redirecionamento no login seguinte:** entrei pela UI em `/pt-br/sign-in` com a conta cadastrada
   em en no item 1. A pessoa ficou em `/pt-br/onboarding` com o cookie `x-locale=pt-br`, sem ir para
   `/en`, e nenhum e-mail saiu.
4. **Job com o provedor falhando e 3 candidatos.** ✅ O provedor falso respondeu 401 a todos os envios,
   equivalente a um `RESEND_TOKEN` inválido. Resultado `{"scanned":3,"sent":0,"failed":3,"skipped":0}`,
   3 chamadas ao provedor, `emailUnsubscribeToken` com 0 documentos antes e 0 depois, nenhum
   `unsubscribe-token-revoke-failed` no log. Com o provedor de volta, a execução seguinte deu `sent: 3` e
   3 documentos de token, um por e-mail enviado.
5. **Extra: e-mail de retorno no idioma do cadastro.** ✅ Recuei o `lastAccessAt` da conta do item 2 para
   32 dias atrás. A execução enviou "Te extrañamos en next-boilerplate", `lang="es"`, com botão para `/es`
   e descadastro em `http://localhost:3001/es/email-preferences/unsubscribe`.

### Ambiente da rodada 2

Subi emuladores, provedor falso, `api` (3002) e `app` (3000), e derrubei tudo por PID no fim. As portas
3000–3003, 18900, 19099, 18080, 19199, 14400, 14500 e 19150 voltaram livres, conferido com `lsof`. A 8080
continua com o PID 29249 de outro worktree, que não toquei. Config temporária e e-mails capturados foram
apagados. Contas novas, só no emulador: `qa-lifecycle-r2-api-es`, `-r2-link-es`, `-r2-ui-en`,
`-r2-google-en` e `-bulk0` a `-bulk2`, todas `@example.com`.

## Rodada 1

O texto abaixo é o registro da rodada 1. O veredito dela era `blocked`, pelo defeito descrito a seguir, que
a rodada 2 confirmou corrigido.

## Defeito encontrado (rodada 1, corrigido)

**Boas-vindas no idioma errado.** Repro na UI: `http://localhost:3000/en/sign-up`, cadastrar
`qa-lifecycle-ui-en@example.com`, confirmar com o código. O código chegou com o assunto "Your confirmation
code for next-boilerplate"; o boas-vindas, logo em seguida, chegou com o assunto "Boas-vindas a
next-boilerplate", `lang="pt-br"` e o botão para `http://localhost:3000/pt-br`. O mesmo aconteceu pela API
com `POST /auth/sign-up` e `locale: "es"`, e no primeiro login Google.

Causa: `sendWelcome` (`apps/api/(shared)/lib/lifecycle-email-delivery.ts`) usa
`resolvePreferences(profile.preferences).locale`, mas o cadastro não grava o idioma no perfil. O
`createDefaultUserProfile` só grava `lifecycleEmails.welcome`, e o `locale` de `POST /auth/sign-up` vai só
para o e-mail do código. No momento da confirmação o perfil não tem `preferences`, e o idioma cai no padrão.

Correção sugerida para o `/develop`: gravar `preferences.locale` no perfil criado pelo cadastro (o
`signUpSchema` já recebe `locale`), ou levar o idioma do pedido até a rota de confirmação. No login social,
a rota não recebe idioma; o mesmo `preferences.locale` gravado na criação resolveria os dois casos. Vale um
teste de rota que confira o `locale` passado a `sendEmail`.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm exec vitest run __tests__/lifecycleEmails.test.ts __tests__/lifecycleEmailDelivery.test.ts __tests__/cronReengagementRoute.test.ts __tests__/emailUnsubscribeRoute.test.ts` (em `apps/api`) | 74/74 |
| `pnpm turbo run test` (raiz, com cache, sem `--force`) | 14/14 tarefas; `api` 2779 testes em 180 arquivos, `app` 1863, `web` 457, `@repo/email` 260, `@repo/internationalization` 74 (paridade) |
| Suíte de emulador, `vitest run --config <config temporária>` em portas alternativas | 389/389 em 18 arquivos, incluindo o arquivo novo |
| `pnpm test` (raiz) | 14/15. Falhou só `api#test:emulator`, que recusou rodar: o Firestore de outro worktree (PID 29249) ocupa a 8080 sem Storage na 9199. É ambiente, não código; a mesma suíte passou inteira nas portas alternativas |
| `pnpm turbo run typecheck --filter=api` | sem erro |
| `pnpm check` | 1455 arquivos, sem erro |

### Testes criados

- `apps/api/__tests__/lifecycleEmailDelivery.test.ts`: dois casos. 60 candidatos com o provedor recusando
  tudo dão `failed: 50`, `sent: 0`, 50 envios, 50 claims e 50 devoluções. Sucesso e falha alternados entre
  duas páginas param em `sent + failed = 50`. Os dois falhariam no código anterior à correção da revisão,
  que contava só os envios com sucesso.
- `apps/api/__tests__/lifecycleEmails.test.ts`: `isCronAuthorized` recusa segredo 40 vezes mais longo,
  segredo com caractere multibyte no fim e um parecido de mesmo tamanho com acento, e aceita um segredo
  multibyte enviado exatamente.
- `apps/api/__tests__/reengagementCandidates.emulator.test.ts` (faixa cara, justificativa abaixo).

### Decisões de custo de teste

- **`listReengagementCandidates` e `claimReengagementEmail` contra o emulador.** Criei o teste caro porque
  o objeto é a própria consulta: igualdade em `deletedAt`, faixa e `orderBy` em `lastAccessAt`,
  `orderBy(documentId)` e `startAfter` com dois valores. O mock devolve o que o teste manda e nunca
  provaria o desempate de dois perfis com o mesmo `lastAccessAt` entre páginas, nem que o `Date` devolvido
  pelo mapper funciona como cursor. O mesmo arquivo prova a transação real: duas chamadas simultâneas de
  `claimReengagementEmail` deixam passar uma só, e `setReengagementEmails` com caminho pontilhado preserva
  `theme`/`locale`.
- Rotas do cron, do descadastro, de auth e de conta: os testes de rota com mock que o `/develop` criou já
  cobrem validação, `error.code`, status e ordem das checagens. Não acrescentei nada além dos casos acima.
- Exclusão da conta: `accountErasure.test.ts` já confere a purga dos tokens no passo `profile`. Não criei
  teste de emulador para isso.

## Verificar no `/test` (lista do `review.md`)

1. **Índice em Firestore de verdade.** Parcial. Contra o emulador a consulta roda sem erro, pagina e
   desempata certo (teste novo e três execuções do cron por `curl`). O emulador não exige índice composto,
   então ele não prova que o Firestore real aceita a consulta. Por leitura, `firestore.indexes.json` tem
   `(deletedAt ASC, lastAccessAt ASC)` e a consulta usa esse formato. 🔒 até rodar contra um projeto real
   com o índice publicado.
2. **Envio único do retorno.** Confirmado. Primeira execução: `{"scanned":6,"sent":2,"failed":0,"skipped":4}`.
   Segunda, logo depois: `{"scanned":6,"sent":0,"failed":0,"skipped":6}`. O perfil inativo há 60 dias não
   entrou na consulta. Com `reengagementSentAt` recuado para antes do último acesso, a terceira execução
   enviou um e-mail para aquele perfil.
3. **Teto contando falhas.** Confirmado. 60 candidatos semeados, provedor respondendo 401:
   `{"scanned":66,"sent":0,"failed":50,"skipped":6}` em 1,8 s, 50 chamadas ao provedor e 50 linhas
   `[email] failed template=reengagement reason=provider-error`. Os 50 perfis ficaram com
   `reengagementSentAt: null`, que é o valor anterior; os outros 10 continuaram sem o campo.
4. **Segredo do cron.** Confirmado. Sem cabeçalho, `Bearer x`, `Bearer` com 500 caracteres,
   `Bearer ségrédo-🔑` e o segredo sem o prefixo responderam `401 CRON_UNAUTHORIZED`, nenhum 500. Sem
   `CRON_SECRET`: `503 CRON_NOT_CONFIGURED`, com e sem cabeçalho. Com segredo e job desligado:
   `503 REENGAGEMENT_UNAVAILABLE`. Com segredo, job ligado e sem Resend: `503 EMAIL_NOT_CONFIGURED`.
   `POST`: 405.
5. **Boas-vindas uma vez.** Confirmado quanto à contagem; **derrubado quanto ao idioma** (defeito acima).
   Cadastro com código: um `welcome` depois da primeira confirmação; a segunda e a terceira confirmação
   (mesmo token e token novo) responderam `{ confirmed: true }` sem novo envio. Na UI, duplo clique em
   "Confirm" gerou um único `welcome`. Google: primeiro login enviou, segundo não. Com o provedor falhando,
   o login respondeu 200 em 61 ms, o log registrou `welcome-failed`, e o login seguinte reenviou. Sem
   Resend, o login respondeu 200 e nenhuma chamada saiu.
6. **Descadastro.** Confirmado, menos a ordem em relação ao analytics. O token sumiu da barra
   (`/pt-br/email-preferences/unsubscribe` depois da hidratação), o clique gravou
   `reengagementEmails: false` mantendo `theme: system` e `locale: es`, e a aba de preferências da mesma
   conta mostrou o switch desligado. Sem token: "Link incompleto", sem botão. Token inventado: "Este link
   não vale mais". Light, dark e 375 px, pt-br/en/es conferidos. A ordem entre `history.replaceState` e o
   `page_view` do GA com consentimento ficou 🔒: com `NEXT_PUBLIC_GA_MEASUREMENT_ID` vazio o gtag não
   carrega (`typeof gtag === "undefined"`, nenhum script do Google na página). Pelo código, o
   `replaceState` roda num `useEffect` e o `GoogleAnalytics` do `@next/third-parties` carrega depois da
   hidratação, então a ordem depende de corrida. O `Referrer-Policy: no-referrer` e o `noindex, follow`
   estão na resposta.
7. **Aba de preferências.** Confirmado. Com o job ligado, o switch apareceu; ligar e salvar gravou `true`
   e sobreviveu ao reload. Com `REENGAGEMENT_EMAILS_ENABLED` vazio, o switch sumiu. Sob personificação de
   `qa-lifecycle-b` pelo admin do seed, "Salvar preferências" ficou desabilitado com "Modo somente
   leitura".

## Status por critério

| Critério | Status | Meio |
|---|---|---|
| Boas-vindas único, no idioma da pessoa | ✅ na rodada 2 (❌ de idioma na rodada 1) | e2e (UI e `curl`), unidade |
| Conta criada pelo admin não recebe | ✅ | unidade (`lifecycleEmailDelivery`, `usersRoute`) |
| Conta social: um boas-vindas no primeiro login | ✅ | `curl` contra emulador |
| Sem Resend, login e confirmação como antes | ✅ | `curl`, unidade |
| Cron: ordem das recusas, nunca 500 | ✅ | `curl` em quatro configurações da API, unidade |
| Cron: um lembrete por período | ✅ | `curl` + leitura do Firestore emulado, teste de emulador |
| Cron: quem fica de fora | ✅ | `curl` com seis perfis semeados, unidade |
| Cron: teto de 50 contando falhas | ✅ | `curl` com 60 perfis e provedor falso falhando, unidade |
| E-mail com CTA e descadastro, 3 idiomas | ✅ | HTML capturado pelo provedor falso (en, es), preview pt-br na 3003 |
| Descadastro por link, sem login | ✅ | `curl` |
| Página de descadastro na `web` | ✅ | `agent-browser` |
| Token fora do analytics | 🔒 | sem GA configurado; risco descrito no item 6 |
| Aba mostra o estado gravado e permite religar | ✅ | `agent-browser` + leitura do Firestore |
| Admin personificando, somente leitura | ✅ | `agent-browser` |
| Exclusão apaga os tokens | 🔒 parcial | só unidade (`accountErasure.test.ts`); não exercitei a exclusão ponta a ponta |
| Entrega real e disparo agendado | 🔒 | exige domínio verificado na Resend e deploy na Vercel |

## Evidências e2e

- **Provedor de e-mail falso.** O SDK da Resend lê `RESEND_BASE_URL`. Apontei a API para um servidor local
  no scratchpad que grava destinatário, assunto e HTML e responde 200 ou 401 conforme o modo. Isso mediu
  contagem, idioma e links sem chave real; a entrega numa caixa de entrada continua 🔒.
- **E-mail de retorno.** es: assunto "Te extrañamos en next-boilerplate", botão para
  `http://localhost:3000/es`, link de descadastro para `http://localhost:3001/es/email-preferences/unsubscribe`
  com token de 43 caracteres. en: "We miss you at next-boilerplate", rodapé "Rather not get reminders like
  this one? Stop receiving them". pt-br no preview da 3003: "Olá, Jane Smith", botão "Voltar para
  next-boilerplate", link "Parar de receber", rodapé "Você recebeu este e-mail porque tem uma conta…".
- **Token guardado só como hash.** Dois documentos `emailUnsubscribeToken` depois da primeira execução, com
  id hexadecimal, `userId` e `purpose: "reengagement"`.
- **Página de descadastro, dark, 375 px.** Contraste do botão 7,59:1, do texto do cartão 7,32:1. Botão com
  44 px de altura e 295 px de largura. Sem rolagem horizontal. Depois do clique o foco foi para o `H1`.
- **Switch, dark, 375 px.** Dica com contraste 7,32:1, ligada ao switch por `aria-describedby`. Rótulo
  clicável por `label[for]`. Foco por teclado com anel de 3 px (`:focus-visible` verdadeiro).
- **Copy do switch.** pt-br "E-mails de retorno", es "Correos de regreso", en "Re-engagement emails" com
  dica "An email reminder when you haven't signed in for a while."
- Qual elemento vence cada tela: na página de descadastro, o título e o botão primário único; na aba de
  preferências, o botão "Salvar preferências", e o switch fica como mais um controle do formulário, sem
  competir.
- Prints em `test/e2e/01` a `12` (descartados pelo `.gitignore`; o texto acima é a prova).

## Impeccable e lentes de design

`impeccable detect` na página renderizada e nos três `.tsx` do diff, com `docs/DESIGN.md` como contrato.

| Dimensão | Página de descadastro | Aba de preferências |
|---|---|---|
| Acessibilidade | 3 | 3 |
| Performance | 4 | 4 |
| Tema | 4 | 4 |
| Responsivo | 3 | 3 |
| Integridade | 4 | 4 |

- O detector apontou só "Overused font" (Geist em 95% do texto). É escolha do `DESIGN.md` para o repo
  inteiro, não do diff. Descartado como achado desta feature.
- Nenhum P0/P1.
- `sloplint` do `hallmark`: 0 FAIL nos três arquivos. Os 2 REFLEX (sem `:active`/`:disabled`) são
  dispensados porque o único controle é o `Button` do design system. A camada renderizada do `sloplint`
  não rodou (sem `puppeteer-core` na máquina); as medidas de contraste e overflow acima cobrem o que ela
  mediria.
- `break-ui`: o nome no e-mail vem de `displayName` ou do endereço; não alimentei nome longo pela UI.
- Sem animação no diff, então `animation-performance` e `review-animations` não se aplicam.

### Sugestões de design (P2/P3, sem bloquear)

- **P2, componente compartilhado:** o switch mede 32 × 18 px em 375 px. Passa no mínimo de 24 px do WCAG
  2.5.8 só pela área do rótulo, e fica abaixo dos 44 px recomendados para toque. O `Switch` é do design
  system e já era assim antes da feature.
- **P3:** em 375 px, o título "Parar os e-mails de retorno" quebra no hífen ("Parar os e- / mails de
  retorno"). Um hífen não separável (U+2011) na copy resolve.
- **P3, herdado da revisão:** em erro diferente de 404, a mensagem aparece no toast e no `role="alert"`.
  Não consegui forçar esse estado pelo browser (a interceptação de rede do `agent-browser` não pegou a
  chamada); o teste `unsubscribeEmails.test.tsx` cobre o comportamento.

## Ambiente do e2e

- A 8080 estava ocupada pelo Firestore emulado de outro worktree (PID 29249). Não toquei nele.
- Subi e derrubei: emuladores de Auth, Firestore e Storage em 19099/18080/19199 (hub 14400, logging 14500,
  websocket 19150), com `firebase.json` temporário no scratchpad; o provedor falso na 18900; `api` (3002,
  reiniciada três vezes para mudar as variáveis), `app` (3000), `web` (3001) e o preview de e-mail (3003).
  Todas as portas voltaram livres no fim, conferido com `lsof`. A config temporária e os tokens capturados
  foram apagados.
- `CRON_SECRET`, `RESEND_TOKEN` e as flags foram passados por variável na linha de comando, com valores
  inventados para o ambiente local. Nada foi gravado em arquivo versionado.

## Dados de QA

Tudo no emulador, que morreu com o processo: contas `qa-lifecycle-a`, `-b`, `-unverified`, `-off`,
`-admin`, `-disabled`, `-old`, `-bulk0` a `-bulk59` (removidas na própria rodada), `-google`, `-google2`,
`-google3`, `-signup` e `-ui-en`, todas `@example.com`. Login do admin pelas contas do `pnpm seed`. Nenhuma
conta em projeto Firebase real, então o `PRE-PRODUCTION.md` não muda.

## Lacunas

- Corrida real de duas execuções do cron: **fechada** no nível da transação. O teste de emulador dispara
  dois `claimReengagementEmail` simultâneos no mesmo perfil e só um passa.
- Teto contando falhas: **fechada** (unidade e `curl`).
- `isCronAuthorized` com segredo de outro tamanho e multibyte: **fechada** (unidade e `curl`).
- Envio real pela Resend e disparo pela Vercel: **continua aberta**, fora de escopo (infra).
- E-mails de cobrança da Stripe: **fora de escopo** (só modo live).
- Índice no Firestore real: **continua aberta** (o emulador não exige índice).
- Ordem entre a limpeza do token e o `page_view` do GA: **nova, aberta**.
- **Token órfão (fechada na rodada 2):** cada envio que falhava deixava um documento `emailUnsubscribeToken` sem e-mail
  correspondente. Depois da rodada com o provedor falhando havia 53 tokens para 3 envios com sucesso. A
  exclusão da conta apaga todos, mas uma Resend fora do ar por vários dias acumula até 50 documentos por
  execução. A revisão passou a apagar o token quando o envio falha, e a rodada 2 mediu 0 documentos novos
  depois de 3 falhas.
