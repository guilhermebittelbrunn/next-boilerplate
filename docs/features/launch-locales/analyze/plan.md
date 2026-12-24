# Análise e blueprint: escolher os idiomas que o produto publica

- **Spec de origem:** [`specs/features/launch-locales.md`](../../../../specs/features/launch-locales.md), auditada
  em `766163d1`. O corte de MVP dela é decisão tomada.
- **Branch:** `feat/launch-locales`.
- **Rodada:** sem perguntas. As decisões estão no §11, com a regra aplicada e a alternativa descartada.

Neste plano, idioma **suportado** é o que o código conhece (`locales`: `pt-br`, `en`, `es`) e **publicado** é o que o
produto oferece ao visitante. Todo publicado é suportado.

## Medições que ajustam a spec

1. **A contagem confere: 23 arquivos de produção importam ou definem `locales`.** Mudam 13, e os
   outros 10 continuam com "suportado" de propósito (§1.3).
2. **`resolveLocale` resolve de graça a maior parte.** Outros 30 arquivos chegam ao idioma só por ela, e 29 não
   precisam de edição. O que muda é o mapper da lista de espera, que perderia dado (§4.3).
3. **As cópias à mão são mais do que seis.** Além das seis da spec há rótulos de seletor, mapas da Stripe, da Open
   Graph e do calendário, prévias de e-mail e o kickoff. Só as que decidem o que o usuário vê mudam (§1.4).
4. **Lançar um erro no `next.config.ts` derruba o build.** Medi com um app temporário nos moldes da `apps/api`:
   `next build` imprimiu `Failed to load next.config.ts` com a mensagem do erro e saiu com código 1, tanto com a
   variável no ambiente quanto em `.env.local`. Não há precedente disso nos três configs: o da web só avisa com
   `console.warn` (`apps/web/next.config.ts:25-29`). O que já existe é a API recusar build por ambiente inválido em
   `apps/api/env.ts`.
5. **Definir `NEXT_PUBLIC_DEFAULT_LOCALE=en` já quebra a suíte hoje**, sem nada desta tarefa. O `build` do turbo depende
   de `test`, então o fork que seguir a spec na Vercel não conseguiria publicar. A isolação dos testes entra no escopo
   (§7.1).

   | Workspace | Sem a variável | Com `NEXT_PUBLIC_DEFAULT_LOCALE=en` |
   |---|---|---|
   | `api` | 2836 passam | 7 falham |
   | `app` | 2004 passam | 464 falham |
   | `web` | 502 passam | 14 falham |
   | `@repo/email` | 260 passam | 6 falham |
   | `@repo/internationalization` | 74 passam | 3 falham |
   | `auth`, `design-system`, `shared`, `analytics`, `next-config` | não medido | nenhuma falha |

6. **O passo "preferências" do onboarding só tem o campo de idioma** (`OnboardingPreferencesStep.tsx:57-65`). Com um
   idioma publicado, esconder o campo deixaria uma tela vazia. O passo inteiro sai (§5.4).

## Etapa 1: análise

### 1. Contexto

#### Objetivo

O fork define `NEXT_PUBLIC_LAUNCH_LOCALES=pt-br` e o produto passa a existir só em português para quem visita, para os
buscadores e nos e-mails. As traduções dos três idiomas e o teste de paridade continuam no código, e religar um
idioma é mudar a variável e publicar de novo.

#### Corte desta rodada

É o da spec, item a item:

| Item da spec | Onde está no plano |
|---|---|
| Configuração única; vazia, os três no ar | §10.1 |
| Seletores, onboarding e preferências só com os publicados | §5.2, §5.3, §5.4 |
| Com um idioma só, os seletores somem | §5.2 |
| Redirecionamento temporário, mesmo caminho e parâmetros | §5.1 |
| Sitemap, `hreflang` e imagem social só com os publicados | §5.5 |
| Idioma salvo que saiu do ar vira o padrão, inclusive nos e-mails | §4 e §5.3 |
| Idioma padrão fora da lista é erro no build | §10.2 |
| Kickoff mostra o valor | §5.6 |

#### Fora do escopo

- O que a spec já exclui: quarto idioma, relaxar a paridade, tirar o prefixo da URL e detectar o idioma do navegador.
- Reescrever a landing. A home e o FAQ do modelo dizem "três idiomas"
  (`translations/apps/web/pages/home/home.ts:6`, `faq/index.ts:21`). É texto do boilerplate, que o fork troca
  (`docs/FORKING.md` §3).
- Migrar o idioma salvo dos usuários. O dado fica como está, para voltar a valer se o idioma for religado.
- Unificar todas as cópias de `["pt-br", "en", "es"]` com `locales`. As que continuam "suportado" não são tocadas.

### 1.1 Apps impactados, painel e modo de produto

| Onde | O que muda |
|---|---|
| `packages/internationalization` | Funções de "publicado" em `utils.ts`; `server.ts` passa a respeitá-las |
| `packages/next-config` | Declaração da variável em `keys.ts` |
| `apps/api` | Validação no `next.config.ts`; e-mail de ciclo de vida, mapper da lista de espera, preferência padrão, passo do onboarding |
| `apps/app` | Validação no `next.config.ts`; proxy, seletor, preferências, onboarding, pós-login |
| `apps/web` | Validação no `next.config.ts`; proxy, seletor, geração estática, sitemap, `hreflang`, imagem social |
| `packages/email` | Só isolamento de teste e um caso novo |
| `scripts/kickoff` | Valor da variável no `PRODUCT.md`, no prompt de design e na interface |
| `packages/sdk`, `apps/email`, `apps/e2e` | Nenhuma mudança |

- **Área do painel:** comum e admin. As duas usam o mesmo seletor e o mesmo proxy.
- **Modo de produto:** igual em `subscription` e `simple`.
- **Layout:** igual em `split` e `single`; o §5.1 detalha o `single`.
- **Assinatura:** não depende.
- **Genérico × específico:** o mecanismo é do core, e o valor é do fork.

### 1.2 Fontes

Só a spec e o código. Não há card, wiki nem print. Referências não lidas: nenhuma.

### 1.3 Mapa dos consumidores da lista

#### Os 23 arquivos que usam `locales`

"Suportado" quer dizer que o arquivo aceita os três idiomas e assim deve ficar.

