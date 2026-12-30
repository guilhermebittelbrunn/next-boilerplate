---
slug: compromised-password-check
title: Recusar senha comum ou vazada
task: -
spec: compromised-password-check
branch: feat/compromised-password-check
epic: -
updated: 2026-12-30 02:42
---

# Pipeline — Recusar senha comum ou vazada

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 07:42 | analyze/plan.md | Lista local de 3.921 senhas e consulta ao Pwned Passwords antes de gravar senha nas cinco rotas; código `AUTH_PASSWORD_COMPROMISED` mostrado no campo em seis telas; falha do serviço deixa passar |
| develop | done    | 2026-12-29 07:58 | develop/handoff.md | Recusa nas cinco rotas e erro no campo nas seis telas; lint, typecheck e test passam; test:emulator não rodou por porta ocupada |
| review  | done    | 2026-12-29 08:05 | review/review.md | Aprovada sem bloqueante; três correções pequenas (dois testes e uma tabela de docs), três lacunas de teste e 12 itens para o `/test` |
| test    | done    | 2026-12-30 02:37 | test/report.md  | Sem defeito; 3 testes novos; primeira senha no navegador, e2e e build não verificados |
| observe | done    | 2026-12-30 02:42 | observacao.md | Recusa de senha comum e vazada no cadastro, redefinição, troca e criação pelo admin; pendência: confirmar termos do Have I Been Pwned |

## Notas

- A spec foi aprovada no board em 2026-12-24 e passou de `proposed` para `in-progress` nesta etapa.
- A branch recebeu o merge de `origin/main` (`8b8b0616`) antes da análise.
- 12 decisões tomadas sem perguntar, na seção 11 do plano, com a regra usada e a alternativa descartada. Três são de produto: D5, D6 e D10.
- Não confirmado: termos de privacidade do Have I Been Pwned, latência a partir da Vercel e o lint do Biome sobre a lista.
