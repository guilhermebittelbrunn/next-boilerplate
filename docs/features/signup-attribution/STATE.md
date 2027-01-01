---
slug: signup-attribution
title: De onde vieram os cadastros
task: -
spec: signup-attribution
branch: feat/signup-attribution
epic: -
updated: 2026-12-29 07:29
---

# Pipeline: de onde vieram os cadastros

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 02:06 | analyze/plan.md | Origem (`signupOrigin`: UTM ou só o domínio) gravada no perfil e na lista de espera, levada pela URL e lida uma vez por documento, sem nada no navegador; login social da landing passa a registrar a conta nova na API; contagem por origem em 7, 30 ou 90 dias na home do admin, sem índice nem env nova |
| develop | done    | 2026-12-29 05:47 | develop/handoff.md | Redirects da landing e do painel saem sem `Referrer-Policy`, então o domínio de origem sobrevive; web, app e security verdes, falta reproduzir em navegador |
| review  | done    | 2026-12-29 05:56 | review/review.md | Segunda passada: nada bloqueante; a remoção do `Referrer-Policy` nos redirects resolve o defeito do QA pela leitura e não expõe código de senha ou convite; `SECURITY.md` passou a registrar a exceção; perfil duplicado segue aberto, anterior à feature |
| test    | done    | 2026-12-29 10:19 | test/report.md  | Domínio de origem gravado ao chegar pelo endereço sem idioma, na landing e no painel, também em `single`; Google na landing e home do admin medidos; `api` e `web` inteiras verdes, `app` com 2 falhas de carga que passaram sozinhas; perfil duplicado segue aberto, anterior à feature |
| observe | done    | 2026-12-29 07:29 | observacao.md   | Cadastro e lista de espera guardam a campanha do link ou o site de origem, com contagem por período na home do admin; criação de perfil duplicada segue aberta, para spec própria |

## Notas
- Rodada autônoma: 14 decisões tomadas sem perguntar estão em "Decisões tomadas sem você", no plano.
