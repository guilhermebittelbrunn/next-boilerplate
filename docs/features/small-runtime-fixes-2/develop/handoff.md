# Handoff do develop: small-runtime-fixes-2

Cinco correções pequenas, uma por item do plano. Nenhuma rota, contrato do SDK, `error.code` de API ou
chave de tradução nova. Nada foi commitado; tudo está no working tree.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| A. `Home` da landing recusa segmento que não é idioma | `apps/web/app/[locale]/(home)/page.tsx`, `apps/web/__tests__/localeSegment.test.ts` |
| B. Região `aria-live` do paginador se esvazia | `packages/design-system/components/ui/table.tsx`, `packages/design-system/__tests__/tablePagination.test.tsx` |
| C. `apiClient` da app recusa chamadas sem `NEXT_PUBLIC_API_URL` | `apps/app/shared/lib/client.ts`, `apps/app/__tests__/apiClientUrl.test.ts` (novo), `apps/app/package.json`, `pnpm-lock.yaml` |
| D. Dev sem Firebase segue o modo degradado de produção | `packages/auth/client.ts`, `packages/auth/__tests__/firebaseClient.test.ts`, `docs/SETUP.md` |
| E. Proxy da landing deixa passar `/-/` | `apps/web/proxy.ts`, `apps/web/__tests__/proxyLocale.test.ts` |

Os arquivos de outras features que já estavam no working tree não foram tocados. A exceção é o
`pnpm-lock.yaml`, que a feature `docs-and-manifest-hygiene` já tinha alterado (9 linhas); este item soma
3 linhas a ele, descritas abaixo.

## O que mudou, item a item

**A.** `Home` recebe `params` e chama `ensureSupportedLocale` antes de `getDictionary`, como o
`generateMetadata` ao lado. Teste novo `describe("home page")`: `favicon.ico` e `api` lançam
`NEXT_NOT_FOUND` sem chamar `getDictionary`; `pt-br` resolve, sem `notFound` e com uma chamada ao
dicionário. O caso positivo coube sem mocks extras porque `Home` devolve elementos sem renderizar as seções.

**B.** Constante `PAGE_ANNOUNCE_CLEAR_MS = 5000` e um `useEffect` que, com `pageAnnouncement` preenchido,
agenda o esvaziamento e limpa o temporizador no cleanup. Comentário de duas linhas com o porquê (o texto
visível já existe, a região cheia faz o leitor ler duas vezes). Testes novos: a região mantém o texto em
4999 ms e fica vazia em 5000 ms com o texto visível intacto; uma página nova antes do prazo reinicia a
contagem; desmontar zera `vi.getTimerCount()`.

**C.** `client.ts` lê `process.env.NEXT_PUBLIC_API_URL || ""`. Sem URL, registra um interceptor de
requisição que escreve `console.error` uma vez e rejeita com `AxiosError` de código
`ERR_API_URL_NOT_CONFIGURED`, com mensagem que nomeia a variável. Com a URL, nenhum interceptor. O teste
novo cobre variável ausente e vazia (rejeita com o código, o adapter falso não é chamado, um
`console.error`), um único `console.error` para duas chamadas, o `FormattedError` devolvendo a cópia
traduzida de erro inesperado em pt-br, e o caso com URL (`baseURL` configurado, adapter chamado, sem
`console.error`).

**D.** Saíram `MOCK_CONFIG`, o ramo `NODE_ENV === "development"` e o `console.warn` do mock. O comentário
de `EMULATOR_CONFIG` foi reescrito sem citar o mock, mantendo o porquê. Testes: o `describe` de
desenvolvimento agora espera `AuthClientNotConfiguredError` com configuração parcial, `signIn` sem
variáveis lança o erro tipado sem chamar `signInWithEmailAndPassword` nem `initializeApp`, a assinatura
com configuração parcial manda ao `console.error` a lista das variáveis faltantes, e o emulador em
desenvolvimento inicializa com `projectId = DEMO_PROJECT_ID`. Na tabela de `isAuthClientConfigured`, a linha
"desenvolvimento sem as variáveis" passou a `false` e entrou a linha "emulador sem as variáveis, em
desenvolvimento" → `true`. `docs/SETUP.md` troca a frase do app "mock" pela descrição do modo degradado.

**E.** Helper `isStaticMetadataPath` (`pathname.startsWith("/-/")`) entra na condição que já libera `/api`:
sem idioma, sem Arcjet, só cabeçalhos de segurança. Testes: `/-/icon.png` e `/-/apple-icon.png` saem sem
`location`, sem header de idioma, sem cookie `x-locale` e com `x-content-type-options: nosniff`;
`/-pricing` continua redirecionando para `/pt-br/-pricing`; o matcher do proxy roda em `/-/icon.png`.

## Contrato

Nenhum DTO ou action do SDK mudou. C usa o `restClient` público do `BaseClient`. O `apiClient` da app é
consumido por todos os hooks de dados de `apps/app`; com a variável preenchida o comportamento é o mesmo.

## Códigos de erro novos

`ERR_API_URL_NOT_CONFIGURED` é código de `AxiosError` no navegador. Não sai da API e não entra em
`apiErrors`. Nenhuma tradução nova.

## Desvios

