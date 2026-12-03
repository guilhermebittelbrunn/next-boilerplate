---
slug: ui-ux-design-review
title: Revisão de UI/UX e performance do front-end do core
task: -
spec: ui-ux-design-review
branch: fix/ui-ux-design-review
epic: -
updated: 2026-12-03 14:59
---

# Pipeline — Revisão de UI/UX e performance do front-end do core

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-02 21:36 | analyze/plan.md | 155 achados de quatro frentes e três skills consolidados em 128 (19 graves, 40 médios, 69 baixos). Corte B escolhido: 18 lotes, cerca de 150 arquivos, 14 a 16 dias. Lote 0 tira o `"use server"` do dicionário; lotes 1 a 16 corrigem graves e médios de design system, painel e landing (anel de foco a 70 %, bundle do painel sem o barrel, cascata, estados de erro, termos no cadastro, robôs de IA liberados); lote 17, por último, deixa a landing estática e sem Firebase para o visitante, com consentimento lido no navegador. Baixos viram T8 a T19; dicionário por idioma vira spec sugerida. Sem perguntas pendentes. |
| develop | done | 2026-12-03 09:20 | develop/handoff.md | Lotes 0 a 17 implementados em três blocos; no último, a landing saiu estática nos três idiomas (home, legais, contato e cadastro), o Firebase ficou só em entrada e cadastro, o consentimento passou a ser lido no navegador e a home caiu de 387 para 336 KB gzip. |
| review  | done | 2026-12-03 14:24 | review/review.md | Segunda rodada, com os defeitos do `/test`: o login da landing com `?redirect=` passa a carregar o destino saneado na origem do painel, o fechar do sheet mobile da sidebar ficou visível e alcançável por Tab, e o `--input` foi a 3,36:1 (claro) e 3,29:1 (escuro) contra o cartão. O usuário mandou corrigir o hover do `Select` vazio no escuro (de 4,22:1 para 5,41:1 com `bg-input/30`), manteve o contorno `outline` para o `/test` julgar e aprovou o plano de 11 commits em cima dos 34 da primeira rodada. |
| test    | done | 2026-12-03 14:59 | test/report.md | Parte 3, reteste da segunda rodada no navegador (emulador): login da landing com e sem `redirect` termina no painel e nunca fora dele, o fechar do sheet mobile passa nos três idiomas e dois temas (critério antes ❌), borda dos campos a 3,37/3,29:1 contra o cartão e hover do `Select` no escuro a 5,45:1. Suítes verdes (três tarefas repetidas em série por timeout de carga) e E2E 44 de 44. Contorno do `outline` e do `Toggle` aceito; miolo do `ButtonGroup` desigual fica como sugestão P3. |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- A branch atual, `guilhermebittelbrunn/claude-add-hallmark-skills`, não segue o padrão `<project>/<type>/<title>`
  e carrega mudanças de tooling sem relação com esta feature. O nome da branch fica para o `/review`.
