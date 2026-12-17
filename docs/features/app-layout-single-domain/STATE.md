---
slug: app-layout-single-domain
title: Modo de uso com um domínio só (flag split/single)
task: -
spec: app-layout-single-domain
branch: feat/app-layout-single-domain
epic: -
updated: 2026-12-17 16:40
---

# Pipeline — Modo de uso com um domínio só (flag split/single)

| etapa   | status  | quando           | artefato        | resumo (1 linha) |
|---------|---------|------------------|-----------------|------------------|
| analyze | done    | 2026-12-17 13:35 | analyze/plan.md | Flag `NEXT_PUBLIC_APP_LAYOUT` e contrato das zonas em `packages/next-config/app-layout.ts`; no `single` a web reescreve em `beforeFiles` 14 segmentos de `/{locale}/*`, `/api/auth/*`, `/app-static/*` e os ícones para `APP_ZONE_URL`; o app ganha `assetPrefix`, imagens sem otimizador e a rota alias `dashboard`; a home passa por `withLocalePath(locale, "/")`; a checagem de origem das rotas de sessão aceita a origem pública; CTAs da landing viram `<a>` relativos (`ZoneLink`); zero SDK, zero i18n, zero dependência externa |
| develop | done    | 2026-12-17 14:26 | develop/handoff.md | Flag e contrato das zonas em `@repo/next-config/app-layout`, rewrites `beforeFiles` na web, `assetPrefix` e rota `dashboard` no app, origem pública nas rotas de sessão, CTAs como `<a>` relativos; desvio: o proxy da web só sai cedo quando `APP_ZONE_URL` é válida (no degradado, o sign-in da web ficava sem cabeçalhos); smoke confirmou `Location` relativo, 400 em vez de 403 e assets em `/app-static` |
| review  | done    | 2026-12-17 15:43 | review/review.md | Nenhum bloqueante; 4 documentos ainda descreviam o modo `simple` como navegação e foram corrigidos; nenhum código editado; gates estáticos verdes; 11 itens para o `/test`; branch `feat/app-layout-single-domain` criada; 18 commits aprovados pelo usuário e enviados ao remoto |
| test    | done    | 2026-12-17 15:08 | test/report.md  | 17 critérios ✅, 0 ❌, 3 🔒 (borda da Vercel, segundo fator, IP do Arcjet); login no `single` em build das duas zonas medido; Vitest verde (`app` 1913, `web` 481, `api` 2836, pacotes); 1 teste novo (`landingLinksByLayout`); `test:emulator` e `pnpm e2e` não rodaram porque a 8080 é de outra sessão; nenhum defeito de produção |
| observe | pending | -                | -               | - (opcional)     |

## Notas

- Triagem por pedido direto: o usuário escolheu esta spec ao rodar `/cycle app-layout-single-domain` em 2026-12-17,
  sem passar por `approved`. A spec foi para `in-progress`.
- Plano feito em rodada autônoma do `/cycle`. As 17 perguntas em aberto já trazem a opção adotada, a descartada e o
  motivo, no fim do `analyze/plan.md`.
- Única divergência do texto da spec (pergunta 1): `NEXT_PUBLIC_APP_URL` continua sendo o endereço público, e o destino
  dos rewrites vai numa variável nova só de servidor da web, `APP_ZONE_URL`.
- Pré-requisitos manuais de infra na seção 12 do plano. O `/cycle` registra em `docs/PRE-PRODUCTION.md`; o `/test`
  marca como 🔒 o que depende deles.
- O `/develop` faz o smoke da seção 11 antes de seguir: três premissas lidas no código do Next 16.4.6 (`Location`
  relativo, 400 e não 403 na rota de sessão, asset sob `/app-static`).
- `specs/reference/AUDIT.md` não é editado no `/develop`. O `/spec --close` fecha A1 (`:2086`), E10 (`:1432`) e os 🟢
  de `:3737` e `:3738`; as âncoras citadas na spec estão deslocadas.
- O `/test` registrou `review` ainda `in-progress`: a rodada do `/cycle` não commita, então o gate do `/review` só
  fecha quando o usuário aprovar o plano de commits. O teste novo `apps/app/__tests__/landingLinksByLayout.test.ts`
  entra no commit 8 do plano (`feat(app): run behind the landing rewrite in the single layout`).