1. **Lockfile de C.** `pnpm install --lockfile-only` gerou, além das 3 linhas do importer de `apps/app`,
   uma troca de `hasown: 2.0.2` por `2.0.4` em 5 snapshots sem relação com a tarefa. Descartei esse churn
   e mantive só a ligação do importer (`axios: specifier ^1.21.1, version 1.21.1`, versão que já estava no
   lock). Prova: `pnpm install --frozen-lockfile` → `Done in 1s`, sem alterar o lock;
   `apps/app/node_modules/axios` aponta para `.pnpm/axios@1.21.1`.
2. **Por que declarar `axios` e não um caminho sem manifesto.** Os caminhos sem tocar `package.json` eram:
   importar pelo hoist (dependência fantasma), imitar `isAxiosError` numa classe própria, abortar com
   `AbortSignal` (a falha passa por cancelamento) ou pôr a guarda no `BaseClient` do SDK. O último não é
   gambiarra, mas muda o comportamento da landing (`apps/web/shared/lib/client.ts`, onde a variável é
   opcional) e do `sessionAuthority`, fora do escopo. Fiquei com a opção (a) do plano: nenhum pacote novo
   no repo.
3. **B, teste do "mesmo texto volta a anunciar".** Não escrevi. Pela UI do paginador não há como gerar o
   mesmo texto duas vezes seguidas sem passar por outro texto, e o teste passaria também sem a correção.

Nenhuma decisão do plano estava errada.

## Decisões em aberto

Nenhuma bloqueia o código.

- E foi confirmado por leitura do Next 16.4.6 instalado: `fillStaticMetadataSegment` troca `[locale]` por
  `-` (`node_modules/next/dist/esm/lib/metadata/get-metadata-route.js`), o loader de imagem de metadata
  usa essa função (`build/webpack/loaders/next-metadata-image-loader.js:112`) e o matcher do proxy roda em
  `/-/icon.png` (teste do matcher). O 307 em runtime não foi medido; ver abaixo. Se o `/test` não
  reproduzir o 307 em `e0932a1`, o critério da fila manda reverter E.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| typecheck | `pnpm turbo run typecheck --filter=web --filter=app --filter=@repo/auth --filter=@repo/design-system` | 4/4 tasks ok |
| lint | `pnpm check` | 1342 arquivos, sem erro |
| testes | `pnpm turbo run test --filter=web --filter=app --filter=@repo/auth --filter=@repo/design-system --filter=@repo/internationalization` | 10/10 tasks; web 362, app 1723, auth 248, design-system 255, i18n 67 (paridade incluída) |
| lockfile | `pnpm install --frozen-lockfile` | ok, lock inalterado |

Prova de que os testes novos falham sem a correção (arquivo de produção trocado pelo de `HEAD`, teste
rodado, arquivo restaurado): `localeSegment` + `proxyLocale` → 4 falhas (2 da home, 2 dos ícones);
`apiClientUrl` → 3 falhas (ausente, vazia, aviso único); `tablePagination` → 2 falhas (esvaziar, reiniciar
o prazo).

Não subi app nem browser. O gate de 6 perguntas do `docs/DESIGN.md` não se aplica: nenhuma tela nova ou
redesenhada. A única mudança visível é a cópia do toast em D, que já existe no dicionário.

## A verificar no `/test`

- **A1/A2.** Build da landing: `curl -s -o /dev/null -w '%{http_code} %{size_download}' http://localhost:3001/favicon.ico` e `/api`, em `e0932a1` e depois. Esperado 404 nos dois com tamanho menor depois e sem texto do hero no HTML. `/pt-br`, `/en`, `/es` continuam com a home.
- **B1.** `/admin/users` com mais de uma página: clicar "Próxima", ler a árvore de acessibilidade logo depois (texto duas vezes) e após 6 s (uma vez).
- **C1.** `pnpm --filter app dev` com `NEXT_PUBLIC_API_URL=""`: tela com lista mostra no console a mensagem com o nome da variável, o painel de rede não tem chamada relativa na porta 3000 e o toast mostra a cópia traduzida de erro inesperado. Com a variável, a tela carrega.
- **C2.** `pnpm build` e `pnpm e2e` (o e2e define a variável em `apps/e2e/support/stackEnv.ts:79` e `:87`).
- **D1.** `next dev` de app e landing sem `NEXT_PUBLIC_FIREBASE_*` e sem emulador: login mostra "O login não está disponível neste ambiente." (e en/es), sem chamada a `identitytoolkit.googleapis.com`. O `docs/SETUP.md` afirma que o console lista as variáveis faltantes; isso depende de o `AuthProvider` assinar o estado de auth ao montar (`reportNotConfiguredOnce` só roda nas assinaturas), não medido.
- **D2.** Login com o emulador igual a antes.
- **E1.** Build da landing: `curl -sI http://localhost:3001/-/icon.png` e `/-/apple-icon.png`, antes (307 para `/pt-br/-/...` esperado) e depois (200 `image/png`). Lighthouse sem o 404 do ícone em `errors-in-console`.

## Lacunas de teste conhecidas

- Nenhum teste renderiza o `<link rel="icon">` real da landing; E depende da medição em build.
- O toast de D na UI não tem teste de componente; o caminho `AuthClientNotConfiguredError` →
  `FormattedError` → dicionário já é coberto pelos testes de `@repo/shared` e de `@repo/auth`.
