# Handoff do `/develop`: landing que reconhece a sessão

Rodada autônoma do `/cycle`, na branch `feat/app-layout-single-domain`. Nada foi commitado. O working tree também
carrega os diffs de `specs/` e os artefatos desta pasta, que vieram de etapas anteriores.

## Blueprint → arquivos

| Item do plano | Arquivos |
|---------------|----------|
| 10.1 Contrato (`SessionSummary`, `SessionSummaryReader`) | `packages/auth/types.ts` |
| 10.2 Handler `sessionSummaryGET` | `packages/auth/session-routes.ts` |
| Leitor no SDK (`createSessionSummaryReader`) | `packages/sdk/src/client/sessionSummary.ts` (novo) |
| 4.2 Montagem do `GET` | `apps/web/app/api/auth/session/route.ts`, `apps/web/shared/lib/sessionSummaryReader.ts` (novo), `apps/app/app/api/auth/session/route.ts`, `apps/app/lib/server/sessionSummaryReader.ts` (novo) |
| 5.1 Leitura e links da landing | `apps/web/shared/lib/landingSession.ts` (novo), `apps/web/shared/lib/pricingCta.ts` (`resolvePanelHref`; `resolvePanelHomeHref` passa a usá-la) |
| 5.1 Hook e cabeçalho | `apps/web/app/[locale]/components/header/useLandingSession.ts` (novo), `sessionSlot.tsx` (novo), `index.tsx` |
| 5.1 CSP do avatar | `apps/web/proxy.ts` |
| 5.2 URL e hook do link do site | `apps/app/shared/lib/siteHomeUrl.ts` (novo), `apps/app/shared/hooks/useSiteLink.ts` (novo) |
| 5.2 `leaveImpersonation` | `apps/app/shared/providers/AuthRequestPanelContext.tsx` |
| 5.2 Menu do avatar | `apps/app/shared/components/ui/ProfileDropdown.tsx` |
| 5.2 Rodapé da barra lateral | `apps/app/shared/components/ui/Sidebar.tsx` (prop `footer`), `SidebarSiteLink.tsx` (novo), `(common)/sidebar.tsx`, `(admin)/admin/sidebar.tsx` |
| 5.2 `TopNavbar` (ícone + item no `Sheet`) | `apps/app/shared/components/ui/TopNavbar.tsx` |
| 10.7 i18n | `packages/internationalization/translations/components/header/index.ts` (`session`), `translations/apps/app/shared/siteLink.ts` (novo), `translations/apps/app/shared/index.ts` |
| Docs | `docs/AUTH-SSO.md` (peça nova no "Modelo" e duas linhas na tabela de arranjo), `docs/AUTH-PANEL.md` §5 regra 10, `docs/SETUP.md` (Lighthouse mede visitante) |
| Testes T1 a T12 | ver "Validação" |

## Contrato

- Tipos novos em `@repo/auth/types`: `SessionSummary` e `SessionSummaryReader`. Nenhum tipo existente mudou.
- Módulo novo no SDK, de servidor: `createSessionSummaryReader(url, project)`, que chama `authApi.me()` e
  `account.me()` em paralelo. Nenhuma action, DTO ou endpoint novo na `apps/api`.
- `resolvePanelHref` novo em `apps/web/shared/lib/pricingCta.ts`. Quem consome `resolvePanelHomeHref`
  (`clientLayout.tsx`) recebe o mesmo valor de antes; `pricingCta.test.ts` passou sem mudança.
- `AuthRequestPanelContextValue` ganhou `leaveImpersonation`. O único consumidor do tipo é o próprio arquivo.
- `GlobalSidebar` ganhou a prop opcional `footer`. Sem ela, nada muda (T9 e as quatro suítes de barra lateral
  existentes).

## Códigos de erro novos

Nenhum. A rota nova responde o `AUTH_FORBIDDEN_ORIGIN` que já existe. Nenhuma entrada nova em `apiErrors`.

## Confirmações que o modo loop pediu (lendo o código)

