# Relatório do `/test`: segundo fator TOTP com códigos de recuperação

Fatia 3 de `account-security-mfa`, rodada autônoma do `/cycle`, em 2026-11-29. Branch `feat/cycle-remaining-specs`
(não é protegida). Não criei branch, não commitei e não mexi no índice.

**Resultado final: `done`** (depois do reteste de 2026-11-29 00:56, seção no fim). A primeira rodada saiu
`blocked` pelo D1 (foco do diálogo de ativação) e registrou o achado A1 (negação de serviço pelo limite por conta).
O revisor corrigiu os dois; o reteste mediu as correções no emulador e no browser, e a suíte da raiz passou.
As seções abaixo, até "Reteste", descrevem a primeira rodada como ela foi medida.

## Defeitos

### D1. O diálogo de ativação não recebe o foco ao abrir

Arquivo: `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorSetupDialog.tsx`.

Repro (Chrome, pt-br, desktop): na aba Segurança de uma conta sem fator, focar "Ativar" e apertar Enter. O diálogo
abre com o passo da chave, mas `document.activeElement` continua no botão "Ativar", fora do diálogo. Apertando Tab,
o foco passa por "Atualizar", "Encerrar", "Encerrar", "Encerrar as outras sessões" e "Sair de todos os dispositivos",
todos atrás do modal, e só no 7.º Tab entra em "Copiar chave". A partir daí fica preso dentro do diálogo. O diálogo
vizinho "Sair de todos os dispositivos", medido na mesma tela, abre com o foco em "Cancelar" e Tab fica dentro dele,
então o problema é deste componente. Fere WCAG 2.4.3 (ordem do foco) para quem usa teclado ou leitor de tela.

Causa provável: o `AlertDialogContent` do setup não trata `onOpenAutoFocus`, e no instante da abertura o conteúdo é o
esqueleto de carregamento (o `setup` ainda está em voo), sem nenhum elemento focável. O `AccountSecondFactorCodeDialog`
resolve o mesmo caso com `onOpenAutoFocus` + `form.setFocus("code")`.

Correção sugerida: no `onOpenAutoFocus` do setup, `event.preventDefault()` e mandar o foco para o título do diálogo
ou para o primeiro controle quando o passo da chave terminar de carregar, e ao trocar de passo focar o campo do
código. Um teste de componente que abra o diálogo e confira `document.activeElement` dentro de
`[role=alertdialog]` cobre a regressão. Devolvo para `/develop` (não corrigi: é código de produção).

## Achado A1. Bloqueio por conta trava também o código de recuperação (negação de serviço)

Medido de duas formas: um teste temporário contra o repositório com Firestore em memória (relógio controlado,
removido depois) e, no emulador, pela API.

- O verify confere `isAccountThrottled` antes de olhar o tipo de código
  (`user-second-factor.repository.ts`, `verifyForSession`). Durante a espera, o TOTP certo **e** um código de
  recuperação nunca usado respondem `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`. No emulador: 10 falhas em 3 logins
  por REST (4 + 4 + 1, mais 1 de reuso), documento com `failedAttempts: 10`; no 4.º login, o TOTP certo e um
  código de recuperação válido responderam os dois `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`.
- Quem tem a senha precisa de duas sessões (5 erros cada, ou 4 + 4 + 2) para chegar a 10. Depois disso, basta um
  palpite errado cada vez que a janela abre. Medido com relógio controlado: a 11.ª falha cabe aos 15 min, a 12.ª aos
  45, e a partir da 17.ª (cerca de 32 h depois do início) cada falha renova uma espera de 24 h. Um código de
  recuperação tentado 23 h depois do último palpite do atacante ainda foi recusado; tentado 24 h e 1 s depois, passou.
- O contador só zera com um acerto. Trocar a senha (por exemplo pelo e-mail de redefinição) tira a senha do
  atacante, mas não zera `failedAttempts` nem `lastFailedAt`: o dono ainda espera até 24 h. Enquanto o atacante
  mantiver a senha, o bloqueio pode durar indefinidamente.
