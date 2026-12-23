# Avisos de segurança da conta por e-mail: revisão

Diff revisado: `origin/main...HEAD` (50 arquivos). Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/`
é `apps/api/app/(routes)/`. A revisão leu o código e rodou os gates estáticos. Nenhum app subiu e nenhuma suíte da API
rodou.

**Resultado:** nada bloqueante. Dois defeitos em `new-device-alert.ts`, corrigidos aqui e ainda sem teste próprio.

## Branch

`feat/security-alert-emails`, reutilizada. O board a nomeou, a partir de `main`. O nome passa no regex de validação.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `(shared)/lib/new-device-alert.ts:85-98` | Conta do Firebase sem perfil passava pelo filtro de e-mail não confirmado, porque `requiresEmailCodeVerification` só vale para `type === COMMON`. Com a chave web pública, alguém cria uma conta com o e-mail de outra pessoa, põe um texto no nome de exibição e chama `GET /auth/session` de dois logins com user agents diferentes. Essa rota registra a sessão sem exigir perfil, e o segundo login mandava um aviso ao endereço alheio com o texto na saudação | corrigido |
| 🟡 | `(shared)/lib/new-device-alert.ts:57-76` | Dois logins pelo mesmo par novo, verificados ao mesmo tempo, se anulavam. Cada um marcava a própria sessão, encontrava a outra já marcada e concluía que o par era conhecido. Ninguém recebia aviso | corrigido |
| 🟢 | `(shared)/lib/sign-in-method-link-alert.ts:14-32` | A repetição olha só a trilha. Se o método saiu por fora da API (SDK do cliente ou console), vincular de novo parece repetição e não avisa. É a mesma classe de limite já declarada em `docs/SECURITY.md` | aceito |
| 🟢 | `(shared)/lib/sign-in-method-link-alert.ts:14-32` | Duas confirmações paralelas ainda podem gerar dois e-mails se a mais antiga gravar o evento depois de a mais nova ler a trilha. A tela confirma uma vez só | aceito; medir no `/test` |
| 🟢 | `routes/account/sign-in-methods/linked/route.ts:59` | Com e-mail ligado, cada POST lê até 50 eventos da trilha, no orçamento padrão de 60 por minuto. Repetir não gera e-mail | aceito |
| 🟢 | `packages/internationalization/translations/packages/email/index.ts`, `securityAlert.advice` | O conselho "troque sua senha agora" também chega a quem só entra com provedor social e não tem senha. O botão leva à aba certa | mantido; ver decisões |

### Corte de MVP e riscos da spec, por leitura

| Item | Veredito |
|---|---|
| Senha, métodos de login, segundo fator e código de recuperação | ✅ oito rotas, sempre depois de a mudança acontecer e antes dos retornos de falha de revogação |
| Dispositivo novo | ✅ nos dois pontos de `session-tracker.ts` (`:162` e `:213`), com as correções acima |
| O que mudou, quando e o que fazer, no idioma da pessoa | ✅ `lifecycleEmailLocale` sobre o perfil do titular; horário em UTC, escrito como UTC |
| Primeiro acesso e conta antiga | ✅ sem sessão anterior com dispositivo não há aviso; sessão de antes da entrega não tem `newDeviceCheckRequired` |
| Sem e-mail configurado | ✅ `isEmailEnabled()` barra antes de `after()`; `createSeen` não grava o campo |
| Não atrasa nem derruba a operação | ✅ leitura de perfil, renderização e envio dentro de `after()`, com `try/catch`. Medir no `/test` |
| Requisições simultâneas da mesma sessão | ✅ `claimNewDeviceCheck` decide em transação; `createSeen` atrasado não toca em `newDeviceCheckedAt` |
| Sem user agent ou não reconhecido | ✅ não agenda; espera uma requisição que traga dispositivo |
| Sem token nem link que altere a conta | ✅ só `/account?tab=security` e `/forgot-password` |
| Log | ✅ só `requestId` e `kind`. `sendEmail` já descartava a mensagem do provedor |

### Segurança

Revisão focada no diff, com a skill `security-audit` em modo de orientação.

- O user agent não chega ao e-mail. `describeUserAgent` devolve nomes de uma lista fechada, e o React escapa o resto,
  inclusive o nome de exibição. O assunto só leva a marca.
- O destinatário vem do Firebase Auth ou do código de redefinição, nunca do corpo da requisição.
- O `requestId` usado na repetição de vínculo é gerado em `apps/api/proxy.ts`, que descarta o do cliente.
- Trocar o user agent para gerar e-mails em série exige um login por sessão e para quando os pares da lista acabam.
- Quem invade pode evitar o aviso com um user agent não reconhecido ou igual ao do titular. A spec aceita essa detecção
  grosseira.
- Personificação: o tracker recebe o uid de quem age, e as rotas de conta recusam escrita personificada.

A skill `/code-review` (nível baixo) não apontou nada.

## Correções aplicadas

| Arquivo | Mudança |
|---|---|
| `(shared)/lib/new-device-alert.ts` | conta sem perfil não recebe aviso de dispositivo novo |
| `(shared)/lib/new-device-alert.ts` | a comparação ignora sessões verificadas no mesmo instante ou depois desta |
| `docs/SECURITY.md` | "conta sem perfil ou com e-mail nunca confirmado não recebe" |

As duas correções de código mudam comportamento. Antes, `profile?.type` indefinido liberava o envio; agora
`!(user.email && profile)` encerra. Isso vale também para conta com perfil arquivado, que já não tem acesso. Na
comparação, o instante gravado pelo claim passou a ordenar as verificações: a primeira avisa e a segunda encontra a
primeira.

O teste existente atingido é `apps/api/__tests__/newDeviceAlert.test.ts`. Por leitura, os casos continuam válidos, porque
o mock devolve perfil e as sessões do agendamento têm `newDeviceCheckedAt` nulo. A suíte não rodou depois da correção.

## Raio de impacto

- `trackSession` roda em toda requisição autenticada, pelos guards e por `/auth/me`, `/auth/session`,
  `/auth/second-factor/verify` e as rotas de verificação de e-mail. Sessão já verificada não ganha leitura.
- `SessionRecord` tem dois campos novos. A exportação da conta escolhe os campos por nome e não os expõe.
- Nenhuma mudança em `packages/sdk`, `apps/app`, `apps/web`, resposta, status ou `error.code`.

## Verificar no `/test`

Na ordem de risco. O ambiente é o da §12 do plano.

1. `after()` agendado de dentro de `trackSession` entrega num servidor real. Repro: entrar com um segundo user agent e
   conferir a captura do provedor local.
2. Correções desta etapa. Repro A: criar conta só no emulador de Auth, sem perfil, com nome de exibição; dois logins com
   user agents diferentes em `GET /auth/session`; esperar zero e-mails. Repro B: dois logins no mesmo par novo e as duas
   primeiras requisições em paralelo; esperar pelo menos um e-mail, normalmente um.
3. Provedor em 401 e provedor lento: mesmo status, corpo e tempo de resposta na troca de senha e no login.
4. Cadastro e primeiro login sem aviso; o mesmo par de novo sem aviso; par novo com um aviso.
5. Segundo fator em navegador novo: nada antes do código, um aviso depois.
6. Um e-mail por evento de credencial, com destinatário, assunto e idioma. Incluir desvincular a senha, em que o Firebase
   apaga o endereço por um momento.
7. Dez `POST /account/sign-in-methods/linked`, em série e em paralelo, com o índice de `auditEvent`: um e-mail.
8. Sem `RESEND_*`: nenhum envio, nenhum log novo, sessão sem campo novo.
9. Personificação sem aviso ao titular.
10. Links abertos logado e deslogado, como comum e admin, com `?tab=security` preservado depois do login.
11. Preview do e-mail em pt-br, en e es, em 1280 e 375 px. Conferir se o que mudou se destaca: o título maior é a
    saudação.
12. `test:emulator` completo, que o handoff não rodou porque a porta 8080 estava ocupada.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Conta sem perfil não recebe aviso de dispositivo | aberta, nova; caso em `newDeviceAlert.test.ts` |
| Duas sessões do mesmo par verificadas ao mesmo tempo geram aviso | aberta, nova; mesmo arquivo, com `newDeviceCheckedAt` da outra sessão posterior ao claim |
| Nenhum teste liga rota, `after()` real e provedor | aberta; itens 1, 3 e 6 acima |
| `sign-in-method-link-alert` com a trilha real | aberta; item 7 |
| O par paralelo de vínculo é testado sobre a lista, não sobre duas requisições | aberta; item 7 |

## Decisões

| Decisão | Regra | Produto |
|---|---|---|
| Conta sem perfil não recebe aviso de dispositivo | repo_pattern: o repo não escreve a endereço que não pode confirmar | não |
| Em verificações simultâneas, vale a ordem do instante do claim | least_impact: um possível aviso a mais custa menos que o silêncio | não |
| Manter o conselho "troque sua senha" também para conta sem senha | least_impact: o texto é o do plano, e variar por conta pediria copy nova | sim |

Nenhuma decisão ficou em aberto.

## Pendências de infraestrutura

Nada novo. Para os avisos saírem em produção valem os itens já listados em `docs/PRE-PRODUCTION.md`: Resend com domínio
verificado, `NEXT_PUBLIC_APP_URL` na `api` e o índice composto de `auditEvent` publicado.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | exit 0, repetido depois das correções |
| `pnpm --filter @repo/email typecheck` | exit 0 |
| `pnpm --filter @repo/internationalization typecheck` | exit 0 |
| `pnpm check` | exit 0, 1527 arquivos, repetido depois das correções |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade incluída |
| `sloplint --scope component` nos 3 `.tsx` | 0 `FAIL`, 0 `REFLEX`, 0 `WARN` |

## Commits realizados

| # | Mensagem | Arquivos | Commit |
|---|---|---|---|
| 1 | `fix(api): tighten who gets the new device alert` | `apps/api/(shared)/lib/new-device-alert.ts` | `6fa32fbf` |
| 2 | `docs: note that accounts without a profile get no device alert` | `docs/SECURITY.md` | `adebc9a4` |
| 3 | `docs(features): security-alert-emails` | `docs/features/security-alert-emails/review/review.md`, `docs/features/security-alert-emails/STATE.md` | o commit que traz este arquivo |

Os três vão para `origin/feat/security-alert-emails` no fim desta etapa.

Título sugerido para a PR: `feat: email account security alerts`.
