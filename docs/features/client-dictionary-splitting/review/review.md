# Revisão: enviar ao navegador só o idioma e o app em uso

Segunda revisão, sobre `git diff origin/main...HEAD` (55 arquivos, base `766163d1`). Nada bloqueia a entrega. O
retrabalho do nome longo no `global-error` está certo pela leitura, e um ajuste pequeno entrou nos dois arquivos. A
medição em 390 px continua com o `/test`. O registro da primeira revisão está no fim do arquivo.

## Branch

`feat/client-dictionary-splitting`, criada pelo board a partir de `main` e reutilizada. Não é protegida e passa no regex
de nome. `origin/main` já está integrada.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟢 | `apps/app/app/global-error.tsx:84`, `apps/web/app/global-error.tsx:84` | O link com o nome do produto não tinha `translate="no"`, que a barra do painel (`TopNavbar.tsx:220`) e o cabeçalho da landing (`header/index.tsx:179`) já usam. O tradutor do navegador podia traduzir a marca. | Corrigido |
| 🟢 | `packages/internationalization/client.ts:73-78` | Se a busca do caminho reserva do `LocaleProvider` falhar, a tela fica no idioma anterior, e o provider só tenta de novo quando o segmento da URL mudar. Só uma URL montada à mão chega aqui. | Registrado |
| 🟢 | `apps/app/shared/lib/localeNavigation.ts:30` | Quem escolhe outro idioma e abre outra página antes de o download terminar volta ao caminho de onde clicou. Vem da primeira revisão. | Registrado |

### Retrabalho do `global-error`

- O nome do produto aparece num ramo só, o sem textos. O cartão usa `title`, `description`, `retry` e `goHome`, que não
  citam a marca.
- `twMerge` com as classes reais de `button.tsx` remove `whitespace-nowrap`, `h-11` e `text-sm`. O link fica com
  `whitespace-normal h-auto min-h-11 max-w-full py-2 wrap-anywhere`.
- No CSS que o Tailwind 4.1.16 gera, `.whitespace-nowrap` vem depois de `.whitespace-normal`. Sem o `cn()`, a correção
  não teria efeito, como o handoff diz.
- Palavra única: `overflow-wrap: anywhere` entra no cálculo da largura mínima. O `div` é item flex do `main` e tem
  `min-width: auto`; com essa regra ele encolhe até a largura disponível, e `min-w-0` não é necessário.
- O texto do link é um item flex anônimo e herda `overflow-wrap` e `text-align` do link e do contêiner.
- `docs/DESIGN.md`: o link mantém `pressable`, foco visível, tokens e altura mínima de 44 px. A mudança não traz
  animação nem cor nova.

O `security-audit`, em modo de orientação sobre o diff, não encontrou achado. As rotas `/api/dictionary/*` são estáticas,
aceitam três idiomas, ignoram a requisição e devolvem textos que já eram públicos no JavaScript. O registro do servidor
guarda conteúdo igual para todos. Os destinos de `window.location.assign` começam com `/<idioma>` ou passaram por
`postAuthRedirectTarget`.

O `web-design-guidelines` nos três arquivos de interface trouxe só o `translate="no"`. O `sloplint` repete 3 `FAIL` 26a e
6 `REFLEX` 26b; a dispensa procede, porque foco, press e disabled vêm de `button.tsx:8`. O `/code-review` nativo não
rodou: a leitura do diff foi feita diretamente.

## Raio de impacto

- Nenhuma leitura de dicionário acontece em escopo de módulo nos apps nem nos pacotes. Agora que `getDictionary()` lança
  erro sem registro, esse seria o caso a quebrar.
- `LocaleProvider` só é montado nos dois root layouts, e os dois passam `app` e `clientDictionary`. Fora dele, só os
  `global-error.tsx` leem textos, por `useStandaloneDictionary`.
- `apps/api` não usa `FormattedError` nem `handleClientError`. Os dois `proxy.ts` usam só `handleClientError`, que
  responde com mensagem fixa.
