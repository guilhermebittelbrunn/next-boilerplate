# Handoff: idiomas publicados

`NEXT_PUBLIC_LAUNCH_LOCALES` define quais idiomas o produto oferece. Vazia, os três continuam no ar. O blueprint
do plano foi implementado inteiro. Nada foi commitado.

## Blueprint → arquivos

| Item | Arquivos |
|---|---|
| §10.1 publicado x suportado | `packages/internationalization/utils.ts`, `server.ts` (`getLocales` saiu, sem consumidor) |
| §10.2 falha no build | `apps/{api,app,web}/next.config.ts`; catálogo em `packages/next-config/keys.ts` |
| §10.3 API | `(shared)/lib/lifecycle-emails.ts`, `lib/account-avatar.ts`, `lib/onboarding.ts`, `mappers/waitlist-entry.mapper.ts` |
| §10.4 proxies | `apps/app/proxy.ts`, `apps/web/proxy.ts` (a web passa a manter os parâmetros) |
| §10.5 painel | `LanguageSwitcher.tsx`, `TopNavbar.tsx`, `AccountPreferencesForm.tsx`, `OnboardingClient.tsx`, `OnboardingPreferencesStep.tsx`, `shared/lib/onboarding.ts`, `lib/server/onboarding.ts`, `shared/lib/postLoginNavigation.ts` |
| §10.6 landing | `header/language-switcher.tsx`, `[locale]/layout.tsx`, `opengraph-image.tsx`, `sitemap.ts`, `shared/lib/seo.ts`, `localeSegment.ts` |
| Kickoff | `scripts/kickoff/documents.mjs`, `public/app.js`, `.claude/commands/kickoff.md` |
| §10.7 variáveis e docs | três `.env.example`, `FORKING.md`, `SETUP.md`, `ARCHITECTURE.md`, `PRE-PRODUCTION.md` (item 26), `delivery/03-product-quality.md`, skill `i18n-sync` |

## Contrato e erros

`@repo/sdk` não mudou. Nenhum `error.code`, rota, guard ou chave de i18n novos. Quem lê `resolveLocale` agora
recebe só idioma publicado, o que alcança e-mail, checkout e as telas que o plano lista no §1.3.

## Desvios do plano

- `packages/design-system/vitest.config.mts` também isola as duas variáveis. Com
  `NEXT_PUBLIC_LAUNCH_LOCALES=en` no ambiente, 41 testes dele falhavam. O plano mediu só com o idioma padrão.
- `AccountPreferencesForm` monta `{ theme, reengagementEmails }` em vez de descartar `locale` por
  desestruturação, que o Biome recusa.
- `OnboardingClient` usa `Math.max(0, ...)` no índice do passo, para não mostrar "0 de 1" se a API e o painel
  forem publicados com listas diferentes.

## Atalhos deliberados

Nenhum.

## Decisões

Valem as 16 do §11 do plano. De produto ou nome visível: 1 (nome da variável, `repo_pattern`), 6 (parâmetros
preservados na landing, `policy`), 8 (onboarding sem o passo de idioma, `spec` e `least_impact`) e 9 (salvar
preferências não altera o idioma gravado, `least_impact`).

Nova nesta etapa, de produto: a descrição da aba de preferências continua "Tema e idioma acompanham a sua conta
em qualquer dispositivo" mesmo quando o campo de idioma está escondido. Mantida por `least_impact` (o plano não
previa chave nova). Trocar exige uma chave nos três idiomas.

## Skills de design

