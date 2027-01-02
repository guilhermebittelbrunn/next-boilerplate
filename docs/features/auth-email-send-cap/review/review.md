# Revisão: teto de e-mails de acesso por conta

Rodada autônoma do board, dentro de um ciclo. Escopo: `git diff origin/main...HEAD` em 2026-12-29 07:38, 36 arquivos,
já commitados. Caminhos sem prefixo partem de `apps/api/`.

**Veredito: segue para o `/test`.** Nenhum achado bloqueante. As correções são um comentário e dois trechos de
documentação; nenhuma linha executável mudou.

## Branch

`feat/auth-email-send-cap`, definida pelo board a partir de `main`. Passa no regex do padrão. Não foi criada nem
renomeada aqui.

## Revisão: `apps/api`, i18n e docs

### 🔴 Bloqueante

Nenhum.

### 🟡 Atenção

| Onde | Problema | Ação |
|---|---|---|
| `docs/FORKING.md:777-780` | Dizia que, sem `ARCJET_KEY`, a redefinição e o reenvio aceitam requisições "sem limite". O diff corrigiu essa afirmação no `PRE-PRODUCTION.md` e deixou esta para trás | corrigido |
| `docs/PRE-PRODUCTION.md:1339-1344` | Dizia que um script manda "até 20 e-mails de cada tipo por dia a cada conta". O reenvio de verificação exige sessão, então o script só alcança a redefinição e, com a opção ligada, o link de acesso | corrigido |
| `(shared)/repositories/auth-email-send.repository.ts:22-26` | Nenhum teste prova o `perDay: 20` dos três links. O teste de emulador cobre o intervalo e o teto por hora; `sendLimits.test.ts` só prova que o limite vem do parâmetro. Trocar 20 por 200 passaria na suíte | lacuna para o `/test` |

### 🟢 Sugestão / nit

- `(shared)/lib/auth-action-links.ts:74`: o comentário de `findAuthActionAccount` citava o reenvio, que não chama mais
  essa função. Corrigido.
- `(shared)/lib/account-erasure.ts:292`: se a remoção do contador falhar, `deleteUser` não roda e a rota responde
  `500 ACCOUNT_DELETION_FAILED`. O perfil já foi apagado nesse ponto, então repetir o pedido na hora responde
  `403 COMMON_PANEL_FORBIDDEN`. Ele só passa depois que `/auth/me` ou um login recria o perfil
  (`(shared)/lib/user-merge.ts:41-60`). A frase do plano "o pedido pode ser refeito" vale com essa ressalva. O código de
  confirmação e o segundo fator já se comportam assim, e o contador seguiu o padrão. Sem edição.
- `__tests__/authActionLinks.test.ts:49`: o helper local ainda se chama `buildAuthActionLink`, nome que saiu do código de
  produção. As asserções continuam válidas. Sem edição.

### ✅ OK

- **Código do cadastro.** Comparei o trecho extraído com `origin/main` linha a linha. A diferença em `send-limits.ts` são
  os limites por parâmetro e os nomes dos tipos. `evaluateIssue` passa as mesmas três constantes, e
  `emailVerificationCode.test.ts` não mudou. `tooManyRequests` foi movida sem alteração.
- **Contratos.** `buildAuthActionLink` não tem mais chamador em produção. O SDK não mudou. O código de erro novo existe nos
  três idiomas, e o CORS já expõe `Retry-After` (`(shared)/lib/cors.ts:62`).
- **Regras do Firestore.** A negação padrão cobre a coleção nova.

## Corte de MVP da spec, conferido no código

| Item | Onde | Resultado |
|---|---|---|
| Contador próprio por tipo, 60 s, 5/h e 20/24 h | `auth-email-send.repository.ts:22-26`, `:39-41`; `send-limits.ts:76-144` | atendido |
| Funciona sem `ARCJET_KEY` e resiste a pedidos simultâneos | `reserve` em `runTransaction`, `auth-email-send.repository.ts:54-82`, sem leitura da chave | atendido por leitura; medir por HTTP |
| Resposta pública igual com ou sem envio | busca da conta e reserva dentro do `after()` nas duas rotas públicas | atendido por leitura; medir por HTTP |
| Reenvio recusa com código traduzido e tempo de espera | `auth/email-verification/send/route.ts:64-69`; `utils.ts` em pt-br, en e es | atendido |
| Uma linha de log por corte, com o tipo e sem o endereço | `auth-action-email.ts:67-73` | atendido |
| Contador sem endereço, apagado nos dois caminhos de exclusão | `auth-email-send.repository.ts:71-80`, `:101-105`, `account-erasure.ts:292`, `users/[id]/route.ts:263-269` | atendido, com os dois resíduos que a `ROPA.md` declara |

## Segurança (`security-audit`, modo de orientação, só o diff)

Nenhuma vulnerabilidade confirmada.

- **Enumeração.** Antes da resposta, as rotas públicas só leem a configuração e o corpo. Busca, transação, geração do link
  e envio rodam no `after()`. O `429` existe só na rota autenticada e fala da própria conta.
- **Concorrência.** Leitura e escrita do contador estão na mesma transação, e uma recusa não escreve. Se a transação
  desiste por contenção, `reserve` lança e nada é enviado.
- **Liberação do intervalo.** `releaseInterval` só age quando `lastSentAt` é o instante da própria reserva. As contagens
  por hora e por dia não voltam, então provocar falhas não abre o teto.
- **Dados.** O documento tem instantes e contagens. O uid aparece no id. As linhas de log levam `kind`, `reason` e
  `requestId`, sem endereço, uid ou mensagem do provedor.