- A única saída que funcionou durante o bloqueio foi desligar o fator por uma sessão já ativa e recente (medido no
  browser: "Desativar" com código de recuperação passou com a conta em `failedAttempts: 10`). Quem não tem sessão
  aberta não tem saída.

Opções para decidir (não implementei): isentar o código de recuperação do bloqueio por conta (ele tem 50 bits de
entropia, contra 20 do TOTP, e já é de uso único); zerar `failedAttempts` quando a senha muda; ou limitar o bloqueio
por conta a um teto menor quando a tentativa é de código de recuperação. A primeira opção fecha o DoS sem reabrir a
adivinhação de TOTP.

## Verificar no `/test` (lista do `review.md`)

| # | item | veredito |
|---|------|----------|
| 1 | Corrida do mesmo código | **confirmado**. `pnpm --filter api test:emulator` com JDK 21 (`zulu-21`): `secondFactorTransactions.emulator.test.ts` passou os 2 casos (TOTP e recuperação em duas sessões ao mesmo tempo liberam uma só; um único `usedAt` gravado). Cada caso levou ~3 s, sinal de que a transação do emulador entrou em disputa e repetiu. Suíte do emulador: 14 arquivos, 322 testes. |
| 2 | Bypass por login social | **confirmado**. Popup do Google no emulador com `qa-mfa-b`: a app foi para `/en/sign-in/second-factor?redirect=%2Fen`, sem cookie `access-token`. O ID token dessa sessão, lido do IndexedDB do Firebase, em `GET :3002/account` respondeu `401 AUTH_INVALID_TOKEN`. |
| 3 | Bypass pela web | **confirmado**. Login na `apps/web` com `qa-mfa-a`: toast "Esta conta usa verificação em duas etapas. Entre pelo painel.", nenhum cookie além de `x-locale`, IndexedDB do Firebase vazio. |
| 4 | Limite por sessão | **confirmado**. Cinco códigos errados no browser: os quatro primeiros mostram "Código inválido ou já usado..." no campo; o quinto volta a `/pt-br/sign-in` com o toast "Muitas tentativas erradas. Entre novamente para tentar outra vez." e o documento `session` ficou com `secondFactorFailures: 5` e `revokedReason: "second-factor"`. |
| 5 | Limite da conta no emulador | **confirmado** (ver A1). `failedAttempts: 10` no documento; código certo respondeu `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`. |
| 6 | Reuso | **confirmado**. O TOTP do passo já gasto, enviado por outra sessão pendente: `400 AUTH_SECOND_FACTOR_INVALID_CODE`. O mesmo para um código de recuperação já usado. |
| 7 | Login recente | **confirmado** para "Gerar novos códigos" e "Desativar" (pt-br desktop e en 375 px escuro): aviso "Para ligar, desligar ou trocar os códigos, entre de novo na conta..." com "Entrar de novo"; o botão leva a `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount%3Ftab%3Dsecurity`, e depois do login e do desafio a página voltou à aba e a regeneração passou. Fronteira medida na conta `qa-mfa-b`: com 4 min 37 s de sessão o código foi avaliado; com 5 min 6 s veio o aviso. Para "Ativar" com sessão velha vale o unitário (`accountSecondFactorPanel.test.tsx`); no browser a ativação foi feita só com sessão recente. Fiz a espera de verdade, aproveitando o intervalo para outros fluxos: o `auth_time` vem do ID token do Firebase, então não há registro no emulador para adiantar. |
| 8 | Chave malformada no boot | **confirmado**. API com `AUTH_SECOND_FACTOR_KEY="abc"`: uma linha `[auth] second factor is DISABLED (AUTH_SECOND_FACTOR_KEY is set but is not 32 bytes of base64)...`, sem o valor no log. Com chave válida, nenhum aviso. |
| 9 | "Cancelar e sair" | **confirmado**. Volta a `/pt-br/sign-in?redirect=%2Fpt-br`, IndexedDB do Firebase vazio, documento `session` com `revokedReason: "signed-out"`. |
| 10 | Ativar com outra sessão aberta | **confirmado**. As duas sessões anteriores da conta ficaram com `revokedReason: "others"`; a atual ficou com `secondFactorVerifiedAt` e seguiu navegando. |
| 11 | Download dos códigos | **confirmado no Chrome** (arquivo com 10 linhas, os mesmos 10 códigos da tela). **🔒 Firefox e Safari**: o `agent-browser` só dirige Chromium. |
| 12 | Visual | **confirmado**, com D1 como exceção de teclado. Detalhes na seção de evidências. Esc não fecha o passo dos códigos (medido na ativação e na regeneração). |

