# Relatório de teste: decidir quem pode criar conta

Branch `feat/signup-access-mode`. Segunda rodada, depois do retrabalho. Resultado: **aprovado**. Os dois defeitos da
primeira rodada não se reproduzem. Três critérios continuam sem verificação porque dependem de Resend ou Stripe. A primeira
rodada está registrada no fim.

## Os dois defeitos anteriores

| Defeito | Antes | Agora |
|---------|-------|-------|
| D1: recusa lenta na web aparecia como sucesso | 3 de 3 | Com 4 s de atraso, em `closed` e `invite`, no `/sign-in` e no `/sign-up`: um toast de recusa aos 4,2 a 4,3 s, URL igual, nenhum `sign_up`, conta fora do Auth, botões desabilitados durante a espera |
| D2: documento em `session` depois da recusa | 4 em 19 | 0 em 40 recusas (30 em `closed`, 10 em `invite`, metade app e metade web) e 0 em 30 com atrasos forçados |

Para forçar a corrida do D2, atrasei em 3 s a gravação de `session` dentro do processo da API, com um `--require` fora do
repositório. Em 16 das 20 recusas a gravação aconteceu depois do expurgo, e nas 16 um segundo expurgo veio em seguida. As
outras 10 atrasaram `GET /auth/session` no navegador. Nenhuma deixou documento.

## Lista "Verificar no `/test`"

| # | Item | Veredito | Medição |
|---|------|----------|---------|
| 1 | D1, recusa lenta | confirmado que sumiu | tabela acima |
| 2 | D1, sem resposta | confirmado | com 18 s de atraso e com o pedido nunca entregue, toast "Não foi possível iniciar sua sessão" aos 15,1 a 15,5 s, sem navegação, sem `sign_up`, botões desabilitados até lá. Em `open`, a segunda tentativa entra nos dois casos |
| 3 | D2 | confirmado que sumiu | 40 recusas, 0 órfãos, 0 contas e 0 perfis |
| 4 | D2 com a corrida forçada | confirmado que sumiu | 30 recusas, 0 órfãos |
| 5 | Cookie depois da recusa | confirmado na web | `POST /api/auth/session` com resposta 200 entregue 3,5 s depois: um segundo `DELETE` sai, o cookie não existe, o recarregamento mostra o formulário (3 de 3). Com a gravação travada, o toast aparece em 1,7 s, com o atraso de 1,5 s da recusa |
| 6 | Falha que não é recusa | confirmado que libera o login | 429, 503 e conexão cortada, em `closed` e `invite`: "Login realizado com sucesso!", navegação para a home, cookie, conta no Auth sem perfil, sessão viva. No `/sign-up`, o `sign_up` foi contado com 503 e conexão cortada (o de 429 não foi lido). É a decisão 1 da revisão |
| 7 | Modo aberto sem regressão | confirmado | conta nova e existente, app e web: entra, perfil comum, origem `utm_source` e `utm_medium` gravada, um documento em `session`. Logout na app deixa o documento como `signed-out` |
| 8 | Testes | confirmado | seção "Testes automatizados" |

No caso em que o pedido nunca chega à API, a conta fica no Auth sem perfil, com o documento de `session` marcado como
encerrado. A API não recebeu a tentativa, então não tem como apagar. Em `closed` essa conta não entra.

### Itens "A verificar" do handoff

| Item | Veredito |
|------|----------|
| Recusa aos 4 s com um toast só e sem navegação | confirmado |
| Acima de 15 s, sessão não iniciada e segunda tentativa entrando em `open` | confirmado |
| 20 recusas sem documento órfão | confirmado |

## Achado desta rodada

Não reprova critério.

**Na app, o cookie da conta apagada fica no navegador quando a recusa demora.** `apps/app/shared/lib/socialSignInApi.ts:73-79`
desfaz o login no Firebase e não apaga o cookie, enquanto o observador do provider (`packages/auth/provider.tsx`,
`applySignedInUser`) já o gravou.