| # | Arquivo | Passa a usar | Muda? | Motivo |
|---|---|---|---|---|
| 1 | `packages/internationalization/utils.ts:3` | ambos | sim | Origem das duas listas |
| 2 | `packages/internationalization/server.ts:15-39` | publicado | sim | O header `x-request-locale` e `getTranslations` aceitavam qualquer suportado |
| 3 | `packages/auth/redirect.ts:6` | suportado | não | Um `?redirect=/en/x` antigo precisa ser reconhecido como caminho interno; o proxy corrige depois |
| 4 | `apps/api/(shared)/lib/billing-currency.ts:35-45` | suportado | não | Valida as chaves do mapa idioma → moeda; sobra de um idioma desligado não é erro |
| 5 | `apps/api/(shared)/lib/lifecycle-emails.ts:68-84` | publicado na saída | sim | Devolvia o idioma salvo sem passar por `resolveLocale` |
| 6 | `apps/api/(shared)/validation/auth.schema.ts:16` | suportado | não | Recusar daria 400 a quem tem o idioma salvo ou uma aba antiga |
| 7 | `apps/api/(shared)/validation/contact.schema.ts:15` | suportado | não | Idem |
| 8 | `apps/api/(shared)/validation/organization.schema.ts:19` | suportado | não | Idem |
| 9 | `apps/api/(shared)/validation/payments.schema.ts:8,28` | suportado | não | Idem |
| 10 | `apps/api/(shared)/validation/waitlist.schema.ts:15` | suportado | não | Idem |
| 11 | `apps/app/proxy.ts:242` | publicado | sim | Redirecionamento |
| 12 | `apps/app/shared/components/DocumentLangSync.tsx:7-20` | suportado | não | Lê o segmento da URL, que depois do proxy é sempre publicado |
| 13 | `apps/app/shared/components/ui/LanguageSwitcher.tsx:44,90-95` | publicado | sim | Opções e sumiço com um idioma |
| 14 | `apps/app/shared/lib/emailVerification.ts:13` | suportado | não | Reconhece o prefixo de um caminho |
| 15 | `apps/app/shared/lib/localePath.ts:10,30` | suportado | não | Remove ou troca prefixo; precisa reconhecer `/en` para trocá-lo |
| 16 | `apps/app/shared/lib/onboarding.ts:61` | suportado em `splitLocale` | sim | Só pelo passo de preferências (§5.4); `splitLocale` fica |
| 17 | `apps/web/app/[locale]/components/header/language-switcher.tsx:91-94` | publicado | sim | Opções e sumiço com um idioma |
| 18 | `apps/web/app/[locale]/layout.tsx:25` | publicado | sim | `generateStaticParams` |
| 19 | `apps/web/app/[locale]/opengraph-image.tsx:25` | publicado | sim | `generateStaticParams` |
| 20 | `apps/web/app/sitemap.ts:22,28` | publicado | sim | URLs e alternativas |
| 21 | `apps/web/proxy.ts:177` | publicado | sim | Redirecionamento |
| 22 | `apps/web/shared/lib/localeSegment.ts:9-14` | publicado | sim | 404 para o que escapar do proxy |
| 23 | `apps/web/shared/lib/seo.ts:80-83` | publicado | sim | `hreflang` |

`getLocales` (`utils.ts:18`) não tem consumidor em lugar nenhum. `getPublishedLocales` ocupa o lugar dela.

`getDefaultLocale` tem três leitores: `resolveLocale`, o rewrite de `/favicon.ico` (`apps/web/proxy.ts:157-165`) e o
`x-default` (`seo.ts:83`). Os dois últimos não mudam, porque o build garante que o padrão está publicado.

#### Os 30 arquivos que só usam `resolveLocale`

Quando `resolveLocale` passa a devolver o padrão para idioma não publicado, estes 29 ficam certos sem edição:

| Área | Arquivos |
|---|---|
| Rotas da API que mandam e-mail | `account/email/route.ts:125`, `auth/email-verification/code/route.ts:81`, `auth/email-verification/send/route.ts:46`, `auth/password/reset-request/route.ts:74`, `auth/sign-in/email-link/request/route.ts:75`, `auth/sign-up/route.ts:32`, `contact/route.ts:35`, `organization/invitations/route.ts:159` |
| Pagamentos | `payments/checkout/route.ts:64`, `payments/portal/route.ts:44`, `payments/purchases/route.ts:78` |
| Lista de espera | `waitlist/route.ts:50` (também grava o idioma já resolvido) |
| Painel | `admin/layout.tsx:28`, `(common)/layout.tsx:33`, `confirm-email/page.tsx:30`, `onboarding/page.tsx:28`, `lib/server/panelMetadata.ts:16` |
| Telas de entrada | `forgot-password:15`, `invite:23`, `reset-password:19`, `sign-in:21`, `sign-in/email-link:20`, `sign-in/second-factor:15`, `sign-up:16`, `verify-email:25` |
| Web | `pricing/page.tsx:36`, `shared/lib/openGraph.ts:40` |
| Pacotes | `packages/internationalization/client.ts:24,50`, `packages/email/index.ts:96` (todo `sendEmail`) |

Por essa mesma via ficam cobertos `apps/app/app/page.tsx`, `not-found.tsx`, `global-error.tsx` e
`apps/web/app/route.ts`, que chamam `getDictionary`.

A única exceção é `apps/api/(shared)/mappers/waitlist-entry.mapper.ts:19`, que muda (§4.3).

#### Quem importa só o tipo `Locale`

Nenhum muda: `auth-action-links`, `billing`, `email-verification-code-delivery`, `lifecycle-email-delivery`,
`organization-invitation`, `user-merge` e `waitlist` na API; componentes da home, `footer` e `paths` na web;
componentes, templates e textos de `packages/email`; `calendar-locales` e `formattedError`.

### 1.4 Mapa das cópias à mão

#### As seis da spec

| Arquivo | Papel | Muda? |
|---|---|---|
| `AccountPreferencesForm.tsx:34-38` | Opções do select | sim, filtra por publicado |
| `accountFormSchema.ts:53` | Validação do formulário | não; aceita os três, e as opções já limitam a escolha |
| `OnboardingPreferencesStep.tsx:18-22` | Opções do select | sim, filtra por publicado |
| `onboardingFormSchema.ts:8` | Validação do formulário | não, mesmo motivo |
| `postLoginNavigation.ts:14,37-46` | Idioma da conta depois do login | sim, passa por `resolveLocale` |
| `account.schema.ts:19` (API) | Validação do `PATCH /account` | não; recusar daria erro a quem tem o idioma salvo |

#### As que a spec não lista

