---
id: core-update-report
title: Relatório de atualização do core para o fork
status: done
value: médio
effort: P
audience: dx
area: [scripts, docs]
mode: ambos
depends_on: []
contends_on: [package.json]
feature: core-update-report
updated: 2026-12-24
---

# Relatório de atualização do core para o fork

> **Resumo**
> - **O quê:** um comando mostra no fork a distância até a última versão do core, o que chegou, os passos manuais e os
>   arquivos que vão conflitar.
> - **Por quê:** sem saber o custo, a pessoa adia a atualização, e cada versão pulada deixa a próxima mais cara.
> - **Status:** `done` · valor médio · esforço P · dx
> - **Próximo passo:** publicar a tag `v1.0.0` do core; sem ela o comando não tem o que comparar

## Problema

O core recebe correções de segurança e recursos novos, e cada fork decide quando incorporar. Para decidir, a pessoa roda
uma sequência de comandos git, lê o changelog e compara na cabeça os arquivos que mudaram no core com os que o produto
personalizou.

Com vários produtos, isso se repete em cada repositório. O resultado provável é ninguém olhar até precisar de uma
correção, já com muitas versões de atraso.

## O que já existe no repo

- `docs/FORKING.md:129`: o roteiro manual, da busca de tags à abertura da PR.
- `package.json:11`: o `version` da raiz é a versão do core que o fork incorporou.
- `CHANGELOG.md:10-27`: a regra de major, minor e patch e o passo a passo para cortar uma versão. Cada versão pode ter a
  seção "O que o fork precisa fazer" (`CHANGELOG.md:51` e `:192`).
- `docs/FORKING.md:837`: mapa dos arquivos que o fork costuma alterar.
- **Lacuna:** nada junta essas informações. O core também ainda não tem tag publicada, o que o registro de auditoria
  acompanha como decisão E23.

[`core-versioning-fork-updates`](../../features/core-versioning-fork-updates/spec.md) deixou fora do corte um
comando que **aplica** a atualização, porque o merge do git resolve. Esta spec respeita a decisão: o comando só lê e
informa, e o merge continua sendo o do roteiro.

## Evidência de mercado

- O Copier tem `check-update`, que avisa por código de saída quando há versão nova. O cruft tem `check`, com a mesma
  ideia, mas o repositório está sem atualização desde dezembro de 2024.
- O next-forge tem `update`: copia os arquivos novos por cima e manda resolver o merge à mão. Não lista conflitos.
- Na pesquisa de 2026-11-29 deste repositório, 3 de 3 starters documentam o caminho de atualização e 2 de 3 têm comando.
- Copier e cruft só funcionam em projeto gerado por eles. O fork daqui tem histórico comum com o core, então o próprio
  git calcula os conflitos.
- Nota: [`reference/research/fork-upgrades-and-data-operations.md`](../../../specs/reference/research/fork-upgrades-and-data-operations.md)
- Fontes (coletadas em 2026-12-23): <https://copier.readthedocs.io/en/stable/updating/> ·
  <https://cruft.github.io/cruft/> · <https://www.next-forge.com/docs/updates> ·
  <https://github.com/vercel/next-forge/blob/main/scripts/update.ts>

## Proposta — corte de MVP

- [x] O comando mostra a versão de partida, a última do core e quantas versões há entre elas.
- [x] Lista as entregas do intervalo e, em destaque, os passos manuais de cada versão.
- [x] Lista os arquivos que conflitariam no merge e, à parte, os que os dois lados mudaram sem conflito.
- [x] Não altera arquivo, branch nem índice do git.
- [x] Sem o remoto do core ou sem tag publicada, explica o que falta e como resolver.
- [x] Um fork anterior à 1.0.0 recebe a orientação de partir do ponto em comum, como o guia já descreve.
- [x] Uma opção faz o comando sair com erro quando há versão nova, para uso em automação do fork.
- [x] O guia passa a começar pelo comando.

### Fora do corte