- Nenhuma tela ou componente novo, então `hallmark`, `frontend-design`, `ui-ux-pro-max` e
  `design-taste-frontend-v1` não se aplicam.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines` e `thinkui-anti-slop` não rodaram: o diff
  só remove elementos ou esconde o que já existia, sem decisão visual nova. O gate de 6 perguntas fica para o
  `/test`, com a tela renderizada.
- Movimento e toast: o diff não toca em nenhum dos dois.
- `sloplint --scope component` nos 6 `.tsx` de UI tocados: 1 `FAIL`, 4 `REFLEX`, 1 `WARN`. Dispensados. O `FAIL`
  (`:focus-visible` em `language-switcher.tsx`) e os `REFLEX` apontam estados que vêm do `Button` e do
  `DropdownMenu` do design system, que o lint não enxerga no arquivo; o `WARN` é o `backdrop-blur` do
  `TopNavbar`, que o diff não alterou.

## Validação

| Comando | Resultado |
|---|---|
| `NEXT_PUBLIC_DEFAULT_LOCALE=en NEXT_PUBLIC_LAUNCH_LOCALES=en pnpm turbo run test --continue` | 14/14 tasks; `api` 2845, `app` 2015, `web` 512, `design-system` 311, `email` 261, `internationalization` 98 (com a paridade) |
| `pnpm --filter <ws> typecheck` em `api`, `app`, `web`, `internationalization`, `next-config`, `email`, `design-system` | saída 0 |
| `pnpm check` | 1519 arquivos, sem erro |
| `pnpm kickoff:test` | 70 passam |
| `NEXT_PUBLIC_LAUNCH_LOCALES=fr next build` e `=en next build` em `api`, `app`, `web` | os seis saem com 1 e citam a variável |

## Smoke (web, `build` + `start` com `pt-br`, porta 3117, processo encerrado)

Medido com `curl`:

- `/en/pricing?utm_source=x` responde 307 para `/pt-br/pricing?utm_source=x`; `/pt-br/pricing` responde 200.
- `/es` responde 307 para `/pt-br`.
- `/?utm_source=x` responde 307 para `/pt-br/?utm_source=x`.
- `sitemap.xml` tem 5 URLs, nenhuma com `/en` ou `/es`.
- O HTML de `/pt-br` traz `hrefLang` `pt-br` e `x-default`, e nenhum ícone de seletor de idioma.
- O chunk do cliente contém `"pt-br".split(",")`: o Next substitui o valor no bundle.

## A verificar no `/test`

- Painel no `split` e no `single`, desktop e 390 px: sem seletor, sem borda ou espaço vazio (`Navbar`,
  `TopNavbar` e menu do celular, telas de entrada, confirmação de e-mail, onboarding).
- Landing: cabeçalho e menu do celular sem o seletor, nos dois temas.
- Conta nova com `pt-br`: onboarding "1 de 1", `completedAt` no documento e auditoria registrada (emulador).
- Conta com `en` salvo: entra em português, salva o tema e o documento continua com `en` (emulador).
- `/en/reset-password?...` com token do emulador chega em português e o token funciona.
- Build com `pt-br,en`: seletor e preferências com duas opções; `/es/...` redireciona.
- Sem a variável: três idiomas, três URLs por página no sitemap, `/en/pricing` 200.
- `pnpm kickoff`: a dica do campo e "Variáveis a configurar" mostram o valor ao marcar idiomas. Não abri a
  interface.
- `apps/app` e `apps/api` não passaram por `build` completo com uma lista válida; só o `web`.

Fora do alcance local: rewrite da Vercel no `single`, e-mail pela Resend, checkout na Stripe real.

## Lacunas de teste

- O ramo com um idioma do `OnboardingPreferencesStep` não tem teste, porque o passo não é oferecido nesse caso.
- Nenhum teste cobre `generateStaticParams` de `layout.tsx` e `opengraph-image.tsx`; a saída do `build` do smoke
  listou só `/pt-br`.

## Pendências de infra

Não bloqueiam. Registradas em `docs/PRE-PRODUCTION.md`, item 26:

- `NEXT_PUBLIC_LAUNCH_LOCALES` com o mesmo valor em `api`, `app` e `web`, e deploy dos três.
- `NEXT_PUBLIC_DEFAULT_LOCALE` também na `api` quando a lista não tiver `pt-br`.
- Reenviar o `sitemap.xml` no Search Console ao desligar um idioma já indexado.
