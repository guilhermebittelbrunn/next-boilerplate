# Handoff: enviar ao navegador só o idioma e o app em uso

O root layout de cada app passa ao `LocaleProvider` os textos de um idioma e de um app. O navegador os guarda num
registro por idioma, que `getDictionary()` e `FormattedError` leem. Os gates passam e o ganho na landing fica acima
do mínimo de 25 KB.

## Blueprint para arquivos

| Item | Arquivos |
|------|----------|
| Registro e seleção por app | `packages/internationalization/{registry,clientDictionary}.ts` (novos), `server.ts` (`getClientDictionary`), `package.json` (exports) |
| Provider e carregador | `packages/internationalization/client.ts` (`LocaleProvider` com `app` e `clientDictionary`, `loadClientDictionary`, `useStandaloneDictionary`) |
| Apoio de teste | `packages/internationalization/testing/{registerDictionaries,clientImportGraph}.ts` |
| Tradutor de erros | `packages/shared/utils/helpers/formattedError.ts` |
| Layout `single` | `packages/next-config/app-layout.ts` (`/api/dictionary/app`) |
| Landing | `apps/web/app/[locale]/layout.tsx`, `app/api/dictionary/web/[locale]/route.ts`, `app/global-error.tsx`, `vitest.setup.ts`, `vitest.config.mts` |
| Painel | `apps/app/app/layout.tsx`, `app/api/dictionary/app/[locale]/route.ts`, `app/global-error.tsx`, `shared/lib/localeNavigation.ts` (novo), `LanguageSwitcher.tsx`, `AccountPreferencesForm.tsx`, `OnboardingClient.tsx`, `vitest.setup.ts` |
| Setup de teste | `packages/design-system` e `packages/shared`: `vitest.setup.ts` e `vitest.config.mts` |
| Documentação | `docs/ARCHITECTURE.md`, `docs/RESEARCH-tanstack-vs-next.md` |

## Contrato

`packages/sdk` e `apps/api` não mudaram. `getDictionary`, `useDictionary` e `getDictionaryForLocale` mantêm nome e
retorno, mas agora lançam erro quando nada foi registrado. `FormattedError` mantém a assinatura; sem `locale`, segue
o idioma ativo em vez de `pt-br`. Não há `error.code` nem chave de tradução nova.

## Desvios do plano

- O plano dizia que só o `LanguageSwitcher` trocava de idioma sem carga completa. `AccountPreferencesForm` e
  `OnboardingClient` também trocam (`router.push`/`replace` seguido de `refresh`). Os três usam `navigateInLocale`.
  Com o idioma já registrado, a navegação é síncrona, como antes.
- No servidor, o `LocaleProvider` usa o idioma da prop quando ela existe. O registro do servidor acumula idiomas de
  outras requisições, que o navegador não tem, e seguir a URL ali poderia divergir na hidratação.
- `packages/shared` ganhou setup de teste, que o plano não previa.
- `./clientDictionary` entrou nos exports do pacote.
- Não editei `apps/app/CLAUDE.md`, `AGENTS.md` nem `.claude/skills/i18n-sync/SKILL.md`: são instruções de agente, e
  um pedido vindo de outro agente não basta para alterá-las. Texto sugerido para as três: "No navegador, os textos
  vêm do registro que o `LocaleProvider` preenche com um idioma e um app; importar `translations/` por valor em código
  de cliente é proibido e `clientDictionaryGraph.test.ts` cobra."

## Atalhos deliberados

- Os textos viajam no HTML e no RSC. Um arquivo por idioma pouparia mais; vale quando um fork medir que o HTML pesa.
- O tipo do dicionário continua o completo. Ler a fatia do outro app compila e só falha no teste ou em execução.
- O banner de cookies do painel recebe `locale` do root layout. Depois de trocar pelo seletor (sem `refresh`), ele
  segue no idioma anterior até a próxima carga. O código já era assim antes desta mudança; a confirmar no `/test`.

## Peso medido

Build de produção (`next build`) com as variáveis fictícias do plano, script da seção 3.4, gzip 9, KB de 1.000 bytes.
"Antes" é a medição do plano sobre `c587662b`.

| Rota | JS antes | JS depois | HTML antes | HTML depois |
|------|---------:|----------:|-----------:|------------:|
| web `/pt-br` | 391,1 | 308,4 | 19,0 | 29,4 |
| web `/en` | 391,1 | 308,4 | 18,7 | 28,6 |
| web `/es` | 391,1 | 308,4 | 19,1 | 29,7 |
| dashboard comum (manifesto) | 448,3 | 375,0 | não medido | não medido |
| app login (manifesto) | 426,8 | 354,7 | 8,3 | não medido |

Na home em `pt-br`, JS menos HTML dá 72,3 KB a menos. O prefetch do segmento `$d$locale` não foi medido na rede:
o arquivo pesa 12,8 KB em gzip no build. Descontando-o inteiro, sobram 59,5 KB (o protótipo mediu 11,5 KB na rede).
Nenhum `.js` de `.next/static` dos dois apps contém "No se pudo".

## Skills de design

A única tela que muda é o estado sem textos do `global-error` ("500" e link com o nome do produto).

- `sloplint` (`--scope component`, três arquivos): 3 `FAIL` 26a e 6 `REFLEX` 26b, todos por ausência de estilo de
  foco, press e disabled no arquivo. Dispensados: os estilos vêm de `Button`/`buttonVariants` do design system.
