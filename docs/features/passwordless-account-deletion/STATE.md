---
slug: passwordless-account-deletion
title: Excluir a conta sem precisar criar uma senha
task: -
spec: passwordless-account-deletion
branch: feat/passwordless-account-deletion
epic: -
updated: 2027-01-02 02:14
---

# Pipeline: Excluir a conta sem precisar criar uma senha

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-02 02:14 | analyze/plan.md | `POST /account/deletion` aceita senha ou prova social; a prova sai de uma instância isolada do Firebase Auth, para a conta com segundo fator não perder a sessão; um botão por provedor no diálogo; nenhum código de erro, env, índice ou dependência nova; esforço M |
| develop | pending | -                | -               | -                |
| review  | pending | -                | -               | -                |
| test    | pending | -                | -               | -                |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Plano feito dentro de um ciclo do board, sem ninguém no teclado. As 14 decisões (D1 a D14) estão na seção 13 do
  `analyze/plan.md`.
- O plano cita linhas de `origin/main` em `3ad3f355`. A branch está 676 commits atrás: o `/develop` faz o merge da `main`
  antes de implementar.
- Primeiro passo do `/develop` depois do merge: medir no emulador o pop-up com a segunda instância de Auth. O plano B está na
  seção 6.2 do plano.