| Arquivo | Papel | Muda? |
|---|---|---|
| `LanguageSwitcher.tsx:17-21` (app) e `language-switcher.tsx:18-22` (web) | Rótulos dos idiomas | o array fica; o filtro muda |
| `apps/api/(shared)/lib/account-avatar.ts:14-18` | Preferência padrão fixa em `"pt-br"` | sim (§4.4) |
| `packages/sdk/src/types/user/user.ts:14` | Tipo de `preferences.locale` | não, é contrato |
| `apps/api/(shared)/lib/billing.ts:18-22` | Idioma → locale da Stripe | não, recebe o idioma já resolvido |
| `apps/web/shared/lib/seo.ts:15-19` | Idioma → `og:locale` | não |
| `formatPlanPrice.ts:1-5`, `calendar-locales.ts:5-9`, `formatDisplayDateTime.ts:8-14` | Formatação | não |
| `packages/email/templates/*.tsx`, `previews/*`, `preview-data.ts` | Prévias da `apps/email` | não |
| `packages/internationalization/languine.json` | Ferramenta de tradução | não |
| `apps/e2e/lighthouse/summary.mjs:2`, `lighthouse/run.mjs:48-63`, `showcase/shots.ts:20-21`, `support/dictionary.ts:13` | Suíte E2E e medições, que rodam com os três idiomas | não |
| `scripts/kickoff/documents.mjs:6,44,267`, `kickoff.schema.json:46,144` | Idiomas que o kickoff conhece | não |
| `scripts/kickoff/documents.mjs:751,756,821-822` | Texto gerado | sim (§5.6) |

Os fallbacks `"pt-br"` para quando falta `params.locale` ficam (`admin/routes.tsx:12`, `common/routes.tsx:19`,
`topNavigation.tsx:20`, `PanelNavbarControls.tsx:35`, `AuthRequestPanelContext.tsx:175`, `apps/app/app/layout.tsx:80`,
`formattedError.ts:19` e os dois seletores). Dentro de `[locale]` o parâmetro sempre existe, e um link que saísse com
o prefixo errado seria corrigido pelo proxy.

### 2. Dados (Firestore)

Nenhuma coleção, campo, índice ou migração. Dois campos existentes podem conter um idioma não publicado, e nenhum é
reescrito por esta entrega:

- `user.preferences.locale` e `user.lifecycleEmails.locale`: continuam com o valor escolhido. Quem lê resolve.
- `waitlistEntry.locale`: registros antigos preservam o idioma do cadastro. Cadastros novos gravam o resolvido.

### 3. Contrato `@repo/sdk`

Nenhuma mudança. `UserPreferences.locale` continua com os três valores, e `UpdateAccountRequest.preferences` já é
`Partial<UserPreferences>` (`types/account/account.ts:37-42`), o que permite omitir `locale` (§5.3).

### 4. API (`apps/api`)

Nenhuma rota, guard, schema ou `error.code` novo.

#### 4.1 Entrada

Todos os schemas continuam aceitando os três idiomas. Um `POST /auth/sign-up` com `locale: "en"` num produto só em
português responde como hoje, e o e-mail sai em português.

#### 4.2 E-mails e checkout

| Caminho | Idioma vem de | Situação |
|---|---|---|
| Cadastro, confirmação, código, redefinição, link de entrada, troca de e-mail, convite, contato, lista de espera | corpo da requisição, via `resolveLocale` na rota | coberto; corpo e link do e-mail usam o mesmo valor |
| Boas-vindas e retorno de inativos | `lifecycleEmailLocale(profile)` | **muda** |
| Qualquer `sendEmail` | `resolveLocale` em `packages/email/index.ts:96` | coberto para o corpo e o assunto |
| Checkout, portal, compras | corpo, via `resolveLocale` | coberto; idioma da Stripe e URLs de retorno saem publicados |

Em `lifecycleEmailLocale`, sem a mudança, o corpo sairia no padrão (via `sendEmail`) e os links em `/en`
(`lifecycle-email-delivery.ts:21-27`). Quem escolheu um idioma desligado passa ao padrão. O idioma do cadastro só vale
quando não há escolha, como hoje.

Duas rotas de leitura usam o idioma cru para escolher a moeda: `payments/plans:29-36` e `payments/products:33`. O
cliente manda o idioma da tela, que está sempre publicado. A divergência só ocorre em aba aberta com o bundle antigo,
e o plano aceita isso.

`sign-in/provider/route.ts:69`, `sign-up/route.ts:93` e `user-merge.ts:78` gravam o idioma pedido sem resolver. Não
mudam, porque a leitura passa por `lifecycleEmailLocale`.

#### 4.3 Lista de espera

`waitlist-entry.mapper.ts:19` passa o valor gravado por `resolveLocale`. Com a nova regra, o CSV do admin diria que
quem se cadastrou em inglês se cadastrou em português. O mapper passa a preservar qualquer idioma suportado e usa o
padrão só para valor ausente ou inválido.

#### 4.4 Preferência padrão

`resolvePreferences` usa `"pt-br"` fixo quando o perfil não tem idioma (`account-avatar.ts:14-34`). O `PATCH /account`
completa o objeto com esse valor antes de gravar (`account/route.ts:74-82`), então salvar só o tema num produto em
inglês gravaria português. O padrão passa a `resolveLocale(null)`.

Um idioma salvo e não publicado continua saindo cru dessa função. A exportação de dados (`account-export.ts:88`)
precisa do que está gravado, e o formulário resolve para exibir.

### 5. Front-end

#### 5.1 Redirecionamento nos proxies

Uma função pura em `utils.ts` decide o destino e serve aos dois proxies (§10.1). As regras:

| Caminho pedido | Publicados | Cookie | Resultado |
|---|---|---|---|
| `/pt-br/pricing` | `pt-br` | qualquer | segue |
| `/en/pricing?utm_source=x` | `pt-br` | `en` | 307 para `/pt-br/pricing?utm_source=x` |
| `/es/pricing` | `pt-br,en`, padrão `pt-br` | `en` | 307 para `/pt-br/pricing` (a spec manda ao padrão, não ao cookie) |
| `/pricing` | `pt-br,en` | `en` | 307 para `/en/pricing`, como hoje |
| `/pricing` | `pt-br` | `en` | 307 para `/pt-br/pricing` |
| `/fr/pricing` | qualquer | nenhum | 307 para `/pt-br/fr/pricing` e 404, como hoje |

- **Temporário.** `NextResponse.redirect` usa 307 quando não recebe status (`next@16.4.6`,
  `spec-extension/response.js:95`). Nada no repositório passa outro valor nesses pontos.
- **O que já é permanente.** O Next remove a barra final com 308 antes do proxy, e a web manda `/legal` para
  `/legal/privacy` com 301 em produção (`apps/web/next.config.ts:10-21`). Nenhum dos dois troca o idioma, então o
  navegador não guarda em cache a saída de um idioma.
- **Parâmetros.** O painel já preserva (`apps/app/proxy.ts:249`). A landing descarta (`apps/web/proxy.ts:183`) e passa
  a preservar, inclusive em `/?utm_source=x`, sem prefixo. Essa parte muda mesmo sem a variável (decisão 6).
- **Cookie `x-locale`.** O redirecionamento grava o idioma de destino, como o de caminho sem prefixo já faz.
- **Sem laço.** O destino vem de `resolveLocale`, que só devolve idioma publicado, e um caminho publicado nunca é
  redirecionado. Uma variável com lixo cai para os três idiomas.
