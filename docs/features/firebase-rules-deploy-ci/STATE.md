---
slug: firebase-rules-deploy-ci
title: Regras e índices do Firebase publicados pelo CI, opt-in
task: -
spec: firebase-rules-deploy-ci
branch: feat/firebase-rules-deploy-ci
epic: -
updated: 2027-01-01 14:04
---

# Pipeline: regras e índices do Firebase publicados pelo CI, opt-in

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 14:04 | analyze/plan.md | Job `firebase-deploy` no `ci.yml`, só na `main` e depois dos quatro checks obrigatórios; federação com conta de serviço e quatro papéis; sem configuração, pula com aviso; CLI 15.30.1 exercitada contra um servidor local |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Pré-requisito de infra: nenhum para mergear. Ligar o job exige identidade no Google Cloud e variáveis no GitHub.
- Só um projeto real prova que os quatro papéis bastam e que a troca de token funciona; a lista está na seção 12 do plano.
- Duas decisões de produto seguem a recomendação: a retenção (TTL) sai junto com os índices, e o Storage entra por padrão.
