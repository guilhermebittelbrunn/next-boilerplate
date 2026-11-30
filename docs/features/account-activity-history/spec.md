---
id: account-activity-history
title: Atividade da conta visível para a própria pessoa
status: done
value: médio
effort: P
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountTabRouting.ts", "apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountTabs.tsx"]
feature: account-activity-history
updated: 2026-11-30
---

# Atividade da conta visível para a própria pessoa

> **Resumo**
> - **O quê:** uma seção na conta que lista, em linguagem simples, o que aconteceu na conta da pessoa: senha trocada,
>   segundo fator ligado, sessões encerradas, convite aceito, assinatura iniciada ou cancelada.
> - **Por quê:** hoje só o admin vê essa trilha; a pessoa não tem como conferir se foi ela quem trocou a senha ou
>   saiu da organização, e precisa abrir chamado ou baixar a exportação de dados para descobrir.
> - **Status:** `done` (2026-11-30, em `main` pela PR #85, `cd94753`) · valor médio · esforço P · produto
> - **Próximo passo:** nenhum no código; o índice `involvedUserIds` + `createdAt` segue no `docs/PRE-PRODUCTION.md` §1.2

## Problema

O core registra cerca de trinta tipos de evento de conta, organização e assinatura, mas só o painel admin os lê. A
pessoa que recebe o aviso de troca de e-mail, ou que nota uma sessão encerrada, não tem onde ver o que aconteceu e
quando. A única via é a exportação LGPD, um JSON pensado para portabilidade, não para leitura. Isso gera chamado de
suporte e desconfiança justamente nos momentos em que a pessoa mais quer entender a própria conta.

## O que já existe no repo

- `packages/sdk/src/types/audit/audit.ts:2-33`: as ações registradas (conta, segundo fator, métodos de login,
  organização, assinatura), e `:48-73` o evento com `involvedUserIds`, `level` e `onBehalfOfUserId`.
- `apps/api/(shared)/repositories/audit-event.repository.ts:137-145`: busca por `involvedUserIds` já existe (usada
  pela exportação).
- `firestore.indexes.json:55-61`: índice `involvedUserIds` + `createdAt` desc já declarado, então a listagem
  paginada da pessoa não pede índice novo.
- `apps/api/app/(routes)/audit-events/route.ts:10`: a única rota de leitura é `requireAdminApi`.
- `apps/api/(shared)/lib/account-export.ts:151-181`: a exportação inclui os eventos, prova de que eles já são dado da
  pessoa.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountTabRouting.ts:3-9`: as abas
  da conta (perfil, segurança, preferências, cobrança, privacidade).
- **Lacuna:** nenhuma rota do painel comum lê a trilha, e nenhuma tela mostra os eventos à própria pessoa.

## Evidência de mercado

- Nota: [`reference/research/end-user-experience-gaps.md`](../../../specs/reference/research/end-user-experience-gaps.md)
- Prevalência: 1 de 4 starters lidos. O `nextjs/saas-starter` da Vercel tem uma página "Activity" com entrar, sair,
  trocar senha, atualizar conta e eventos de equipe. Os outros três não mencionam.
- Fontes: <https://github.com/nextjs/saas-starter> ·
  <https://github.com/nextjs/saas-starter/blob/main/app/(dashboard)/dashboard/activity/page.tsx>

A descoberta de 2026-11-29 (manhã) descartou o tema por "prevalência não medida". Esta rodada mediu: é 1 de 4, baixo.
O argumento a favor é o custo: dado, índice e consulta já existem, e o trabalho é uma rota e uma lista.

## Proposta — corte de MVP

- [ ] Na área de conta, a pessoa vê a lista dos eventos em que ela aparece, do mais recente ao mais antigo, com data
      e uma frase traduzida por tipo de evento ("Você trocou sua senha", "Você aceitou o convite para a organização").
- [ ] A lista carrega mais itens sob demanda, no mesmo padrão de cursor das outras listagens.
- [ ] A pessoa vê só eventos em que ela está envolvida; a API garante isso, não a interface.
- [ ] Uma sessão de personificação feita por admin na conta aparece no histórico como acesso de administrador para
      suporte, sem identificar o admin.
- [ ] Estados vazio, carregando e erro, como pede o `docs/DESIGN.md`.

### Fora do corte

- IP, dispositivo e localização: decisão registrada em `user-activity-tracking` (o IP muda a natureza jurídica do
  dado).
- Filtro por tipo ou período, e exportar a lista: a exportação LGPD já cobre.
- Aviso por e-mail de evento sensível: segue descartado (ASVS nível 3).

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | ação de listagem da própria atividade, reaproveitando o DTO de evento |
| `apps/api` | rota do painel comum, com o guard da própria conta, lendo pelo índice existente |
| `apps/app` | seção ou aba nova na conta, lista com carregar mais |
| `apps/web` | N/A |
| `packages/*` | i18n de uma frase por ação, nos três idiomas |
| Infra/env | nenhum (índice já declarado) |

## Riscos e trade-offs

- Eventos de personificação: aparecem sem identificar o admin (decisão da triagem). O rótulo de quem agiu, que o
  evento guarda, não pode vazar na resposta da API para esse tipo.
- Eventos em que a pessoa é alvo de outra (ex.: removida da organização) mostram o rótulo de quem agiu, gravado no
  momento do evento. O `/analyze` decide se o rótulo aparece.
- Os eventos anteriores a `audit-log-levels` leem como `sensitive`; não afeta a lista, que não filtra por nível.

## Sinais de pronto

- Trocar a senha e abrir a seção mostra o evento no topo, com data, no idioma da pessoa.
- Uma pessoa não vê eventos de outra, mesmo chamando a API com outro id.
- Conta nova mostra o estado vazio, ou só o cadastro.

## Decisões da triagem (2026-11-29)

- A personificação por admin aparece no histórico da pessoa, sem identificar o admin. A personificação no core é só
  leitura, e esconder o acesso da pessoa contradiz o motivo da seção.

## Perguntas em aberto

- Aba própria ou bloco dentro da aba Segurança? — **recomendação:** bloco no fim da aba Segurança, para não somar
  uma sexta aba; o `/analyze` confirma no layout.

## Conferência da entrega

Conferida em 2026-11-30 no working tree da branch `guilhermebittelbrunn/claude-cycle-sequential-specs`, depois do
`/test`. Os cinco itens do corte estão no código. Abaixo, `account/` é
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/`:

| item do corte | evidência |
|---------------|-----------|
| a pessoa vê, na área de conta, os eventos em que aparece, do mais recente ao mais antigo, com data e frase traduzida | rota `apps/api/app/(routes)/account/activity/route.ts:24-45`; consulta `apps/api/(shared)/repositories/audit-event.repository.ts:257-279` (`involvedUserIds array-contains`, ordem `createdAt desc` pelo `listPage`); contrato `packages/sdk/src/types/account/account.ts:90-96` e `packages/sdk/src/actions/account/action.ts:182`; bloco no fim da aba Segurança em `account/(components)/AccountSecurityForm.tsx:190`; frase por ação em `account/(components)/accountActivityCopy.ts:10-18` e `packages/internationalization/translations/apps/app/pages/common/account.ts:162` (pt-br), `:620` (en) e `:1074` (es) |
| carregar mais sob demanda, no padrão de cursor das outras listagens | `account/(hooks)/useListAccountActivity.tsx:19-29` (`useAuthorizedInfiniteQuery`, `nextCursor`); `account/(components)/AccountActivityPanel.tsx:103-107` (`hasMore`, `onLoadMore`); cursor opaco em `apps/api/(shared)/lib/account-activity.ts:37-47` |
| só eventos da própria pessoa, garantido pela API | `route.ts:36` usa `ctx.subjectProfile.id` da sessão e ignora qualquer id na query; um cursor que aponta para evento de outra pessoa lança `PaginationCursorError` em `audit-event.repository.ts:265-275` |
| personificação por admin aparece como acesso de suporte, sem identificar o admin | `account-activity.ts:25-35` devolve só `id` (sha256 do id do documento), `action`, `actorRole` e `createdAt`; `actorRole: "operator"` leva à frase de `byOthers` em `accountActivityCopy.ts:14-16`; `ShieldIcon` na linha de `impersonation.session` em `AccountActivityPanel.tsx:56` |
| estados vazio, carregando e erro | `AccountActivityPanel.tsx:93` (`LoadErrorState` com "tentar de novo"), `:104` (`loading`) e `:106` (`emptyText`) |

**`/test`:** duas rodadas, 13 critérios, 12 aprovados e 1 não verificado (🔒). O critério "leitura em 375 px"
reprovou na rodada 1 (hora cortada em pt-br e en) e passou na rodada 2, depois que a data e a hora viraram dois
trechos que quebram linha no mobile (`AccountActivityPanel.tsx:76`). O não verificado é o 503
`PAGINATION_INDEX_MISSING` contra um projeto real sem o índice publicado: o emulador serve a consulta sem índice, então
o caso só tem teste de rota (`accountActivityRoute.test.ts`) e de componente (`accountActivityPanel.test.tsx`). Ele não
impede o fechamento: o código e o modo degradado existem, e a pendência está no `docs/PRE-PRODUCTION.md` §1.2. Testes
novos: `accountActivity.test.ts`, `accountActivityRoute.test.ts` e `accountActivity.emulator.test.ts` na API, mais
quatro arquivos no app. `pnpm test` da raiz fechou 15 de 15 tasks.

**Deriva em relação à spec**, as duas decididas no plano para cumprir a própria spec:

- O SDK ganhou um DTO próprio, `AccountActivityItemDTO`, em vez de reaproveitar o `AuditEventDTO` como dizia "Impacto
  por camada". O DTO de evento carrega `actorLabel` e `actorUid`, e o risco que a spec registrou (o rótulo de quem
  agiu não pode vazar) só se cumpre sem esses campos. Pelo mesmo motivo, o id e o cursor da resposta são opacos: o id
  do documento de personificação contém o uid do admin. Isso também decide a pergunta de "Riscos": nenhum evento
  mostra o rótulo de quem agiu, nem quando a pessoa é alvo de outra; a frase diz só que outra pessoa fez a alteração.
- A rota usa `requireCommonPanelApi`, o guard do painel comum, e não um guard próprio da conta. O escopo vem da
  sessão (`ctx.subjectProfile`), então a garantia de "só os próprios eventos" fica igual. Consequência medida no
  `/test`: o admin sem personificação recebe 403 `COMMON_PANEL_FORBIDDEN` e a conta dele não mostra o bloco; com
  personificação, vê a trilha da pessoa personificada.

A pergunta em aberto foi resolvida pela recomendação: bloco no fim da aba Segurança, sem aba nova.
`accountTabRouting.ts` e `AccountTabs.tsx`, do `contends_on`, não mudaram.

**Infra:** nada novo. O índice `involvedUserIds` + `createdAt` já estava declarado (`firestore.indexes.json:55-61`)
e listado no `docs/PRE-PRODUCTION.md` §1.2, que agora cita também o bloco "Atividade da conta" e o estado de erro dele.

**Branch:** `guilhermebittelbrunn/claude-cycle-sequential-specs`, ainda sem commits da feature.

**PR:** PR #85 (`feat/cycle-backlog-2026-11-30` → `main`), mergeada em 2026-11-30 às 14:38 UTC como `cd94753`; CI do merge verde nos seis jobs (`gh run 46441304314`).
