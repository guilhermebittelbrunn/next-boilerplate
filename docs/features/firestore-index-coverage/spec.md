---
id: firestore-index-coverage
title: Índice que falta no Firestore quebra o teste, não a produção
status: done
value: médio
effort: M
audience: dx
area: [apps/api, docs]
mode: ambos
depends_on: []
contends_on: [firestore.indexes.json, apps/api/__tests__/firestoreIndexes.test.ts]
feature: firestore-index-coverage
updated: 2026-12-30
---

# Índice que falta no Firestore quebra o teste, não a produção

> **Resumo**
> - **O quê:** a suíte deduz os índices que as consultas exigem e falha quando algum não está declarado.
> - **Por quê:** o emulador aceita consulta sem índice, então o esquecimento só aparece no produto publicado.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** nenhum; entregue

## Problema

Quem cria um recurso no fork escreve uma consulta com filtro e paginação, roda os testes contra o emulador, vê tudo
verde e publica. No projeto real, a listagem responde 503 porque o Firestore exige um índice que ninguém declarou. O CI
não avisa, e o primeiro a descobrir é o usuário.

Existe um teste para isso, mas ele é uma lista escrita à mão. Só protege as consultas que alguém lembrou de incluir.

## O que já existe no repo

- `apps/api/__tests__/firestoreIndexes.test.ts:22-25`: confere os índices um a um e registra que o emulador esconde a
  falta.
- `firestore.indexes.json:4`: o índice de `creditEntry` está declarado e não aparece no teste. A lista manual já ficou
  para trás.
- `apps/api/(shared)/repositories/base.repository.ts:100-121`: a paginação sempre ordena por data de criação, então
  filtrar por qualquer outro campo e paginar exige índice composto.
- `apps/api/(shared)/lib/pagination.ts:59-76`: o índice ausente é reconhecido só em execução.
- `apps/api/vitest.config.mts` e `apps/api/vitest.emulator.config.mts`: a API tem duas suítes, em processos separados.
  A listagem de `creditEntry` só roda de verdade na do emulador (`creditTransactions.emulator.test.ts:129`); na outra, o
  teste da rota troca o repositório por um mock.
- `docs/FORKING.md:705`: a prevenção para coleção nova é uma instrução em texto.
- **Lacuna:** nada liga a consulta escrita ao arquivo de índices.

As consultas de `apps/api/(shared)` foram comparadas à mão com os 12 índices declarados em 2026-12-23 e de novo em
2026-12-24. Nenhuma consulta que ordena ou filtra por intervalo está sem índice. Um par de campos não tem índice próprio:
`organizationId` + `deletedAt`, na contagem de `entity` (`entity.repository.ts:74-84` e `:122-127`). São só igualdades,
caso que o Firestore pode atender combinando índices simples, como o `docs/PRE-PRODUCTION.md` já registra na §1.9. O ganho
da spec é prevenir, sobretudo nos forks.

## Evidência de mercado