- **`GET` com `isSameOriginRequest`.** Um `fetch` `GET` da mesma origem não manda `Origin` (pela especificação do
  Fetch, o navegador só acrescenta `Origin` em requisição com tainting `cors` ou com método diferente de
  `GET`/`HEAD`), mas manda `Sec-Fetch-Site: same-origin`, e `isSameOriginRequest` aceita esse caso
  (`packages/auth/session.ts`, primeiro `if`). No `single`, atrás do rewrite, o navegador calcula
  `Sec-Fetch-Site` contra a página pública, então continua `same-origin`. Se algum navegador mandar `Origin` com o
  domínio público, `publicOriginHost()` aceita. Instrumento: T1 (`sessionSummaryRoute.test.ts`, casos "same-origin
  GET sem Origin" e "domínio público no single"). Safari anterior ao 16.4 não manda `Sec-Fetch-Site`: recebe 403 e
  a landing fica como visitante, sem erro visível.
- **Rewrite do `single`.** `APP_ZONE_PATH_PREFIXES` contém `/api/auth`, e `buildAppZoneRewrites` gera
  `/api/auth/:path*` em `beforeFiles`, o que inclui `/api/auth/session` para qualquer método. O proxy da web deixa o
  caminho passar sem cabeçalho (`rewritesToAppZone`), e `apps/web/__tests__/proxyAppZone.test.ts` já lista
  `/api/auth/session` entre os caminhos da zona do app.
- **Firebase fora do caminho novo no `split`.** `landingSession.ts`, `useLandingSession.ts` e `sessionSlot.tsx`
  importam `@repo/auth/types` só com `import type`, que some na compilação. Instrumento: T5 faz
  `vi.mock("@repo/auth/provider")` lançar erro no import, e o cabeçalho monta. A conferência na aba de rede fica
  para o `/test`.
- **CSP da web.** O `img-src` ganhou só `https://lh3.googleusercontent.com` e `https://storage.googleapis.com`. A
  `connect-src` não mudou: a leitura é na própria origem. Instrumento: `securityPolicySources.test.ts`.

## Desvios em relação ao plano

1. **Teste existente com asserção invertida.** `securityPolicySources.test.ts` ("carries no analytics origin at
   all") afirmava que o `img-src` da landing **não** tinha `lh3.googleusercontent.com`, tratando a origem dos
   avatares do Google como origem de analytics. O plano manda incluí-la. Troquei aquela asserção pela do
   `googletagmanager.com` no `img-src` (que é analytics de fato) e criei um caso novo para os avatares.
2. **Storage do emulador fora da CSP da web.** A web não declara `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` nem
   `NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST` no `env.ts`. Segui o caminho que o plano previa para esse caso:
   Google e `storage.googleapis.com` fixos, sem env nova. Com emulador, um avatar enviado gera relatório no console
   em dev, sem bloquear nada (a política da web é `REPORT_ONLY`).
3. **Teste do `TopNavbar` embrulhado em `TooltipProvider`.** O ícone usa `Tooltip`, que exige o provider que a
   aplicação já monta no layout. O helper `renderBar` passou a embrulhar o componente; nenhuma asserção mudou.
4. **Ordem do menu do avatar.** `profileDropdownHelpLink.test.tsx` fixava a lista de itens; ela ganhou "Ver o
   site" entre "Minha conta" e "Ajuda e contato".
5. **"Sair" mantém o menu aberto enquanto o `DELETE` corre** (`event.preventDefault()` no `onSelect`). Assim o
   item fica `disabled` durante a requisição, e uma falha deixa a pessoa no mesmo lugar para tentar de novo. No
   sucesso, o estado logado desmonta e o menu sai junto.
6. **Gatilho do avatar com 32 px (`size="icon-sm"`) e `hit-area`.** O plano falava em 36 px. Usei 32 px para casar
   com a altura dos botões `sm` do cabeçalho; a utilidade `hit-area` aumenta o alvo em ponteiro grosso.

Nenhuma decisão do plano estava errada a ponto de exigir correção de rota.

## Atalhos deliberados

- **Rodapé vazio da barra lateral.** No `split` sem `NEXT_PUBLIC_WEB_URL`, `SidebarSiteLink` devolve `null`, mas o
  `SidebarFooter` continua desenhado (vazio, com o padding dele). Limite: alguns pixels de espaço no fim da barra
  nesse arranjo. Atualizar quando a barra ganhar outro item de rodapé, ou se o `/test` achar o espaço visível.
- **Sem releitura em `visibilitychange`** (pergunta 7 do plano): o cabeçalho lê na carga e quando a página volta do
  bfcache.

## Lighthouse de base (antes de qualquer mudança)

`pnpm --filter web build && pnpm lighthouse --port 3011`, commit `80c44071`, 2026-12-17 20:54 UTC, perfil mobile,
`pt-br`. A porta 3011 foi escolhida para não encostar em servidor de outra sessão; o comando sobe e derruba o
próprio `next start`.

| Página | Performance | Acessibilidade | Best practices | SEO | LCP | CLS | TBT |
|--------|---|---|---|---|---|---|---|
| /pt-br | 87 | 100 | 100 | 100 | 4,0 s | 0,000 | 40 ms |
| /pt-br/pricing | 89 | 100 | 100 | 100 | 3,8 s | 0,000 | 38 ms |
| /pt-br/contact | 89 | 100 | 96 | 100 | 3,8 s | 0,000 | 28 ms |

O mesmo build listou `/pt-br`, `/en`, `/es` e `/[locale]/contact` como `●` (SSG) e `/[locale]/pricing` como `ƒ`. O
preço já era dinâmico antes desta feature. A medição depois da mudança é do `/test`.

## Skills de design

| Skill | O que fez |
|-------|-----------|
| `ponytail` (full) | menor diff: menu do avatar e botão da área reaproveitam `DropdownMenu`, `Avatar`, `ZoneLink` e `resolvePanelHref`; o `DropdownMenu` já estava no bundle do cabeçalho (idioma e tema) |
| `hallmark` (sloplint estático) | rodou nos `.tsx` novos e editados; resultado abaixo. Sem `--render` |
| `web-design-guidelines` | revisão dos quatro componentes de UI tocados. Achado corrigido: o `aria-label` do gatilho terminava em `": "` quando não havia nome nem e-mail; agora junta só as partes presentes. Achado aceito: o rodapé vazio (ver atalhos) |
| `vercel-react-best-practices` | leitura adiada para o idle (`requestIdleCallback`, com `timeout` de 2 s; `setTimeout` como fallback), cancelada no desmonte com `AbortController`; nada de estado de sessão no HTML ou no RSC |
| `find-animation-opportunities` / `animation-performance` | só a entrada do estado logado anima, com opacidade em 150 ms, atrás de `motion-safe:` |
| `ask-sonner` | um toast só, erro no sign-out, por `useAlert()` (o `Toaster` já está no `DesignSystemBaseProvider` da landing) |
| `pick-ui-library` | nenhuma lib nova |
| `anti-ui-slop`, `emil-design-eng`, `break-ui`, `thinkui-anti-slop`, `design-taste-frontend-v1`, `frontend-design`, `ui-ux-pro-max` | não carregadas nesta rodada. As decisões de forma vieram do protótipo validado e da seção 5.5 do plano. Os casos de `break-ui` (nome de 60 caracteres, sem nome, sem foto) estão cobertos por `truncate` no menu e largura fixa no gatilho, e T5 cobre "sem nome"; a renderização fica para o `/test` |
| `mobile-native` | não carregada; o alvo de toque do gatilho usa `hit-area`. A verificação em 390 px fica para o `/test` |
| `thinkui` | pulada, sem chave do MCP |

### Gate de 6 perguntas (`DESIGN.md` §5)

1. Específico: o cabeçalho logado segue o modo (`split`/`single`) e o papel do boilerplate; não há nada genérico
   além do padrão avatar + menu. Instrumento: leitura do código.
2. Evidência: sem chave do ThinkUI; a referência foi o protótipo validado pelo usuário.
3. Estados: visitante, desconhecido, logado, sem nome, sem foto, `split` sem URL do painel e falha no sign-out estão
   no código e em T5; nenhum foi visto renderizado.
4. Conteúdo: nenhum nome de exemplo no markup; os testes usam "Ana Souza" como dado de teste.
5. Hierarquia: o botão da área é a única ação primária do cabeçalho logado, como o "Cadastrar" do visitante.
6. Limites: nada foi renderizado. CLS, tema, largura e foco no navegador ficam para o `/test`.

### Saída do `sloplint`

`node .claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --scope component`

- `sessionSlot.tsx`: primeira passada com 1 `FAIL` (27, `animate-in` sem `motion-safe`/`motion-reduce`), corrigido
  com `motion-safe:`; a segunda mostrou 1 `FAIL` (26a, sem `focus-visible` no arquivo), corrigido com
  `focus-visible:ring-[3px]` explícito no gatilho. Final: **0 FAIL, 2 REFLEX**.
- `SidebarSiteLink.tsx`: 0 FAIL, 2 REFLEX. `TopNavbar.tsx`, `ProfileDropdown.tsx`: 0 FAIL.
- REFLEX 26b (`:active` e `:disabled` ausentes) dispensado nos dois arquivos: o press vem do `pressable` do
  `Button`/`buttonVariants` e o desabilitado vem do `data-disabled` do `DropdownMenuItem` e do `SidebarMenuButton`,
  todos no design system.
- WARN 29 (vidro com `backdrop-blur`) em `header/index.tsx` e `TopNavbar.tsx`: superfícies que já existiam e que
  esta feature não mexeu.

### Bloco de escolhas (Picks)

- Superfície: cabeçalho da landing (persuasão) e barra/menus do painel (operação), sem tela nova.
- Componentes novos: `SessionSlot` (com `AccountMenu` interno) e `SidebarSiteLink`.
- Tokens: só os do design system; o botão da área usa `--primary` pelo `buttonVariants`, sem cor nova.
- Movimento: entrada do estado logado em opacidade, 150 ms, `motion-safe`.
- Ícones: `GlobeIcon` para o site, `ExternalLinkIcon` no `split`, `LayoutDashboardIcon`, `UserIcon` e `LogOutIcon`
  no menu da landing, todos do `lucide-react`.

## Validação

| Gate | Comando | Resultado |
|------|---------|-----------|
| Typecheck | `pnpm turbo run typecheck --filter=@repo/auth --filter=@repo/sdk --filter=web --filter=app --filter=@repo/internationalization --filter=e2e` | 6/6 ok |
| Lint | `pnpm check` | `Checked 1510 files … No fixes applied.` |
| Testes web | `pnpm --filter web test` | 55 arquivos, 502 testes ok |
| Testes app | `pnpm --filter app test` | 219 arquivos, 1984 testes ok |
| Testes auth / sdk | `pnpm turbo run test --filter=@repo/auth --filter=@repo/sdk …` | auth 20 arquivos / 280 testes; sdk 7 / 41 |
| Paridade i18n | `pnpm --filter @repo/internationalization test` (dentro do turbo) | 8 arquivos, 74 testes ok |
| Design system (não tocado) | `pnpm --filter @repo/design-system test` | 23 arquivos, 311 testes ok |

Numa das rodadas via turbo, quatro testes do `@repo/design-system` estouraram o tempo de 20 s (171 s cada) com a
máquina em load average 96 (`uptime`). O pacote não foi tocado; rodado de novo sozinho, passou inteiro.

Testes novos ou estendidos: T1 `packages/auth/__tests__/sessionSummaryRoute.test.ts` (7), T2
`packages/sdk/__tests__/sessionSummary.test.ts` (6), T3 `apps/web/__tests__/landingSessionLinks.test.ts`, T5
`apps/web/__tests__/headerSession.test.tsx` (11), T6 `securityPolicySources.test.ts` (+1), T7
`apps/app/__tests__/siteHomeUrl.test.ts`, T8 `profileDropdownSiteLink.test.tsx` (6), T9 `sidebarSiteLink.test.tsx`
(6), T10 `topNavbar.test.tsx` (+3), T11 `authRequestPanel.test.tsx` (+1), T12 `apps/e2e/tests/crossAppSignOut.spec.ts`
(+1 caso). T4 (`pricingCta.test.ts`) passou sem mudança.

**T12 foi escrito e passou no typecheck do `e2e`, mas não foi executado**: a porta 8080 está com o emulador de outra
sessão, e a suíte E2E sobe o próprio. Roda no job `e2e` do CI ou no `/test`.

**Smoke local: não feito.** Com a máquina em load average entre 70 e 96, subir emulador, API, app e web só para me
desbloquear não compensava; os testes de componente cobrem a montagem. Nada do que segue foi visto no navegador.

## A verificar no `/test`

- **CLS da troca < 0,01** na home logada, em 390 e 1440 px, nos três idiomas (`PerformanceObserver` de
  `layout-shift` com `buffered: true` até 3 s depois do load). O caso mais apertado é `es` com admin: "Área de
  administración" + avatar contra "Iniciar sesión" + "Registrarse".
- **Lighthouse depois** (`pnpm --filter web build && pnpm lighthouse`), comparado com a tabela acima: mesmo CLS,
  mesmo "Best practices", sem erro novo de console, performance dentro de ±3 pontos e TBT dentro de ±50 ms.
- **Cabeçalho logado e visitante**: avatar e botão da área a partir de 768 px, só o avatar abaixo; visitante
  idêntico ao de hoje; prelaunch com sessão mostra o estado logado.
- **Sair pela landing derruba o app**: `DELETE` 200 em `/api/auth/session`, cabeçalho volta ao visitante, foco em
  "Entrar" (ou no `#main-content` abaixo de 768 px), painel manda ao sign-in na carga seguinte. A ordem de foco
  depende de o `FocusScope` do Radix não devolver o foco ao gatilho desmontado depois do nosso efeito; em jsdom o
  foco ficou em "Entrar" (T5).
- **Impersonação encerrada ao ir ao site**: no `single`, escolher uma pessoa, "Voltar ao site", a landing mostra o
  admin, "Área admin" leva ao `/admin` com barra lateral. No `split`, a landing abre em aba nova e a aba do painel
  vai para `/admin`. Unitários provam só que o clique chama `leaveImpersonation`/`setPanelEnvironment` (T8) e que
  `leaveImpersonation` grava os cookies sem navegar (T11).
- **`split` abre em nova aba, `single` na mesma aba**: "Ver o site" com `target="_blank"` e
  `rel="noopener noreferrer"`; "Voltar ao site" sem `target`. "Ir para o painel" na landing do `split` abre na
  própria aba.
- **`Cache-Control: private, no-store` e `Vary: Cookie`** na resposta real da rota (com e sem cookie, e na 403),
  por `curl -i` com `Sec-Fetch-Site: same-origin`. No `single`, a mesma rota pela porta 3001 deve ser respondida pelo
  app. Confirmar também que nenhuma camada do Next ou do proxy reescreve esses cabeçalhos; T1 só prova o que o
  handler devolve.
- **Ícone no `TopNavbar` a 1024 e 1280 px**: `scrollWidth <= clientWidth` (comum a 1024, admin personificando a
  1280), nos três idiomas; abaixo do breakpoint o ícone some e o item aparece no `Sheet`.
- **Firebase fora da landing**: aba de rede da home logada sem chunk do Firebase nem chamada a
  `identitytoolkit`/`securetoken`; `pnpm --filter web build` mantendo as páginas da landing como `●`.
- **Formulário alterado no `single`**: "Voltar ao site" dispara o aviso nativo de saída.
- Avatar enviado (Storage) e avatar do Google renderizando no menu da landing sem relatório de CSP.

## Lacunas de teste conhecidas

- Nenhum teste renderiza o estado logado em navegador real; CLS, tema e largura só com `agent-browser`.
- T12 nunca rodou.
- A chamada real `authApi.me()` + `account.me()` contra a API (admin sem e-mail confirmado, conta comum sem
  confirmação) só foi provada com axios mockado (T2).

## Decisões em aberto

Nenhuma nova. As 11 do plano continuam com a opção adotada.