- O interceptor do SDK (`packages/sdk/src/client/base.ts:86`) cria `FormattedError` sem idioma e agora segue o ativo.
- `/api/dictionary/app` em `APP_ZONE_PATH_PREFIXES` não captura `/api/dictionary/web`; `appLayout.test.ts` cobre os dois.
- O retrabalho muda duas telas e nenhum pacote. `buttonVariants` ficou igual.

## Correções aplicadas

- `apps/app/app/global-error.tsx`: `translate="no"` no link com o nome do produto.
- `apps/web/app/global-error.tsx`: o mesmo.

## Verificar no `/test`

Para chegar ao ramo sem textos: worktree temporário com um `throw` no root layout, build de produção e
`*/api/dictionary/*` abortada antes de carregar a página. Repetir nos dois apps, em claro e escuro.

1. `NEXT_PUBLIC_APP_NAME="Plataforma de Agendamentos Inteligentes do Brasil"` em 390 px: link com até 342 px, texto
   centralizado em mais de uma linha e `document.documentElement.scrollWidth` igual a 390.
2. `NEXT_PUBLIC_APP_NAME` com 60 letras sem espaço, em 390 e 320 px: quebra no meio da palavra, sem rolagem horizontal.
3. Nome padrão: link em uma linha, com 44 px de altura.
4. Foco por teclado no link de duas linhas: anel visível e sem corte.
5. Com os textos disponíveis, o cartão continua igual em 390 px.
6. Suítes de `app` e `web`: não rodaram depois do `translate="no"`.

Os outros 17 critérios passaram no `/test` anterior, e o código deles não mudou desde então.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Preferências e onboarding com idioma não carregado | continua aberta como teste de componente; o comportamento passou no navegador |
| Dois cliques seguidos em idiomas diferentes, com falha do primeiro | fechada por `localeNavigation.test.ts` |
| Efeito do `LocaleProvider` com segmento não registrado | fechada por `localeProviderLoad.test.tsx`; a falha da busca segue sem teste |
| `useStandaloneDictionary` no servidor com o registro preenchido | fechada por `standaloneDictionary.test.ts` |
| `findTranslationImports` com componente montado só por arquivo de servidor | fechada por `clientImportGraph.test.ts` |
| Quebra de linha do nome longo no `global-error` | fora de escopo no Vitest: o jsdom não mede layout |

## Decisões

| Decisão | Regra | Produto? |
|---|---|---|
| Marcar o nome do produto com `translate="no"` no `global-error`. | padrão do repositório | não |
| Manter as classes de quebra de linha nos dois `global-error.tsx`, sem mudar `buttonVariants`. Só esse link mostra texto de tamanho livre nesse estado, e mudar a base atingiria todos os botões. | menor impacto | não |
| Deixar o caminho reserva do `LocaleProvider` sem nova tentativa. | menor impacto | não |
| Continuar sem editar `apps/app/CLAUDE.md`, `AGENTS.md` e a skill `i18n-sync`. O texto sugerido está no handoff. | menor impacto | não |

As decisões da primeira revisão continuam valendo, com uma correção: o `/test` mostrou que `500.html` e
`_global-error.html` são a tela embutida do Next, então o `global-error` do repositório não é prerenderizado. O `null` no
servidor em `useStandaloneDictionary` fica como proteção e tem teste.

## Corte da spec

A implementação corresponde aos sete itens do corte. O peso está medido no relatório do `/test`: 72,3 KB líquidos a menos
na landing em `pt-br`, contra o mínimo de 25 KB.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1540 arquivos, sem erro |
| `pnpm turbo run typecheck` | 15 de 15 tarefas |
| `pnpm --filter @repo/internationalization test` | 12 arquivos, 84 testes, inclui a paridade |

`check` e `typecheck` rodaram de novo depois das correções. O teste de paridade rodou antes delas, que não tocam o pacote.

## Plano de commits

