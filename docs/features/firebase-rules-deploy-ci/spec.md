---
id: firebase-rules-deploy-ci
title: Publicar regras e índices do Firebase pelo CI, opt-in
status: done
value: médio
effort: P
audience: dx
area: [.github/workflows, docs, firebase.json]
mode: ambos
depends_on: []
contends_on: [.github/workflows/ci.yml, docs/PRE-PRODUCTION.md, docs/FORKING.md, docs/SECURITY.md, docs/SETUP.md]
feature: firebase-rules-deploy-ci
updated: 2027-01-01
---

# Publicar regras e índices do Firebase pelo CI, opt-in

> **Resumo**
> - **O quê:** depois do merge na `main`, um job publica as regras do Firestore e do Storage e os índices no projeto do
>   fork, quando o fork configurou a identidade do CI.
> - **Por quê:** hoje a publicação é manual, e o projeto real pode ficar dias com regra ou índice diferente do que está
>   no repositório sem ninguém perceber.
> - **Status:** `done` · valor médio · esforço P · dx
> - **Próximo passo:** ligar o job no fork (ver Entrega)

## Problema

`firestore.rules`, `storage.rules` e `firestore.indexes.json` são testados no CI, mas chegam ao projeto real só quando
alguém lembra de rodar a CLI na própria máquina. O comando documentado nem inclui as regras do Storage. A auditoria do
backlog registra, rodada após rodada, que não consegue medir se regras e índices estão publicados no projeto real. Um
índice novo que não foi publicado vira erro de consulta em produção; uma regra que não foi publicada é uma proteção que
o repositório diz ter e o projeto não tem.

## O que já existe no repo

- `firebase.json:2-8`: aponta para os três arquivos.
- `docs/PRE-PRODUCTION.md:40-44`: publicação manual com `firebase-tools deploy --only firestore:rules,firestore:indexes`,
  sem `storage`. As rules do bucket têm passo próprio no mesmo arquivo (`:541-545`, `deploy --only storage`), e
  `docs/delivery/02-infra-hardening.md:102` junta os três alvos num comando só. Nota da auditoria de 2026-12-17: a
  versão anterior desta linha dizia que a publicação manual nunca incluía `storage`.
- `docs/SECURITY.md:83-84` e `docs/FORKING.md:357-358`: o mesmo comando manual.
- `.github/workflows/ci.yml:19-53`: o job `verify` já roda os testes de regras no emulador.
- `.github/workflows/ci.yml:11-12`: o workflow tem `permissions: contents: read`, sem identidade no Google Cloud.
- **Lacuna:** nenhum job publica, e nenhum passo compara o que está no projeto com o que está no repositório.

## Evidência de mercado

- Nota: [`reference/research/fork-upgrades-and-data-operations.md`](../../../specs/reference/research/fork-upgrades-and-data-operations.md)
- Requisito de provedor: a CLI do Firebase marcou `login:ci` e `FIREBASE_TOKEN` como obsoletos e manda usar conta de
  serviço; a action oficial do Google recomenda Workload Identity Federation em vez de chave JSON.
- Prevalência entre starters: não medida. O Makerkit publica migrações do Supabase com `supabase db push`, por comando,
  não pelo CI.
- Fontes: <https://firebase.google.com/docs/cli> · <https://github.com/google-github-actions/auth>

## Proposta — corte de MVP

- [ ] Depois do merge na `main`, com CI verde, um job publica regras do Firestore, regras do Storage e índices.
- [ ] Sem a identidade configurada no repositório do fork, o job pula com uma mensagem clara e não fica vermelho.
- [ ] O roteiro do fork explica como criar a identidade com o menor papel que publica regras e índices, sem chave de
      longa duração quando a federação funcionar.
- [ ] Os documentos que hoje mandam publicar à mão passam a citar o job, mantendo o comando manual como alternativa e
      incluindo o Storage.

### Fora do corte

- Ambiente de homologação separado: um projeto por fork é o padrão de hoje.
- Apagar índices que saíram do arquivo: a CLI pergunta, e apagar em produção pede decisão humana.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Infra/env | job novo no CI; identidade no Google Cloud e segredo ou variável no GitHub, opcionais |

## Riscos e trade-offs

- Uma identidade de CI com papel amplo demais vira chave do projeto inteiro. O roteiro precisa nomear o papel mínimo, que
  esta rodada não confirmou.
- Se a CLI não aceitar as credenciais da federação diretamente (há relato de 401 fora do GitHub), o fallback é chave
  JSON em segredo; a spec aceita, com o risco escrito no roteiro.
- Publicar automaticamente uma regra errada derruba o acesso em produção. O job roda só depois do `verify`, que testa as
  regras no emulador.

## Sinais de pronto

- Num fork de teste com a identidade configurada, o merge de uma mudança de índice aparece publicado no console.
- No core, sem a identidade, o job aparece como pulado.
- O `PRE-PRODUCTION.md` cita o job e o comando manual inclui o Storage.

## Decisões da triagem (2026-11-29)

- O roteiro documenta a Workload Identity Federation como caminho principal e a chave JSON em segredo como alternativa,
  marcada como menos segura. A spec continua `proposed`.

## Perguntas em aberto

- Nenhuma. O papel mínimo, que estava em aberto, são quatro papéis predefinidos: `firebaserules.admin`,
  `datastore.indexAdmin`, `serviceusage.serviceUsageConsumer` e, para quem usa Storage, `firebasestorage.viewer`. A
  documentação do Google e o código da CLI confirmam a lista; falta ver um deploy com eles num projeto real.

## Entrega

Os quatro itens do corte estão no código da branch `feat/firebase-rules-deploy-ci`. PR: pendente de merge.

| item do corte | evidência |
|---------------|-----------|
| job publica regras do Firestore, regras do Storage e índices depois do merge com CI verde | `.github/workflows/ci.yml:348-402` |
| sem identidade, o job pula com mensagem e a execução não fica vermelha | `.github/workflows/ci.yml:157` (decisão e motivo) e `:351` (condição) |
| roteiro do fork com o menor papel e sem chave de longa duração | `docs/FORKING.md:546` em diante |
| documentos citam o job e mantêm o comando manual, com o Storage | `docs/PRE-PRODUCTION.md:51`, `docs/SECURITY.md:95-103`, `docs/SETUP.md:281` e `:592`, `docs/delivery/02-infra-hardening.md:115-124`, `docs/FORKING.md:527` |

**`/test`:** nenhum critério reprovado. Não verificados: o job pulado no GitHub, a identidade real com os quatro papéis e
o caminho da chave JSON. Relatório em [`test/report.md`](test/report.md).

**Deriva:** o job aceita desligar os índices com retenção (`FIREBASE_DEPLOY_TTL`) e o Storage
(`FIREBASE_DEPLOY_STORAGE`), o que o corte não previa e serve a projeto sem faturamento ou sem Storage.

**Pendências de infra:** [`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md) §1.17.