- **Personificação.** O reenvio usa o ator real para enviar e para contar.
- **Corrida com a exclusão.** Um pedido que chega entre a remoção do contador e o `deleteUser`, ou que já tinha achado a
  conta, recria um documento com uid e contagens. Não há endereço nele, e a `ROPA.md` registra o resíduo. Na exclusão pelo
  admin a conta segue desativada no Firebase, então um pedido posterior também recria o contador.
- **Esgotar o teto da vítima.** Um terceiro consegue, com 20 pedidos espaçados. A spec aceita esse risco e o `SECURITY.md`
  o descreve.

## Raio de impacto

- `evaluateIssue`, que agora delega a `evaluateSend`: usada pelo repositório do código e por `describeVerificationCode`,
  que alimenta o `GET` e o `POST /auth/email-verification/code`. Resultado idêntico.
- `POST /auth/email-verification/send`: um segundo pedido em menos de 60 s passa de `200` a `429`. Nenhuma tela do core
  chama a rota. Um fork que a use passa a receber o código novo, já traduzido.
- Expurgo e `DELETE /users/[id]`: um repositório a mais. Os testes que os carregam ganharam o mock.

## Verificar no `/test`

O handoff diz que nada foi exercitado por HTTP. Use os emuladores, a API de pé e `RESEND_BASE_URL` apontando para um
servidor local que imite a Resend.

1. **Rajada em paralelo.** 30 a 50 `POST /auth/password/reset-request` simultâneos para a mesma conta, sem `ARCJET_KEY`:
   respostas iguais e um e-mail só. O teste de emulador mediu dez reservas direto no repositório. Conte as linhas `capped` e
   as `reset-request-delivery-failed`: contenção que esgota as tentativas da transação sai na segunda, não na primeira.
2. **Rajada no reenvio autenticado.** O mesmo paralelo em `/auth/email-verification/send`: um `200` e os demais `429`. Um
   `500` aqui seria a transação desistindo.
3. **Tempo da resposta pública.** Cerca de 30 pedidos em sequência para conta existente, inexistente e acima do teto:
   medianas próximas e mesmo status e corpo.
4. **Tipos independentes.** Com a redefinição no teto, `/auth/sign-in/email-link/request`, com a opção ligada, ainda envia.
5. **Tetos por hora e por dia.** Gravar no emulador um documento com 5 envios na hora e outro com 20 no dia, com o
   intervalo vencido: nenhum e-mail. No reenvio, `429` com `Retry-After` até o fim da janela cheia.
6. **Endereço sem conta e conta não elegível ao link de acesso.** Mesma resposta e nenhum documento em `authEmailSend`.
7. **Falha do provedor.** Servidor falso respondendo erro: o pedido seguinte passa sem esperar 60 s, e `sendsInWindow` sobe
   nas duas tentativas.
8. **Exclusão.** Uma conta pela própria pessoa e outra pelo admin, as duas com contadores dos três tipos: nenhum documento
   com o uid.
9. **Código do cadastro.** Dois `POST /auth/email-verification/code` seguidos: `200` e
   `429 EMAIL_VERIFICATION_CODE_RECENTLY_SENT` com `Retry-After`.

Os números de `pnpm --filter api test` (248 arquivos, 3511 testes) e do emulador (9 testes) são do handoff e não foram
remedidos aqui.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Teto diário de 20 nos links, no repositório | aberta. Um caso em `authEmailSend.emulator.test.ts` com 20 envios no dia e a janela por hora vencida resolve |
| Rota do link de acesso acima do teto | aberta, risco baixo: `sendAuthActionEmail` é a mesma função que `authPasswordReset.test.ts` cobre |
| Rota do link de acesso não reserva para endereço sem conta | aberta, risco baixo: o teste confere que não há e-mail, mas não que `reserve` não foi chamada |
| Fluxo por HTTP, do handoff | continua aberta; itens 1 a 9 acima |
| `pnpm test:emulator` completo, que o handoff não rodou | continua aberta; roda no `/test`, se a porta estiver livre, ou no CI |
| Validade real dos links e cota do Firebase no Admin SDK | fora de escopo: exige um projeto Firebase real |

## Decisões

| # | Decisão | Regra | Produto |
|---|---|---|---|
| R1 | Corrigir o `FORKING.md`, que ficou fora do diff | `policy` (§4, documentação que afirma estado errado) | não |
| R2 | Manter a remoção do contador antes de `deleteUser`, como as outras duas coleções por uid | `repo_pattern` | não |
| R3 | Apontar a lacuna do teto diário sem criar o teste | `policy` (§3.1) | não |

Teto diário da redefinição (D8 do plano) e link enviado a conta excluída pelo admin (D9) continuam para revisão de
produto. O código corresponde às recomendações das duas.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm --filter api typecheck` | sem erro |
| `pnpm check` | 1970 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, todos passando |

## Pendências de infra

- Medir num projeto Firebase real a validade dos links de redefinição e de acesso, e se um pedido novo invalida os
  anteriores. Já está no `docs/PRE-PRODUCTION.md`, seção 8.
- Confirmar se a cota diária de links do Firebase vale para o Admin SDK.

## Plano de commits

1. `docs(api): drop the resend route from the access link lookup comment`
   - `apps/api/(shared)/lib/auth-action-links.ts`
2. `docs: correct what stays capped without an Arcjet key`
   - `docs/FORKING.md`
   - `docs/PRE-PRODUCTION.md`
3. `docs(features): auth-email-send-cap`
   - `docs/features/auth-email-send-cap/review/review.md`
   - `docs/features/auth-email-send-cap/STATE.md`

## Commits realizados

- `deea43a2` docs(api): drop the resend route from the access link lookup comment
- `04d319ee` docs: correct what stays capped without an Arcjet key
- `docs(features): auth-email-send-cap`, o commit que traz este arquivo

Os três vão para `origin/feat/auth-email-send-cap` no fim da etapa.