## Critérios de aceite

Checklist completo em [`criterios-aceite.md`](criterios-aceite.md). Primeira rodada: 25 critérios, 22 ✅, 1 ❌, 2 🔒.
Placar final depois do reteste: 26 critérios, 24 ✅, 0 ❌, 2 🔒 (tabela na seção "Reteste").

| critério | status | meio |
|---|---|---|
| Sem chave, aba e login como antes | ✅ | e2e (aba sem a seção, login direto) + curl (`available: false`, `setup` → `404 AUTH_SECOND_FACTOR_UNAVAILABLE`) + rota |
| Chave malformada avisa no boot | ✅ | e2e (log do boot) + unit (`instrumentation.test.ts`) |
| Ativação em três passos | ✅ | e2e pt-br desktop claro e en 375 px escuro; `otpauth://totp/next-boilerplate:<email>` com `issuer`, `SHA1`, `6`, `30` e `secret` igual à chave |
| Download e cópia | 🔒 | e2e só no Chrome; Firefox e Safari não medidos |
| Segredo e códigos fora do Firestore | ✅ | e2e (leitura do documento no emulador: nem o segredo nem os 10 códigos aparecem) + unit |
| Ativar encerra as outras sessões | ✅ | e2e (documentos `session`) + rota (falha do `revokeOthers`) |
| Senha → desafio sem cookie | ✅ | e2e + curl (`sessionPOST` 401 sem `Set-Cookie`; 5 rotas com guard 401) |
| TOTP certo e errado | ✅ | e2e (campo focado ao carregar, erro no campo, redirect respeitado, contador zerado) |
| Mesmo código não libera duas sessões | ✅ | emulador (corrida) + e2e via API (reuso) |
| Recuperação uma vez, qualquer formatação | ✅ | e2e (código em minúsculas aceito, contador 10 → 9, reuso recusado) |
| Cinco erros encerram a sessão | ✅ | e2e + documento `session` |
| Limite por conta | ✅ | e2e via API no emulador + unit (dobra e teto de 24 h) |
| "Cancelar e sair" | ✅ | e2e + documento `session` |
| Login social → desafio | ✅ | e2e (tela de login) + componente novo (`socialSignInSecondFactor.test.tsx`, login e cadastro) |
| Voltar a `/sign-in` pendente → desafio | ✅ | e2e (`/es/sign-in` → `/es/sign-in/second-factor`) + hook |
| Web com fator | ✅ | e2e |
| Login recente | ✅ | e2e (regenerar e desligar, fronteira de 5 min) + componente (ativar) |
| Regenerar só com TOTP | ✅ | e2e (erro no campo, sucesso com TOTP, código antigo recusado depois) + repositório |
| Desligar com TOTP ou recuperação | ✅ | e2e (recuperação, inclusive com a conta bloqueada) |
| Diálogos de código | ✅ | componente novo (`accountSecondFactorCodeDialog.test.tsx`) |
| Personificação | ✅ | unit e rota apenas; não dirigido no browser |
| Foco e teclado | ❌ | e2e: D1 |
| Light, dark, 375 px, 3 idiomas | ✅ | e2e (ver evidências) |
| Rate limit estrito | 🔒 | lido no `proxy.ts`; sem `ARCJET_KEY` nada é aplicado |
| `error.code` nos 3 idiomas | ✅ | `@repo/internationalization` 67/67 |

