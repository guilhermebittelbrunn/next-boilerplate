# Saber quando o e-mail não chegou: revisão

Revisão de `git diff origin/main...HEAD` (72 arquivos) em 2026-12-28, contra `docs/review-checklist.md`. Nada foi
executado no navegador, contra o Firestore ou contra o Resend.

As linhas citadas nos achados são as da versão já corrigida.

Nenhum defeito bloqueia. Um problema de exclusão de conta foi corrigido aqui.

## Branch

| Item | Valor |
|---|---|
| Nome | `feat/email-delivery-status`, definido pelo board e reutilizado |
| Base | `origin/main` em `8b8b0616`, já contida na branch |
| Validação do nome | passou no regex do `/review` (`branch OK: feat/email-delivery-status`) |

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/api/(shared)/lib/account-erasure.ts:289` | A exclusão só apagava a marca quando `input.email` vinha preenchido, e a rota manda `null` para a conta que nunca confirmou o endereço. É a conta mais provável de ter marca: quem digitou o e-mail errado não recebe o código. O relatório da exclusão dizia "feito" e o hash ficava por até 365 dias | corrigido |
| 🟡 | `docs/SUBPROCESSORS.md:33`, `:41`; `docs/ROPA.md:93`, `:95`, `:97`, `:204`, `:209` | A coleção `emailDeliveryIssue` faltava na linha do Firestore, e o alerta do webhook de e-mail faltava no registro do coletor de erro. A ROPA prometia apagar a marca com a conta, sem dizer que arquivar pelo admin e trocar de e-mail não apagam | corrigido |
| 🟢 | `apps/api/(shared)/mappers/email-delivery-issue.mapper.ts:33` | `toPersistence` repassava qualquer campo; a convenção é uma lista de chaves permitidas | corrigido |
| 🟢 | `packages/sdk/src/types/user/user.ts:143` | O comentário dizia que a ausência do campo significa "sem problema conhecido", mas `GET /users/:id` e `/auth/me` devolvem o mesmo tipo e nunca leem a situação | corrigido no comentário |
| 🟢 | `docs/delivery/02-infra-hardening.md:29`, `docs/delivery/cowork-infra-prompt.md:131` | O segredo novo e o endpoint do Resend não estavam no roteiro da entrega | corrigido |
| 🟢 | `apps/api/(shared)/lib/email-delivery.ts:26` | Endereço que já teve marca e voltou a receber regrava o documento a cada `email.delivered`, e o prazo de 365 dias recomeça | mantido: parar de gravar perderia a data que descarta uma devolução antiga atrasada |

## O que foi conferido lendo o código

- **Webhook:** a assinatura é conferida sobre o texto cru, antes do parse. Sem configuração responde 503, corpo acima de
  256 KiB responde 413 e assinatura inválida responde 400; nos três casos nada é gravado. O log e o alerta levam só o
  `requestId`. O `svix` recusa horário com mais de 5 minutos, e repetir o evento dentro dessa janela não muda o documento.
- **Exposição:** o dono da organização recebe só `deliveryFailed`, e só quando o id da mensagem daquele convite falhou. O
  motivo aparece para o titular em `GET /account` e para o admin na lista de usuários, atrás dos guards.
- **Dado pessoal:** o id é o SHA-256 do endereço e nenhum campo guarda o texto. O hash sem chave está declarado na ROPA
  como dado pessoal.
- **`apps/api/proxy.ts`:** `/webhooks/email` só sai do limite de requisições. A checagem de origem continua valendo.
- **UI:** `web-design-guidelines` sem achado nos três `.tsx`: ícone decorativo com `aria-hidden`, foco visível no link,
  `role="region"` com nome, endereço longo quebra a linha e os selos têm texto. `sloplint` com 0 `FAIL`. O handoff declara
  as skills de design que não carregou.

## Corte de MVP da spec

| Item | Situação | Onde |
|---|---|---|
| Eventos de devolução permanente, reclamação e supressão, com assinatura conferida | atendido | `webhooks/email/route.ts`, `email-event.schema.ts` |
| Situação guardada sem o endereço em claro | atendido | `email-delivery-issue.repository.ts:22` |
| Aviso no painel com caminho para trocar o e-mail | atendido | `EmailDeliveryNotice.tsx`, nos dois layouts de `(common)/layout.tsx` |
| Lista de convites mostra o que não foi entregue | atendido | `organization/invitations/route.ts:39` |
| Lista de usuários do admin marca as contas | atendido | `users/route.ts:48`, `UsersListClient.tsx:126` |
| Lembrete a inativos pula o endereço | atendido | `lifecycle-email-delivery.ts:143` |
| Trocar o e-mail tira o aviso | atendido no código | a marca é lida pelo endereço atual. Depende de o Resend aceitar o envio ao endereço antigo suprimido (item 1 abaixo) |
| Sem o segredo, funciona como antes | atendido | `email-delivery-issues.ts:18` |

O código também trata `email.delivered` para tirar a marca. Isso passa do texto do corte e estava no plano aprovado.

## Correções aplicadas

- `account-erasure.ts` e `account/deletion/route.ts`: `AccountErasureInput` ganhou `accountEmail`, o endereço da conta de
  Auth, confirmado ou não. A marca é apagada por ele. O campo `email` continua `null` para conta não confirmada, para não
  apagar convites de um endereço que a pessoa não provou ser dela.
- `accountErasure.test.ts`, `accountDeletionRoute.test.ts`, `organizationRecordsAccount.test.ts` e
  `accountErasureStorage.emulator.test.ts`: ajustados ao campo novo. Os três unitários rodaram e
  passaram; o do emulador **não foi executado nesta etapa**.
- `email-delivery-issue.mapper.ts`: lista de chaves em `toPersistence`.
- `user.ts` do SDK: comentário do campo.
- `SUBPROCESSORS.md`, `ROPA.md`, `delivery/02-infra-hardening.md` e `delivery/cowork-infra-prompt.md`.

## Raio de impacto

- `UserWithAuthDTO.emailDeliveryIssue` é opcional. Quem lê: aviso do painel e lista de usuários.
- `OrganizationInvitationDTO.deliveryFailed` é obrigatório. Quem lê: tabela de convites. O `POST` responde `false`.
- `deliverInvitation` tem um chamador só, já ajustado.
- `AccountErasureInput.accountEmail` é obrigatório. Chamador em produção: a rota de exclusão.
- `packages/email`: duas funções novas; `sendEmail` não mudou. `RESEND_WEBHOOK_SECRET` sem o prefixo `whsec_` faz
  `keys()` lançar, como já acontecia com `RESEND_TOKEN`, e aí nenhum e-mail sai.
- Layout comum: `useMyAccount` já rodava no painel, então o aviso não cria requisição.
- `GET /users` passa a ler um documento a mais por conta quando o webhook está configurado.

## Verificar no `/test`

1. **Troca de e-mail com o endereço atual suprimido.** `account/email/route.ts:153` só manda o link ao endereço novo se o
   envio do aviso ao atual for aceito. O handoff deduz da documentação que o Resend aceita e suspende depois; ninguém
   mediu. Repro local: com `RESEND_BASE_URL` num servidor que aceita tudo, pedir a troca com a conta marcada, abrir o link
   e conferir que o aviso sumiu. A prova contra o Resend é pendência de infraestrutura.
2. **Transação de `apply`.** Nenhum teste a executa. Repro no emulador: mandar o mesmo `email.bounced` duas vezes e
   comparar o documento (um id em `failedMessageIds`, mesmo `expiresAt`); depois `email.delivered` com data anterior e com
   data posterior.
3. **Exclusão de conta não confirmada.** Cadastrar com o envio ligado, não confirmar, mandar `email.bounced` assinado para
   o endereço, excluir a conta e conferir que o documento sumiu de `emailDeliveryIssue`. Repetir com conta confirmada.
4. **Emulador.** Rodar o `test:emulator`, que nem o develop nem a revisão rodaram; um dos arquivos dele foi ajustado aqui.
5. **Aviso no painel.** Layouts `split` e `single`, os três motivos, claro e escuro, 390 e 1440 px, três idiomas, endereço
   longo, com e sem o aviso do admin. Conferir título inteiro a 390 px e quanto o conteúdo desce quando a conta carrega.
6. **Conta só social, impersonação e `PUT /account`.** O link muda para "Ver e-mail da conta"; o admin vê o aviso do
   titular; salvar o perfil não esconde o aviso.
7. **Convite.** Falha da mensagem daquele convite mostra "Não entregue"; o reenvio tira o selo; falha de outra mensagem ao
   mesmo endereço não muda a lista.
8. **Lista `/admin/users`.** Selo com o motivo e busca por e-mail funcionando na coluna.
9. **Modo sem segredo.** Com marca gravada e `RESEND_WEBHOOK_SECRET` vazio: rota responde 503 e nenhuma tela mostra marca.

O script de evento assinado está na seção 8 do plano.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| `EmailDeliveryNotice` montado nos dois layouts: `commonLayoutByAppLayout.test.tsx:59` o substitui por `null`, então removê-lo do layout não quebraria nada | aberta |
| `apply` do repositório: `expiresAt` de 365 dias, `createdAt` preservado, nada gravado na repetição | aberta (já estava no handoff) |
| `purgeByEmail` apaga o documento com o mesmo id que `apply` grava | aberta |
| Mapper com `reason` desconhecido vira `null` | aberta |
| Exclusão de conta não confirmada apaga a marca | fechada aqui, em dois testes ajustados, que passaram |

## Decisões em aberto

**Texto do aviso para conta sem senha.** O aviso diz "Troque o e-mail da conta", mas quem entra só com provedor social
precisa definir uma senha antes. O link já muda para "Ver e-mail da conta" e a tela de perfil explica o passo.
Recomendação: manter. A alternativa é um segundo texto nos três idiomas.

## Pendências de infraestrutura

As cinco caixas de `docs/PRE-PRODUCTION.md`, §3, "Situação de entrega do e-mail": endpoint no Resend,
`RESEND_WEBHOOK_SECRET` na `api`, índices publicados (TTL, plano Blaze), devolução de teste conferida e troca de e-mail
com endereço suprimido conferida.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1975 arquivos, sem erro |
| `typecheck` de `api`, `app`, `@repo/sdk`, `@repo/email` e `@repo/internationalization` | os cinco saíram com 0 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, todos passaram |

Depois das correções rodaram só cinco arquivos da `api` (`accountErasure`, `accountDeletionRoute`,
`organizationRecordsAccount`, `emailDelivery` e `emailDeliveryIssues`): 73 testes, todos passaram. A suíte completa da `api`
e da `app` não foi repetida; o último resultado verde dela é o do handoff.

## Commits realizados

| # | Mensagem | Arquivos | Commit |
|---|---|---|---|
| 1 | `docs(sdk): say which responses carry the email delivery issue` | `packages/sdk/src/types/user/user.ts` | `93360395` |
| 2 | `fix(api): erase the delivery issue of unconfirmed accounts` | `account-erasure.ts`, `account/deletion/route.ts` e os quatro testes | `bc83ed5e` |
| 3 | `refactor(api): whitelist the persisted fields of email delivery issues` | `email-delivery-issue.mapper.ts` | `14532efa` |
| 4 | `docs: cover email delivery status in privacy and delivery guides` | `ROPA.md`, `SUBPROCESSORS.md`, `02-infra-hardening.md`, `cowork-infra-prompt.md` | `0d20350d` |
| 5 | `docs(features): record email-delivery-status review` | `STATE.md`, `review/review.md` | o que contém este arquivo |

O push para `origin/feat/email-delivery-status` é feito logo depois do commit 5. Não há PR aberta por esta etapa.
