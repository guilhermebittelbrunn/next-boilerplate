---
slug: firestore-index-coverage
title: Índice que falta no Firestore quebra o teste, não a produção
task: -
spec: firestore-index-coverage
branch: feat/firestore-index-coverage
epic: -
updated: 2026-12-30 23:09
---

# Pipeline — Índice que falta no Firestore quebra o teste, não a produção

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-28 22:56 | analyze/plan.md | Teste sem Java usa o cliente real do Firestore sem rede, chama todos os métodos dos repositórios e compara cada consulta com `firestore.indexes.json`; protótipo mediu 82 de 82 pontos e 15 de 15 índices; duas exceções com motivo |
| develop | done    | 2026-12-28 23:22 | develop/handoff.md | Cinco arquivos em `apps/api/__tests__` e seis de documentação; 82 de 82 pontos, 15 de 15 remoções detectadas, 3513 testes passam |
| review  | done    | 2026-12-28 23:41 | review/review.md | Exceção que calava consulta com intervalo, filtro opcional nunca testado desligado e `sum`/`avg` sem leitura: corrigidos no código do teste; a suíte ainda não rodou com as correções |
| test    | done    | 2026-12-30 23:04 | test/report.md  | 15 de 15 remoções reprovam, `pnpm test:changed` passa (47 testes na API), `pnpm crud` coberto; um achado baixo (índice redundante reprova em vez de avisar) e a conferência em projeto real pendente |
| observe | done    | 2026-12-30 23:09 | observacao.md   | Consulta sem configuração quebra o teste antes do merge, não a tela em produção; pendências: conferência em projeto real e índice repetido que reprova |

## Notas

- O plano foi escrito contra `origin/main` (`8b8b0616`), 26 commits à frente da base da branch. O `/develop` começa pelo merge.
- Dez decisões tomadas sem perguntar, na seção 11 do plano; três são de produto ou escopo.
- Achado: a busca da âncora na segunda página de `GET /account/activity` não tem índice próprio, e só um projeto real diz se o Firestore a atende.
- As páginas de documentação do Firestore não puderam ser abertas; a regra se apoia nos protos do SDK, na CLI e na referência do plugin oficial da Firebase.
