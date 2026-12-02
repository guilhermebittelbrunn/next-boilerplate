# Relatório de QA: 404 da landing e higiene

Branch `fix/cycle-backlog-2026-12-02` (não protegida). Rodada autônoma do `/cycle`, 2026-12-02. Nenhum
defeito de produção encontrado. Nenhum teste novo ficou no repositório.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test typecheck --filter=web --filter=app --filter=@repo/shared --filter=@repo/design-system` | 14/14 tasks verdes (cache). web 386 testes (42 arquivos), app 1733 (192), shared 125 (8), design-system 255 (16); typecheck dos quatro verde |
| `pnpm test` (raiz, com JDK 21 no `PATH`) | 15/15 tasks verdes, 14 do cache. api 2595, `api:test:emulator` 348 (16 arquivos), internationalization 67, auth 248, email 234, sdk 35, e2e 41, security 65, next-config 39, analytics 41, payments 19 |
| `pnpm --filter web build` | verde; rotas `/[locale]/[...rest]` e `/api/auth/*` presentes, `Proxy (Middleware)` ativo |

Rodei sem `--force`. O `test:emulator` passou na primeira tentativa, sem emulador de outro workspace
ocupando as portas. Não remedi `pnpm check`: o `/review` registrou 1348 arquivos sem correção e eu não
mexi em código.

A paridade de i18n rodou dentro do `pnpm test` (67 testes). O diff não toca
`@repo/internationalization`.

## Critérios de aceite

| # | Critério | Status | Meio |
|---|----------|--------|------|
| 1 | `/favicon.ico` responde o 404 localizado em pt-br, sem redirect | ✅ | curl + `agent-browser`, build de produção; testes do proxy |
| 2 | `/api` exato responde o mesmo 404 | ✅ | curl + `agent-browser`, build de produção; testes do proxy |
| 3 | `/api/auth/*` sem mudança | ✅ | curl, build de produção; testes do proxy |
| 4 | A reescrita não troca o idioma escolhido | ✅ | curl com jar; `proxyLocale.test.ts` |
| 5 | `/en/zzz` e `/es/zzz` continuam localizados | ✅ | `agent-browser` + curl |
| 6 | Página 404 da raiz em light/dark, 1280/390 px | ✅ | `agent-browser` |
| 7 | Headers de segurança na reescrita | ✅ | curl; teste `web proxy root not found` |
| 8 | Home sem erro novo no console | ✅ | `agent-browser` (console e `performance`); `pnpm lighthouse` não rodou |
| 9 | Esc no menu móvel devolve o foco ao botão do menu | ✅ | Playwright temporário no emulador; jsdom |
| 10 | Foco no diálogo de alterações aberto pelo menu móvel | ✅ (foco) | Playwright temporário no emulador; jsdom. Navegação de "Sair sem salvar" fica com o jsdom |
| 11 | Import de `formattedError.ts` por nome de pacote | ✅ | suítes + typecheck |
| 12 | `AUTH-PANEL.md` com o guard de direitos do titular | ✅ | `grep -c AccountDataRights` = 4; leitura do `/review` |
| 13 | Suíte do repo verde | ✅ | `pnpm test` 15/15 |

Texto completo de cada critério em `test/criterios-aceite.md`.

## Verificar no `/test` (lista do `review.md`)

1. **404 localizado no build de produção: confirmado.** Com `next start -p 3001` sobre o build:
   `/favicon.ico` e `/api` responderam `404 Not Found`, sem `location`, com
   `x-middleware-rewrite: /pt-br/favicon.ico` e `/pt-br/api`, `content-type: text/html`. No navegador, nas
   duas URLs: `h1` "Página não encontrada", `<title>` "Página não encontrada | next-boilerplate",
   `document.documentElement.lang === "pt-br"`, link "Voltar para o início" com `href="/pt-br"`, `header`
   e `footer` presentes. Medi em 1280 px claro (`/favicon.ico`), 1280 px escuro (`/api`), 390 px escuro
   (`/favicon.ico`) e 390 px claro (`/api`). Nenhuma das quatro tem rolagem horizontal. No escuro a classe
   `dark` está no `<html>`, o fundo do `body` mede `lab(4.03 -0.09 -2.33)` e o `h1` `lab(95.92 -0.12
   -1.51)`; no claro, `lab(98.25 …)` e `lab(8.29 …)`. Em 390 px o título quebra em duas linhas e o botão
   cabe inteiro na tela. O HTML servido antes da hidratação (`<html id="__next_error__">`) traz "Página não
   encontrada" duas vezes e zero ocorrências de "Page not found" ou "Página no encontrada".
2. **Rotas `/api/auth/*` intactas: confirmado.** `GET /api/auth/session` → 405, com
   `x-content-type-options: nosniff` e sem `x-middleware-rewrite`. `POST` sem `Origin` → 403
   `{"error":{"code":"AUTH_FORBIDDEN_ORIGIN"}}`; `POST` com `Origin: http://localhost:3001` e corpo `{}` →
   `{"error":{"code":"AUTH_MISSING_TOKEN"}}`. Não medi o "antes" num build sem a mudança; a afirmação
   "igual a antes" se apoia no código (o ramo `isApiPath` para `/api/...` não mudou) e nos testes do proxy.
3. **Cookie de idioma preservado: confirmado em parte, e a outra parte do repro estava errada.** Depois de
   visitar `/en`, o jar tinha `x-locale=en`; o pedido a `/favicon.ico` voltou sem `Set-Cookie` e o jar
   continuou `en`. A segunda metade do repro ("recarregar `/` leva a `/en`") não vale: `/` respondeu
   `307 location: /pt-br/` e regravou o cookie para `pt-br`. Isso não vem desta tarefa. O `route()` de
   `apps/web/proxy.ts` sempre redireciona caminho sem idioma para o idioma padrão e não lê o cookie, e o
   diff não mexeu nesse ramo. Fica como observação para quem quiser que a raiz respeite a escolha anterior.
4. **Console da home sem 404 novo: confirmado.** Em `/pt-br`, o console mostrou só o aviso existente
   "Firebase client not configured, sign-in is unavailable" e nenhum erro de página. A home declara
   `/-/icon.png` e `/-/apple-icon.png` em `<link rel="icon">`, e a lista de recursos do `performance` não
   tem pedido a `/favicon.ico`. Não rodei `pnpm lighthouse`; a medição pelo console cobre a pergunta.
5. **Foco devolvido ao gatilho do menu móvel: confirmado.** A app exige login, então usei a pilha do
   `apps/e2e` (emulador + api + app + web em `next dev`, usuário comum da seed) com um spec Playwright
   temporário a 390 x 844. Abrir o menu pelo botão "Alternar barra lateral" e apertar Esc fecha a folha e
   deixa `document.activeElement` no `<button data-sidebar="trigger">`. Medi também o caminho do
   `UnsavedChangesProvider`, que é o outro consumidor do seletor: com o formulário de nova entidade
   alterado, clicar "Playground" no menu abre o diálogo. "Continuar editando" deixa a folha aberta
   (`data-state="open"`) e o foco volta ao link "Playground"; "Sair sem salvar" fecha a folha e o foco vai
   para o botão do menu. O spec foi apagado depois.

## Decisões de custo de teste

- `apps/web/proxy.ts`: os testes de rota do proxy (`proxyLocale.test.ts`, `proxyBotProtection.test.ts`,
  38 casos, faixa barata) já cobrem status, reescrita, cookie, header e Arcjet. Não criei teste novo. O que
  eles não cobrem é o HTML renderizado; isso foi medido no navegador e não justifica teste caro
  permanente, porque a página `not-found` é a mesma de `/pt-br/zzz`.
- `sidebar.tsx` e `UnsavedChangesProvider.tsx`: mudança de constante com o mesmo valor literal. Os testes
  jsdom `sidebarMobileCloseOnNavigate.test.tsx` e `unsavedDialogFocusOpener.test.tsx` já cobriam. O spec
  Playwright que usei foi instrumento desta passada e não ficou no repositório: um teste E2E permanente
  para uma troca de constante seria custo sem cobertura nova.
- `formattedError.ts`: só caminho de import; suítes e typecheck bastam.

## Evidências e2e

Os prints ficaram em `test/e2e/` (`01-favicon-light-1280.png`, `02-api-dark-1280.png`,
`03-favicon-dark-390.png`, `04-api-light-390.png`, `05-es-zzz-light-1280.png`). O `.gitignore` descarta
essa pasta; a prova é o texto acima. Nenhum print mostra dado de pessoa.

Elemento que vence a tela 404 (pergunta 5 do gate de design): o `h1` "Página não encontrada", seguido do
botão primário "Voltar para o início". Não há segundo acento competindo.

Outras medições:

| Pedido | Status | Observação |
|--------|--------|------------|
| `/api/` | 308 → `/api` | redirect de barra final do Next; termina no 404 localizado |
| `/zzz` | 307 → `/pt-br/zzz` | sem mudança |
| `/favicon.icoX` | 307 → `/pt-br/favicon.icoX` | entra no proxy agora, como o `/review` previu; mesmo tratamento de qualquer caminho sem idioma |
| `/pt-br/zzz`, `/en/zzz`, `/es/zzz` | 404 | copy e `lang` de cada idioma |
| `/pt-br`, `/en`, `/es` | 200 | sem mudança |
| `/-/icon.png` | 200 `image/png` | sem mudança |

No 404 de `/favicon.ico`, escolher English no seletor de idioma leva a `/en/favicon.ico`, que mostra
"Page not found" com `lang="en"`.

## Ambiente do e2e

- Todas as portas (3000, 3001, 3002, 9099, 8080, 4001, 9199) estavam livres no início. Nada do usuário foi
  reutilizado.
- Subi a web de produção com `next start -p 3001` e derrubei pelo PID (o wrapper do pnpm e o
  `next-server` filho, que ficou na porta depois do primeiro `kill`).
- O Playwright subiu e derrubou o emulador, a api, a app e a web pelo próprio `webServer` nas duas
  execuções do spec temporário.
- No fim, `lsof -ti tcp:<porta> -sTCP:LISTEN` saiu vazio para todas as portas acima. O navegador do
  `agent-browser` foi fechado.

## Lacunas

- **HTML renderizado da reescrita sem teste automatizado** (herdada do handoff e do review): **continua
  aberta**, por decisão de custo. A medição desta passada cobre a entrega; o E2E `landing.spec.ts:69-79`
  segue cobrindo só o status.
- **Foco do menu móvel só em jsdom** (item 5 do review): **fechada aqui** por medição em navegador real.
  Não virou teste permanente.
- **`pnpm lighthouse`**: não rodou. **Fora de escopo** desta passada; o console respondeu a pergunta.
- **Navegação depois de "Sair sem salvar" no navegador real**: não esperei a navegação terminar (1,5 s no
  `next dev`, primeira compilação de rota). **Continua aberta** no navegador, coberta pelo jsdom.

## Observação fora do escopo

`/` sempre redireciona para `/pt-br/` e regrava `x-locale=pt-br`, mesmo quando o visitante já tinha escolhido
outro idioma. Não é regressão desta tarefa. Repro: `curl -c jar -b jar http://localhost:3001/en`, depois
`curl -D - -c jar -b jar http://localhost:3001/` → `location: /pt-br/` e o jar passa a ter `pt-br`.

## Estado de dev alterado

Nenhum. O emulador foi semeado e descartado pelo próprio Playwright; não criei conta nem dado em projeto
Firebase real. O spec temporário `apps/e2e/tests/zzTmpSidebarFocus.spec.ts` e os artefatos dele em
`apps/e2e/test-results/` foram apagados. Nenhum segredo neste arquivo.