- **Antes da sessão.** No painel, o redirecionamento de idioma acontece antes do bloqueio por falta de login
  (`apps/app/proxy.ts:265-271`). Links públicos com token (`/en/reset-password?...`, `/en/verify-email?...`,
  `/en/invite?...`) chegam ao mesmo caminho com o token.
- **Fora do proxy.** `robots.txt`, `sitemap.xml` e `showcase` ficam fora do `matcher` da web
  (`apps/web/proxy.ts:81-83`). No painel, arquivos estáticos e `/api` saem antes do trecho de idioma.

**Layout `single`.** Um caminho do painel (`/en/dashboard`) passa pelo proxy da web sem ser tocado
(`apps/web/proxy.ts:73-76,132`; `app-layout.ts:76-89` não olha qual idioma é) e quem redireciona é o proxy do painel.
O Next torna a `Location` relativa quando o host é o da própria requisição (`server/web/adapter.js:428-431`), então o
navegador continua no domínio público. É o mesmo mecanismo que o painel já usa para caminho sem prefixo. Se os dois
apps forem publicados com listas diferentes, cada um redireciona os próprios caminhos; não há laço entre eles.

#### 5.2 Seletores de idioma

`LanguageSwitcher` (painel) e `language-switcher` (landing) filtram por `getPublishedLocales()` e devolvem `null` com
um idioma só. O retorno vem depois dos hooks.

| Onde aparece | O que sobra sem o seletor |
|---|---|
| `Navbar.tsx:32` | nada |
| `PreferenceControls.tsx:7` (entrada, confirmação de e-mail, onboarding) | o botão de tema |
| `TopNavbar.tsx:284-286` | uma `div` vazia; vira condicional |
| `TopNavbar.tsx:397-403` (menu do celular) | um bloco vazio com borda; vira condicional |
| `header/index.tsx:236,337` (landing) | o botão de tema |
| Playground `:734-750` | a seção com título e sem exemplo; aceito, é vitrine interna |

#### 5.3 Preferências da conta

- As opções são os idiomas publicados.
- O valor inicial e o `form.reset` usam `resolveLocale(...)`. Sem isso, o `Select` receberia um valor fora das opções
  e apareceria vazio.
- Com um idioma, o select some e o `PATCH` sai sem `locale`. A API completa com o que está gravado, então quem
  escolheu inglês volta ao inglês se o fork religar o idioma.
- Com dois ou mais, o formulário manda o idioma visível, como hoje. Salvar grava o que a pessoa viu na tela.

#### 5.4 Onboarding

Com um idioma, o passo "preferências" não é oferecido:

- a API conclui o onboarding quando o passo "perfil" é enviado, e a auditoria `ACCOUNT_ONBOARDING_COMPLETE`
  (`account/onboarding/route.ts:58-66`) sai nesse momento;
- a tela mostra "1 de 1" e o botão de concluir já no primeiro passo;
- quem estava parado em "preferências" quando o idioma saiu do ar entra direto no painel. O documento continua
  pendente, sem efeito visível. Se o fork religar um idioma, essa pessoa vê o passo.

Com dois ou mais, nada muda além das opções.

Depois do login, `postLoginNavigation.ts` lê o idioma da conta. Um idioma não publicado passa a virar o padrão antes
de gravar o cookie e montar o destino, o que evita um redirecionamento extra.

#### 5.5 SEO da landing

- `sitemap.ts`: uma URL por página e idioma publicado, com `alternates.languages` só dos publicados.
- `seo.ts`: `hreflang` dos publicados mais `x-default`. Com um idioma ficam ele e o `x-default`, no mesmo endereço.
- `layout.tsx` e `opengraph-image.tsx`: `generateStaticParams` só com os publicados.
- `ensureSupportedLocale`: 404 para idioma não publicado. O proxy redireciona antes; é a segunda barreira.
- `canonical` não muda. `robots.ts` e o JSON-LD não citam idioma.

#### 5.6 Kickoff

- `documents.mjs`: função nova `launchLocalesVariable(kickoff)`, que devolve
  `NEXT_PUBLIC_LAUNCH_LOCALES=pt-br,en`. Aparece na linha "Idiomas de lançamento" (`:439`) e na linha "Variáveis"
  (`:479`), junto do `NEXT_PUBLIC_DEFAULT_LOCALE`.
- O aviso "o seletor do cabeçalho continua com pt-br, en e es" (`:821`) sai. No lugar: com um idioma, "o seletor de
  idioma não aparece"; com mais, "o seletor oferece só estes".
- A folga de 30% (`:822`) só é pedida quando `en` ou `es` está no lançamento, com o nome dos que estão.
- Os prompts de shell (`:751`, `:756`) deixam de fixar "idioma (pt-br, en, es)" e listam os de lançamento, ou omitem o
  item com um só.
- `public/app.js`: a dica do campo (`:285`) mostra o valor da variável, e "Variáveis a configurar" (`:664-673`) ganha
  as duas linhas.
- `.claude/commands/kickoff.md:204-208`: a lista de configuração inclui a variável, e a frase sobre tirar idiomas do
  seletor "por decisão do fork" sai.

`normalizeMarket` já inclui o idioma padrão nos de lançamento (`:858-870`), então o kickoff nunca gera um par que o
build recusaria.

#### 5.7 i18n e acessibilidade

Nenhuma chave nova. Os nomes dos idiomas continuam no próprio idioma, sem passar pelo dicionário, como já é hoje. Um
seletor ausente também sai da ordem de foco, sem alternativa a oferecer.

#### 5.8 Direção visual

Nenhuma tela ou componente novo. A mudança só remove elementos, e as skills de design não têm decisão a tomar. O ponto
de atenção é não deixar espaço ou borda órfã onde o seletor estava (§5.2).

### 6. Autorização e segurança

- Nenhum guard muda. Sob impersonação, o idioma da tela continua vindo da URL e a regra do admin no onboarding fica
  igual (`apps/app/lib/server/onboarding.ts:18-30`).
- **Redirecionamento aberto:** o destino é montado com `new URL(caminho, request.url)`, e um caminho iniciado por `//`
  sairia do host. A função sempre prefixa `/${idioma}`, então `/en//evil.com` vira `/pt-br//evil.com`, no mesmo host. Há caso de teste para isso.
- **Token na URL:** os parâmetros seguem para o mesmo host e não são registrados.
- O header `x-request-locale` forjado passa a escolher no máximo entre os publicados.

### 7. Testes (Vitest)

Todos no nível de unidade. Nenhum precisa de emulador, porque nenhuma consulta, índice ou regra muda.

#### 7.1 Isolamento

