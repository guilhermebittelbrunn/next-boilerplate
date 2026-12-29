# Saber quando o e-mail não chegou: handoff do develop

Plano: `analyze/plan.md`. Os oito itens do corte estão implementados. Nada foi executado num navegador nem contra o
Resend.

## Blueprint para arquivos

| Item | Arquivos |
|---|---|
| Contrato | `packages/sdk/src/types/{user/user,organization/members,account/account}.ts` |
| Assinatura do webhook | `packages/email/{keys,enabled,index}.ts`, `__tests__/webhook.test.ts` |
| Rota, coleção, ordem e repetição | `apps/api/app/(routes)/webhooks/email/route.ts`, `(shared)/lib/email-delivery.ts`, `(shared)/validation/email-event.schema.ts`, `(shared)/repositories/email-delivery-issue.repository.ts`, `(shared)/mappers/email-delivery-issue.mapper.ts`, `proxy.ts`, `firestore.indexes.json` |
| Leitura em lote | `(shared)/lib/email-delivery-issues.ts` |
| Conta e lista do admin | `app/(routes)/account/route.ts`, `app/(routes)/users/route.ts` |
| Lembrete a inativos | `(shared)/lib/lifecycle-email-delivery.ts` |
| Convites | `(shared)/lib/organization-invitation.ts`, mapper e repositório do convite, `app/(routes)/organization/invitations/route.ts` |
| Exclusão e exportação | `(shared)/lib/account-erasure.ts`, `account-export.ts` |
| Aviso no painel | `apps/app/shared/components/ui/EmailDeliveryNotice.tsx`, `(common)/layout.tsx`, `AnnouncementBanner.tsx` (só exporta `LINK_CLASS`) |
| Selos | `UsersListClient.tsx`, `OrganizationInvitationsTable.tsx` |
| Textos | `translations/apps/app/shared/emailDelivery.ts` (novo) e índice, `pages/admin/users.ts`, `pages/common/organization.ts`, `packages/shared/utils.ts` |
| Env e ferramentas | `apps/api/.env.example`, `scripts/env-doctor/*`, `scripts/vercel-provision/.env.example` e teste |
| Documentação | `PRE-PRODUCTION`, `SECURITY`, `ROPA`, `SUBPROCESSORS`, `FORKING`, `SETUP`, `INCIDENT-RESPONSE`, `delivery/02-infra-hardening` |

## Contrato

- `UserWithAuthDTO.emailDeliveryIssue?` (herdado por `AccountDTO`). Consumidores: aviso do painel e lista de usuários.
- `OrganizationInvitationDTO.deliveryFailed: boolean`. Consumidor: tabela de convites.
- `AccountDataExportDTO.emailDeliveryIssue?`, fora de `account`.
- `deliverInvitation` passou a devolver `{ delivery, messageId }`. Tem um único chamador.

## Código de erro novo

`EMAIL_WEBHOOK_HANDLER_FAILED`, em `apiErrors` nos três idiomas.

## Formato do Resend

A documentação pública respondeu desta vez. Li com `curl` as páginas `webhooks/emails/{bounced,suppressed,complained}`,
`webhooks/verify-webhooks-requests` e `dashboard/emails/email-suppressions` (sufixo `.md`).

- `data.email_id`, `data.to` em lista e `data.bounce.type` (`Permanent`, `Temporary`) conferem com o plano.
- `email.suppressed` existe e traz o `email_id`.
- A verificação é a do `resend.webhooks.verify` com os três cabeçalhos `svix-*`. `webhook.test.ts` a prova contra o
  pacote instalado. O `resend` 6.2.2 não traz tipos dos eventos.
- A página de `email.suppressed` diz que a mensagem não chegou a ser enviada quando o evento dispara, o que indica que
  a API aceita a chamada e suspende depois. Isso não foi medido, e `account/email/route.ts` não mudou.
- A página de supressões cita eventos `suppression.added` e `suppression.removed`, que o core não trata.

## Desvios do plano

- `apps/api/app/(routes)/users/route.ts` faz um cast para `UserWithAuthDTO[]`, porque `userRepository.list` declara
  `UserDTO[]` e já devolve a conta juntada ao Auth.
- O plano não previa mexer em testes que passaram a importar o repositório novo (`accountCheckoutPayment`,
  `organizationRecordsAccount`, `welcomeEmail*`, `commonLayoutByAppLayout`) nem nas contagens de `env-doctor` (23
  recursos) e `vercel-provision` (71 variáveis).

## Atalhos deliberados

