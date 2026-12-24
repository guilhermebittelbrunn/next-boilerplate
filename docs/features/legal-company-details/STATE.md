---
slug: legal-company-details
title: Dados da empresa nas páginas legais
task: -
spec: legal-company-details
branch: feat/legal-company-details
epic: -
updated: 2026-12-24 16:15
---

# Pipeline — Dados da empresa nas páginas legais

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-24 15:46 | analyze/plan.md | `getLegalDetails()` em `packages/next-config/legal-details.ts` lê oito variáveis opcionais; política e termos ganham "Quem somos" e a data; "Encarregado" só na política; guias apontam para a configuração |
| develop | done    | 2026-12-24 15:53 | develop/handoff.md | `getLegalDetails()`, blocos nas páginas legais, rótulos em 3 idiomas e guias; typecheck, lint e testes verdes; layout só medido em pt-br |
| review  | done    | 2026-12-24 15:59 | review/review.md | nenhum bloqueante; contato do encarregado com cara de URL não vira mais `mailto:` quebrado; typecheck, lint e paridade verdes |
| test    | done    | 2026-12-24 16:13 | test/report.md  | 17 critérios aprovados no build de produção; sem defeito; 9 testes novos; suítes verdes |
| observe | done    | 2026-12-24 16:15 | observacao.md   | Dados da empresa e data nas páginas legais, com aviso de deploy na Vercel para o responsável pelo fork |

## Notas

- Plano feito em rodada autônoma, dentro de um ciclo. As 13 decisões tomadas sem perguntar estão no fim do
  `analyze/plan.md`, com a alternativa descartada e a regra. Seis são de produto.
- A Resolução CD/ANPD 18/2024 não foi conferida em fonte oficial: o acesso à web foi negado na sessão. Uma nota
  de 2026-08-21 do próprio repositório cobre o local de destaque e o canal para dispensados. A exigência de nome
  completo segue sem confirmação, e nenhuma decisão do plano depende dela.
- Pendência do fork, sem bloquear a entrega: preencher as variáveis no projeto da landing e fazer deploy.
