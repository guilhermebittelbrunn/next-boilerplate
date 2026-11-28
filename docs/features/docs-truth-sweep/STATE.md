---
slug: docs-truth-sweep
title: Varredura de verdade nos documentos (login por link, entitlements, guards, âncoras e links mortos)
task: -
spec: none (tarefa direta)
branch: docs/docs-truth-sweep (proposta; criar a partir da branch atual na aprovação dos commits)
epic: -
updated: 2026-11-28 07:34
---

# Pipeline: varredura de verdade nos documentos

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-11-28 07:17 | analyze/plan.md | Só documentos, 40 edições de texto exato: login por link e `requireOwnAccountApi` no `SECURITY.md` e no `README.md`; `entitlements`, link de acesso e 6 âncoras de repositório no `ROPA.md` e no `SUBPROCESSORS.md`; frase do `requirePlanApi` no `PRE-PRODUCTION.md:661` sem deslocar linhas; ambiente real no `write-tests`; alvo `../spec.md` no passo 8 do `spec-audit`; 21 links mortos de `docs/features/` (20 de arquivo, 1 de âncora) trocando só o alvo. Os 28 do `AUDIT.md` são 20 renderizados mais 8 em bloco de código, que ficam. Verificação por script de links e `git grep`, sem navegador; 6 decisões por padrão |
| develop | done    | 2026-11-28 07:23 | develop/handoff.md | 40 edições aplicadas, só `.md`: links mortos renderizados de `docs/features/` de 20+1 para 0+0 (com blocos de código, 30 para 10, os 8 de propósito e 2 do plano); G4 = 18 com `OwnAccount`; G9 12/12 `OK`. Sete desvios de redação medidos no código, o maior no `ROPA.md:94` (o link de acesso é concluído pelo navegador, não conferido pela API). `pnpm check` limpo, e o Biome não lê Markdown |
| review  | done    | 2026-11-28 07:31 | review/review.md | Afirmações novas relidas contra o código e confirmadas; 3 correções (âncoras do Firebase Authentication no `SUBPROCESSORS.md:32`, `apps/e2e` no `write-tests`, reflow do `README.md`). Links mortos 0/0, G9 12/12, `pnpm check` limpo. Branch atual inválida no regex; proposta `docs/docs-truth-sweep`. Cinco commits propostos, nenhum feito |
| test    | done    | 2026-11-28 07:34 | test/report.md  | Só documentos, nada subiu. Links mortos renderizados 0/0 (com blocos de código 10/0), G1 a G13 conferem (G4 = 18, G9 12 `OK`), âncoras novas do Firebase Auth e da Resend caem no símbolo certo, `SECURITY.md:12` relido contra o código e 21/21 testes de `authEmailLinkSignInRoute` passam. 13 critérios ✅; três observações sem bloqueio (comando de repro da revisão não filtra, folga de uma linha em `packages/email` no `SUBPROCESSORS.md:36`, falso positivo do contador em âncora com emoji) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Tarefa direta, sem spec. Fecha o item 4 da fila autônoma de `specs/reference/AUDIT.md` e as linhas correspondentes da
  seção "Contradições doc × código"; a remedição dessas linhas no `AUDIT.md` fica para o `/spec --sync` depois do merge.
- Pré-requisito de infra: nenhum.
- Sem superfície de runtime: o `/test` roda o contador de links da §8.1 do plano e os `git grep` da §8.2, sem subir app.
