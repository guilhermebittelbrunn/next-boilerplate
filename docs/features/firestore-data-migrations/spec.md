---
id: firestore-data-migrations
title: Migrações de dados versionadas para o Firestore
status: done
value: médio
effort: M
audience: dx
area: [apps/api, docs]
mode: ambos
depends_on: []
contends_on: [apps/api/package.json, docs/FORKING.md]
feature: firestore-data-migrations
updated: 2027-01-01
---

# Migrações de dados versionadas para o Firestore

> **Resumo**
> - **O quê:** um jeito único de escrever, simular e aplicar uma mudança de forma nos dados do Firestore, com registro
>   do que já rodou em cada projeto.
> - **Por quê:** cada entrega que muda a forma de um documento hoje traz um script avulso, e o fork não sabe quais já
>   rodou no próprio banco.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** entregue, aguardando merge

## Problema

O Firestore não tem esquema, mas os documentos têm forma, e a forma muda. Duas entregas já precisaram converter dados
existentes e cada uma trouxe o seu script, com flag `--apply` própria e sem registro de execução. O fork que pega o
core três meses depois não sabe quais desses scripts precisa rodar, em que ordem, nem se já rodou algum. Cada nova
entrega que mude a forma de um documento vai repetir o problema em forks com usuários reais.

## O que já existe no repo

- `apps/api/package.json:14-15`: `backfill-instants` e `backfill-audit-levels`, cada um com o próprio script em
  `apps/api/scripts/`.
- `apps/api/scripts/emulatorTarget.mjs:26-37`: a trava que impede o seed de rodar fora do emulador; mostra que o repo já
  tem o hábito de proteger script perigoso.
- `apps/api/scripts/seed-emulator.mjs` e `create-dev-admin.mjs`: scripts com credencial do Admin SDK.
- `docs/FORKING.md:129-171` ("Atualizar a partir do core") e `CHANGELOG.md:199-200`: desde a PR #85 o fork tem roteiro
  de atualização, e o changelog manda rodar os dois backfills à mão. É esse roteiro que o último item do corte altera.
- **Lacuna:** nenhum registro de migração aplicada, nenhuma convenção de nome e ordem, nenhuma simulação padrão.

## Evidência de mercado

- Nota: [`reference/research/fork-upgrades-and-data-operations.md`](../../../specs/reference/research/fork-upgrades-and-data-operations.md)
- Prevalência: starters com SQL resolvem pela ferramenta do banco (Makerkit gera e publica migrações do Supabase e pede
  para aceitar as do upstream ao atualizar). Para Firestore, a referência conhecida, o fireway, guardava o que rodou numa
  coleção com checksum e tinha `--dryrun`, mas foi arquivado em 2024-09-13. Não há ferramenta mantida.
- Fontes: <https://github.com/kevlened/fireway> ·
  <https://makerkit.dev/docs/next-supabase-turbo/development/migrations>

## Proposta — corte de MVP

- [ ] Uma migração é um arquivo com número de ordem e descrição; o comando lista as pendentes do projeto apontado.
- [ ] Por padrão o comando simula e mostra quantos documentos mudariam; só aplica com confirmação explícita.
- [ ] Cada migração aplicada fica registrada no próprio banco, com data e resultado, e não roda de novo.
- [ ] Uma migração que falha no meio para a fila e diz onde parou; rodar de novo continua sem duplicar.
- [ ] Os dois backfills de hoje passam a ser as duas primeiras migrações, e o roteiro de atualização do fork manda
      rodar as pendentes.

### Fora do corte

- Migração de volta (desfazer). Firestore não tem transação ampla o bastante; o caminho de volta é o backup do
  `docs/BACKUP.md`.
- Rodar migração automaticamente no deploy.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | comando novo e a pasta de migrações; os dois backfills mudam de lugar |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Infra/env | uma coleção de registro, bloqueada pelo `deny-all` das regras como as demais |

## Riscos e trade-offs

- Escrever na produção a partir da máquina de alguém é arriscado; a simulação por padrão e a confirmação explícita são
  a proteção mínima.
- Migração de coleção grande pode estourar cota de escrita do plano gratuito; o comando precisa paginar e dizer o
  volume antes.
- Mais uma convenção para aprender. O ganho só aparece quando o fork atualiza o core, então
  [`core-versioning-fork-updates`](../core-versioning-fork-updates/spec.md) é o par natural.

## Sinais de pronto

- Rodar o comando contra o emulador lista as duas migrações pendentes e simula as duas.
- Aplicar uma vez grava o registro; aplicar de novo diz que não há pendentes.
- Interromper no meio e rodar de novo termina sem duplicar documentos.

## Perguntas em aberto

- Adotar o fireway arquivado (ou um fork dele) ou escrever o mínimo no repo? — **recomendação:** escrever o mínimo;
  depender de projeto arquivado é pior que cem linhas próprias.

## Entrega

PR: pendente de merge. Branch `feat/firestore-data-migrations`.

| Item do corte | Evidência |
|---|---|
| Arquivo com número de ordem e descrição; o comando lista as pendentes | `apps/api/scripts/migrate.mjs:28-50` e `:191-205` |
| Simula por padrão; só aplica com confirmação explícita | `apps/api/scripts/migrate.mjs:86-112` e `:126-128` |
| Cada migração aplicada fica registrada no banco e não roda de novo | `apps/api/scripts/migrate.mjs:178-183` e `:192-194` |
| Falha no meio para a fila, diz onde parou e a repetição não duplica | `apps/api/scripts/migrate.mjs:154-158`, `:221-231` e `:121-122` |
| Backfills viram as primeiras migrações e o roteiro do fork manda rodar as pendentes | `apps/api/migrations/` (três arquivos) e `docs/FORKING.md:200-212` |

- **`/test`:** 14 critérios aprovados, nenhum reprovado, 1 não verificado (aplicar num projeto Firebase real). Detalhe
  em [`test/report.md`](test/report.md).
- **Diferença para a spec:** o código tinha três backfills, não dois, e os três viraram migrações.
- **Pendência de infra:** rodar as migrações depois do deploy em cada projeto (`docs/PRE-PRODUCTION.md` §1.4).