Fora da checklist, o item 5 do §8 do plano (link por e-mail → desafio) ficou **🔒 no browser**: o emulador não
envia o e-mail e não dirigi o fluxo. O unitário `authProviderSecondFactor.test.tsx` cobre o desvio para o desafio.

## Cobertura e comandos

Tudo sem `--force`.

| comando | resultado |
|---|---|
| `JAVA_HOME=<zulu-21> pnpm --filter api test:emulator` | 14 arquivos, 322 testes, todos passaram |
| `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/sdk --filter=@repo/auth --filter=@repo/design-system --filter=@repo/internationalization` | 17/20 tarefas na primeira rodada; `api#test` caiu com `Timeout starting forks runner` depois de 152 arquivos e 2231 testes passarem. `pnpm --filter api test` isolado: 152/2231, saída 0. Flaky de pool, não defeito |
| `pnpm turbo run test` (mesmos filtros, sem a api) | 10/10 tarefas. `app` 1553, `web` 347, `@repo/auth` 245, `@repo/design-system` 245, `@repo/sdk` 16, `@repo/internationalization` 67 |
| `pnpm --filter app exec vitest run` nos dois arquivos novos | 12/12 |
| `pnpm --filter app typecheck` | sem erro |
| `npx biome check` nos dois arquivos novos | sem erro |
| `JAVA_HOME=<zulu-21> pnpm test` (raiz) | `Tasks: 15 successful, 15 total`. `api` 2231, `app` 1565 (1553 + 12 novos), `api:test:emulator` 322, `web` 347, `e2e` 41, `@repo/auth` 245, `@repo/design-system` 245, `@repo/email` 234, demais pacotes verdes |

### Testes criados

- `apps/app/__tests__/socialSignInSecondFactor.test.tsx` (4 testes): nas telas de login e de cadastro, a recusa
  `SecondFactorRequiredError` do login social chama `goToSecondFactor("pt-br")` sem alerta de erro nem navegação
  pós-login; qualquer outra falha mostra o erro e não vai ao desafio. Fecha a lacuna de `SignInForm`/`SignUpFormClient`.
- `apps/app/__tests__/accountSecondFactorCodeDialog.test.tsx` (8 testes): envio sem espaços nas pontas, campo vazio
  não envia, `AUTH_SECOND_FACTOR_INVALID_CODE` aparece no campo com o texto traduzido e o valor fica, TOTP com 5
  dígitos não envia, TOTP com 6 envia, resultado troca o formulário, `disabled` bloqueia a confirmação, cancelar fecha
  sem enviar. Fecha a lacuna do `AccountSecondFactorCodeDialog`.

### Decisões de custo de teste

- Os dois testes novos são de componente (jsdom, mocks nas bordas). O comportamento é de UI e não depende de infra.
- Não criei teste de emulador. O único comportamento que exige emulador (transação sob disputa) já tem
  `secondFactorTransactions.emulator.test.ts`, que rodei. O limite por conta e o A1 são regra de repositório, provada
  pelo teste com Firestore em memória e medida no emulador pela API; um teste de emulador a mais não provaria nada
  novo.
- Rotas da API tocadas (`verify`, `setup`, `enable`, `disable`, `recovery-codes`, `auth/session`): já cobertas por
  `authSecondFactorVerifyRoute.test.ts`, `accountSecondFactorRoutes.test.ts`, `authSessionRoute.test.ts` e
  `secondFactorPendingGuards.test.ts`, com o contrato de infra inalterado.
- Não deixei teste que fixe o comportamento do A1: ele é um achado a decidir, e um teste afirmando o bloqueio do código
  de recuperação cristalizaria o problema. A medição foi feita com um arquivo temporário, apagado em seguida.

## Evidências e2e

