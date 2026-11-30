---
id: core-versioning-fork-updates
title: Versão do core, changelog próprio e roteiro de atualização dos forks
status: done
value: alto
effort: M
audience: dx
area: [docs, package.json, CHANGELOG.md, .claude]
mode: ambos
depends_on: []
contends_on: [CHANGELOG.md, docs/FORKING.md, package.json]
feature: core-versioning-fork-updates
updated: 2026-11-30
---

# Versão do core, changelog próprio e roteiro de atualização dos forks

> **Resumo**
> - **O quê:** o core passa a ter versão própria, um changelog que registra cada entrega e um roteiro para o fork
>   trazer as mudanças do core sem adivinhar o que mudou.
> - **Por quê:** o repositório existe para gerar vários forks, e hoje o fork não tem como saber de qual versão partiu
>   nem o que chegou depois.
> - **Status:** `done` (2026-11-30, em `main` pela PR #85, `cd94753`) · valor alto · esforço M · dx · feature [`core-versioning-fork-updates`](STATE.md)
> - **Próximo passo:** criar a tag `v1.0.0` em `cd94753` e publicar só a tag (passo manual, ver "Conferência da entrega"); medido em 2026-11-30, a tag ainda não existe

## Problema

O `CHANGELOG.md` da raiz é o do next-forge: a última entrada é a v5.2.3, de 2025-11-25, escrita pela Vercel, e nenhuma
das 48 entregas do core (contadas em 2026-11-29, depois da PR #84) aparece nele. O `package.json` diz `5.2.3`, o repositório não tem tag, e o único roteiro de
atualização é uma linha no `FORKING.md` (`git fetch upstream && git merge upstream/main`). Quem derivou um fork em
outubro não sabe se a correção de sessão de novembro mexe em arquivo que ele personalizou, nem se alguma entrega pede
passo manual (variável nova, índice, backfill). Com o core recebendo várias PRs por semana, esse custo cresce a cada
fork novo.

## O que já existe no repo

- `CHANGELOG.md:1-10`: entradas do next-forge, gerado pelo auto-it da Vercel.
- `package.json:9`: `"version": "5.2.3"`, herdado do next-forge.
- `docs/FORKING.md:76-89`: remoto `upstream` e merge manual, sem passo de conferência.
- `docs/features/*/spec.md` e `specs/reference/AUDIT.md`: o registro de cada entrega existe, mas espalhado e escrito
  para a auditoria, não para quem mantém um fork.
- `apps/api/package.json:14-15`: os backfills que uma entrega exigiu (`backfill-instants`, `backfill-audit-levels`),
  hoje sem lugar que avise o fork de que precisa rodá-los.
- **Lacuna:** nenhuma versão própria, nenhum changelog do core, nenhuma lista de passos manuais por versão.

## Evidência de mercado

- Nota: [`reference/research/fork-upgrades-and-data-operations.md`](../../../specs/reference/research/fork-upgrades-and-data-operations.md)
- Prevalência: 3 de 3 starters lidos documentam o caminho de atualização e publicam changelog (next-forge, Makerkit,
  Supastarter); 2 de 3 têm comando próprio (`npx next-forge@latest update`, `npx supastarter update`).
- Fontes: <https://www.next-forge.com/docs/updates> ·
  <https://makerkit.dev/docs/nextjs-drizzle/installation/updating-codebase> · <https://docs.supastarter.dev/nuxt/update>

## Proposta — corte de MVP

- [ ] O core tem número de versão próprio, com regra escrita de quando sobe cada parte, e cada versão vira uma tag.
- [ ] O changelog da raiz registra as entregas do core por versão, com uma seção "o que o fork precisa fazer" quando há
      variável nova, índice, regra, backfill ou mudança de contrato do SDK.
- [ ] O fork registra de qual versão do core partiu, e o roteiro de atualização mostra como ver o que mudou desde ela.
- [ ] O fechamento de uma spec no pipeline acrescenta a entrada do changelog, para o registro não depender de memória.
- [ ] O histórico do next-forge sai do changelog principal sem se perder.

### Fora do corte

- Comando próprio que aplica a atualização no fork. O next-forge copia arquivos numa pasta temporária; aqui o merge
  pelo `upstream` resolve, e um comando só vale depois de alguns forks atualizados.
- Publicação em registro de pacotes: os pacotes são `private: true`.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum; o changelog cita quebras de contrato |
| `apps/api` | nenhum |
| `apps/app` | nenhum |
| `apps/web` | nenhum |
| `packages/*` | nenhum |
| Infra/env | tags no Git; regra no `.claude` para o fechamento de spec escrever a entrada |

## Riscos e trade-offs

- Changelog que depende de alguém lembrar envelhece em semanas. Por isso o corte liga a entrada ao fechamento da spec.
- O auto-it do next-forge pode voltar a reescrever o arquivo se alguém rodar o fluxo de release herdado; o `/analyze`
  confere se há configuração dele no repositório.
- Mexer no `.claude` altera o pipeline; a mudança precisa ser pequena e não pode criar gate novo.

## Sinais de pronto

- O changelog da raiz abre com a versão atual do core e lista as entregas de novembro de 2026.
- Uma entrega com passo manual mostra esse passo na seção do fork.
- Um fork de teste segue o roteiro, vê a diferença entre a versão de partida e a atual e faz o merge.

## Decisões da triagem (2026-11-29)

- A numeração do core começa em `1.0.0`, com uma linha dizendo de qual versão do next-forge (5.2.3) o core derivou.
- As entregas já feitas (46 na triagem, 48 depois da PR #84) entram numa única entrada "1.0.0" que resume o estado atual e aponta para o `AUDIT.md`. Não
  se reconstrói o histórico PR a PR.
- O `/spec --close` passa a escrever a entrada do changelog ao fechar uma spec. A mudança no `.claude` é parte desta
  spec e acontece no `/develop`, não antes.

## Perguntas em aberto

Nenhuma.

## Conferência da entrega

Conferida em 2026-11-30 no working tree da branch, no fechamento (`/spec --close`).

| item do corte | situação | evidência |
|---------------|----------|-----------|
| Versão própria, regra de quando sobe cada parte, tag por versão | implementado | `package.json:9-10` (`"private": true`, `"version": "1.0.0"`, sem `bin`/`files`); `CHANGELOG.md:10-27` (regra de major, minor e patch e o corte de versão com `git tag -a vX.Y.Z`) |
| Changelog por versão, com "O que o fork precisa fazer" | implementado | `CHANGELOG.md:29-31` (`## [Não lançado]` e `## [1.0.0] - 2026-11-30`, com as 53 specs entregues); `CHANGELOG.md:125-139` (passos do fork: regras e índices, backfills, variáveis, serviços opcionais) |
| O fork sabe de qual versão partiu e vê o que mudou desde ela | implementado | `docs/FORKING.md:88-129` ("Atualizar a partir do core": `version` da raiz como versão de partida, `git diff`/`git log` entre tags, caso do fork anterior à 1.0.0 por `git merge-base`); `docs/FORKING.md:138` e `:143-145` (o fork não edita o `version` nem o `CHANGELOG.md`) |
| O fechamento de spec acrescenta a entrada do changelog | implementado | `.claude/skills/spec-audit/SKILL.md:212-228` (passo 6 do §4.2: só no core, idempotente pelo `id`, subtítulo por tipo, linhas do fork); `.claude/agents/estrategista-produto.md:109`; `.claude/commands/spec.md:33` |
| O histórico do next-forge sai do changelog sem se perder | implementado | `docs/NEXT-FORGE-CHANGELOG.md:1-8` (cabeçalho e o histórico até a v5.2.3); `CHANGELOG.md:7-8` (aponta para ele); `.autorc` apagado |

- **`/test`:** 15 aprovados, 0 reprovados, 1 não verificado: o render dos links com âncora no GitHub, que fica para a
  página da PR. O fork simulado num clone descartável confirmou o merge sem conflito, a resolução do roteiro para o fork
  anterior à 1.0.0, o passo 6 idempotente e pulado no fork, e o conflito entre fechamentos paralelos resolvido mantendo
  as duas linhas. `pnpm test` passou com 6.074 testes. Detalhe em [`test/report.md`](test/report.md).
- **Deriva:** nenhuma no corte. O `package.json` ainda declara a devDependency `@auto-it/first-time-contributor`
  (`package.json:33`); o plano decidiu mantê-la (decisão P4 do `analyze/plan.md`), e sem o `.autorc` ela não roda.
- **Este fechamento:** o `id` desta spec já está na entrada `1.0.0` do `CHANGELOG.md`, então o passo 6 não acrescentou
  linha em `## [Não lançado]`. A única edição no arquivo foi apontar o link desta spec para o `spec.md` arquivado.
- **Passo manual depois do merge:** criar a tag `v1.0.0` no commit de merge e publicar só a tag
  (`git tag -a v1.0.0 <sha-do-merge> -m "v1.0.0"` e `git push origin v1.0.0`). O ciclo não cria tag nem faz push.
- **Pendência de infra:** nenhuma.
- **Branch:** `guilhermebittelbrunn/claude-cycle-sequential-specs`. O `/review` propôs renomear para
  `chore/core-versioning-fork-updates`, porque o nome atual não passa no padrão do repo.
- **PR:** PR #85 (`feat/cycle-backlog-2026-11-30` → `main`), mergeada em 2026-11-30 às 14:38 UTC como `cd94753`; CI do merge verde nos seis jobs (`gh run 46441304314`).
