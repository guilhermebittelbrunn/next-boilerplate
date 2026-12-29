---
slug: signup-attribution
title: De onde vieram os cadastros
task: -
spec: signup-attribution
branch: feat/signup-attribution
epic: -
updated: 2026-12-29 08:38
---

# Pipeline: de onde vieram os cadastros

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 02:06 | analyze/plan.md | Origem (`signupOrigin`: UTM ou só o domínio) gravada no perfil e na lista de espera, levada pela URL e lida uma vez por documento, sem nada no navegador; login social da landing passa a registrar a conta nova na API; contagem por origem em 7, 30 ou 90 dias na home do admin, sem índice nem env nova |
| develop | done    | 2026-12-29 04:04 | develop/handoff.md | Origem gravada no cadastro, no login social e na lista de espera, rota e seção de contagem no admin, textos nos 3 idiomas; typecheck, lint e testes verdes, nada visto em navegador e skills de design não rodadas |
| review  | done    | 2026-12-29 04:24 | review/review.md | Nada bloqueante; corrigidos o link de preços que perdia a origem com barra no fim da URL do painel, o formulário que sumia durante o login com Google e a contagem de rotas em `SECURITY.md`; aberta a corrida que pode duplicar perfil quando a API passa de 3 s |
| test    | blocked | 2026-12-29 08:38 | test/report.md  | O redirect `/` → `/pt-br` da landing sai com `Referrer-Policy: no-referrer` e apaga o domínio de origem de quem chega pelo endereço sem idioma; UTM, lista de espera, admin, exportação e exclusão medidos e corretos; corrida de perfil duplicado reproduzida, anterior à feature |
| observe | pending | -                | -               | - (opcional)     |

## Notas
- Rodada autônoma: 14 decisões tomadas sem perguntar estão em "Decisões tomadas sem você", no plano.
