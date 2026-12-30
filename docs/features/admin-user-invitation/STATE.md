---
slug: admin-user-invitation
title: Admin convida o usuário em vez de criar a senha dele
task: -
spec: admin-user-invitation
branch: feat/admin-user-invitation
epic: -
updated: 2026-12-30 01:17
---

# Pipeline: admin convida o usuário em vez de criar a senha dele

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-25 17:03 | analyze/plan.md | Convite em coleção própria `userInvitation`, conta criada só no aceite; token e envio extraídos do convite de organização; `GET /users/invitations` diz se há e-mail; página pública `/invite/account` com um código único de recusa; medição desligada em URL com token |
| develop | done    | 2026-12-25 17:27 | develop/handoff.md | Slice completo (SDK, API, painel, página pública, i18n); gates verdes; faltam teste de emulador, teste da lista e a passada das skills de design |
| review  | done    | 2026-12-25 17:43 | review/review.md | Sem bloqueante; 10 correções aplicadas (seletor de idioma perdia o token, senha longa virava convite inválido, tela presa após sessão recusada); falta o teste de emulador das transações |
| test    | blocked | 2026-12-30 01:17 | test/report.md  | Transações provadas no emulador (10 testes novos) e fluxo conferido pela API e na tela de aceite, sem defeito; falta percorrer o painel do admin no navegador (prazo da execução) |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Rodada dentro de um ciclo do board: as 23 decisões da §11 do plano já vêm aplicadas, e 16 delas são de produto ou visíveis.
- Pendências de infraestrutura na §10.8 do plano: publicar o TTL de `userInvitation`; e-mail e `NEXT_PUBLIC_APP_URL` na `api`; `ARCJET_KEY`.