1. `fix(app): keep the product name untranslated on the fallback error page`: `apps/app/app/global-error.tsx`
2. `fix(web): keep the product name untranslated on the fallback error page`: `apps/web/app/global-error.tsx`
3. `docs(features): client-dictionary-splitting`: `docs/features/client-dictionary-splitting/review/review.md`,
   `docs/features/client-dictionary-splitting/STATE.md`

## Commits realizados

Enviados para `origin/feat/client-dictionary-splitting`:

- `5b5f2cc1` fix(app): keep the product name untranslated on the fallback error page
- `34c9f689` fix(web): keep the product name untranslated on the fallback error page
- `docs(features): client-dictionary-splitting`, o commit que contém este arquivo

## Primeira revisão (até `f6727493`)

Nenhum achado bloqueia a entrega. Três problemas foram corrigidos no código e dois trechos de documentação foram
atualizados. A revisão leu o código e rodou só os gates estáticos: nenhum app foi iniciado e nenhuma tela foi aberta.

### Branch

`feat/client-dictionary-splitting`, criada pelo board a partir de `main` e reutilizada. Não é protegida e passa no
regex de nome. Segue o `branchPattern: feat/{slug}` do `.kanban/board.yml`.

### Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `packages/internationalization/testing/clientImportGraph.ts:169` (antes da correção) | O teste de grafo partia só dos arquivos `"use client"` dentro do app. Componentes de cliente dos pacotes montados por um layout do servidor ficavam de fora. Com o import de `translations/global` simulado em `packages/analytics/provider.tsx` ou em `cookie-consent.tsx`, o teste passava nos dois apps; em `design-system/providers/base.tsx`, passava na web. | Corrigido |
| 🟡 | `apps/app/shared/lib/localeNavigation.ts:19` (antes da correção) | A proteção "vale o último clique" cobria só o download que dava certo. Escolher Español com a rede lenta, escolher English em seguida e o pedido de `es` falhar por último fazia `window.location.assign("/es/...")` desfazer a escolha. | Corrigido |
| 🟡 | `packages/internationalization/client.ts:159` (antes da correção) | `useStandaloneDictionary` lia o registro também no servidor. O Next prerenderiza `/_global-error` e copia o resultado para `500.html`; se o mesmo processo já tivesse renderizado outra página, o HTML poderia sair com os textos, e o navegador, com o registro vazio, começaria pelo "500". Hidratação divergente, dependente da ordem do build. | Corrigido |
| 🟡 | `packages/internationalization/client.ts:67-82` | O caminho reserva do `LocaleProvider` (URL em idioma não registrado) atualiza só quem lê o contexto. Quem usa `getDictionary()` no painel já montou com o idioma antigo e não re-renderiza, então a tela mistura idiomas. O plano dizia que esse caminho "re-renderiza". | Não corrigido, ver decisões |
| 🟢 | `apps/app/shared/lib/localeNavigation.ts:30` | Se a pessoa escolhe outro idioma e abre outra página antes de o download terminar, a navegação de idioma a leva de volta ao caminho de onde clicou. | Registrado |
| 🟢 | `apps/app/app/global-error.tsx:74`, `apps/web/app/global-error.tsx:74` | O link com o nome do produto usa `whitespace-nowrap`, e um nome longo pode passar da largura em 390 px. | Verificar no `/test` |

O `security-audit`, em modo de orientação sobre o diff, não encontrou achado. As rotas `/api/dictionary/*` são estáticas,
aceitam três valores e devolvem textos que já estavam no JavaScript público, inclusive os do painel admin. O registro do
servidor guarda conteúdo igual para todos, e o idioma de cada requisição vem do contexto React. Os destinos de
`window.location.assign` começam com `/<idioma>` ou já passaram por `postAuthRedirectTarget`.

O `web-design-guidelines` nos três arquivos de UI não trouxe outro problema. O `sloplint` repete os 3 `FAIL` 26a do
handoff, e a dispensa procede: o foco visível vem de `button.tsx:8`.

### O que a leitura confirmou

