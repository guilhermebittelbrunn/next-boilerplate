---
slug: firebase-rules-deploy-ci
title: Regras e índices do Firebase publicados pelo CI, opt-in
task: -
spec: firebase-rules-deploy-ci
branch: feat/firebase-rules-deploy-ci
epic: -
updated: 2027-01-01 14:40
---

# Pipeline: regras e índices do Firebase publicados pelo CI, opt-in

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:04 | analyze/plan.md | Job `firebase-deploy` no `ci.yml`, só na `main` e depois dos quatro checks obrigatórios; federação com conta de serviço e quatro papéis; sem configuração, pula com aviso; CLI 15.30.1 exercitada contra um servidor local |
| develop | done    | 2027-01-01 14:10 | develop/handoff.md | Job `firebase-deploy`, teste do gate (8 de 8) e cinco documentos; `pnpm check` e testes afetados verdes; nada publicado em projeto real |
| review  | done    | 2027-01-01 14:14 | review/review.md | Sem bloqueante; o job com credencial deixou de usar o cache do pnpm, e a documentação pede a proteção da `main`; `pnpm check` e typecheck do `e2e` verdes |
| test    | done    | 2027-01-01 14:30 | test/report.md  | Nada reprovado; 8 testes novos (16 no arquivo), deploy simulado contra servidor local; token, papéis e comportamento do GitHub não verificados |
| observe | done    | 2027-01-01 14:40 | observacao.md   | Observação de 3 parágrafos para o card: publicação automática após o merge na branch principal, sem apagar índice; pendências de identidade no Google Cloud e variáveis no GitHub |

## Notas

- Pré-requisito de infra: nenhum para mergear. Ligar o job exige identidade no Google Cloud e variáveis no GitHub.
- Só um projeto real prova que os quatro papéis bastam e que a troca de token funciona; a lista está na seção 12 do plano.
- Duas decisões de produto seguem a recomendação: a retenção (TTL) sai junto com os índices, e o Storage entra por padrão.
