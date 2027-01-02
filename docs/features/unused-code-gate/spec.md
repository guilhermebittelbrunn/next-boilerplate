---
id: unused-code-gate
title: Código e dependências sem uso reprovados no CI
status: done
value: médio
effort: M
audience: dx
area: [package.json, .github/workflows, apps/api, apps/app, apps/web, packages]
mode: ambos
depends_on: []
contends_on: [package.json, turbo.json, .github/workflows/ci.yml]
feature: unused-code-gate
updated: 2026-12-31
---

# Código e dependências sem uso reprovados no CI

> **Resumo**
> - **O quê:** um comando aponta código e dependências sem uso, ou usados sem declarar, e o CI reprova dependência nova
>   nessa situação.
> - **Por quê:** o core é copiado para cada fork, e o que sobra aqui é instalado, auditado e atualizado em todos eles.
> - **Status:** `done` · valor médio · esforço M · dx
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

Cada feature entregue deixa um pouco de sobra: uma função que perdeu o último chamador, um pacote instalado que ninguém
importa. Quem encontra é a auditoria do backlog, lendo código à mão, e as mesmas linhas voltam rodada após rodada. O
inverso também acontece: um app usa um pacote que não declarou e só funciona porque outro o instalou. Aí o cache do turbo
pode reaproveitar um resultado antigo depois de uma mudança naquele pacote.

## O que já existe no repo

- `biome.jsonc`: reprova import e variável sem uso dentro de um arquivo. Não enxerga export sem consumidor, arquivo órfão
  nem dependência.
- `specs/reference/AUDIT.md:2412`: a seção "Dependências, exports e código morto", mantida à mão.
- `.npmrc`: `public-hoist-pattern[]=*` leva toda dependência para a raiz. É por isso que um import sem declaração
  funciona e ninguém percebe.
- `.github/workflows/ci.yml:53`: a linha única de gates, onde o novo entra.
- Conferido em 2026-12-24:
  - `apps/app/package.json:28` e `:36`: `import-in-the-middle` e `require-in-the-middle` sem nenhum import.
  - `apps/api/package.json` não declara `@repo/internationalization`, importado em 27 arquivos fora dos testes.
  - `apps/web/package.json` não declara `@repo/seo`, importado em 3 arquivos.
  - `packages/auth/package.json` não declara `@repo/design-system`, importado em `packages/auth/provider.tsx:12`.
  - `packages/security/index.ts:53` (`isRateLimitEnforced`): sem chamador fora dos testes.
  - `apps/api/app/(guards)/plan.ts:30` (`requirePlanApi`): também sem chamador fora dos testes, mas de propósito. O
    `README.md:150` diz que ele existe para o fork.
- **Lacuna:** nada automático vê o repositório inteiro.

**Medição de partida.** O Knip 5, sem configuração, apontou 87 arquivos, 135 exports, 183 tipos, 18 dependências e 8 de
desenvolvimento sem uso, e 52 usos não declarados. O número é bruto e inclui falsos positivos: 75 dos 87 arquivos são
scripts de skills de terceiros em `.claude/skills`. A lista de dependências também tem os seus, como o `tailwindcss` da
`apps/web` e o `react` da `apps/email`, que precisam de conferência antes de sair. A execução levou 29 s numa máquina de
desenvolvimento, contando o download da ferramenta.

## Evidência de mercado

- O Knip encontra arquivos, exports e dependências sem uso e entende monorepos. O site cita mais de 21 mil projetos
  públicos que o usam.
- A versão atual no npm é a 6.58.0, que pede Node `^20.19.0 || >=22.12.0`. O `.nvmrc` do repositório está em `22.12.0`,
  o mínimo aceito. A medição acima usou a versão 5, então os números podem mudar com a 6.
- Prevalência entre starters de SaaS: não medida nesta rodada.
- Fontes: <https://knip.dev/explanations/why-use-knip> e <https://knip.dev/>, lidas em 2026-12-24 na descoberta que
  originou esta spec e não relidas na redação; registro do npm (`npm view knip`), consultado em 2026-12-24.