Ambiente: emulador (Auth, Firestore, Storage) com seed, api/app/web em `next dev`, env montada por `buildStackEnv`
de `apps/e2e`. A chave foi gerada na hora (`openssl rand -base64 32`) e passada só ao processo da API. O TOTP foi
calculado por um script local sobre `node:crypto` a partir da chave exibida. Prints em `test/e2e/` (descartados pelo
`.gitignore`); o texto abaixo é a prova.

- **Modo degradado** (`01`): aba Segurança com "Métodos de login", "Senha", "Sessões ativas" e "Sair de todos os
  dispositivos", sem "Verificação em duas etapas". Login por senha foi direto a `/pt-br`.
- **Ativação pt-br desktop claro** (`02`, `03`): diálogo "Ativar a verificação em duas etapas", chave em 8 grupos de
  4, "Copiar chave", "Abrir no app autenticador", "Continuar". Código `000000` mostrou "Código inválido ou já usado.
  Confira e tente de novo. (Código do erro: <id>)". Código certo abriu "Guarde seus códigos de recuperação" com 10
  códigos, "Copiar códigos", "Baixar .txt" e a caixa "Guardei os códigos em lugar seguro"; "Concluir" ficou
  desabilitado até marcar a caixa e foi acionado por Tab + Enter. Painel depois: "Ativada em 29 de nov. de 2026,
  00:25" e "Códigos de recuperação restantes: 10".
- **Ativação en 375 px escuro** (`06`, `07`): diálogo com 343 px de largura, sem rolagem horizontal
  (`scrollWidth` do documento = 375). A chave quebra no meio de um grupo de 4 (o 7.º grupo fica partido entre duas
  linhas), o que atrapalha a digitação manual; ver observação O3. Lista de códigos em uma coluna, legível.
- **Desafio pt-br desktop claro** (`04`) e **es 375 px escuro** (`08`): "Confirme que é você" / "Confirma que eres
  tú", seis caixas do código, "Verificar" como botão primário, "Usar um código de recuperação" e "Cancelar e sair"
  como links. O botão primário é o elemento que domina a tela nos dois casos.
- **Web** (`05`): toast "Esta conta usa verificação em duas etapas. Entre pelo painel." na própria tela de login.
- **Aviso de login recente** (`09` pt-br claro, `12` en 375 px escuro, `13`): título do diálogo mantido, texto do
  aviso, "Entrar de novo" primário e "Cancelar".
- **Cinco erros** (`10`): toast de excesso de tentativas em `/pt-br/sign-in`.
- **Painel ligado en 375 px escuro** (`11`): "Generate new codes" e "Turn off" lado a lado, sem quebra.
- `prefers-reduced-motion`: não medido.

## Observações menores

- O1. Depois de 5 erros, a volta ao login usa `redirect=%2Fpt-br`, e o `redirect` original
  (`/pt-br/account?tab=security`) se perde.
- O2. O login na `apps/web` com fator ligado deixa um registro `session` pendente sem `revokedReason` (a web faz
  `signOut` local, mas não chama `endSession`). Não abre nada, porque a sessão nunca foi liberada; só polui a coleção.
  O mesmo vale para logins por REST que nunca respondem o desafio.
- O3. A 375 px a chave de configuração quebra dentro de um grupo de 4 caracteres.
- O4. Entrar por código de recuperação a partir de `/es/sign-in` (sem `redirect`) terminou em `/pt-br`, o idioma
  salvo no perfil. Comportamento do destino padrão pós-login, fora deste diff.

## Lacunas herdadas

| lacuna (handoff/review) | veredito |
|---|---|
| Concorrência das transações | **fechada**: teste do emulador rodou e passou |
| `SignInForm`/`SignUpFormClient` com `SecondFactorRequiredError` | **fechada**: `socialSignInSecondFactor.test.tsx` |
| `AccountSecondFactorCodeDialog` sem teste próprio | **fechada**: `accountSecondFactorCodeDialog.test.tsx` |
| Download em Firefox e Safari | **continua aberta** (só Chromium disponível) |
| Rate limit real com `ARCJET_KEY` | **continua aberta** (exige chave real; fora do emulador) |
| Link por e-mail no browser | **continua aberta** (unitário cobre) |
| Personificação no browser | **continua aberta** (unitário e rota cobrem) |

