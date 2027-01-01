---
id: api-route-guard-inventory
title: Rota da API sem proteção reprova o teste
status: proposed
value: médio
effort: P
audience: confianca
area: [apps/api, docs]
mode: ambos
depends_on: []
contends_on: []
feature: "-"
updated: 2027-01-01
---

# Rota da API sem proteção reprova o teste

> **Resumo**
> - **O quê:** um teste confere todas as rotas da API. Cada método usa um guard conhecido ou está numa lista curta de
>   rotas públicas, com o motivo escrito.
> - **Por quê:** uma rota nova sem guard expõe dado de cliente, e hoje só a leitura atenta do diff pega isso.
> - **Status:** `proposed` · valor médio · esforço P · confianca
> - **Próximo passo:** aguardando triagem

## Problema

O fork cria rotas o tempo todo, muitas copiadas ou geradas. Esquecer o guard numa delas não quebra nada: a tela funciona,
o teste passa e a rota responde para qualquer um. O core controla isso com uma tabela escrita à mão no documento de
segurança. Ela já ficou errada: em dezembro de 2026, quatro rotas sem guard estavam fora da tabela. No fork, ela tende a
parar de ser atualizada.

## O que já existe no repo

Medido em 2027-01-01, no commit `48cfc7c1`.

- `docs/SECURITY.md:22-46`: 112 arquivos de rota, 80 com guard e 32 sem, com o motivo de cada um dos 32. A medição é um
  `find` com `grep`, feito à mão. Os números conferem hoje, à custa de seis commits entre 2026-12-25 e 2027-01-01 para
  acertar a contagem. Um deles (`a137f23b`) registra as quatro rotas que faltavam.
- `docs/delivery/01-security-review.md:145-152`: a etapa de entrega repete a conferência com outro `grep`, que esquece
  dois dos seis guards (`requireOwnAccountApi` e `requireAccountDataRightsApi`). Ele aponta 42 arquivos sem guard em vez
  de 32, e os 10 a mais são alarme falso.
- `apps/api/app/(guards)/`: seis guards, todos com nome `require…Api`.
- `apps/api/__tests__/organizationRouteRoles.test.ts:184-203`: lê a pasta de rotas de organização e reprova método fora
  da matriz. É o mesmo mecanismo, limitado a uma pasta.
- `apps/api/__tests__/impersonationReadOnly.test.ts:213-256`: reprova guard novo que esqueça a regra de somente leitura.
- Testes de recusa das seis rotas protegidas por segredo ou assinatura: `cronJobsRoute`, `cronReengagementRoute`,
  `cronWeeklyDigestRoute`, `cronPaymentEventsRoute`, `paymentsWebhookRoute` e `emailWebhookRoute`, em
  `apps/api/__tests__/`.
- `.github/workflows/ci.yml:53`: o job `verify` já roda a suíte da API em toda PR.
- **Lacuna:** nenhum teste olha o conjunto das rotas.

## Evidência de mercado

- OWASP Top 10:2025, A01 (controle de acesso quebrado, primeiro da lista): "Except for public resources, deny by
  default" e "Developers and QA staff should include functional access control in their unit and integration tests".
- OWASP Authorization Cheat Sheet: "Validating permissions correctly on just the majority of requests is insufficient".
- Prevalência entre starters: não medida. O motivo principal é o risco, somado ao erro já registrado na contagem manual.
- Fontes, lidas em 2027-01-01: <https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/> ·
  <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>

## Proposta — corte de MVP

- [ ] Todo método exportado por uma rota da API passa por um guard conhecido ou está na lista de rotas públicas.
- [ ] Cada item da lista tem o motivo e diz como a rota se protege: assinatura, segredo, token no corpo, credencial
      conferida dentro da própria rota ou nada a proteger.
- [ ] Cada item da lista informa também o limite de taxa da rota (estrito, geral ou isento). O campo é informativo e o
      teste não o confere.
- [ ] Rota nova sem guard e fora da lista reprova, com mensagem que diz o arquivo, o método e o que fazer.
- [ ] Item da lista que aponta para rota que não existe mais, ou que passou a ter guard, também reprova.
- [ ] Rota protegida por segredo ou assinatura recusa a chamada sem ele, verificado em teste. As seis de hoje já têm
      esse teste; o corte confirma e não reescreve.
- [ ] O `docs/SECURITY.md` deixa de trazer contagem à mão e aponta para a lista. O roteiro de segurança da entrega troca
      o `grep` pelo teste.

### Fora do corte

- Conferir se o guard escolhido é o certo para aquele dado: isso continua na revisão.
- Conferir se a rota devolve só registro da organização de quem chama: cada recurso já testa.
- Cobrar por teste o limite de taxa das rotas públicas: a regra de limite já tem testes próprios.
- Rotas das apps `app` e `web`, que são poucas e têm outra proteção.
- Trocar a função de exportar rota por uma que exija guard: mudaria os 112 arquivos de rota.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | um teste e a lista de rotas públicas; nenhuma rota muda |
| `apps/app` | N/A |
| `apps/web` | N/A |
| `packages/*` | nenhum |
| Infra/env | nenhuma; roda no CI que já existe |

## Riscos e trade-offs

- O teste lê o código-fonte. Um guard com nome fora do padrão precisa entrar na lista de guards conhecidos, e a mensagem
  de erro tem de dizer isso.
- Arquivo com dois métodos e só um protegido é o caso que o `grep` atual não pega. Nenhum arquivo está assim hoje, mas a
  conferência precisa ser por método.
- Nem toda rota protegida exporta o guard direto. O `POST /files` escolhe entre dois guards dentro da função, e as rotas
  de membros passam antes por `whenOrganizationMembersEnabled`. Esse invólucro não é guard: `invitations/preview` o usa e
  é pública. Contar o invólucro como proteção esconderia o erro que o teste procura.
- A rota que responde 404 a endereço desconhecido (`apps/api/app/[[...path]]/route.ts`) exporta cinco métodos sem guard e
  não está nos 112 da tabela atual. Precisa entrar na lista.
- `cron/weekly-digest` e `cron/payment-events` respondem `200 { enabled: false }` sem segredo quando o recurso está
  desligado. É de propósito, e o motivo na lista tem de dizer isso.
- `pnpm test:changed` escolhe os testes pelas importações, e este lê as rotas do disco. Uma rota nova sem guard pode
  passar na máquina de quem desenvolve e só reprovar no CI.
- A lista pode virar atalho: alguém inclui a rota para passar. O motivo obrigatório e a mudança visível no diff são o
  controle.
- O fork que já tem rota sem guard vai ver o teste reprovar ao atualizar o core. O `CHANGELOG.md` precisa avisar.

## Sinais de pronto

- Remover o guard de qualquer rota de `entities` reprova a suíte e aponta o arquivo e o método.
- O gerador de CRUD passa sem ajuste, porque já gera rota com guard.
- Apagar uma rota pública sem tirá-la da lista reprova.

## Perguntas em aberto

Nenhuma.
