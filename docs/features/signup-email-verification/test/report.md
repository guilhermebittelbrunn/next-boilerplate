# Relatório do `/test`: confirmação do e-mail por código no cadastro

Rodada autônoma do `/cycle`. Branch `guilhermebittelbrunn/claude-feat-cycle-backlog` (não protegida; o nome
definitivo `feat/signup-email-verification` fica com o `/review`). Nada foi commitado. O working tree carrega outras
quatro tarefas; este relatório mede só esta.

**Resultado da volta 2: `done`.** Os dois defeitos desta tarefa foram corrigidos pelo revisor e medidos de novo na
app em `next build && next start`. A página de troca de e-mail mostra "E-mail alterado" em produção; em `next dev`
ela fica parada também em `main`, então o defeito é anterior à rodada e virou a tarefa direta
`verify-email-strict-mode-pending`. Detalhe na seção "Volta 2", no fim.

**Resultado da volta 1: `blocked`.** A suíte inteira passava e 11 dos 12 fluxos do plano funcionavam. Três itens
falharam: o endereço longo sem hífen vazava da tela a 390 px, o teto de envios por hora aparecia como "Reenviar em
2997 s", e a página de troca de e-mail ficava parada em "Confirmando o novo e-mail…".

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm --filter app exec vitest run __tests__/confirmEmailClient.test.tsx` | 1 arquivo, 11 testes, passou (10 antigos + 1 novo) |
| `pnpm --filter app typecheck` | passou |
| `pnpm exec biome check apps/app/__tests__/confirmEmailClient.test.tsx` | `No fixes applied.` |
| `pnpm test` (raiz, JDK 21 do `zulu-21.jdk`, com cache, sem `--force`) | 15/15 tarefas, 4 do cache, 2 min 12 s |
| `pnpm --filter e2e exec playwright test tests/signUp.spec.ts tests/signIn.spec.ts` | 14 passaram (4 de setup, 5 desktop, 5 mobile), 2,1 min |

Números do `pnpm test` por workspace: `api` 143 arquivos / 2067 testes; `api` `test:emulator` 13 / 304; `app`
166 / 1481; `web` 39 / 347; `@repo/design-system` 15 / 245; `@repo/email` 8 / 234; `@repo/sdk` 4 / 15;
`@repo/internationalization` 7 / 67 (paridade incluída); `@repo/auth` 16 / 219; `e2e` (Vitest) 41; `@repo/shared`
78; `@repo/security` 65; `@repo/next-config` 39; `@repo/analytics` 41; `@repo/payments` 19. Nenhuma falha.

O `authEmailVerificationCodeRoute.test.ts`, alterado na revisão, rodou dentro do `pnpm test`: 23 testes, todos
passando, inclusive o caso em que o provedor falha e a rota responde `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`.

O Playwright monta o ambiente a partir do `.env.example`, onde `RESEND_FROM` e `RESEND_TOKEN` são `""`. Os dois specs
rodam, portanto, no modo degradado, e o cadastro continua indo ao onboarding e ao painel.

### Teste criado

`apps/app/__tests__/confirmEmailClient.test.tsx`, caso "keeps the typed code and lets it be sent again when the
provider fails to confirm": a confirmação responde 503 `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED`, o alerta traz o
texto traduzido, o código continua no campo sem `aria-invalid`, a URL não muda, o status não é recarregado, e o
segundo envio do mesmo código conclui a confirmação. Fecha a lacuna que a revisão abriu.

## Decisões de custo de teste

Nenhum teste da faixa cara foi criado. O teste novo é de componente, com o SDK mockado, e prova o comportamento sem
emulador. O emulador já cobre o que é de infraestrutura nesta tarefa: `emailVerificationCode.emulator.test.ts` (4
testes: emissão, liberação e tentativa em transação) e o `firestoreRules.emulator.test.ts`, que descobre a coleção
nova pelo repositório. As rotas do código, o guard, o cadastro e o expurgo já tinham testes de rota com mocks, e o
contrato de infraestrutura não mudou depois da revisão, então só rodei o que existia.

## Verificar no `/test` (lista do `review.md`)

| Item | Veredito | O que foi medido |
|---|---|---|
| Suíte da API depois da correção | confirmado | 23/23 no `authEmailVerificationCodeRoute.test.ts`, dentro dos 2067 da API |
| V1. Sessão aceita depois do `updateUser` | confirmado | ID token emitido antes da confirmação recebeu 200 em `/entities`, `/account` e `/auth/me` depois dela; o navegador seguiu sem novo login |
| V2. Aviso não pisca | confirmado | observador de DOM registrado antes da carga não viu o aviso em `/pt-br/entities` depois da confirmação; o mesmo observador viu o aviso no modo degradado (controle positivo) |
| V3. Landing → app | confirmado | cadastro em `localhost:3001/pt-br/sign-up` terminou em `localhost:3000/pt-br/confirm-email` |
| V4. `one-time-code` no mobile | atributo confirmado; sugestão 🔒 | `autocomplete="one-time-code"`, `inputmode="numeric"`, `maxlength="6"`; a sugestão do teclado exige aparelho real |
| V5. Claro, escuro, 390/1440, 3 idiomas, gate | derrubado em parte | tudo certo com endereço comum; endereço longo sem hífen vaza a 390 px (defeito 1) |
| V6. Os 12 fluxos | 11 confirmados, 1 derrubado | convite e admin personificando confirmados; troca de e-mail fica parada na tela de confirmação (defeito 3) |
| V7. Texto na tela do código quando o Firebase falha | confirmado | teste de rota e o teste de componente novo |
| Conta antiga não confirmada | confirmado | `user2@example.com` com `emailVerified: false` e sem desafio caiu em `/confirm-email` com "Enviar código"; o envio criou o documento |
| Modo degradado de ponta a ponta | confirmado | com `""` e sem as variáveis: leituras 200, `POST` 503 `EMAIL_NOT_CONFIGURED`, cadastro direto ao onboarding, aviso sem botão, nenhum 500 |

## Os 12 fluxos do plano

1. **Cadastro pela app.** `/pt-br/sign-up` → `/pt-br/confirm-email` com "Peça um código para confirmar
   q•••1@example.com." e "Enviar código". O envio respondeu 503 `EMAIL_SEND_FAILED` e o alerta disse "Não foi
   possível enviar o e-mail agora. Tente de novo em instantes." Com o desafio semeado e `lastSentAt` de agora: campo
   de 6 posições, "O código vale por 10 minutos." e "Reenviar em 57 s" desabilitado. `111111` deu "Código
   incorreto. Confira os 6 dígitos e tente de novo." no campo, com `failedAttempts: 1`. O código certo levou a
   `/pt-br/onboarding?redirect=%2Fpt-br%2Fentities` e, depois do onboarding, a `/pt-br/entities`, sem aviso. ✅
2. **Desvio de rotas.** `/pt-br/entities` e `/pt-br/onboarding` voltaram para `confirm-email?redirect=` com o
   caminho pedido; depois de confirmar, a pessoa chegou ao destino (passando pelo onboarding, que ainda faltava). ✅
3. **API.** `GET /entities` → 403 `AUTH_EMAIL_VERIFICATION_REQUIRED`; o mesmo em `/entities/summary`, `/account`,
   `/account/export` e `/notifications/unread-count`. ✅
4. **Vencido, bloqueado e reenvio cedo.** Bloqueado em en (escuro): "Too many attempts with this code. Request a
   new code." Vencido em es (390 px): "Este código ya no es válido. Solicita un código nuevo." Reenvio cedo: 429
   `EMAIL_VERIFICATION_CODE_RECENTLY_SENT` com `Retry-After: 47` pela API; a tela desabilita o botão com a contagem
   em vez de chamar a rota. As mensagens existem em pt-br, en e es. ✅
5. **Fechar e entrar de novo.** Com o navegador fechado e reaberto, o login com a conta não confirmada terminou em
   `/pt-br/confirm-email`. ✅
6. **Sair e usar outro e-mail.** Levou a `/pt-br/sign-in?redirect=%2Fpt-br`. ✅
7. **Google pelo emulador.** Conta nova com `emailVerified: true`, direto a `/pt-br/onboarding`, sem desafio. ✅
8. **Landing.** Ver V3. ✅
9. **Convite.** `user@example.com` convidou `qa-signup-email-verification-3@example.com`. A API não devolve o token
   e o e-mail não sai, então troquei o `tokenHash` no emulador pelo hash de um token conhecido. Cadastro pelo "Criar
   conta" do convite → `confirm-email?redirect=/pt-br/invite?token=…` → código certo → de volta ao convite com
   "Você está conectado como …" e "Aceitar convite" → `/pt-br/onboarding?redirect=%2Fpt-br%2Forganization`. Trilha:
   `account.signUp`, `account.email.verify`, `organization.invitation.accept`. `GET /organization` respondeu
   `viewerRole: "member"`. ✅
10. **Admin.** `admin@example.com` entrou em `/pt-br/admin` sem desvio. No painel comum, personificando
    `user2@example.com` não confirmada, viu "Olá" e o resumo com 2 entidades, sem aviso. Pela API, personificando a
    conta não confirmada `qa-…-2`: `GET /entities`, `/entities/summary` e `/account` 200; `POST /entities` 403
    `AUTH_REQUEST_IMPERSONATION_READ_ONLY`. A confirmação com cabeçalhos de personificação agiu sobre o próprio
    admin (`confirmed: true`), e a conta personificada continuou com `emailVerified: false`. ✅
11. **Degradado.** Ver a seção própria abaixo. ✅
12. **Troca de e-mail pelo link.** A troca acontece, mas a tela não sai do estado de espera. ❌ (defeito 3)

## Modo degradado

Reiniciei a API duas vezes: primeiro com `RESEND_FROM=""` e `RESEND_TOKEN=""`, depois sem as duas variáveis no
ambiente. Nos dois casos:

- `GET /auth/me` com conta não confirmada: `emailVerificationRequired: false`; `GET /entities`: 200.
- `GET /auth/email-verification/code`: 200 `{"required":false,"pending":false,…}`.
- `POST /auth/email-verification/code` e `POST /auth/email-verification/code/confirm`: 503 `EMAIL_NOT_CONFIGURED`,
  também com `{"code":"12"}`, que seria inválido.
- `POST /auth/sign-up`: 201 com `emailVerificationRequired: false`, sem documento de desafio.

Com `""`, no navegador: o cadastro pela app foi direto a `/pt-br/onboarding`; o cadastro pela landing ficou em
`localhost:3001/pt-br`, como antes; `/pt-br/confirm-email` redirecionou; `user2@example.com` (não confirmada) viu em
`/pt-br/entities` o aviso "O endereço de e-mail desta conta ainda não foi confirmado." sem botão nem link. Nenhum 500
nos três logs da API; os 503 são os `EMAIL_SEND_FAILED` e `EMAIL_NOT_CONFIGURED` esperados.

## Gate de 6 perguntas (`docs/DESIGN.md` §5) na tela `/confirm-email`

1. **Específico.** Cartão centralizado com o título fora dele, uma frase com o endereço mascarado, o campo de 6
   posições, o prazo e as duas ações secundárias. Nada além da tarefa.
2. **Evidência.** Nenhuma referência externa consultada, nem no `/develop` nem aqui. O molde é o onboarding do
   próprio repo.
3. **Estados.** Vistos no navegador: sem código, com código, contagem do reenvio, erro no campo, envio recusado
   (alerta), bloqueado e vencido (alerta e volta ao estado sem código), teto por hora (contagem longa, defeito 2).
   Carregando e erro de carga só nos testes de componente; não forcei esses dois na tela.
4. **Conteúdo.** Endereço real mascarado (`q•••1@example.com`), prazo vindo de constante.
5. **Hierarquia.** Com código pendente vence o campo do código, seguido do "Confirmar" (botão primário sólido). Sem
   código vence "Enviar código", de largura cheia. "Reenviar" é `ghost` e "Sair e usar outro e-mail" é link.
6. **Limites.** Contraste: descrição 6,02:1 (claro) e 7,32:1 (escuro); "Confirmar" 6,17:1 e 7,59:1; "Sair…" 6,16:1
   e 7,78:1; "Reenviar código" ativo 17,76:1 e 16,31:1 (com a contagem fica esmaecido, como todo botão
   desabilitado). Foco visível por Tab no campo e nos botões. Sem rolagem horizontal com endereço comum a 390 px.
   **Falha:** endereço longo sem hífen vaza a 390 px. Com `prefers-reduced-motion`, só o cursor do campo pisca
   (`caret-blink`, 1,25 s), que muda a opacidade e não desloca nada.

## Defeitos

### 1. Endereço longo sem hífen vaza do cartão a 390 px (🟡, desta tarefa)

Repro: tela `/pt-br/confirm-email` a 390 × 844 com um endereço cujo domínio não tem ponto de quebra, por exemplo
`q•••3@alunos.universidadefederaldoriograndedosul.edu.br`. O parágrafo tem 377 px de conteúdo para 310 px de
largura, o texto sai do cartão e a página rola na horizontal (`document.documentElement.scrollWidth` 417 para 390).
Medi trocando o texto do parágrafo pelo que o servidor renderizaria; `maskEmail`
(`apps/app/shared/lib/emailVerification.ts`) mantém o domínio inteiro. Com hífens no domínio, o texto quebra e cabe.

Correção sugerida (hipótese): `break-words` ou `[overflow-wrap:anywhere]` nos dois parágrafos que interpolam
`{email}` em `ConfirmEmailClient.tsx`, ou o endereço num `<span className="break-all">`.

### 2. Teto por hora aparece como "Reenviar em 2997 s" (🟡, desta tarefa)

Repro: desafio com `sendsInWindow: 5` e `sendWindowStartedAt` de 10 min atrás. A tela mostra o botão desabilitado
"Reenviar em 2997 s", contando de segundo em segundo por quase uma hora. A API está certa (429
`EMAIL_VERIFICATION_CODE_SEND_LIMIT`, `Retry-After: 2996`), mas a pessoa nunca lê a mensagem do teto e recebe um
número que não se lê.

Correção sugerida (hipótese): acima de 60 s, mostrar minutos (chave nova `resendInMinutes` nos 3 idiomas) ou exibir
a mensagem de `EMAIL_VERIFICATION_CODE_SEND_LIMIT` junto do botão quando `resendAvailableAt` passar do intervalo de
60 s.

### 3. Página de troca de e-mail parada em "Confirmando o novo e-mail…" (fluxo 12, causa a atribuir)

Repro: conta com senha pede a troca (`POST /account/email`, que responde 503 `EMAIL_SEND_FAILED` porque o aviso ao
endereço antigo não sai, mas o link já foi gerado); o link `verifyAndChangeEmail` lido em
`/emulator/v1/projects/demo-next-boilerplate/oobCodes` e aberto como
`/pt-br/verify-email?mode=verifyAndChangeEmail&oobCode=…`. `POST /auth/email-change/confirm` responde 200, o
endereço muda e fica verificado, e o endereço novo acessa o painel. A tela, porém, continua em "Confirmando o novo
e-mail…" por mais de 20 s. Repeti duas vezes: num navegador com outra conta (Google) logada e num navegador limpo.
Depois do 200, a rede mostrou só um `POST /api/auth/custom-token` 401 e nenhum `DELETE /api/auth/session`.

O `ConfirmEmailChangeResult.tsx` e a `confirmEmailChangeMutation` não mudaram nesta tarefa: o diff de
`useEmailVerification.ts` só tira a mutation de reenvio do link. O relatório de `account-email-change` viu o cartão
"E-mail alterado" também em `next dev`, então algo mudou depois. Duas hipóteses: (a) o `logout()` dentro da
`mutationFn` não resolve nesse estado do provider (o `packages/auth/provider.tsx` tem mudanças de
`auth-session-hygiene` sem commit neste working tree); (b) o efeito duplo do StrictMode em `next dev` desliga o
observador da mutation chamada dentro do `useEffect` e a tela fica presa em `isPending`. Para atribuir: repetir em
`main` e em `build && start`.

### Observações sem severidade de bloqueio (🟢)

- O erro de código errado no campo traz o código da requisição ("… tente de novo. (Código do erro: a5d72f12-…)"),
  porque `handleClientError` acrescenta o `requestId` a toda mensagem. É o padrão do repo, mas num erro de
  digitação o identificador só ocupa espaço.
- Durante o redirecionamento da home para `/confirm-email`, a página do painel ainda pede `GET /entities/summary`
  no servidor e recebe 403 `AUTH_EMAIL_VERIFICATION_REQUIRED`. A pessoa não vê nada; é uma chamada desperdiçada por
  carga.
- O `aria-describedby` do campo aponta para `_r_1_-form-item-description`, que não existe na página, e o prazo "O
  código vale por 10 minutos." não fica ligado ao campo. É o comportamento do `FormControl` sem `FormDescription`.

## Lacunas herdadas

| Lacuna (de `handoff.md`/`review.md`) | Veredito |
|---|---|
| Entrega real do e-mail pela Resend | continua aberta, 🔒 sem domínio verificado. Template conferido no preview (porta 3003) nos 3 idiomas |
| Prazo de 10 min em dois lugares | continua aberta. Os dois valores batem hoje (tela e e-mail dizem 10 minutos); nenhum teste pega a divergência |
| V3 só com `signIn` falso | fechada pelo e2e (fluxo 8) |
| `EMAIL_VERIFICATION_CODE_CONFIRM_FAILED` na tela sem teste | fechada pelo teste de componente novo |

## Evidências e2e

O texto acima é a prova; os prints em `test/e2e/` servem de apoio e o `.gitignore` os descarta. Nenhum mostra
pessoa real: só contas `qa-signup-email-verification-*@example.com` e as do seed. Arquivos:
`01-sem-codigo-light-1440.png`, `02-envio-falhou.png`, `03-codigo-pendente-light-1440.png`,
`04-codigo-errado.png`, `05-apos-confirmar.png`, `06-painel-confirmado.png`, `07-pendente-dark-en-1440.png`,
`08-locked-dark-en.png`, `09-pendente-light-es-390.png`, `10-expirado-es-390.png`,
`11-foco-otp-dark-390.png`, `12-foco-confirmar-dark-390.png`, `13-limite-hora-light-390.png`,
`14-admin-personificando-nao-confirmada.png`, `15-dominio-longo-390.png`, `16-dominio-sem-hifen-390.png`,
`17-degradado-aviso-sem-botao.png`, `18-email-preview-es.png`.

## Ambiente do e2e

As portas 3000, 3001, 3002, 3003, 9099, 8080 e 4001 estavam livres no início; não reutilizei nada. Subi, com o
ambiente gerado pelo `buildStackEnv` do `apps/e2e` (sem `.env` local, projeto `demo-next-boilerplate`):

- `pnpm emulators` (JDK 21) e `node scripts/seed-emulator.mjs`;
- `next dev` da `api` (3002) três vezes: com `RESEND_FROM=qa@example.com` e um `RESEND_TOKEN` fictício só no
  processo, depois com `""`, depois sem as variáveis;
- `next dev` da `app` (3000) e da `web` (3001, com `NEXT_PUBLIC_APP_URL=http://localhost:3000`);
- `email dev` (3003) para o preview do template.