- SSR concorrente: `setActiveBrowserLocale` não faz nada no servidor, e com `clientDictionary` o provider usa o idioma da
  prop. Dois idiomas ao mesmo tempo não se misturam.
- Ordem de registro: o `LocaleProvider` registra no próprio render, antes dos filhos, no servidor e no navegador. Fora
  dele só há o `DocumentLangSync`, que não lê textos.
- `FormattedError` sem provedor: nenhum código da `apps/api` nem de `lib/server` o constrói. Os dois `proxy.ts` usam só
  `handleClientError`, que devolve uma mensagem fixa para erro comum. O interceptor do SDK (`base.ts:86`) roda no
  navegador e segue o idioma ativo.
- Nenhum arquivo da app lê `apps.web`, nenhum da web lê `apps.app` e nenhum código de cliente lê `packages.email`.
- Proxy e layout `single`: `/api/*` sai do proxy da app antes da checagem de sessão, a CSP permite a própria origem e
  `/api/dictionary/app` está em `APP_ZONE_PATH_PREFIXES`.
- Login, segundo fator e confirmação de e-mail trocam de idioma com carga completa (`window.location.replace`).
- Deploy no meio da sessão: o painel troca de idioma com `router.push`, e o segmento da URL só muda quando a navegação
  termina. O comportamento com build diferente depende do Next e vai para o `/test`.
- `turbo.json`: `test` depende de `^test`, então mudar um pacote invalida o cache do teste de grafo dos apps.

### Correções aplicadas

- `packages/internationalization/testing/clientImportGraph.ts`: `clientRoots` também percorre os arquivos de servidor do
  app e inclui os componentes de cliente que eles montam. As raízes passam de 121 para 133 na app e de 15 para 21 na web.
  Com o import simulado em memória, os seis arquivos testados são acusados nos dois apps; sem ele, nenhuma cadeia.
- `apps/app/shared/lib/localeNavigation.ts`: contador de pedidos. Só o último navega, com download concluído ou com falha.
  Vale para o seletor, as preferências e o onboarding.
- `apps/app/shared/components/ui/LanguageSwitcher.tsx`: sai o `useRef`, coberto pela regra acima.
- `packages/internationalization/client.ts`: `useStandaloneDictionary` devolve `null` no servidor.
- `docs/ARCHITECTURE.md`: descreve as raízes novas do teste de grafo.
- `docs/RESEARCH-tanstack-vs-next.md`: a seção 5 ainda pedia o que esta feature entrega.

### Raio de impacto

- `getDictionary`, `useDictionary`, `getDictionaryForLocale` e `FormattedError` mantêm assinatura para os 137 arquivos que
  os usam. Os quatro usos diretos de `getDictionaryForLocale` no painel recebem o idioma da URL.
- `useStandaloneDictionary` tem dois consumidores, os `global-error.tsx`. `navigateInLocale` tem três.
- `auth`, `design-system` e `analytics` leem pelo mesmo registro. `packages/email` e `apps/e2e` importam o dicionário
  completo e não vão para o navegador.

### Verificar no `/test`

1. Painel logado: trocar de idioma pelo seletor. Menu, barra, breadcrumb e menu da conta no idioma novo, sem texto antigo.
2. Escolher Español com `/api/dictionary/app/es` atrasada, escolher English e fazer o pedido de `es` falhar. A tela termina
   em `/en`. Repetir com o pedido de `es` concluindo por último.
3. Bloquear `/api/dictionary/app/*` e trocar de idioma: carga completa no idioma novo.
4. Trocar o idioma por Conta > Preferências e no fim do onboarding. Voltar e Avançar depois.
5. Servir o build de produção e abrir `/_global-error` (ou `500.html`) nos dois apps: "500" primeiro, depois o cartão, e
   nenhum erro de hidratação no console.
