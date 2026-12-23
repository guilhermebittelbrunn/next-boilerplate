---
slug: admin-announcements
title: Avisos do admin para todos no painel
task: -
spec: admin-announcements
branch: feat/admin-announcements
epic: -
updated: 2026-12-23 17:25
---

# Pipeline: avisos do admin para todos no painel

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-23 15:42 | analyze/plan.md | coleção `announcement` com fim obrigatório e situação calculada; 5 operações de admin e `GET /announcements/active` com cache de 30 s; faixa vinda do servidor no layout comum (`split` e `single`), fechada por cookie; 3 ações novas na trilha; sem env, índice ou regra nova |
| develop | done    | 2026-12-23 16:08 | develop/handoff.md | contrato, API, telas do admin, faixa no painel comum, i18n e documentos; `turbo lint typecheck test` 30/30; nada renderizado |
| review  | done    | 2026-12-23 16:38 | review/review.md | nada bloqueante; 5 correções pequenas (mapper, foco do link, 3 documentos); typecheck, lint e paridade passam; 13 itens a medir no `/test` |
| test    | blocked | 2026-12-23 17:25 | test/report.md  | 17 critérios ✅, 2 ❌, 1 🔒; testes passam; aviso fechado reaparece ao voltar no navegador depois de trocar de idioma (D1) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- A spec foi aprovada no board e está `in-progress`, com `feature: admin-announcements`.
- Rodada sem ninguém para responder. As 17 decisões e a regra usada em cada uma estão na seção 11 do plano. Não sobrou
  pergunta em aberto.
- A análise só leu código: nenhum teste, typecheck ou lint rodou.
- Pré-requisitos manuais de infra: nenhum.
- `feat/runtime-feature-flags` e `feat/background-job-queue`, ainda fora da `main`, também mudam `AuditAction`,
  `audit-level.ts`, `auditLevel.test.ts`, o menu do admin e o client do SDK. Se uma delas entrar antes, some as ações das
  duas em `SENSITIVE_ACTION_COUNT`: o 26 do plano parte dos 23 de hoje.
- O `/test` rodou sem ninguém para responder. D1 volta ao `/develop`. O laço de redirecionamento com a API inteira fora do
  ar parece anterior à feature e pede card próprio.