Segue o commit `2666d4d8`: a suíte não pode depender das variáveis do projeto na Vercel. O `test.env` de `api`, `app`
e `web` ganha `NEXT_PUBLIC_DEFAULT_LOCALE: ""` e `NEXT_PUBLIC_LAUNCH_LOCALES: ""`. `packages/internationalization` e
`packages/email`, que não têm `env`, ganham o bloco com as duas. Os demais workspaces passaram com a variável definida
e não mudam. Cada teste liga o que precisa com `vi.stubEnv`.

#### 7.2 Casos

| Arquivo | O que prova |
|---|---|
| `packages/internationalization/__tests__/publishedLocales.test.ts` (novo) | leitura da variável (vazia, espaços, maiúsculas, repetidos, ordem, lixo); `assertLaunchLocales`; `toPublishedPath` com a tabela do §5.1 |
| `.../resolveLocale.test.ts` | não publicado vira o padrão; sem a variável, igual a hoje |
| `.../serverDictionary.test.ts` | header e cookie com idioma não publicado |
| `.../parity.test.ts` | sem mudança: continua cobrando os três |
| `packages/email/__tests__/sendEmail.test.ts` | assunto no padrão quando pedem um não publicado |
| `apps/api/__tests__/lifecycleEmails.test.ts` | escolha não publicada vira o padrão, mesmo com idioma de cadastro publicado |
| `apps/api/__tests__/lifecycleEmailDelivery.test.ts` | link do e-mail no mesmo idioma do corpo |
| `apps/api/__tests__/waitlistLib.test.ts` | o mapper preserva idioma suportado não publicado |
| `apps/api/__tests__/accountAvatar.test.ts` | idioma padrão sem preferência salva; valor salvo sai cru |
| `apps/api/__tests__/onboardingState.test.ts`, `accountOnboardingRoute.test.ts` | com um idioma, "perfil" conclui e audita |
| `apps/api/__tests__/paymentsCheckoutRoute.test.ts` | `locale: "en"` não publicado: sem 400, URLs no padrão |
| `apps/app/__tests__/proxy.test.ts` | redirecionamento, parâmetros, cookie, rota pública com token |
| `apps/app/__tests__/languageSwitcher.test.tsx` (novo) | opções filtradas; nada com um idioma |
| `apps/app/__tests__/topNavbar.test.tsx` | os dois blocos somem com um idioma |
| `apps/app/__tests__/accountPreferencesForm.test.tsx` | idioma salvo não publicado; envio sem `locale` com um idioma |
| `apps/app/__tests__/onboardingClient.test.tsx`, `onboardingRedirect.test.ts` | "1 de 1"; pendência em "preferências" não redireciona |
| `apps/app/__tests__/postLoginPreferences.test.ts` | cookie e destino no padrão |
| `apps/web/__tests__/proxyLocale.test.ts` | redirecionamento, parâmetros com e sem prefixo, status 307 |
| `apps/web/__tests__/proxyAppZone.test.ts` | no `single`, `/en/dashboard` segue para o painel |
| `apps/web/__tests__/sitemap.test.ts`, `seo.test.ts`, `openGraph.test.ts`, `localeSegment.test.ts`, `languageSwitcher.test.tsx` | só publicados |
| `apps/{api,app,web}/__tests__` de config | importar `@/next.config` com lista inválida lança erro. Na web, em `nextConfigRewrites.test.ts`; no app, em `nextConfigImages.test.ts`; na `api`, `nextConfigLocales.test.ts` novo, no mesmo molde |
| `scripts/kickoff/__tests__/documents.test.mjs` | valor da variável; prompt com um e com dois idiomas |

### 8. O que o `/test` vai percorrer

A variável é lida no build, então cada configuração pede `build && start` novo.

| Configuração | O que medir |
|---|---|
| Sem a variável | Os três idiomas no seletor, sitemap com três URLs por página, `/en/pricing` responde 200 |
| `pt-br` | `curl -sI` em `/en/pricing?utm_source=x` nos dois apps; sitemap; `hreflang`; ausência do seletor |
| `pt-br,en` | `hreflang` com dois idiomas e `x-default`; `/es/...` redireciona; seletor com duas opções |
| `fr`; `en` sem idioma padrão | `pnpm --filter <app> build` sai com código 1 nos três apps |

Fluxos com `agent-browser`, em tema claro e escuro, em 390 px e 1440 px, com `pt-br` publicado:

1. Landing: cabeçalho e menu do celular sem o seletor e sem espaço vazio.
2. Painel no `split` (`Navbar`) e no `single` (`TopNavbar` e o menu do celular, sem borda órfã).
3. Entrada, confirmação de e-mail e onboarding de conta nova, com "1 de 1".
4. Preferências de uma conta com `en` salvo: sem campo de idioma, salvar tema funciona e `en` continua no documento.
5. `/en/reset-password?...` com token do emulador: chega à tela em português e o token funciona.

Depois, com `pt-br,en`, o seletor e as preferências nos dois idiomas. A conta com `es` salvo se produz pelo próprio
formulário numa build sem a variável, ou editando o documento no emulador.

Não dá para medir localmente: comportamento atrás do rewrite da Vercel, e-mail entregue pela Resend, checkout na Stripe
real e efeito na busca.

### 9. Critérios de aceite

- [ ] **Sem a variável, nada muda**
  Com `NEXT_PUBLIC_LAUNCH_LOCALES` ausente ou vazia, `/pt-br`, `/en` e `/es` respondem como antes, os seletores mostram
  três idiomas e o sitemap lista três URLs por página. A única diferença aceita é a landing manter os parâmetros ao
  acrescentar o prefixo de idioma.

- [ ] **Idioma desligado redireciona na landing**
  Com `pt-br` publicado, `GET /en/pricing?utm_source=x` responde 307 com `Location` em `/pt-br/pricing?utm_source=x`.
  Seguir o redirecionamento dá 200 em um salto, sem laço.

- [ ] **Link com token em idioma desligado funciona no painel**
  Com `pt-br` publicado e sem sessão, `/en/reset-password` com os parâmetros do link leva a `/pt-br/reset-password` com
  os mesmos parâmetros. A pessoa consegue concluir a troca de senha.

- [ ] **Os seletores acompanham a lista**
  Com `pt-br,en`, os seletores da landing e do painel mostram duas opções. Com `pt-br`, não aparecem no cabeçalho, no
  menu do celular, nas telas de entrada nem no onboarding, e não sobra borda ou espaço vazio.

- [ ] **Sitemap e `hreflang` só com os publicados**
  Com `pt-br`, nenhuma URL do `sitemap.xml` contém `/en` ou `/es`. Com `pt-br,en`, cada página declara `pt-br`, `en` e
  `x-default` no `hreflang`, e nenhuma cita `es`.

- [ ] **Quem salvou um idioma desligado não vê erro**
  Uma conta com `en` salvo entra num produto só em português e cai no painel em português. A aba de preferências abre
  sem o campo de idioma, salvar o tema funciona, e o documento continua com `en`.