Os desafios e o token do convite foram gravados direto no emulador com o Admin SDK, por scripts no scratchpad da
sessão, fora do repo. No fim, derrubei os processos pelos PIDs guardados e pelos listeners das portas que abri
(`lsof -sTCP:LISTEN`), e parei o emulador com SIGINT. As portas acima e 9199, 4400, 4500 e 9150 ficaram livres. O
Playwright subiu e derrubou a própria pilha antes disso.

## Estado de dev alterado

Nada fora do emulador, que roda sem `--export-on-exit` e perdeu os dados ao parar. Contas criadas lá:
`qa-signup-email-verification-1@example.com` (depois `-1b` e `-1c` pela troca de e-mail), `-2`, `-3` (convite), `-4`
(Google), `-5` e `-6` (degradado, app e landing), `-7` e `-8` (degradado, só API). `user2@example.com`, do seed,
ficou com `emailVerified: false` durante a rodada. Nenhuma conta em projeto Firebase real, então nada a acrescentar
ao `docs/PRE-PRODUCTION.md`. Nenhuma senha está neste arquivo.

O único arquivo de código tocado é `apps/app/__tests__/confirmEmailClient.test.tsx`.

## Volta 2

O revisor corrigiu os defeitos 1 e 2 em `ConfirmEmailClient.tsx` (`[overflow-wrap:anywhere]` nos parágrafos com o
endereço; espera acima de 60 s em minutos, com a chave nova `code.resendInMinutes`, e o texto de
`EMAIL_VERIFICATION_CODE_SEND_LIMIT` abaixo do botão). O defeito 3 foi atribuído por leitura, no review de
`auth-session-hygiene`, ao StrictMode do `next dev`. Medi os três.