## Ambiente do e2e

Todas as portas estavam livres no início (3000, 3001, 3002, 3003, 9099, 8080, 4001), então subi tudo e derrubei tudo:
emulador (`pnpm emulators` com JDK 21), `api` (três vezes: sem chave, com chave válida, com `abc`), `app` e `web`, cada
um num grupo de processos próprio com o PID guardado. No fim encerrei cada grupo pelo PID (SIGTERM nos apps, SIGINT no
emulador) e conferi: nenhuma das portas 3000, 3001, 3002, 3003, 9099, 8080, 9199, 4001, 4400 e 4500 ficou ocupada e
nenhuma sessão do `agent-browser` ficou aberta. O `test:emulator` sobe e derruba os próprios emuladores. Harness
temporário (scripts de env e de TOTP, teste de medição do A1) ficou fora do repo ou foi apagado.

## Estado de dev alterado

Nada fora do emulador. Contas criadas só no emulador, que morreram com ele: `qa-mfa-a@example.com` (senha e e-mail)
e `qa-mfa-b@example.com` (Google no emulador). A senha usada foi gerada na hora e não está em nenhum arquivo do repo;
não há nada a acrescentar ao `docs/PRE-PRODUCTION.md`. Nenhum segredo TOTP, chave ou código de recuperação está neste
relatório.

## Reteste (rodada 2, 2026-11-29)

Escopo: só o que a seção "Retorno do `/test` (rodada 1)" do `review/review.md` mudou. Mesmo ambiente da primeira
rodada: portas livres, emulador com JDK 21, `api` com chave gerada na hora e `app`, env por `buildStackEnv`. Conta nova
no emulador: `qa-mfa-d@example.com`, criada pelo cadastro da app; o fator foi ligado pela API com um login recente.

### A1: código de recuperação passa durante a espera

Medido no emulador, pela API, com 10 falhas de TOTP em três logins (4 + 4 + 2):

- documento `userSecondFactor`: `failedAttempts: 10`;
- 4.º login, TOTP certo: `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS` (a espera continua valendo para o app);
- mesmo login, código de recuperação válido: `200 {"verified": true}`, e `GET /account` com o mesmo bearer passou a
  responder `200`;
- documento depois: `failedAttempts: 0`, `lastFailedAt: null`.

Numa segunda volta até `failedAttempts: 10`, um código de recuperação inexistente respondeu
`400 AUTH_SECOND_FACTOR_INVALID_CODE` e o documento continuou em `failedAttempts: 10`, sem renovar `lastFailedAt`:
a recuperação errada não alimenta o contador da conta.

Veredito: **corrigido**. O cenário da rodada 1 (dono preso por 24 h a cada palpite) não se reproduz para quem guarda
os códigos de recuperação.

### Redefinir e trocar a senha zeram a espera

- **Redefinição pelo e-mail**, com a conta em `failedAttempts: 10` e o TOTP certo ainda recusado com
  `401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS`: pedi o código de redefinição ao emulador do Auth, chamei
  `POST /auth/password/reset` com uma senha nova (`200 {"confirmed": true}`) e o documento foi a
  `failedAttempts: 0`, `lastFailedAt: null`. A senha antiga passou a dar `INVALID_PASSWORD`; com a senha nova, o
  TOTP certo respondeu `200` no primeiro envio, sem esperar. Nenhuma linha `second-factor-failures-reset-failed` no
  log da API.
- **Troca logada**: de volta a `failedAttempts: 10`, `POST /account/password` numa sessão ativa respondeu
  `200 {"confirmed": true}` e o documento voltou a `failedAttempts: 0`, `lastFailedAt: null`.

Veredito: **confirmado** nos dois caminhos.