- [ ] **E-mail e checkout caem no padrão**
  Com `pt-br` publicado, uma requisição com `locale: "en"` é aceita, sem erro de validação. O assunto, o corpo e os
  links do e-mail saem em português, e as URLs de retorno do checkout apontam para `/pt-br`.

- [ ] **Onboarding de um passo com um idioma**
  Com `pt-br` publicado, a conta nova vê "1 de 1", informa o nome e entra no painel. O documento fica com
  `completedAt` preenchido e a auditoria registra a conclusão.

- [ ] **Configuração inválida falha no build**
  Com `NEXT_PUBLIC_LAUNCH_LOCALES=fr`, ou `en` sem `NEXT_PUBLIC_DEFAULT_LOCALE`, o `next build` de `api`, `app` e `web`
  sai com código diferente de zero. A mensagem cita a variável, o valor recebido e o que corrigir.

- [ ] **A suíte passa com as variáveis do fork no ambiente**
  `NEXT_PUBLIC_DEFAULT_LOCALE=en NEXT_PUBLIC_LAUNCH_LOCALES=en pnpm turbo run test` termina sem falha. O teste de
  paridade continua cobrando os três idiomas.

- [ ] **O kickoff informa o valor**
  Com `pt-br` e `en` marcados, o `PRODUCT.md` traz `NEXT_PUBLIC_LAUNCH_LOCALES=pt-br,en`, e a interface mostra o mesmo
  valor. O texto gerado não diz mais que o seletor continua com os três.

## Etapa 2: blueprint técnico

### 10.1 `packages/internationalization/utils.ts`

`locales`, `Locale`, `LOCALE_REQUEST_HEADER` e `getDefaultLocale` não mudam. `getLocales` sai.

```ts
export function isSupportedLocale(value: unknown): value is Locale {
    return (
        typeof value === "string" &&
        (locales as readonly string[]).includes(value)
    );
}

function readLaunchLocales(): string[] {
    return (process.env.NEXT_PUBLIC_LAUNCH_LOCALES ?? "")
        .split(",")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);
}

/** The languages the product offers. `locales` is what the code can render. */
export function getPublishedLocales(): readonly Locale[] {
    const requested = readLaunchLocales();
    const published = locales.filter((locale) => requested.includes(locale));
    return published.length > 0 ? published : locales;
}

export function isPublishedLocale(value: unknown): value is Locale {
    return isSupportedLocale(value) && getPublishedLocales().includes(value);
}

export function hasLanguageChoice(): boolean {
    return getPublishedLocales().length > 1;
}

export function resolveLocale(value: string | null | undefined): Locale {
    if (isPublishedLocale(value)) {
        return value;
    }
    const fallback = getDefaultLocale();
    return isPublishedLocale(fallback) ? fallback : getPublishedLocales()[0];
}

export function toPublishedPath(
    pathname: string,
    preferredLocale: string | null | undefined
): { locale: Locale; pathname: string } {
    const segment = pathname.split("/")[1];
    if (isPublishedLocale(segment)) {
        return { locale: segment, pathname };
    }
    if (isSupportedLocale(segment)) {
        const locale = resolveLocale(null);
        return {
            locale,
            pathname: `/${locale}${pathname.slice(segment.length + 1)}`,
        };
    }
    const locale = resolveLocale(preferredLocale);
    return { locale, pathname: `/${locale}${pathname}` };
}

export function assertLaunchLocales(): void {
    const requested = readLaunchLocales();
    if (requested.length === 0) {
        return;
    }
    const unknown = requested.filter((entry) => !isSupportedLocale(entry));
    if (unknown.length > 0) {
        throw new Error(
            `NEXT_PUBLIC_LAUNCH_LOCALES has unknown languages: ${unknown.join(", ")}. Use a comma-separated list of: ${locales.join(", ")}.`
        );
    }
    const defaultLocale = getDefaultLocale();
    if (!requested.includes(defaultLocale)) {
        throw new Error(
            `The default language "${defaultLocale}" is not in NEXT_PUBLIC_LAUNCH_LOCALES (${requested.join(", ")}). Add it to the list or set NEXT_PUBLIC_DEFAULT_LOCALE to one of the listed languages.`
        );
    }
}
```

- `process.env.NEXT_PUBLIC_LAUNCH_LOCALES` é acesso literal, para o Next substituir o valor no bundle do cliente. É o
  padrão de `packages/next-config/brand.ts`, que também lê sem testar `typeof process`.
- São funções, e não constantes de módulo, para `vi.stubEnv` funcionar sem recarregar o módulo.
- Uma lista só com vírgulas ou espaços conta como vazia.
- Fora do build, valor desconhecido é ignorado. O erro é do `assertLaunchLocales`.

`server.ts`:

```diff
-function isSupportedLocale(value: string | null): value is Locale { ... }
 export async function getTranslations(locale: Locale) {
-    return globalTranslations[
-        isSupportedLocale(locale) ? locale : resolveLocale(undefined)
-    ];
+    return globalTranslations[resolveLocale(locale)];
 }
...
-    const locale = isSupportedLocale(urlLocale)
+    const locale = isPublishedLocale(urlLocale)
```

O comentário de `LOCALE_REQUEST_HEADER` (`utils.ts:7-10`) passa a dizer que o leitor valida contra os publicados.

### 10.2 Falha no build

Nos três `next.config.ts`, antes de montar a configuração:

```diff
+import { assertLaunchLocales } from "@repo/internationalization/utils";
...
+assertLaunchLocales();
```

A checagem roda em `next dev`, `next build` e `next start`. `apps/api/package.json` não declara
`@repo/internationalization`, mas o código dela já importa o pacote pelos `paths` do `tsconfig`. O app temporário
confirmou que o `next.config.ts` resolve o import da mesma forma, então a dependência não é acrescentada.

`packages/next-config/keys.ts` ganha `NEXT_PUBLIC_LAUNCH_LOCALES: z.string().optional()` com comentário e a linha em
`runtimeEnv`, como catálogo. Ele não valida, porque usa `skipValidation: true` (`:87`).

`turbo.json` não muda. O turbo infere as `NEXT_PUBLIC_*` pelo framework: com `NEXT_PUBLIC_LAUNCH_LOCALES=pt-br`, o
`--dry=json` devolveu hash diferente para `build` e `test` em `api`, `app`, `web`, `@repo/internationalization` e
`@repo/email`. Trocar a lista não reaproveita um build antigo do cache.

### 10.3 API