### Testes

| Comando | Resultado |
|---|---|
| `pnpm test` (raiz, JDK 21, com cache, sem `--force`) | 15/15 tarefas, 10 do cache. `app` 166 arquivos / 1486 testes, com `confirmEmailClient.test.tsx` 16/16; `@repo/internationalization` 67 (paridade incluída); `api` 2067; `test:emulator` 304; demais iguais à volta 1 |
| `pnpm --filter app build` (ambiente do emulador, `NODE_ENV=production`) | `Compiled successfully`, build novo antes do `next start` |

### Verificar no `/test` (volta 2)

| Item | Veredito | O que foi medido |
|---|---|---|
| Endereço longo cabe a 390 px | confirmado | conta real `qa-signup-email-verification-10@universidadefederaldoriograndedosulcampusportoalegre.example.com`, mascarada como `q•••0@universidadefederaldoriograndedosulcampusportoalegre.example.com`. A 390 × 844: `overflow-wrap: anywhere`, parágrafo 310 de 310 px, cartão 358 de 358, `scrollWidth` 390, sem código e com código. A 1440: três linhas dentro do cartão de 440 px, `scrollWidth` 1440 |
| Teto por hora | confirmado | `sendsInWindow: 5`, janela aberta há 10 min. pt-br claro 1440 (com código): "Reenviar em 50 min" desabilitado e "Você pediu códigos demais na última hora. Tente de novo mais tarde.". en escuro 390 e en claro 1440: "Resend in 50 min" e "You asked for too many codes in the last hour. Try again later.". es escuro 1440 e es claro 390: "Reenviar en 50 min" e "Pediste demasiados códigos en la última hora. Inténtalo más tarde.". pt-br escuro 390 sem código, igual ao pt-br. `scrollWidth` igual à largura em todos. Contraste da mensagem 6,02:1 (claro) e 7,32:1 (escuro) |
| Volta para segundos perto do fim | confirmado | janela terminando em 65 s: "Reenviar em 2 min" com a mensagem às 13:37:30 e 13:37:33; "Reenviar em 59 s" sem a mensagem às 13:37:35, depois 56, 53, 51 s |
| Intervalo de 60 s | confirmado | `lastSentAt` de agora: "Reenviar em 57 s" desabilitado, contando, sem a mensagem do teto |
| Itens da volta 1 | sem mudança | a correção só tocou a tela do código; o caminho feliz foi repetido no build de produção (código certo → `/pt-br/onboarding?redirect=%2Fpt-br%2Fentities`, `emailVerified: true`, desafio apagado) |