- [Emulador do Firestore](https://firebase.google.com/docs/emulator-suite/connect_firestore), consultado em 2026-12-23:
  não acompanha índices compostos e executa qualquer consulta válida. A orientação é testar contra uma instância real.
- Prevalência em starters: não medida. A maioria dos starters de referência usa Postgres, onde o problema não existe
  desta forma.

## Proposta — corte de MVP

- [ ] A suíte registra as consultas que os repositórios fazem e deduz o índice que cada uma exige.
- [ ] Índice ausente falha o teste e imprime o bloco pronto para colar em `firestore.indexes.json`.
- [ ] Índice declarado que nenhuma consulta usa gera aviso, sem reprovar.
- [ ] Uma consulta que dispensa o índice composto pode ser declarada como exceção, com o motivo escrito.
- [ ] O relatório diz quais consultas de repositório nenhum teste exercitou.
- [ ] A lista escrita à mão sai, sem perder nenhuma consulta que ela cobre hoje.
- [ ] O roteiro do fork passa a apontar para o teste no lugar da instrução manual.

### Fora do corte

- Publicar os índices: é o assunto de `firebase-rules-deploy-ci`.
- Comparar com o projeto real: conferir o produto no ar é outra ideia, ainda sem spec neste repositório.
- Reescrever consultas para gastar menos índices.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum |
| `apps/api` | só testes e apoio de teste; nenhum código de produção muda |
| `apps/app` | N/A |
| `apps/web` | N/A |
| `packages/*` | nenhum |
| Infra/env | nenhuma |

## Riscos e trade-offs

- Só cobre consulta exercitada por algum teste. Um repositório sem teste continua invisível, por isso o relatório
  precisa dizer quais ficaram de fora.
- As consultas estão espalhadas pelas duas suítes. Olhar só a que roda sem Java deixaria `creditEntry` de fora, e olhar
  só a do emulador deixaria de fora as que rodam com banco simulado. O `/analyze` decide como juntar as duas ou onde
  acrescentar o teste que falta.
- O Firestore às vezes combina índices simples e dispensa o composto. A dedução pode pedir um índice desnecessário, daí a
  exceção declarada. A contagem de `entity` por `organizationId` + `deletedAt` é a primeira candidata.
- Se a regra dispensasse toda consulta só de igualdades, cinco índices que a lista manual protege hoje perderiam a
  cobertura: dois de `entity` (`enabled` e `type`), dois de `user` (`reference_id` e `type`) e o de `notification` por
  `readAt`. A dedução precisa cobrar essas consultas e tratar a dispensa como exceção.
- Índice a mais tem custo de escrita e armazenamento, daí o aviso para os que ninguém usa.

## Sinais de pronto

- Remover qualquer índice em uso de `firestore.indexes.json` faz a suíte falhar com o nome da consulta.
- Uma consulta nova com filtro e paginação, coberta por teste e sem índice, falha antes do merge.
- O índice de `creditEntry` passa a ter cobertura.
- Com os 12 índices de hoje, a suíte passa, e toda exceção traz o motivo.

## Decisões

- Índice sem uso avisa e não reprova. Um fork pode declarar o índice antes de escrever a consulta.

## Perguntas em aberto

Nenhuma.

## Entrega

Conferido em 2026-12-30 na branch `feat/firestore-index-coverage`. PR: pendente de merge. Caminhos relativos a
`apps/api/__tests__/`, salvo indicação.

| Item do corte | Evidência |
|---------------|-----------|
| Registra as consultas e deduz o índice | `firestoreQueryProbe.ts:115`, `firestoreIndexRules.ts:89` |
| Índice ausente falha e imprime o bloco | `firestoreIndexes.test.ts:264`, `firestoreIndexRules.ts:212` |
| Índice sem uso avisa | `firestoreIndexes.test.ts:293` |
| Exceção declarada com motivo | `firestoreIndexExemptions.ts:8`, `firestoreIndexes.test.ts:273` |
| Relatório das consultas não exercitadas | `firestoreIndexes.test.ts:313` |
| Lista manual substituída sem perda | `firestoreIndexes.test.ts:279` e as 15 remoções do [relatório de QA](test/report.md) |
| Roteiro do fork aponta para o teste | `docs/FORKING.md:997` |

**Placar do `/test`:** 16 aprovados, 1 reprovado, 1 não verificado.

- Reprovado (severidade baixa): um índice equivalente a outro já declarado, com as igualdades em outra ordem, reprova
  o caso de `firestoreIndexes.test.ts:279` quando a spec pede só aviso. O índice sem uso comum só avisa, e o arquivo
  atual não tem índice redundante.
- Não verificado: as duas exceções num projeto Firebase real (`docs/PRE-PRODUCTION.md` §1.16).

**Diferença em relação ao texto acima:** o arquivo tem 15 índices, não 12. Com os 15 a suíte passa.