```diff
 // (shared)/lib/lifecycle-emails.ts
-const isLocale = (value: unknown): value is Locale => ...
     const chosen = profile.preferences?.locale;
-    if (isLocale(chosen)) {
-        return chosen;
+    if (isSupportedLocale(chosen)) {
+        return resolveLocale(chosen);
     }
-    const signUp = profile.lifecycleEmails?.locale;
-    return isLocale(signUp) ? signUp : resolveLocale(undefined);
+    return resolveLocale(profile.lifecycleEmails?.locale);

 // (shared)/mappers/waitlist-entry.mapper.ts
-            locale: resolveLocale(
-                typeof row.locale === "string" ? row.locale : null
-            ),
+            locale: isSupportedLocale(row.locale)
+                ? row.locale
+                : resolveLocale(null),

 // (shared)/lib/account-avatar.ts
-const DEFAULT_PREFERENCES: ResolvedUserPreferences = {
-    theme: "system", locale: "pt-br", reengagementEmails: true,
-};
+const defaultPreferences = (): ResolvedUserPreferences => ({
+    theme: "system",
+    locale: resolveLocale(null),
+    reengagementEmails: true,
+});

 // (shared)/lib/onboarding.ts
+const isStepOffered = (id: OnboardingStepId) =>
+    id !== "preferences" || hasLanguageChoice();
...
-    const nextStep = ONBOARDING_STEPS[currentIndex + 1];
+    const nextStep = ONBOARDING_STEPS.slice(currentIndex + 1).find(({ id }) =>
+        isStepOffered(id)
+    );
```

O passo "preferências" só existe para perguntar o idioma, regra que o código não deixa evidente. Um comentário curto em
`isStepOffered` cabe.

Resposta de `PATCH /account/onboarding` com um idioma publicado e corpo `{ "step": "profile", "outcome": "completed" }`:

```json
{ "data": { "step": "profile", "completedAt": "2026-12-24T12:00:00.000Z" } }
```

É o formato que a rota já devolve ao concluir (`account/onboarding/route.ts:68`).

### 10.4 Proxies

`apps/app/proxy.ts:237-256`:

```diff
-    const currentLocale = pathname.split("/")[1];
-    if (!(currentLocale && locales.includes(...))) {
-        const targetLocale = resolveLocale(request.cookies.get("x-locale")?.value);
-        const newUrl = new URL(`/${targetLocale}${pathname}${search}`, request.url);
-        cookieStore.set("x-locale", targetLocale, localeCookie);
-        return NextResponse.redirect(newUrl);
-    }
-    cookieStore.set("x-locale", currentLocale, localeCookie);
+    const { locale: currentLocale, pathname: publishedPath } = toPublishedPath(
+        pathname,
+        request.cookies.get("x-locale")?.value
+    );
+    cookieStore.set("x-locale", currentLocale, localeCookie);
+    if (publishedPath !== pathname) {
+        return NextResponse.redirect(
+            new URL(`${publishedPath}${search}`, request.url)
+        );
+    }
```

`apps/web/proxy.ts:167-188` recebe o mesmo trecho, lendo `search` de `request.nextUrl`. `rewriteToDefaultLocale` fica
como está.

### 10.5 Painel

```diff
 // shared/components/ui/LanguageSwitcher.tsx (a landing recebe o equivalente)
+    if (!hasLanguageChoice()) {
+        return null;
+    }
...
-                    .filter((lang) => availableLocales.includes(...))
+                    .filter((lang) => isPublishedLocale(lang.value))

 // shared/components/ui/TopNavbar.tsx, nos dois blocos
-                <div className="hidden sm:flex">
-                    <LanguageSwitcher icon triggerProps={ICON_BUTTON_PROPS} />
-                </div>
+                {hasLanguageChoice() ? (
+                    <div className="hidden sm:flex">
+                        <LanguageSwitcher icon triggerProps={ICON_BUTTON_PROPS} />
+                    </div>
+                ) : null}

 // AccountPreferencesForm.tsx
-            locale: "pt-br",
+            locale: resolveLocale(null),
...
-                locale: account.preferences.locale,
+                locale: resolveLocale(account.preferences.locale),
...
-    const onSubmit = (values) => {
-        updatePreferencesMutation.mutate({ preferences: values }, ...
+    const onSubmit = (values) => {
+        const { locale, ...withoutLocale } = values;
+        updatePreferencesMutation.mutate(
+            { preferences: canChooseLanguage ? values : withoutLocale }, ...
...
+                        {canChooseLanguage ? ( <div ...><HookFormSelect name="locale" ... /></div> ) : null}

 // shared/lib/postLoginNavigation.ts
-const localeValues = ["pt-br", "en", "es"];
-    return typeof locale === "string" && localeValues.includes(locale) ? locale : null;
+    return isSupportedLocale(locale) ? resolveLocale(locale) : null;

 // shared/lib/onboarding.ts
+export const offeredOnboardingSteps = () =>
+    ONBOARDING_STEPS.filter(({ id }) => id !== "preferences" || hasLanguageChoice());

 // lib/server/onboarding.ts
-    return state?.completedAt === null ? state : null;
+    const isOwed =
+        state?.completedAt === null &&
+        offeredOnboardingSteps().some(({ id }) => id === state.step);
+    return isOwed ? state : null;
```

- A página `/onboarding` já redireciona para o painel quando `resolvePendingOnboarding` devolve `null`, então não muda.
- `OnboardingClient.tsx:60-66,108-111` calcula posição, total e último passo sobre `offeredOnboardingSteps()`.
- `OnboardingPreferencesStep.tsx:18-22` filtra as opções por `isPublishedLocale`.
- `isOnboardingPending` (`onboarding.ts:49`) não tem consumidor e não é tocada.

### 10.6 Landing

```diff
 // app/[locale]/layout.tsx e opengraph-image.tsx
-    locales.map((locale) => ({ locale }))
+    getPublishedLocales().map((locale) => ({ locale }))

 // app/sitemap.ts e shared/lib/seo.ts
-        locales.map(...)
+        getPublishedLocales().map(...)

 // shared/lib/localeSegment.ts
-    if (!locales.includes(value as Locale)) {
+    if (!isPublishedLocale(value)) {
         notFound();
     }
```

O nome `ensureSupportedLocale` fica, para não mexer nos chamadores.

### 10.7 Variáveis e documentação

| Var | Apps | Prod | O que muda | Vazia |
|---|---|---|---|---|
| `NEXT_PUBLIC_LAUNCH_LOCALES` | api, app, web | opcional | Idiomas publicados, separados por vírgula. Mesmo valor nos três; lida no build | Os três no ar |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | **api**, app, web | obrigatória quando a lista não tem `pt-br` | Idioma padrão | `pt-br` |

