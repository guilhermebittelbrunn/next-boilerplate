---
id: launch-locales
title: Escolher os idiomas que o produto publica
status: done
value: médio
effort: M
audience: produto
area: [packages/internationalization, packages/next-config, apps/web, apps/app, apps/api]
mode: ambos
depends_on: []
contends_on: [packages/internationalization/utils.ts, packages/next-config/keys.ts, apps/web/proxy.ts, apps/app/proxy.ts]
feature: launch-locales
updated: 2026-12-24
---

# Escolher os idiomas que o produto publica

> **Resumo**
> - **O quê:** o fork define quais idiomas estão no ar. Os outros saem do seletor, das rotas, do `sitemap.xml` e do
>   `hreflang`, e as traduções continuam no código.
> - **Por quê:** um produto lançado só em português publica hoje páginas em inglês e espanhol com o texto do modelo,
>   visíveis para visitantes e buscadores.
> - **Status:** `done` · valor médio · esforço M · produto
> - **Próximo passo:** nenhum; entregue, aguardando o merge

## Problema

O kickoff pergunta em quais idiomas o produto será lançado, com só português marcado por padrão. A resposta não muda
nada no produto. Quem reescreve a landing em português deixa `/en` e `/es` no ar, falando do boilerplate, com link no
seletor e entrada no sitemap.

A saída atual é traduzir tudo para três idiomas desde o primeiro dia ou editar a lista no código, o que afeta tipos,
validações e o teste de paridade.

## O que já existe no repo

Conferido em `766163d1`.

- `packages/internationalization/utils.ts:3`: a lista fixa `["pt-br", "en", "es"]`, usada como tipo e como lista de
  idiomas publicados. Fora dos testes, 23 arquivos usam essa lista, contando o próprio.
- `packages/internationalization/utils.ts:27`: `resolveLocale` já troca um idioma desconhecido pelo padrão. Rotas da
  API, páginas do painel e o envio de e-mail (`packages/email/index.ts:96`) passam por ela.
- `apps/web/app/sitemap.ts:22` e `apps/web/shared/lib/seo.ts:80`: sitemap e `hreflang` percorrem a lista.
- `apps/web/proxy.ts:177` e `apps/app/proxy.ts:242`: os proxies aceitam qualquer idioma dela.
- Seis arquivos repetem os três idiomas à mão, sem consultar a lista:
  - preferências: `AccountPreferencesForm.tsx:35` e `accountFormSchema.ts:53`;
  - onboarding: `OnboardingPreferencesStep.tsx:19` e `onboardingFormSchema.ts:8`;
  - entrada no painel: `apps/app/shared/lib/postLoginNavigation.ts:14`;
  - conta na API: `apps/api/(shared)/validation/account.schema.ts:19`.
- `scripts/kickoff/documents.mjs:266`: `launchLocales` nasce com `pt-br`; em `:821`, o texto gerado diz que o seletor
  continua com os três.
- `docs/FORKING.md:290`: manda manter as chaves dos três mesmo que o produto não atenda algum.
- **Lacuna:** não há diferença entre idioma suportado pelo código e idioma publicado pelo produto.

## Evidência de mercado

- O Google trata versões localizadas como duplicatas só quando o conteúdo principal não foi traduzido. O `hreflang`
  precisa apontar nos dois sentidos, senão é ignorado. Rota, sitemap e `hreflang` têm de mudar juntos.
- No next-intl, os idiomas suportados são uma lista na configuração de rotas. O Supastarter também os define em
  configuração. Nenhum dos dois documenta "desligar o idioma mantendo as mensagens".
- A prevalência entre starters não foi medida.
- Fontes (coletadas em 2026-12-23):
  <https://developers.google.com/search/docs/specialty/international/localized-versions> ·
  <https://next-intl.dev/docs/routing/configuration> · <https://supastarter.dev/docs/nextjs/configuration>

## Proposta: corte de MVP

- [ ] Uma configuração única diz quais idiomas estão publicados. Vazia, os três continuam no ar, como hoje.
- [ ] Os seletores da landing e do painel, o onboarding e a aba de preferências oferecem só os publicados.
- [ ] Com um idioma só, os seletores somem.
- [ ] O endereço de um idioma não publicado redireciona para o mesmo caminho no idioma padrão, com os parâmetros da URL
      preservados. O redirecionamento é temporário.
- [ ] Sitemap, `hreflang` e imagem social usam só os publicados.
- [ ] Quem tem salvo um idioma que saiu do ar passa a ver o padrão, sem erro, inclusive nos e-mails.
- [ ] Idioma padrão fora da lista de publicados é erro claro no build.
- [ ] O kickoff mostra o valor da configuração a partir dos idiomas de lançamento e para de avisar que o seletor não
      muda.

### Fora do corte

