# Revisão: enviar ao navegador só o idioma e o app em uso

Nenhum achado bloqueia a entrega. Três problemas foram corrigidos no código e dois trechos de documentação foram
atualizados. A revisão leu o código e rodou só os gates estáticos: nenhum app foi iniciado e nenhuma tela foi aberta.

## Branch

`feat/client-dictionary-splitting`, criada pelo board a partir de `main` e reutilizada. Não é protegida e passa no
regex de nome. Segue o `branchPattern: feat/{slug}` do `.kanban/board.yml`.

## Achados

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

## O que a leitura confirmou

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

## Correções aplicadas

- `packages/internationalization/testing/clientImportGraph.ts`: `clientRoots` também percorre os arquivos de servidor do
  app e inclui os componentes de cliente que eles montam. As raízes passam de 121 para 133 na app e de 15 para 21 na web.
  Com o import simulado em memória, os seis arquivos testados são acusados nos dois apps; sem ele, nenhuma cadeia.
- `apps/app/shared/lib/localeNavigation.ts`: contador de pedidos. Só o último navega, com download concluído ou com falha.
  Vale para o seletor, as preferências e o onboarding.
- `apps/app/shared/components/ui/LanguageSwitcher.tsx`: sai o `useRef`, coberto pela regra acima.
- `packages/internationalization/client.ts`: `useStandaloneDictionary` devolve `null` no servidor.
- `docs/ARCHITECTURE.md`: descreve as raízes novas do teste de grafo.
- `docs/RESEARCH-tanstack-vs-next.md`: a seção 5 ainda pedia o que esta feature entrega.

## Raio de impacto

- `getDictionary`, `useDictionary`, `getDictionaryForLocale` e `FormattedError` mantêm assinatura para os 137 arquivos que
  os usam. Os quatro usos diretos de `getDictionaryForLocale` no painel recebem o idioma da URL.
- `useStandaloneDictionary` tem dois consumidores, os `global-error.tsx`. `navigateInLocale` tem três.
- `auth`, `design-system` e `analytics` leem pelo mesmo registro. `packages/email` e `apps/e2e` importam o dicionário
  completo e não vão para o navegador.

## Verificar no `/test`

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

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| Preferências e onboarding com idioma não carregado | aberta |
| Dois cliques seguidos em idiomas diferentes | aberta; agora inclui a falha do primeiro pedido |
| Efeito do `LocaleProvider` com segmento não registrado | aberta |
| `useStandaloneDictionary` no servidor com o registro preenchido | nova; precisa de ambiente `node` e `renderToString` |
| `findTranslationImports` com um app de exemplo em que só um arquivo de servidor monta o componente de cliente | nova |

## Decisões

| Decisão | Regra | Produto? |
|---|---|---|
| Manter o caminho reserva do `LocaleProvider` como está. Só uma URL montada à mão, como `/pt-br/onboarding?redirect=/es/entities`, chega a ele. Remontar a árvore apagaria o cache de consultas e o estado do painel. Um fork que crie outra navegação entre idiomas deve usar `navigateInLocale`. | menor impacto | não |
| `global-error` prerenderizado sai sempre com "500" e o nome do produto, e os textos chegam pelo navegador. Segue o estado sem textos já definido no plano. | menor impacto | sim, texto visível |
| Não editar `apps/app/CLAUDE.md`, `AGENTS.md` nem a skill `i18n-sync`. Continua pendente; o texto sugerido está no handoff. | menor impacto | não |
| Manter `fetch` direto para `/api/dictionary/*`. É um arquivo estático do próprio front, fora da `apps/api`, e o SDK aponta para outra origem. | padrão do repositório | não |

## Corte da spec

A implementação corresponde aos sete itens do corte. O peso de JavaScript do dashboard está no handoff; falta o HTML com
sessão, que o item 11 acima cobre.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1536 arquivos, sem erro |
| `pnpm turbo run typecheck` | 15 de 15 tarefas |
| `pnpm --filter @repo/internationalization test` | 10 arquivos, 82 testes, inclui a paridade |

As suítes da app e da web não rodaram depois das correções.

## Plano de commits

1. `fix(internationalization): cover server-mounted client files and the prerendered error page`:
   `packages/internationalization/client.ts`, `packages/internationalization/testing/clientImportGraph.ts`
2. `fix(app): ignore a superseded language switch when its download fails`:
   `apps/app/shared/lib/localeNavigation.ts`, `apps/app/shared/components/ui/LanguageSwitcher.tsx`
3. `docs: update the client dictionary notes`:
   `docs/ARCHITECTURE.md`, `docs/RESEARCH-tanstack-vs-next.md`
4. `docs(features): client-dictionary-splitting`:
   `docs/features/client-dictionary-splitting/review/review.md`, `docs/features/client-dictionary-splitting/STATE.md`

## Commits realizados

Enviados para `origin/feat/client-dictionary-splitting`:

- `6fac9a54` fix(internationalization): cover server-mounted client files and the prerendered error page
- `6d2b5b65` fix(app): ignore a superseded language switch when its download fails
- `4c5dd9a7` docs: update the client dictionary notes
- `docs(features): client-dictionary-splitting`, o commit que contém este arquivo
