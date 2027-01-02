---
slug: organization-admin-role
title: Papel de administrador dentro da organização
task: -
spec: organization-admin-role
branch: feat/organization-admin-role
epic: -
updated: 2026-12-30 02:06
---

# Pipeline: papel de administrador dentro da organização

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-29 00:47 | analyze/plan.md | Papel `admin` no vínculo, trocado pelo dono em `PUT /organization/members/:id/role`; guard com `role: "admin"` para convites e remoção; remoção relê os dois papéis na transação; duas ações na trilha e dois avisos no sino; tela da equipe decide pelo papel |
| develop | done    | 2026-12-29 01:29 | develop/handoff.md | Papel `admin` no SDK, na API e na tela da equipe, com os textos nos três idiomas; testes dos workspaces tocados e de emulador rodados; nada visto no browser |
| review  | done    | 2026-12-29 01:52 | review/review.md | Sem bloqueio; corrigidos o ROPA dos avisos e textos que citavam só o dono; gates estáticos verdes; nove itens para medir no `/test` |
| test    | done    | 2026-12-30 01:52 | test/report.md  | Fluxos principais confirmados no app; testes de api, app e sdk, typecheck e lint passaram (7 falhas do app sob carga passaram isoladas); turbo inteiro e emulador completo ficam para o CI; 3 critérios sem verificação de ponta a ponta |
| observe | done    | 2026-12-30 02:06 | observacao.md   | Dono promove administradores que convidam, reenviam e cancelam convites e removem membros comuns; sem remover dono ou outro administrador nem trocar papéis; aviso de CTO para publicar a API antes do painel |

## Notas

- Execução em modo board. A spec foi aprovada no board em 2026-12-24; esta etapa gravou `in-progress` no arquivo dela.
- Nenhuma pergunta de produto em aberto. As 11 decisões técnicas estão no fim do plano.
- Nada foi executado nesta etapa. O plano lista o que ficou sem conferir na §12.
- A `origin/main` foi mergeada na branch antes do plano: a branch estava 26 commits atrás, e as linhas citadas são as de
  depois do merge.