- Repro: `closed`, atrasar `POST /auth/sign-in/provider` em 200 ms ou mais, "Continuar com Google" na app com conta nova.
- Medido: o `access-token` ficou em 13 de 13 recusas com atraso (200, 500, 1000 e 4000 ms) e não ficou nas recusas sem
  atraso.
- Efeito observado: nenhum acesso. `/pt-br` e `/pt-br/entities` param no login em duas navegações, sem laço, o `/sign-up`
  mostra o cartão fechado e o login seguinte com outra conta funciona.
- O plano (seção 4, "Sessão") aceita esse cookie. O retrabalho passou a apagá-lo na web e a app ficou diferente.

## Telas

`/sign-up` com `closed` e `invite` (lista desligada e ligada) e `open` (lista ligada), app e web, claro e escuro, 1440 e
390 px, pt-br, en e es: 120 combinações no `agent-browser`.

- Rolagem lateral: 0 px em todas. Nenhum texto do cartão cortado, inclusive o espanhol a 390 px.
- Um `h1` por tela, no idioma da rota.
- Contraste do texto do cartão: 4,97 no menor caso (escuro, modo convite) e 17,76 no maior.
- Cartão fechado: botões de 44 px. Anel de foco de 3 px no Tab. As transições listam propriedades, sem `transition-all`, e
  nenhuma animação é nova.
- O link da lista abre `/pt-br#waitlist` com a âncora visível.
- O `redirect` da app chega ao botão "Entrar na minha conta".
- Toast de recusa conferido em pt-br, en e es, e o de sessão não iniciada em en e es.

HTML do servidor: a web traz o estado certo no primeiro HTML nos três modos. Na app, o cartão fechado vem no HTML, e o
formulário de `open` e `invite` é montado no navegador, como já era. Com a variável ausente o modo é `open`.

Elemento que vence: no `closed`, o botão "Entrar na minha conta"; no `invite`, o botão de cadastrar.

### Impeccable

`audit` só de leitura. `detect` rodou por regex em 10 arquivos e não apontou nada. `critique` não rodou, porque nenhuma
marcação mudou desde a primeira rodada. As notas saem das medições acima.

| Dimensão | app | web |
|----------|-----|-----|
| Acessibilidade | 3 | 3 |
| Performance | 4 | 3 |
| Tema | 4 | 4 |
| Responsivo | 4 | 3 |
| Integridade da implementação | 4 | 4 |

P0 e P1: nenhum.

Sugestões de design (P3), que já existiam: os botões do formulário da web têm 36 px de altura, contra 44 px na app, e os de
mostrar senha têm 28 px. Com `closed`, o cabeçalho da web continua oferecendo "Cadastrar" e as telas de login mantêm o
link de cadastro e o botão do Google.

`sloplint`: `sign-up-closed.tsx` limpo; `SignUpClosed.tsx` com o `FAIL 26a` já conhecido, falso positivo porque o anel de
foco foi medido. O modo renderizado não rodou. `seo-audit` não rodou: o `/sign-up` da web é `noindex`.

