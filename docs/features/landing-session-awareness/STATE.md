---
slug: landing-session-awareness
title: Landing que reconhece a sessão e caminho de volta ao site
task: -
spec: landing-session-awareness
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 20:11
---

# Pipeline — Landing que reconhece a sessão e caminho de volta ao site

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 17:51 | analyze/plan.md | `GET /api/auth/session` nos dois front-ends (`sessionSummaryGET` em `@repo/auth` + leitor no SDK sobre `/auth/me` e `/account`; 200 `{ data: null }` sem cookie, `private, no-store`, checagem de origem); cabeçalho da landing com avatar, botão da área e sair, lido depois do idle e sem Firebase, slot empilhado contra CLS; "Ver o site" (nova aba, `split`) e "Voltar ao site" (mesma aba, `single`) no menu do avatar, no rodapé da barra lateral e no `TopNavbar`; ir ao site encerra a impersonação; "Ir para o painel" abre na própria aba por causa do COOP; zero API, env ou infra |
| develop | done    | 2026-12-17 18:50 | develop/handoff.md | `GET /api/auth/session` (`sessionSummaryGET` + leitor no SDK) nos dois front-ends; cabeçalho da landing com avatar, botão da área e sair, lido no idle e sem Firebase; "Ver o site"/"Voltar ao site" no menu do avatar, rodapé da barra lateral e `TopNavbar`; ir ao site encerra a impersonação; CSP da web com as origens de avatar; gates verdes, T12 escrito e não executado, sem smoke |
| review  | done    | 2026-12-17 19:58 | review/review.md | segunda passada: o defeito do `/test` (impersonação encerrada antes do aviso de saída) corrigido, com a saída do `single` movida para o `pagehide` (`leaveOnPageHide`), desarme na próxima interação e volta pelo bfcache levando ao `/admin`; teste novo pelos cookies, 6/6, e 3 falham contra o código antigo; `pnpm check` limpo, typecheck do app ok, 50 testes do app afetados ok; 14 commits aprovados pelo usuário e enviados ao remoto |
| test    | done    | 2026-12-17 20:11 | test/report.md  | rodada 2: o defeito da rodada 1 (impersonação encerrada antes do aviso de saída) não se reproduz; ficar mantém a impersonação, aceitar encerra, voltar leva ao `/admin`, Cmd+clique e `split` sem regressão. Rodada 1: cabeçalhos `private, no-store` + `Vary: Cookie` reais (no `single` pela `apps/app`), CLS 0 em 30 cargas, sem Firebase, `●` mantido, Lighthouse dentro da variação. App 1993 testes, `pnpm turbo run test` 14/14. T12 🔒 pela 8080 |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Triagem por pedido direto: o usuário pediu esta spec ao rodar o `/cycle` nesta branch em 2026-12-17, sem passar por
  `approved`. A spec foi para `in-progress`.
- A branch é a mesma de `app-layout-single-domain` e `single-layout-top-navigation`, as duas dependências, já
  commitadas aqui.
- Plano feito em rodada autônoma do `/cycle`. As 11 perguntas em aberto já trazem a opção adotada, a descartada e o
  motivo, no fim do `analyze/plan.md`.
- Divergência do texto da spec (pergunta 1): "Ir para o painel volta para a aba do painel" não é possível com o COOP
  `same-origin-allow-popups` dos dois apps; o plano abre o painel na própria aba da landing.
- O `/develop` roda `pnpm --filter web build && pnpm lighthouse` antes de mudar código e anota a tabela no handoff; o
  `/test` mede de novo (seção 8 do plano).
- Nenhum pré-requisito manual de infra novo (seção 11 do plano). Nada vai para `docs/PRE-PRODUCTION.md`.
- `/develop`: Lighthouse de base anotado no handoff (home 87/100/100/100, CLS 0). T12 (E2E) não rodou por causa da porta 8080 ocupada; nada foi visto no navegador.
- `/review`: rodada autônoma na mesma branch. Plano de 14 commits no `review/review.md` (auth antes do SDK e i18n antes dos apps, para cada commit ficar verde). A lista "Verificar no `/test`" tem 12 itens, com os cabeçalhos reais da rota em primeiro lugar.
- `/test`: defeito do item 6 da lista "Verificar no `/test`" (decisão em aberto da revisão). Correção sugerida: encerrar a impersonação no `pagehide` em vez do clique (`apps/app/shared/hooks/useSiteLink.ts`). O `review` continua `in-progress` porque o `/cycle` não commita; os commits do plano ainda não existem.
- `/review`, segunda passada: o clique em "Voltar ao site" no `single` não encerra mais a impersonação; quem encerra é o `pagehide`. O `/test` volta para `pending` para remedir no navegador.
- `/test` rodada 2: a correção do `/review` (saída da impersonação no `pagehide`) foi medida em `next start` no `single` e no `split`; `test` passa a `done`. O ramo do bfcache só tem cobertura unitária.