- Acrescentar um quarto idioma.
- Relaxar o teste de paridade: as traduções dos três continuam obrigatórias no core.
- Tirar o prefixo de idioma da URL quando houver um só.
- Detectar o idioma pelo navegador.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum; o tipo de idioma não muda |
| `apps/api` | e-mails e checkout caem para o padrão quando o idioma salvo não está publicado |
| `apps/app` | proxy, seletor, onboarding e preferências |
| `apps/web` | proxy, seletor, sitemap, metadados e geração estática |
| `packages/*` | `internationalization` separa suportado de publicado; `next-config` valida a variável |
| Infra/env | uma variável pública opcional, com o mesmo valor nos três apps; `NEXT_PUBLIC_DEFAULT_LOCALE` passa a ser necessária também na API |

## Riscos e trade-offs

- A variável entra no bundle: mudar os idiomas pede build novo dos três apps.
- Desligar um idioma já indexado derruba as páginas dele da busca. O redirecionamento reduz o dano para quem tem o link.
- São 23 arquivos que consultam a lista e seis com cópia própria. Trocar só alguns deixa o produto inconsistente, e o
  `/analyze` precisa mapear um a um. Buscar por `locales` não encontra as seis cópias.
- A API não pode recusar um idioma suportado só porque ele não está publicado: quem tem esse idioma salvo receberia erro
  de validação em vez do padrão.
- `docs/FORKING.md:640` pede `NEXT_PUBLIC_DEFAULT_LOCALE` só em `app` e `web`. Sem ela, a API assume `pt-br`, que pode
  não estar entre os publicados.
- O redirecionamento da landing descarta os parâmetros da URL (`apps/web/proxy.ts:183`); o do painel os mantém. Um link
  de descadastro ou de campanha em idioma desligado perderia o token ou a origem.
- `packages/next-config/keys.ts:87` usa `skipValidation: true`. Declarar a variável ali não basta para falhar o build.
- Convém não rodar em paralelo com `client-dictionary-splitting`, que mexe no mesmo pacote. Essa spec ainda está na
  branch `feat/client-dictionary-splitting`, fora de `main`.

## Sinais de pronto

- Com só português publicado, `/en/pricing` leva a `/pt-br/pricing`, o seletor não aparece e o sitemap tem só URLs em
  português.
- Com só português publicado, um link em `/en` com parâmetros chega a `/pt-br` com os mesmos parâmetros.
- Com dois idiomas, o `hreflang` de cada página cita os dois e o `x-default`.
- Sem a variável, nada muda em relação a hoje.

## Perguntas em aberto

Nenhuma. O redirecionamento de um idioma desligado ficou temporário, pela recomendação da proposta: o fork pode ligar o
idioma depois, e um redirecionamento permanente fica no cache do navegador.

## Conferência da entrega

Conferida em 2026-12-24 no código da branch `feat/launch-locales`. PR: pendente de merge.

| Item do corte | Onde está |
|---|---|
| Uma configuração única, e vazia mantém os três | `packages/internationalization/utils.ts:40`, `packages/next-config/keys.ts:29` |
| Seletores, onboarding e preferências só com os publicados | `apps/web/app/[locale]/components/header/language-switcher.tsx:99`, `apps/app/shared/components/ui/LanguageSwitcher.tsx:97`, `OnboardingPreferencesStep.tsx:63`, `AccountPreferencesForm.tsx:152` |
| Com um idioma só, os seletores somem | `LanguageSwitcher.tsx:64` (painel), `language-switcher.tsx:67` (landing), `TopNavbar.tsx:285`, `apps/app/shared/lib/onboarding.ts:19`, `apps/api/(shared)/lib/onboarding.ts:23` |
| Idioma não publicado redireciona, com parâmetros, de forma temporária | `apps/web/proxy.ts:177`, `apps/app/proxy.ts:242`, `packages/internationalization/utils.ts:74` |
| Sitemap, `hreflang` e imagem social só com os publicados | `apps/web/app/sitemap.ts:22`, `apps/web/shared/lib/seo.ts:80`, `apps/web/app/[locale]/opengraph-image.tsx:25` |
| Idioma salvo que saiu do ar vira o padrão, inclusive nos e-mails | `packages/internationalization/utils.ts:55`, `packages/email/index.ts:96` |
| Padrão fora da lista quebra o build | `packages/internationalization/utils.ts:89`, chamado nos três `next.config.ts` |
| O kickoff mostra a variável e para de avisar que o seletor não muda | `scripts/kickoff/documents.mjs:406`, `:776` |

**`/test`:** 16 critérios aprovados, 0 reprovados, 3 não verificados (rewrite da Vercel no `single`, Resend e Stripe
reais, efeito na busca). O detalhe está em [`test/report.md`](test/report.md).

**Deriva:** nenhuma no corte.

**Pendências de infra:** item 26 do [`PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md).