### Defeito 3, atribuído

- **Produção.** Com a app em `next start`, uma conta `qa-signup-email-verification-9@example.com` confirmada pelo
  código pediu a troca para `-9b@example.com`. O link `verifyAndChangeEmail` lido do emulador, aberto em
  `/pt-br/verify-email`, mostrou "E-mail alterado", "Entre de novo usando o novo endereço. As sessões abertas desta
  conta foram encerradas." e "Entrar". O endereço novo ficou com `emailVerified: true`.
- **`main` em `next dev`.** Worktree de `48c4995` no scratchpad (`git worktree add --detach`, `pnpm install
  --frozen-lockfile` em 15 s), app em `next dev -p 3010` apontando para a mesma API (com `localhost:3010` no
  `CORS_ORIGIN`). A troca de `-9b` para `-9c` aconteceu (`POST /auth/email-change/confirm` 200, `-9c` verificado), e
  a tela continuou em "Confirmando o novo e-mail…" 20 s depois. Os arquivos de `verify-email` e o
  `packages/auth/client.ts` são idênticos entre `48c4995` e o working tree.

Conclusão: o defeito existe só em `next dev` e já existia em `main`. Não vem do provider de `auth-session-hygiene` nem
desta tarefa. O fluxo 12 passa a ✅ em produção, e o defeito de desenvolvimento ficou registrado como
`verify-email-strict-mode-pending` nas tarefas diretas candidatas de `specs/reference/AUDIT.md`. A causa (efeito duplo
do StrictMode soltando o observador da mutation disparada no `useEffect`, com React Query 5.90.20) segue como
hipótese provável: medi o sintoma em dev e a ausência dele em produção, não o mecanismo.