- `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`, `hallmark`: não
  rodaram. Não há tela nem componente novo. O pior caso fica para o `/test` (item 6 abaixo).
- Skills de movimento, toast e biblioteca: não houve animação, toast nem dependência nova.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` | 30/30 tarefas |
| `pnpm check` | 1536 arquivos, sem erro |
| testes por workspace | app 2013, web 509, api 2836, internationalization 82 (inclui paridade), shared 131, design-system 311, next-config 80, auth 282, email 260, security 65, analytics 58, sdk 41, e2e (unitários) 41, payments 19 |
| `next build` em web e app | passou; `/api/dictionary/<app>/<idioma>` prerenderizada nos três idiomas |
| teste de grafo com o import de `translations/global` reintroduzido | falhou em web e app, por `client.ts` e por `formattedError.ts`; arquivos restaurados |

`pnpm test:emulator` e `pnpm e2e` não rodaram.

Smoke no build de produção, sem emuladores nem sessão:

- `curl`: `/api/dictionary/{web,app}/es` respondeu 200 e `/fr` respondeu 404.
- `agent-browser`, landing e login: ao escolher Español, a URL virou `/es`, uma variável gravada em `window`
  sobreviveu (mesmo documento), `lang` e `h1` vieram em espanhol, e `errors` não listou nada. No login houve um pedido
  a `/api/dictionary/app/es`.

## A verificar no `/test`

1. Trocar de idioma no painel logado: menu, barra, breadcrumb, menu da conta e banner de cookies.
2. Trocar o idioma por Conta > Preferências e pelo fim do onboarding: sem mistura de idiomas na tela.
3. Bloquear `/api/dictionary/app/*` e trocar de idioma: carga completa no idioma novo (só coberto em jsdom).
4. Voltar e Avançar depois de trocar.
5. Toast de erro da API nos três idiomas, antes e depois de trocar.
6. `global-error` nos dois apps, com e sem textos, em 390 px, claro e escuro. Testar nome de produto longo: o link
   usa `buttonVariants`, que não quebra linha.
7. 404 da landing e 404 da raiz da app.
8. Impersonação e troca de painel depois de mudar o idioma.
9. Layout `single`: `/api/dictionary/app/es` pelo domínio da landing.
10. Bytes na rede da home (prefetch incluído), HTML e RSC do dashboard com sessão.
11. Console sem erro de hidratação nas telas logadas.

## Lacunas de teste

- `AccountPreferencesForm` e `OnboardingClient` com idioma ainda não carregado não têm teste próprio; os testes
  existentes rodam com os três registrados.
- Dois cliques seguidos em idiomas diferentes no seletor não têm teste.
- O efeito do `LocaleProvider` que busca um segmento não registrado não tem teste.

## Pendências

- Infra: nenhuma variável, índice ou serviço novo.
- Atualizar `apps/app/CLAUDE.md`, `AGENTS.md` e a skill `i18n-sync` (ver desvios).

## Retrabalho: nome longo no `global-error` sem textos

Em 390 px, o link com `getBrand().name` media 414 px no relatório do `/test`. Os dois `global-error.tsx` agora envolvem
`buttonVariants` em `cn()` e acrescentam `wrap-anywhere h-auto min-h-11 max-w-full whitespace-normal py-2`.

A correção sugerida no relatório (`h-auto max-w-full whitespace-normal`) ganhou quatro ajustes:

| Ajuste | Motivo | Instrumento |
|--------|--------|-------------|
| `cn()` | `buttonVariants` é um `cva` e só concatena; no CSS, `whitespace-nowrap` sai depois de `whitespace-normal` e venceria | compilação dessas classes com Tailwind 4.1.16; `twMerge` 3.3.1 remove `whitespace-nowrap` e `h-11` |
| `min-h-11 py-2` | o tamanho `lg` não tem padding vertical, e `h-auto` sozinho deixaria o botão abaixo de 44 px | leitura de `button.tsx` |
| `wrap-anywhere` | palavra sem espaços não quebra com `white-space: normal`; `break-words` não reduz a largura mínima do contêiner flex | leitura de `global-error.tsx` e da regra CSS; a verificar no `/test` |
| sem `text-center` no link | o contêiner já tem `text-center`, que o link herda | leitura do código |

Não criei teste: o jsdom não mede layout.

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app typecheck` e `pnpm --filter web typecheck` | sem erro |
| `pnpm check` | 1540 arquivos, sem erro |
| `pnpm --filter app test` e `pnpm --filter web test` | 2017 e 509 testes passam |
| `sloplint --scope component` nos dois arquivos | 2 `FAIL` 26a e 4 `REFLEX` 26b, dispensados como antes: foco, press e disabled vêm de `buttonVariants` |

Das skills de design, nenhuma rodou além do `sloplint`: a mudança só ajusta a quebra de linha de um link que já
existe. Atalhos deliberados: nenhum.

A verificar no `/test`, nos dois apps, em 390 px, claro e escuro, com o ramo sem textos forçado:

1. `NEXT_PUBLIC_APP_NAME` longo com espaços: link dentro da tela, texto centralizado em mais de uma linha, sem rolagem
   horizontal.
2. Nome de uma palavra só, longa (por exemplo, 60 letras sem espaço): quebra no meio da palavra, sem rolagem
   horizontal.
3. Nome padrão: link em uma linha, com 44 px de altura.