- A lista de usuários do admin faz um `getAll` com um documento por conta, sem paginar. Revisar quando a própria lista
  for paginada.
- O documento vencido que ainda não foi apagado conta como ausente na leitura, mas a transação de gravação o
  reaproveita. O evento novo é sempre mais recente, então o resultado é o mesmo.

## Interface

Bloco de escolhas (`hallmark`, escopo de componente, `docs/DESIGN.md` travado, sem tema, scaffold, carimbo ou log):

- Forma: faixa no fluxo do painel, a mesma do aviso do admin; selos `Badge variant="warning"` sob o e-mail.
- Cor: tokens `text-warning`, `text-foreground`, `text-primary` no link.
- Movimento: nenhum. A faixa é vista várias vezes ao dia.
- Estados: carregando, erro e conta sem marca não mostram nada.

`sloplint` (`--scope component`, sem `--render`) nos três `.tsx`: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.

Gate da seção 5 do `DESIGN.md`:

| Pergunta | Resposta | Instrumento |
|---|---|---|
| Específico | o texto fala de códigos e avisos deste produto e o link leva ao perfil | leitura do dicionário |
| Evidência | passo pulado: sem ThinkUI nem Uizze; o molde foi `AnnouncementBanner` | leitura do código |
| Estados | vazio testado; excesso (endereço longo) a verificar no `/test` | `emailDeliveryNotice.test.tsx` |
| Conteúdo | nenhum nome de exemplo ou número falso no markup | leitura do diff |
| Hierarquia | o título do aviso | a verificar no `/test` |
| Limites | nada foi renderizado | ver a lista abaixo |

Skills:

| Skill | O que aconteceu |
|---|---|
| `hallmark` | bloco de escolhas acima, sem mudança de código |
| `web-design-guidelines` | conferi as regras de acessibilidade, foco e texto longo nos arquivos novos; sem mudança |
| `design-taste-frontend-v1`, `find-animation-opportunities` | consultadas no `/analyze`; o diff não tem animação |
| `anti-ui-slop`, `emil-design-eng`, `thinkui-anti-slop`, `mobile-native` | não carregadas, pelo prazo da execução. O gate acima saiu do `DESIGN.md` |
| `break-ui` | não carregada; o pior caso precisa de tela renderizada |
| `frontend-design`, `ui-ux-pro-max`, `animate`, `choreograph`, `review-animations` | não se aplicam: sem direção visual nova e sem animação |

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | 1975 arquivos, sem erro |
| `pnpm turbo run lint typecheck test --continue` | 33 de 35 tarefas passaram. Falharam `app#test` (5 testes de `commonLayoutByAppLayout`) e `env-doctor#test` (1 contagem). `api` 3546/3546, `email` 345/345, paridade de i18n 108/108 |
| Depois da correção: `vitest run __tests__/commonLayoutByAppLayout` | 12/12 |
| Depois da correção: `pnpm test` em `scripts/env-doctor` | 49/49 |
| Depois da correção: `pnpm turbo run test:scripts` | 205/205 |
| Antes dos commits: `pnpm check` e `pnpm turbo run lint typecheck test test:scripts --continue` | 36 de 36 tarefas (31 do cache), `app` 2272/2272 |

Numa rodada anterior, `production-smoke` falhou num teste de tempo limite (`limits.test.mjs`) e passou na seguinte,
sem mudança.

`test:emulator` não foi rodado. Não houve smoke local.

## A verificar no `/test`

O roteiro e o script de evento assinado estão na seção 8 do plano.

- Aviso nos dois layouts, com o endereço e o link, nos três motivos; some com `email.delivered` mais novo.
- Transação do repositório contra o Firestore: nenhum teste a executa; a ordem e a repetição são provadas só na função
  pura.
- Aviso e selos em claro e escuro, 390 e 1440 px, três idiomas, com endereço longo, com e sem o aviso do admin.
- Deslocamento do conteúdo quando a conta carrega.
- Conta só social, impersonação, troca de e-mail e salvar o perfil com marca.
- Convite não entregue e reenvio, com `RESEND_BASE_URL` apontando para um servidor local.
- Lista `/admin/users` e exclusão de conta apagando o documento.
- `/impeccable audit` na tela inicial com o aviso, em `/organization` e em `/admin/users`.

## Pendências de infra

Em `docs/PRE-PRODUCTION.md`, §3, "Situação de entrega do e-mail": cadastrar o endpoint no Resend, gravar
`RESEND_WEBHOOK_SECRET`, publicar os índices (TTL), provar uma devolução real e a troca de e-mail com endereço
suprimido.

## Decisões em aberto

Nenhuma.