| Arquivo | Mudança |
|---|---|
| `apps/{api,app,web}/.env.example` | As duas variáveis, vazias, com comentário. Hoje nenhum cita `NEXT_PUBLIC_DEFAULT_LOCALE` |
| `docs/FORKING.md:289-298` | "Mantenha as chaves" continua; o motivo passa a ser a paridade, com a variável como forma de desligar. §3.4 vira "Idioma padrão e idiomas publicados" |
| `docs/FORKING.md:639-640` | Onboarding sem o passo de idioma quando há um só; linha nova da variável e `api` na do padrão |
| `docs/SETUP.md:103-104` | As duas variáveis |
| `docs/ARCHITECTURE.md:103-105` | Suportado e publicado; o header aceita só publicados |
| `docs/delivery/03-product-quality.md:208,331-332` | "cada idioma publicado" no lugar de "três idiomas"; idioma não atendido se desliga pela variável |
| `docs/PRE-PRODUCTION.md` | Item novo na faixa "só se o fork usa": variáveis nos três projetos, novo deploy e reenvio do sitemap |
| `.claude/skills/i18n-sync/SKILL.md:14` | Lista o que oferece idioma ao usuário com `getPublishedLocales`, e valida entrada com `locales` |
| `.claude/commands/kickoff.md:204-208` | §5.6 |

### 10.8 Ordem de implementação e commits

Cada linha é um commit, com os testes junto.

1. `feat(internationalization): separate published locales from supported ones` (inclui o isolamento do pacote)
2. `feat(next-config): declare the launch locales variable`
3. `test(email): cover unpublished locales and isolate locale variables`
4. `feat(api): validate launch locales at build time` (config, `.env.example`, isolamento)
5. `feat(api): fall back to the default locale in lifecycle emails and preferences` (inclui o mapper)
6. `feat(api): complete onboarding without the language step when there is one locale`
7. `feat(app): redirect unpublished locales and validate them at build time`
8. `feat(app): offer only published locales in the switcher and preferences` (inclui o pós-login)
9. `feat(app): drop the onboarding language step when there is one locale`
10. `feat(web): redirect unpublished locales and keep the query string` (config, `.env.example`, isolamento)
11. `feat(web): publish only launch locales in the switcher and SEO metadata`
12. `feat: show the launch locales variable in the kickoff`
13. `docs: document launch locales`
14. `docs(features): launch-locales`

Os commits 6 e 9 precisam ir ao ar juntos. Só com o 9, o total mostraria "1 de 1" e a API ainda pediria o segundo
passo.

Gates antes do `/review`: `pnpm check`, `typecheck` dos workspaces tocados, os testes deles, `pnpm kickoff:test` (68
passam hoje) e `pnpm turbo run test` com as duas variáveis definidas no ambiente.

## 11. Decisões tomadas

| # | Decisão | Alternativa descartada | Regra | Produto? |
|---|---|---|---|---|
| 1 | Variável `NEXT_PUBLIC_LAUNCH_LOCALES`, lista separada por vírgula | `NEXT_PUBLIC_PUBLISHED_LOCALES`: não casa com o `launchLocales` do kickoff | `repo_pattern` | sim, nome visível |
| 2 | Vazia, com espaços ou só vírgulas equivale a ausente | Tratar como erro: contraria "string vazia é ausência" | `policy` | não |
| 3 | Idioma desconhecido na lista falha no build | Ignorar em silêncio: `pt-bt` publicaria os três | `spec` (por extensão do erro claro) | não |
| 4 | `en` sozinho, sem idioma padrão definido, falha no build | Deduzir o padrão pelo primeiro da lista: esconderia a divergência com o `pt-br` do código | `spec` | não |
| 5 | Checagem no `next.config.ts` dos três apps | `keys.ts` com validação: `skipValidation` está ligado e desligá-lo afeta as outras variáveis | `least_impact` | não |
| 6 | A landing preserva os parâmetros também em URL sem prefixo, mesmo sem a variável | Preservar só no idioma desligado: manteria a perda de `utm` em `/` | `policy` (defeito no caminho) | sim |
| 7 | Idioma desligado vai ao padrão, não ao cookie | Usar o cookie, como na URL sem prefixo | `spec` | não |
| 8 | Com um idioma, o passo de idioma do onboarding não existe | Select de uma opção; pular pelo cliente com requisição extra | `spec` (oferecer só publicados) e `least_impact` | sim, escopo |
| 9 | Com um idioma, salvar preferências não altera o idioma gravado | Gravar o padrão: apagaria a escolha da pessoa | `least_impact` | sim |
| 10 | Com dois ou mais, salvar grava o idioma visível | Enviar só campo alterado: muda o contrato do formulário | `repo_pattern` | não |
| 11 | O CSV da lista de espera mantém o idioma do cadastro | Deixar `resolveLocale` agir: dado errado no relatório | `least_impact` | não |
| 12 | Escolha desligada vira o padrão no e-mail, sem recorrer ao idioma do cadastro | Usar o do cadastro, se publicado | `spec` | não |
| 13 | `x-default` e `hreflang` continuam com um idioma só | Omitir os dois: caso especial sem ganho | `least_impact` | não |
| 14 | Schemas da API e dos formulários aceitam os três | Validar contra os publicados | `spec` | não |
| 15 | Isolar as duas variáveis nos testes de cinco workspaces | Isolar em todos: os demais não falharam | `repo_pattern` | não |
| 16 | `resolvePreferences` usa o padrão configurado | Manter `"pt-br"`: gravaria um idioma que pode estar desligado | `policy` (defeito no caminho) | não |

## 12. Riscos

- **Valores diferentes entre os apps.** A API com outra lista mandaria links num idioma que o painel redireciona. O
  link continua funcionando; a documentação pede o mesmo valor.
- **Mudar a lista exige novo deploy dos três apps.** Abas abertas seguem com o bundle antigo até recarregar.
- **Idioma já indexado perde as páginas na busca.** O 307 atende quem tem o link.
- **`client-dictionary-splitting`** mexe no mesmo pacote e não deve rodar em paralelo.

### Suposições a confirmar

- O Next substitui o valor no bundle do cliente. É o mesmo padrão de `brand.ts`, mas não medi com esta variável. O
  `/test` confirma pelo sumiço do seletor após a hidratação.
- No `single` atrás do rewrite da Vercel, o redirecionamento do painel fica no domínio público. Li isso no código do
  Next e não executei.

## 13. Pendências de infra

- Definir `NEXT_PUBLIC_LAUNCH_LOCALES` com o mesmo valor nos projetos de `api`, `app` e `web`, e publicar os três.
- Definir `NEXT_PUBLIC_DEFAULT_LOCALE` também no projeto da `api` quando a lista não tiver `pt-br`.
- Reenviar o `sitemap.xml` no Search Console depois de desligar um idioma já indexado.

Nenhuma bloqueia a entrega: sem as variáveis, o produto fica como está.

## 14. Perguntas em aberto

Nenhuma. As decisões 1, 6, 8 e 9 são de produto e podem ser revistas sem refazer o resto.