### Observação nova (🟢)

Com 61 s restantes do teto, o botão diz "Reenviar em 2 min", porque os minutos são arredondados para cima. Erra para
o lado seguro e dura um segundo.

### Ambiente da volta 2

Portas 3000, 3001, 3002, 3003, 3010, 9099, 8080 e 4001 livres no início. Subi o emulador com seed, a `api` em `next
dev` (Resend fictícia só no processo; reiniciada uma vez para aceitar `localhost:3010` no CORS), a `app` em `next
start` sobre o build novo e a `app` de `main` em `next dev` na 3010. No fim, derrubei tudo pelos PIDs e pelos
listeners das portas que abri e parei o emulador com SIGINT; todas as portas acima e 9199, 4400, 4500 e 9150
ficaram livres. O worktree foi removido (`git worktree remove --force`, `prune`; `git worktree list` sem ele). Não
usei `git stash`.

Contas novas, só no emulador, que perdeu os dados ao parar: `qa-signup-email-verification-9@example.com` (depois
`-9b` e `-9c`) e `qa-signup-email-verification-10@universidadefederaldoriograndedosulcampusportoalegre.example.com`
(o domínio longo é subdomínio de `example.com`, de propósito, para medir o defeito 1 com conta real).

Prints da volta 2 em `test/e2e/`, descartados pelo `.gitignore`: `19-troca-email-prod.png`,
`20-v2-dominio-longo-sem-codigo-390.png`, `21-v2-dominio-longo-com-codigo-390.png`, `22-v2-dominio-longo-1440.png`,
`23` a `28-v2-teto-*` e `29-v2-teto-perto-do-fim.png`.

Arquivos tocados nesta volta, além dos artefatos: `specs/reference/AUDIT.md`, um item novo na lista de tarefas
diretas candidatas, num hunk próprio.
