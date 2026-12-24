---
slug: fork-setup-command
title: Preparar o fork com um comando
task: -
spec: fork-setup-command
branch: feat/fork-setup-command
epic: -
updated: 2026-12-24 14:12
---

# Pipeline: Preparar o fork com um comando

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 13:26 | analyze/plan.md | `pnpm fork:setup` em `scripts/fork-setup/`, só com Node nativo: lista, confirma e aplica nome, `.firebaserc`, README e três `.env`; recusa quando o `origin` é o core; specs herdadas reconhecidas pelo histórico do remoto do core; resíduos (`tsup`, `@clack/prompts`, `commander`, `engines`) saem do core; testes de `scripts/` entram no gate |
| develop | done    | 2026-12-24 13:40 | develop/handoff.md | comando e 25 testes em `scripts/fork-setup/`, resíduos fora da raiz, docs atualizados; gate do CI com 32 de 32 tasks usando JDK 21; abrir o painel nos dois arranjos fica para o `/test` |
| review  | done    | 2026-12-24 13:45 | review/review.md | nenhum bloqueante; a recusa no core deixou de falhar aberta quando o `git` não lê os remotos; 94 testes de `scripts/` passando; sete itens para o `/test` medir |
| test    | done    | 2026-12-24 14:12 | test/report.md  | aprovado, sem defeito; 104 testes de `scripts/` (10 novos); painel aberto nos dois arranjos em clone temporário; só a versão do Node na Vercel sem medição |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada no modo board, dentro de um ciclo: a spec foi aprovada no board e as 18 decisões tomadas sem perguntar estão no
  fim do `analyze/plan.md`, com a regra usada e a alternativa descartada.
- O `/test` roda num clone temporário, nunca neste repositório (§8 do plano).