### D1: foco ao abrir o diálogo de ativação

Medido no browser (Chrome), pt-br:

- **Desktop claro**: foco em "Ativar", Enter. Logo depois (300 ms, chave ainda carregando) o foco está no `H2`
  "Ativar a verificação em duas etapas", dentro do `alertdialog`, com `tabindex="-1"`, e continua lá depois da chave
  carregar. Sete Tabs seguidos passam só por "Copiar chave", "Abrir no app autenticador", "Cancelar", "Continuar" e
  voltam a "Copiar chave"; Shift+Tab também fica dentro. O controle focado mostra o anel de foco de 3 px
  (`:focus-visible` verdadeiro). O título não ganha anel, o que é esperado para foco programático.
- **375 px escuro**: mesmo resultado. Foco no título, diálogo com 343 px e documento com 375 px (sem rolagem
  horizontal), primeiro Tab em "Copiar chave", anel visível no botão.

Veredito: **corrigido**. Não repeti os três idiomas: a mudança não tocou texto.

### Teste que quebrou com a correção do A1 (corrigido aqui)

O primeiro `pnpm test` da raiz desta rodada caiu em `apps/api/__tests__/accountAuditTrail.test.ts`, que nem carregava:
`No "getFirestoreAdmin" export is defined on the "@repo/auth/server" mock`. A rota de troca de senha passou a importar
`second-factor-failures`, que puxa o repositório do fator e o banco, e esse teste (de auditoria, não de segundo fator)
não mockava o helper. Falha determinística, não o flaky de pool. Por ser arquivo de teste, corrigi: o teste ganhou
`vi.mock("@/(shared)/lib/second-factor-failures", () => ({ clearSecondFactorFailures: vi.fn() }))`, no mesmo formato
de `accountPasswordRoute.test.ts`. Isolado: 13/13. Nenhum outro teste importa as rotas de senha sem esse mock.

### Gates do reteste

| comando | resultado |
|---|---|
| `JAVA_HOME=<zulu-21> pnpm test` (raiz, 1.ª vez) | falhou: `api#test` com 1 arquivo sem carregar (acima), 2224 testes passando |
| `JAVA_HOME=<zulu-21> pnpm test` (raiz, depois da correção) | `Tasks: 15 successful, 15 total`. `api` 2237, `app` 1566, `api:test:emulator` 322, `web` 347, demais pacotes iguais à rodada 1 |
| `pnpm --filter api typecheck` e `pnpm --filter app typecheck` | sem erro |
| `npx biome check apps/api/__tests__/accountAuditTrail.test.ts` | sem erro |

### Placar final dos critérios

| critério | status | meio |
|---|---|---|
| Limite por conta só para o código do app | ✅ | emulador via API (reteste) + repositório |
| Trocar ou redefinir a senha zera a espera | ✅ | emulador via API (reteste) + rota |
| Foco e teclado nos diálogos | ✅ | e2e (reteste, desktop claro e 375 px escuro) + componente |
| Download e cópia | 🔒 | só Chrome |
| Rate limit estrito | 🔒 | depende de `ARCJET_KEY` |
| Os outros 21 critérios | ✅ | como na primeira rodada |

26 critérios: 24 ✅, 0 ❌, 2 🔒.

### Ambiente e dados do reteste

Subi emulador, `api` e `app` (a `web` não entrou: nada do reteste passa por ela), cada um com o PID do grupo guardado,
e derrubei os três pelo PID no fim. Conferido: 3000, 3001, 3002, 3003, 9099, 8080, 9199, 4001, 4400 e 4500 livres, e
nenhuma sessão do `agent-browser` aberta. Conta criada só no emulador e morta com ele: `qa-mfa-d@example.com` (também
`qa-mfa-c@example.com`, criada só no Auth do emulador e descartada por não ter perfil). Senhas, chave, segredo TOTP e
códigos foram gerados na hora, ficaram fora do repo e foram apagados. Prints de apoio em `test/e2e/20-*` e `21-*`.