- 2026-12-02: o usuário respondeu às quatro perguntas em aberto da primeira passada. As decisões, com a alternativa descartada, estão na seção 10 do plano. Duas mudaram a recomendação: a sidebar mantém a animação de recolher (regra 10a da `hallmark` e itens de movimento do `docs/DESIGN.md` dispensados nela) e o spinner gira mais devagar em vez de parar.
- 2026-12-02: escopo ampliado. A spec passou a cobrir UI/UX e performance do front-end inteiro. O `/analyze` rodou de novo em quatro frentes (painel, landing, design system, performance), cujos relatórios ficam em `analyze/sweep-*.md`, e o plano foi reescrito com a tabela consolidada, os lotes, a seção de segurança e a medição do `/test`. O script de medição do JavaScript por rota foi copiado para `analyze/firstload.mjs`, para o `/test` repetir a medição antes e depois.
- 2026-12-02: o usuário respondeu às nove perguntas da consolidação (decisões 5 a 13 da seção 10). Duas foram contra a recomendação: a landing estática entra nesta feature como lote 17, por último na ordem por risco, e a correção do `"use server"` entra como lote 0, primeiro commit, em vez de PR próprio. Consequência registrada da decisão 12: o cabeçalho da landing deixa de mostrar "Painel" e "Sair" para quem tem sessão, e o contato deixa de preencher o e-mail da conta.
- 2026-12-02: o usuário aceitou que a landing deixe de mostrar "Painel" e "Sair" para quem tem sessão e de preencher o e-mail do contato, consequência da landing estática (lote 17). Sem cookie novo.
- 2026-12-02: bloco 1 de 3 do `/develop` (lotes 0 a 6) concluído. Desvios estão no `develop/handoff.md`. O usuário respondeu às duas decisões em aberto: o `AuthContext` foi separado em estado e ações (oito chamadores migrados para `useAuthActions()`) e a variante destrutiva saiu da regra global do anel, com `ring-destructive/70` no botão e no badge.
- 2026-12-02: bloco 2 de 3 do `/develop` (lotes 7 a 13, painel) concluído. A primeira carga das telas do painel caiu de 649 a 671 KB gzip para 425 a 500 KB; números, desvios e duas decisões em aberto (barrel do `hookform`, travessão da lista de usuários) estão no `develop/handoff.md`.
- 2026-12-03: o usuário respondeu às duas decisões do bloco 2. O barrel do `hookform` também saiu dos imports dos apps (regra estendida no `biome.jsonc`) e o travessão da lista de usuários virou texto para leitor de tela. Com isso, 8 das 13 telas do painel ficaram abaixo de 450 KB gzip. Bloco 2 de 3 concluído; `develop` segue em andamento até o bloco 3.
- 2026-12-03: bloco 3 de 3 do `/develop` (lotes 14 a 17, landing) concluído. Duas decisões ficam para o `/review`: antecipar o commit de i18n para antes dos commits dos apps e agrupar por arquivo os trechos da web que vários lotes tocam. Plano de commits no fim do `develop/handoff.md`.
- 2026-12-03: `/review` renomeou a branch para `fix/ui-ux-design-review` (não tinha commit nem remoto) e deixou o plano de commits em `review/review.md`, aguardando aprovação.
- 2026-12-03: parte 1 de 2 do `/test` (suítes, E2E, builds e critérios). O `test:emulator` e o `pnpm e2e` rodaram com o JDK 21 exportado à mão, porque o padrão da máquina é o 17. Os critérios estão em `test/criterios-aceite.md`. O `test/report.md` não foi gravado pelo subagent (a ferramenta bloqueou a escrita); o conteúdo da seção "Parte 1" foi devolvido ao orquestrador para gravar. A parte 2 (navegador, `impeccable`, Lighthouse) segue pendente.
- 2026-12-03: parte 2 de 2 do `/test` (navegador, `impeccable`, `sloplint`, Lighthouse), contra o emulador e com a nota "antes" medida numa worktree temporária de `main`, já removida. Detalhes, defeitos e sugestões na seção "Parte 2" do `test/report.md`; status final de cada critério em `test/criterios-aceite.md`.
- 2026-12-03: o `/test` ficou `blocked` por dois defeitos (P2 redirect relativo da landing, P3 "Fechar" escondido no sheet mobile) e pela borda `--input` medida a 1,44:1. O usuário decidiu: prefixar o redirect com a origem do painel, expor o botão "Fechar" com guarda e escurecer o `--input` até 3:1 nesta feature. Os três voltam ao `/review`; depois o `/test` mede de novo só esses itens.
- 2026-12-03: segunda rodada do `/review`, sobre os três itens decididos depois do `/test`. Correções, contraste calculado do `--input`, lista "Verificar no `/test`" e o plano de 11 commits estão na seção "Segunda rodada" do `review/review.md`. O `review` volta a `in-progress` até os commits serem aprovados; o `test` continua `blocked` até a nova medição.
- 2026-12-03: parte 3 do `/test`, só os itens da segunda rodada. Os quatro critérios novos e o do sheet passaram no navegador; nenhum defeito. O `test` fecha como `done`. Valores, veredito do contorno e teardown na seção "Parte 3" do `test/report.md`.