- Aplicar o merge, criar branch ou resolver conflito.
- Abrir PR automática de atualização em cada fork.
- Visão de vários forks num lugar só.
- Cortar a versão e publicar a tag do core, que continuam manuais.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/*` · `apps/*` | nenhum |
| Raiz | script novo, sem dependência nova prevista |
| `docs` | seção "Atualizar a partir do core" do guia |
| Infra/env | nenhuma variável; usa o acesso de leitura que a pessoa já tem ao core |

## Riscos e trade-offs

- Sem a primeira tag, o comando não tem o que comparar. A decisão E23 precisa sair antes ou junto.
- A tag `v1.0.0` sozinha só ajuda o fork anterior à 1.0.0. Quem já partiu dela verá "não há versão nova" até o core
  cortar a versão seguinte: as entregas de dezembro estão em "Não lançado" no `CHANGELOG.md`.
- Um fork clonado da `main` entre duas versões tem o `version` da última, mas já contém parte da próxima. O relatório
  pode listar como novidade o que o fork já tem; o `/analyze` decide como tratar esse caso.
- Os passos manuais dependem de quem corta a versão escrevê-los no changelog. Versão sem essa seção deve aparecer como
  "não informado", nunca como "nada a fazer".
- Prever conflito sem tocar na árvore exige uma versão recente do git. O `/analyze` define a mínima e a mensagem para
  versão antiga.
- Fork criado sem o histórico do core não tem ponto em comum. O comando deve dizer isso.

## Sinais de pronto

- Num fork duas versões atrás, a saída traz as entregas das duas, e a lista de arquivos em conflito bate com a de um
  merge feito em seguida.
- `git status` é igual antes e depois.
- Num fork atualizado, a saída diz que não há versão nova.

## Perguntas em aberto

Nenhuma. Publicar a tag `v1.0.0` é passo manual de quem mantém o core, já recomendado na decisão E23 do
[registro de auditoria](../../../specs/reference/AUDIT.md). Não impede o desenvolvimento, que pode ser testado com tags num clone
descartável, mas o comando só serve aos forks depois dela.

## Conferência da entrega

Branch `feat/core-update-report`. PR: pendente de merge. Conferido em 2026-12-24.

| Item do corte | Evidência |
|---------------|-----------|
| Versão de partida, última e quantas há entre elas | `scripts/core-status.mjs:288`, `scripts/core-status.mjs:290` |
| Entregas e passos manuais de cada versão | `scripts/core-status.mjs:293`, `scripts/core-status.mjs:298` |
| Conflitos e arquivos mudados nos dois lados | `scripts/core-status.mjs:175`, `scripts/core-status.mjs:193` |
| Não altera arquivo, branch nem índice | `scripts/core-status.mjs:345`, `scripts/core-status.mjs:347` (grava só `refs/core/`) |
| Sem remoto ou sem tag, explica como resolver | `scripts/core-status.mjs:329`, `scripts/core-status.mjs:357` |
| Orientação ao fork anterior à 1.0.0 | `scripts/core-status.mjs:158`, `docs/FORKING.md:171` |
| Opção que sai com erro quando há versão nova | `scripts/core-status.mjs:365` |
| O guia começa pelo comando | `docs/FORKING.md:138` |

**`/test`:** 14 critérios aprovados, nenhum reprovado, 1 não verificado (o passo novo no GitHub Actions, que só a PR
mede). Ver [`test/report.md`](test/report.md).

**Deriva:** o comando aceita o git 2.38 ou mais novo e guarda as tags do core em `refs/core/`, detalhes que a spec
deixava para o `/analyze`. Nenhum item do corte mudou.

**Aberto:** rodado numa subpasta, a lista "sem conflito" repete os arquivos em conflito. O caminho documentado
(`pnpm core:status`, na raiz) não é afetado.

**Infra:** publicar a tag `v1.0.0` em `cd94753`. É passo de quem mantém o core, não do fork.
