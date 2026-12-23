---
slug: landing-blog-content
title: Blog da landing em MDX, com SEO pronto
task: -
spec: landing-blog-content
branch: feat/landing-blog-content
epic: -
updated: 2026-12-23 07:18
---

# Pipeline — Blog da landing em MDX, com SEO pronto

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 06:23 | analyze/plan.md | Artigo em `apps/web/content/blog/<slug>/<locale>.mdx` com `export const metadata` validado por Zod e achado por `import.meta.glob`; listagem, artigo, imagem social e RSS estáticos por idioma; hreflang só do que existe; artigo sem tradução redireciona no servidor; link "Blog" condicional sem mudar o ponto de quebra; 4 devDependencies na web; sem SDK, API, env ou infra |
| develop | done    | 2026-12-23 06:35 | develop/handoff.md | Blueprint implementado: catálogo, listagem, artigo, imagem, RSS, sitemap, navegação e exemplo em rascunho; web com 542 testes e build verdes; E2E e navegador ficam para o /test |
| review  | done    | 2026-12-23 06:42 | review/review.md | Sem bloqueante; links de artigo para o painel passam por `ZoneLink` e título longo cabe na listagem; 11 itens a medir no /test |
| test    | done    | 2026-12-23 07:18 | test/report.md  | 11 itens do review confirmados; web com 544 testes; sem defeito bloqueante, 4 P3; `test:emulator` e `pnpm e2e` completo ficam para o CI |
| observe | done    | 2026-12-23 07:18 | observacao.md   | Observação de 2 parágrafos para o card: o blog agora publica por arquivo, troca de idioma sem 404, link só onde há artigo |

## Notas

- Análise feita dentro de um ciclo, sem perguntas: 21 decisões registradas na §12 do plano, com regra e alternativas.
- Viabilidade medida num protótipo fora do repositório, já apagado: build, `next start`, `next dev`, larguras do
  cabeçalho, 320 px e axe.
- Instalar as dependências editando o `package.json` e rodando `pnpm install` na raiz. `pnpm --filter web add` separa
  as cópias do `next` e quebra 56 testes (§3.4).
- Nenhum pré-requisito manual de infra.
