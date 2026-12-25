---
id: declared-data-retention
title: Prazos de retenção que valem de verdade
status: done
value: médio
effort: P
audience: confianca
area: [apps/api, docs]
mode: ambos
depends_on: []
contends_on: [firestore.indexes.json, apps/api/__tests__/firestoreIndexes.test.ts]
feature: declared-data-retention
updated: 2026-12-24
---

# Prazos de retenção que valem de verdade

> **Resumo**
> - **O quê:** as regras que apagam dados vencidos ficam no repositório e sobem junto com os índices.
> - **Por quê:** hoje o prazo prometido só vale se alguém lembrar de rodar quatro comandos em cada projeto.
> - **Status:** `done` · valor médio · esforço P · confianca
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

O core grava a data de vencimento em notificações, eventos informativos da auditoria, convites e eventos de pagamento.
Quem apaga o que venceu é uma política do Firestore (TTL), que não vem ligada. Cada fork precisa rodar um comando por
coleção, em cada projeto. Se esquecer, nada quebra e nenhuma tela avisa, mas os dados ficam guardados além do prazo que
a documentação de privacidade declara.

## O que já existe no repo

- `apps/api/(shared)/lib/audit-level.ts:3`: eventos informativos vencem em 365 dias. Os sensíveis não recebem
  `expiresAt` (`:54-59`), então a política não os alcança.
- `apps/api/(shared)/lib/notifications.ts:8`: notificações vencem em 90 dias.
- `apps/api/(shared)/lib/organization-invitation.ts:14`: convites vencem em 7 dias.
- `apps/api/(shared)/repositories/payment-event.repository.ts:6`: eventos de pagamento vencem em 30 dias. O comentário em
  `:18` trata a TTL como opcional.
- `docs/PRE-PRODUCTION.md:124`, `:316`, `:776` e `:931`: os quatro comandos manuais. O texto sobre a trilha (`:128-131`)
  diz que, sem a política, o que deixa de valer é a promessa de retenção da `ROPA.md`.
- `docs/ROPA.md:81`, `:138`, `:178` e `:193`: os prazos aparecem condicionados à política ligada, ou como opcionais.
- `docs/BACKUP.md:46-48` e `:135`: as políticas não vão no backup e precisam ser reaplicadas na restauração. O texto cita
  só `paymentEvent` e `notification`.
- `firestore.indexes.json:104`: `fieldOverrides` está vazio.
- `apps/api/__tests__/firestoreIndexes.test.ts`: já confere o arquivo de índices sem emulador e é o lugar natural do
  teste novo.
- **Lacuna:** o prazo existe no código e na documentação, mas não no arquivo que o fork publica.

## Evidência de mercado

- A referência do arquivo de índices documenta: "ttl?: boolean // Set specified field to have TTL policy and be eligible
  for deletion": <https://firebase.google.com/docs/reference/firestore/indexes>
- "Data is typically deleted within 24 hours after its expiration date". O documento vencido ainda aparece em consultas
  até ser apagado, e a remoção conta como exclusão cobrada: <https://firebase.google.com/docs/firestore/ttl>
- A descoberta leu as duas páginas em 2026-12-23. Elas não foram relidas na escrita desta spec, porque a sessão não tinha
  acesso à web.
- O `firebase-tools` 15.30.1, versão fixada no `package.json` da raiz, publica a TTL a partir desse arquivo
  (`lib/firestore/api.js:151` e `:339-345` do pacote). Os roteiros mandam usar `firebase-tools@latest`, que pode divergir
  do que foi lido aqui.
- Prevalência entre starters: não medida. O argumento é cumprir o que o próprio repositório promete.

## Proposta: corte de MVP

- [ ] As quatro coleções com vencimento (`auditEvent`, `notification`, `organizationInvitation` e `paymentEvent`) têm a
      política declarada no repositório.
- [ ] Num projeto com faturamento, o comando que já publica os índices publica também a retenção.
- [ ] Num projeto sem faturamento, regras e índices continuam sendo publicados, e o roteiro diz como.
- [ ] Um teste falha se uma coleção com vencimento ficar sem política ou sem uma exceção justificada.
- [ ] O `PRE-PRODUCTION.md` troca os quatro comandos por um passo, com a forma de conferir no projeto e o aviso sobre a
      primeira ativação. O `BACKUP.md` manda republicar esse mesmo passo depois de uma restauração.
- [ ] A `ROPA.md` lista os prazos de acordo com o que está declarado.

### Fora do corte

- Prazo para os eventos sensíveis da auditoria: é a E5, decisão sua, e continua estacionada.
- Lista de espera: a regra dela é apagar a coleção inteira no lançamento (`docs/PRE-PRODUCTION.md:1039`).
- Coleção de sessões: apagar uma sessão encerrada deixaria um cliente antigo voltar a entrar
  (`apps/api/(shared)/repositories/session.repository.ts:56-60`).
- Livro de faturas pagas e datas de ativação: o roteiro proíbe TTL neles (`docs/PRE-PRODUCTION.md:780`).
- Publicar pelo CI: é a [`firebase-rules-deploy-ci`](../../../specs/features/firebase-rules-deploy-ci.md). As duas specs não dependem uma da
  outra, mas o job dela passaria a publicar também a retenção.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | um teste; nenhuma mudança em rota |