## Proposta — corte de MVP

- [ ] Um comando na raiz lista o que está sem uso e o que é usado sem declarar, com o caminho de cada item.
- [ ] A configuração conhece o repositório: componentes shadcn, scripts, skills vendorizadas, templates de e-mail e pontos
      de entrada do Next não aparecem como sobra.
- [ ] Dependências sem uso saem, e as usadas sem declarar passam a ser declaradas.
- [ ] O CI reprova dependência sem uso ou não declarada, com mensagem que diz o que fazer. A verificação entra na linha
      única de gates, para o terminal e o CI darem o mesmo resultado.
- [ ] Arquivos e exports sem uso aparecem como aviso, sem reprovar.

### Fora do corte

- Apagar todos os exports e arquivos apontados: cada um pede leitura, e alguns são superfície oferecida aos forks, como
  o `requirePlanApi`.
- Reprovar por export sem uso: só depois de zerar a lista.
- Chaves de tradução sem uso, que pedem outra ferramenta.
- Correção automática no CI.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum de comportamento |
| `apps/api` · `apps/app` · `apps/web` | só `package.json`: declarar o que falta, tirar o que sobra |
| `packages/*` | idem |
| Infra/env | uma dependência de desenvolvimento e um passo no CI, sem serviço externo |

## Riscos e trade-offs

- Falso positivo irrita e leva a ignorar o gate. Por isso ele começa só por dependências, uma lista curta o bastante para
  conferir item a item.
- Dependência carregada por nome, sem import visível, pode ser dada como sem uso. Cada remoção precisa passar por build,
  testes e E2E.
- O fork que apaga o `entity` de exemplo verá sobras novas. É o comportamento desejado, e o roteiro do fork
  (`docs/FORKING.md`) deve citar.
- Mais um passo no CI: o tempo precisa ser medido no `/develop`. O job `verify` tem teto de 15 minutos.

## Sinais de pronto

- Acrescentar um pacote sem usá-lo reprova a PR com o nome do pacote.
- Importar um pacote do monorepo sem declará-lo também reprova.
- Um export sem uso aparece no aviso e não reprova.
- Numa `main` limpa o comando passa, e build, testes e E2E seguem verdes depois das remoções.

## Perguntas em aberto

Nenhuma.

## Entrega

Conferido no código da branch `feat/unused-code-gate` em 2026-12-31. PR: pendente de merge.

| item do corte | evidência |
|---------------|-----------|
| Comando na raiz que lista sobras e usos sem declaração | `package.json:24` (`pnpm unused`), `scripts/unused/cli.mjs`, Knip fixado em `package.json:55` |
| Configuração que conhece o repositório | `knip.jsonc` |
| Dependências sem uso removidas e usadas declaradas | `apps/api/package.json:25`, `apps/web/package.json:22`, demais `package.json` de apps e pacotes; `pnpm unused` sai com exit 0 |
| CI reprova, com mensagem, na linha única de gates | `turbo.json:8` e `turbo.json:12`, `.github/workflows/ci.yml:53`, texto de correção em `scripts/unused/cli.mjs` |
| Arquivos e exports sem uso só avisam | `knip.jsonc`, bloco `rules` |

**`/test`:** 12 critérios aprovados, nenhum reprovado, 1 não verificado (tempo do gate no job `verify`, que só a PR
mede). Detalhe em [`test/report.md`](test/report.md).

**Deriva:** o ciclo entre `auth` e `design-system` foi desfeito passando os alertas para o provider de
autenticação, mudança que o corte não previa e que a declaração das dependências exigiu.

**Limites:** import de pacote não declarado em arquivo que ninguém importa só aparece como arquivo sem uso. Os
demais limites estão em [`docs/SETUP.md`](../../SETUP.md), seção "CI".

**Pendências de infra:** nenhuma.