## Testes automatizados

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
pnpm test:changed --consumers
pnpm --filter api typecheck && pnpm --filter app typecheck && pnpm --filter web typecheck && pnpm --filter @repo/auth typecheck
pnpm check
```

Usei `--consumers` porque o retrabalho mudou o comportamento de `packages/auth`. Saída 0, tudo passando:

| Alvo | Arquivos | Testes |
|------|----------|--------|
| `api` | 175 | 2682 |
| `app` | 214 | 1927 |
| `web` | 52 | 449 |
| `@repo/email` | 10 | 360 |
| `@repo/design-system` | 4 | 48 |
| `@repo/internationalization` | 7 | 39 |
| `@repo/sdk` | 5 | 29 |
| `@repo/shared` | 1 | 3 |
| emulador | 14 | 94 |
| `scripts/` (`vercel-provision`, `production-smoke`, `env-doctor`) | | 48, 72 e 50 |

Depois dessa rodada ajustei só a anotação de tipo de um teste novo, que o `typecheck` da app recusava. Rodei de novo o
`typecheck` de `api` e `app`, os dois arquivos alterados (13 e 9 testes) e o `pnpm check` (2237 arquivos, sem correção).

A suíte completa, o `coverage`, o `e2e` e o `visual` ficam para o CI.

### Testes criados nesta rodada

Os dois são unitários, com mock.

| Arquivo | Prova |
|---------|-------|
| `apps/app/__tests__/authProviderLastSignInMethod.test.tsx` | o erro aparece sem esperar a gravação pendente do cookie, e um segundo `DELETE` sai quando ela termina. Sem essa limpeza no provider, o teste falha |
| `apps/api/__tests__/authSessionRoute.test.ts` | o logout de conta antiga não consulta o Firebase |

Nenhum teste de emulador novo: a corrida do D2 é coberta com mock em `resolveApiActorSession.test.ts`.

### Lacunas

| Lacuna | Veredito |
|--------|----------|
| Recusa depois dos 3 s | fechada |
| Gravação do cookie que termina depois da recusa | fechada: teste novo e medição |
| `DELETE /auth/session` de conta antiga sem `getUser` | fechada: teste novo |
| `listOpenByEmail` e consulta por `email` | fechadas: convite aceito no emulador |
| Conta social antiga recusada e mantida | fechada: conta importada no emulador com data antiga |
| Falha do `purgeAllByUid` | fechada na primeira rodada |
| E2E dos modos restritos | fora de escopo (decisão 19 do plano) |
| Link de e-mail e `/invite/account` em modo restrito | aberta: exige Resend |
| Botão de plano até a cobrança | aberta: exige Stripe |
| App em `split` sem `NEXT_PUBLIC_WEB_URL` | aberta: só teste unitário |
| Tempo da recusa e consistência do `getUser` depois do `deleteUser` em produção | aberta: exige projeto Firebase real |
| Janela entre gravação e expurgo na exclusão pelo titular | fora de escopo |

## Ambiente

- Não há `.env` local. A pilha saiu dos `.env.example`, só com emuladores e o projeto de demonstração. Nenhum e-mail foi
  enviado.
- Subi, em portas próprias: emuladores de Auth (9299), Firestore (8280) e Storage (9399), `api` (3112), `app` (3110) e
  `web` (3111). Não reutilizei nada.
- O `test:changed` usou os emuladores dele nas portas padrão. Ao fim dele havia processos de outro worktree em 8080 e 9199,
  que deixei como estavam.
- Derrubei só o que subi. As portas 3110 a 3112, 9299, 8280, 9399, 4480, 4580 e 9250 ficaram livres.
- Os fluxos do Google, os atrasos e as falhas simuladas rodaram com o Playwright que já é dependência de `apps/e2e`, que
  abre o popup do emulador e intercepta os pedidos. A matriz de telas e o foco rodaram no `agent-browser`.
- Contas e convites de teste (`qa-*@example.com`) morreram com os emuladores.
- Doze prints enviados ao board: `/sign-up` fechado e por convite e a recusa no `/sign-in`, app e web, claro e escuro. As
  cópias locais estão em `test/e2e/`, que o `.gitignore` descarta.

## Primeira rodada (registro)

Reprovou em um critério, com os dois defeitos acima:

- **D1.** Na web, com `POST /auth/sign-in/provider` atrasado em 4 s, aparecia "Login realizado com sucesso!" e a navegação
  ia para a home, 3 de 3. O provider desistia de esperar aos 3 s.
- **D2.** Sobrava documento em `session` em 2 de 7 recusas numa série e 2 de 12 em outra, por uma gravação paralela que
  terminava depois do expurgo.

Confirmou os três modos, o convite do admin e o de organização, a API lenta (3,04 s) e parada, o build sem congelar o modo
e o convite de conta sem perfil (409 com Resend e 400 sem). Criou testes em `signUpAccessRoute.test.ts`,
`signupInvitationLookup.test.ts`, `refusedSignup.test.ts` e `packages/sdk/__tests__/authSignUpAccess.test.ts`.
