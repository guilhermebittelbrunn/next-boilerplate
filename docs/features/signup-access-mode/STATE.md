---
slug: signup-access-mode
title: Decidir quem pode criar conta
task: -
spec: signup-access-mode
branch: feat/signup-access-mode
epic: -
updated: 2027-01-02 02:00
---

# Pipeline: decidir quem pode criar conta

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2027-01-01 23:14 | analyze/plan.md | Variável `SIGNUP_ACCESS_MODE` na API (aberto, convite, fechado); uma regra usada pelo cadastro e pela criação automática de perfil; recusa social apaga só a conta recém-criada; `/sign-up` da app e da web lê o modo no servidor |
| develop | done    | 2027-01-02 00:40 | develop/handoff.md | Retrabalho: a web espera a resposta da recusa (15 s, sem resposta desfaz o login) e quem grava `session` confere se a conta ainda existe; gates verdes, nada renderizado |
| review  | done    | 2027-01-02 00:50 | review/review.md | Segunda passada: D1 e D2 corrigidos na leitura, sem bloqueante; o provider apaga de novo o cookie gravado depois da recusa; falha que não é recusa ainda libera o login na web (medir no `/test`) |
| test    | done    | 2027-01-02 01:57 | test/report.md  | D1 e D2 não se reproduzem; 13 critérios aprovados e 3 sem verificação (Resend e Stripe); na app o cookie da conta apagada fica após recusa lenta, sem dar acesso |
| observe | done    | 2027-01-02 02:00 | observacao.md   | Cadastro ganha três modos (aberto, convite, fechado) decididos pela variável do produto; falta configurar `SIGNUP_ACCESS_MODE` e, no modo com convite, e-mail, link e chave de limite na Vercel |

## Notas

- Rodada dentro de um ciclo do board: as 19 decisões da §13 do plano já vêm aplicadas, e 10 delas são de produto ou visíveis.
- Pendências de infraestrutura na §12 do plano.
