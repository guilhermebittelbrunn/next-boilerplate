---
slug: kickoff-app-layout-decision
title: Kickoff decide e registra o modo de uso do fork antes das specs
task: -
spec: kickoff-app-layout-decision
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 21:40
---

# Pipeline: Kickoff decide e registra o modo de uso do fork antes das specs

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 21:12 | analyze/plan.md | `kickoff.json` v3 com `appLayout` (`value`, `confirmed`, `confirmedAt`), v2 abre como `split` não confirmado; escolha "Como o produto roda" no formulário e cobrança renomeada; `recommendAppLayout` (até 3 módulos e sem organizações, `single`) impressa no bloco novo do `PRODUCT.md`; rótulo "Área do usuário" no `SCREENS.md` e no `DESIGN-PROMPT.md`; servidor mantém a confirmação do disco quando o modo não muda; `/kickoff` pergunta o modo por último no Passo 1 e bloqueia o Passo 4; 10 decisões tomadas sem perguntar |
| develop | done    | 2026-12-17 21:22 | develop/handoff.md | `kickoff.json` v3 com `appLayout`, recomendação e bloco "Como o produto roda" nos documentos, formulário com a escolha do modo e "Cobrança no produto", `/kickoff` e `FORKING.md` §0 atualizados; desvio: o formulário manda o modo que carregou e o servidor mantém a confirmação do disco quando a pessoa não mexeu na escolha; `kickoff:test` 68/68, `pnpm check` limpo |
| review  | done    | 2026-12-17 21:40 | review/review.md | Nada bloqueante; desvio do `x-kickoff-loaded-layout` conferido (POST não forja nem apaga confirmação sem troca de modo; escrita só same-origin em 127.0.0.1); 1 correção no `kickoff.md` (render também no `--specs`); `kickoff:test` 68/68, `pnpm check` limpo; trechos da rodada 3 de `kickoff-market-fields` intactos; plano de 9 commits aguarda aprovação |
| test    | done    | 2026-12-17 21:39 | test/report.md  | Sem defeito; 14/15 critérios ✅ medidos (v2 migra só `version` + `appLayout`, confirmação sobrevive ao anexo de design, duas abas, rascunho, teclado, claro/escuro/390 px), 1 🔒 (execução interativa do `/kickoff`, prosa conferida e render simulado); `kickoff:test` 68/68, `pnpm check` limpo; impeccable 17/20, sem P0/P1 |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Triagem por pedido direto: o usuário pediu esta spec em 2026-12-17 (o fluxo de criação de fork identifica o modo e
  deixa claro para ele validar antes de construir), e ela foi para `in-progress` sem passar por `approved`.
- Branch compartilhada com as três dependências (`app-layout-single-domain`, `single-layout-top-navigation`,
  `landing-session-awareness`) e com a rodada 3 de `kickoff-market-fields`, que ainda aguarda commit e mexe nos mesmos
  arquivos (`documents.mjs`, `public/app.js`, `documents.test.mjs`). O plano parte desse working tree.
- Plano feito em rodada autônoma do `/cycle`. As perguntas em aberto trazem a opção adotada e a descartada, no fim do
  `analyze/plan.md`.
- O `contends_on` da spec ganhou `.claude/commands/kickoff.md` e `docs/FORKING.md`, que o corte altera (ressalva da
  auditoria de 2026-12-17).
- Nenhum pré-requisito de infra e nenhuma dependência nova.