| `apps/app` · `apps/web` | N/A |
| `packages/*` | nenhum |
| Infra/env | `firestore.indexes.json` e um passo de publicação; a retenção exige faturamento ativo no projeto |

## Riscos e trade-offs

- **Projeto sem faturamento pode ficar sem as regras de segurança.** O roteiro registra que o plano gratuito recusa o
  comando manual de TTL. No código da CLI, a publicação cria primeiro os índices compostos (`lib/firestore/api.js:113`) e
  só depois aplica as políticas (`:151`). Uma recusa ali derruba o comando, e a ativação das regras vem numa fase
  posterior (`lib/deploy/index.js:195-197`). Se o plano gratuito recusar também esse caminho, o comando documentado, que
  junta regras e índices, criaria os índices e não ativaria as regras novas. A recusa por esse caminho não foi testada.
- **Um segundo arquivo tem armadilha.** A CLI compara o projeto com o arquivo publicado. Uma política que esteja no projeto
  e falte no arquivo de índices vira pergunta de remoção e, com `--force`, é removida (`lib/firestore/api.js:122-157`).
  Isso já vale hoje: com `fieldOverrides` vazio, publicar com `--force` remove a TTL que o fork ligou à mão. No sentido
  contrário, um arquivo só de retenção faria a CLI oferecer a remoção de todos os índices compostos.
- **A primeira ativação apaga em massa** tudo o que já venceu, e a remoção é cobrada e irreversível. O roteiro do fork
  precisa avisar antes da publicação.
- **Exceções que o teste precisa conhecer.** `emailVerificationCode` grava `expiresAt`, mas o mesmo documento guarda os
  limites de envio; pôr TTL nele apagaria mais do que o código vencido. O `checkoutPayment` do perfil também tem um
  `expiresAt`, dentro do documento do usuário. O segundo fator não entra na lista: ele devolve um `expiresAt` na resposta,
  mas grava só `pendingCreatedAt` (`apps/api/(shared)/repositories/user-second-factor.repository.ts:169` e `:183`).
- **Índice simples do campo.** A CLI exige que cada declaração diga quais índices simples o campo mantém. Nenhuma consulta
  da API filtra ou ordena por `expiresAt` (busca em `766163d1`), então desligá-los não quebra nada hoje.
- O emulador não prova a remoção. A conferência final é no projeto real.

## Sinais de pronto

- Depois de publicar num projeto com faturamento, a listagem de políticas mostra as quatro coleções ativas.
- Publicar de novo não pergunta se deve remover política nem índice.
- Num projeto sem faturamento, o caminho documentado publica regras e índices sem erro.
- Remover uma das políticas do arquivo derruba o teste.
- O roteiro de pré-produção não pede mais um comando por coleção.

## Perguntas em aberto

Nenhuma. A proposta perguntava o que fazer se o plano gratuito recusar a publicação, e vale a recomendação dela: a
retenção passa para um comando próprio, para nunca bloquear regras e índices. O `/analyze` mede primeiro, num projeto sem
faturamento, se a recusa acontece. Se acontecer, o formato escolhido precisa evitar a armadilha do segundo arquivo descrita
nos riscos.

## Conferência da entrega

Conferido em 2026-12-24 no código da branch `feat/declared-data-retention`. PR: pendente de merge.

| Item do corte | Situação | Evidência |
|---------------|----------|-----------|
| Quatro coleções com a política declarada | entregue | `firestore.indexes.json:104-129` |
| O comando que publica os índices publica a retenção | entregue | as políticas estão no mesmo `firestore.indexes.json` que o `firebase.json` já publica |
| Projeto sem faturamento publica regras e índices | entregue | `package.json:18`, `scripts/firestore-free-plan.mjs:13-27`, `docs/PRE-PRODUCTION.md` §1.13 |
| Teste falha com coleção sem política ou exceção | entregue | `apps/api/__tests__/firestoreRetention.test.ts:101-132` |
| Um passo no `PRE-PRODUCTION.md`, com conferência e aviso, e o `BACKUP.md` apontando para ele | entregue | `docs/PRE-PRODUCTION.md:391`, `docs/BACKUP.md:46-48` |
| `ROPA.md` com os prazos declarados | entregue | `docs/ROPA.md:258-275` |

**`/test`:** 10 critérios aprovados, nenhum reprovado, 4 não verificados por dependerem de projeto real (políticas
ativas, comportamento do plano gratuito, remoção de um documento vencido e `firebase-tools@latest`).

**Deriva:** as perguntas em aberto falavam em levar a retenção para um comando próprio se o plano gratuito recusasse a
publicação. Quem ganhou comando próprio foi o caso sem faturamento: o comando normal publica índices e retenção, e
`pnpm firestore:indexes:free-plan` publica uma cópia sem as políticas. O motivo está no
[plano](analyze/plan.md), e a implementação mantém o objetivo de nunca bloquear regras e índices.

**Pendências de infra:** publicar e conferir em projeto real, com e sem faturamento. Os roteiros estão em
[`test/criterios-aceite.md`](test/criterios-aceite.md). A primeira publicação apaga em massa o que já venceu.

