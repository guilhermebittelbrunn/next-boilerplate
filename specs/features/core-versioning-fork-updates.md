---
id: core-versioning-fork-updates
title: Versão do core, changelog próprio e roteiro de atualização dos forks
status: approved
value: alto
effort: M
audience: dx
area: [docs, package.json, CHANGELOG.md, .claude]
mode: ambos
depends_on: []
contends_on: [CHANGELOG.md, docs/FORKING.md, package.json]
feature: -
updated: 2026-11-29
---

# Versão do core, changelog próprio e roteiro de atualização dos forks

> **Resumo**
> - **O quê:** o core passa a ter versão própria, um changelog que registra cada entrega e um roteiro para o fork
>   trazer as mudanças do core sem adivinhar o que mudou.
> - **Por quê:** o repositório existe para gerar vários forks, e hoje o fork não tem como saber de qual versão partiu
>   nem o que chegou depois.
> - **Status:** `approved` · valor alto · esforço M · dx
> - **Próximo passo:** `/analyze core-versioning-fork-updates`

## Problema

O `CHANGELOG.md` da raiz é o do next-forge: a última entrada é a v5.2.3, de 2025-11-25, escrita pela Vercel, e nenhuma
das 46 entregas do core aparece nele. O `package.json` diz `5.2.3`, o repositório não tem tag, e o único roteiro de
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

- Nota: [`reference/research/fork-upgrades-and-data-operations.md`](../reference/research/fork-upgrades-and-data-operations.md)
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
- As 46 entregas já feitas entram numa única entrada "1.0.0" que resume o estado atual e aponta para o `AUDIT.md`. Não
  se reconstrói o histórico PR a PR.
- O `/spec --close` passa a escrever a entrada do changelog ao fechar uma spec. A mudança no `.claude` é parte desta
  spec e acontece no `/develop`, não antes.

## Perguntas em aberto

Nenhuma.