6. `global-error` com os textos registrados e com a busca bloqueada, em 390 px, claro e escuro, com nome de produto longo.
7. Toast de erro da API nos três idiomas, antes e depois de trocar.
8. Trocar de idioma num documento aberto antes de um build novo: carga completa, sem tela de erro.
9. `/api/dictionary/{app,web}/es`: status, `Cache-Control` e `ETag`; `/fr` com 404. No `single`, a mesma rota da app pelo
   domínio da landing.
10. Banner de cookies do painel depois de trocar pelo seletor. O `locale` vem do root layout, então deve ficar no idioma
    anterior até a próxima carga, como já acontecia.
11. Procurar um texto só do espanhol em tudo o que `/pt-br` baixa, na landing e no dashboard. Medir HTML e RSC do
    dashboard com sessão, o prefetch da home e um `router.refresh()`, que reenvia o dicionário.
12. 404 da landing, 404 da raiz da app, impersonação e troca de painel depois de mudar o idioma.

Os números de peso e o smoke do handoff não foram remedidos aqui.

### Lacunas de teste

| Lacuna | Situação |
|---|---|
| Preferências e onboarding com idioma não carregado | aberta |
| Dois cliques seguidos em idiomas diferentes | aberta; agora inclui a falha do primeiro pedido |
| Efeito do `LocaleProvider` com segmento não registrado | aberta |
| `useStandaloneDictionary` no servidor com o registro preenchido | nova; precisa de ambiente `node` e `renderToString` |
| `findTranslationImports` com um app de exemplo em que só um arquivo de servidor monta o componente de cliente | nova |

### Decisões

| Decisão | Regra | Produto? |
|---|---|---|
| Manter o caminho reserva do `LocaleProvider` como está. Só uma URL montada à mão, como `/pt-br/onboarding?redirect=/es/entities`, chega a ele. Remontar a árvore apagaria o cache de consultas e o estado do painel. Um fork que crie outra navegação entre idiomas deve usar `navigateInLocale`. | menor impacto | não |
| `global-error` prerenderizado sai sempre com "500" e o nome do produto, e os textos chegam pelo navegador. Segue o estado sem textos já definido no plano. | menor impacto | sim, texto visível |
| Não editar `apps/app/CLAUDE.md`, `AGENTS.md` nem a skill `i18n-sync`. Continua pendente; o texto sugerido está no handoff. | menor impacto | não |
| Manter `fetch` direto para `/api/dictionary/*`. É um arquivo estático do próprio front, fora da `apps/api`, e o SDK aponta para outra origem. | padrão do repositório | não |

### Corte da spec

A implementação corresponde aos sete itens do corte. O peso de JavaScript do dashboard está no handoff; falta o HTML com
sessão, que o item 11 acima cobre.

### Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1536 arquivos, sem erro |
| `pnpm turbo run typecheck` | 15 de 15 tarefas |
| `pnpm --filter @repo/internationalization test` | 10 arquivos, 82 testes, inclui a paridade |

As suítes da app e da web não rodaram depois das correções.

### Plano de commits

1. `fix(internationalization): cover server-mounted client files and the prerendered error page`:
   `packages/internationalization/client.ts`, `packages/internationalization/testing/clientImportGraph.ts`
2. `fix(app): ignore a superseded language switch when its download fails`:
   `apps/app/shared/lib/localeNavigation.ts`, `apps/app/shared/components/ui/LanguageSwitcher.tsx`
3. `docs: update the client dictionary notes`:
   `docs/ARCHITECTURE.md`, `docs/RESEARCH-tanstack-vs-next.md`
4. `docs(features): client-dictionary-splitting`:
   `docs/features/client-dictionary-splitting/review/review.md`, `docs/features/client-dictionary-splitting/STATE.md`

### Commits realizados

Enviados para `origin/feat/client-dictionary-splitting`:

- `6fac9a54` fix(internationalization): cover server-mounted client files and the prerendered error page
- `6d2b5b65` fix(app): ignore a superseded language switch when its download fails
- `4c5dd9a7` docs: update the client dictionary notes
- `docs(features): client-dictionary-splitting`, o commit que contém este arquivo
