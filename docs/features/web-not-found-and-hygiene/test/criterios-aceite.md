# Critérios de Aceite (Checklist)

Status medidos no `/test` de 2026-12-02: ✅ aprovado, ❌ reprovado, 🔒 não verificado. O meio de cada
verificação está entre parênteses. Detalhe e números no `report.md`.

- [x] **`/favicon.ico` na raiz da landing responde o 404 localizado em pt-br, sem redirecionar**
  Um pedido a `/favicon.ico` recebe status 404, sem header `location`, e a URL do navegador continua
  `/favicon.ico`. A página é a `not-found` da landing em pt-br (idioma padrão): `h1` "Página não
  encontrada", `<title>` "Página não encontrada | next-boilerplate", `lang="pt-br"` no `<html>`, header e
  footer da landing e o link "Voltar para o início" apontando para `/pt-br`. Antes da mudança esse caminho
  caía no 404 cru do Next, sem idioma e sem layout.
  ✅ (curl e `agent-browser` no build de produção; testes de rota do proxy)

- [x] **`/api` exato responde o mesmo 404 localizado**
  O caminho `/api`, sem barra e sem sufixo, recebe o mesmo 404 em pt-br, com o mesmo conteúdo do critério
  anterior. `/api/` com barra recebe o 308 do próprio Next para `/api` e termina no mesmo 404. Não existe
  `app/api/route.ts`, então nenhum handler real deixou de ser chamado.
  ✅ (curl e `agent-browser` no build de produção; testes do proxy)

- [x] **As rotas reais `/api/auth/*` não mudam de comportamento**
  `GET /api/auth/session` continua respondendo 405, sem `x-middleware-rewrite`, porque a rota só aceita
  `POST` e `DELETE`. `POST /api/auth/session` sem `Origin` responde 403 com `AUTH_FORBIDDEN_ORIGIN`, e com
  `Origin` da própria landing responde `AUTH_MISSING_TOKEN`. O proxy não aplica Arcjet nem reescrita a
  esses caminhos.
  ✅ (curl no build de produção; `proxyBotProtection.test.ts` e `proxyLocale.test.ts`)

- [x] **A reescrita não troca o idioma que o visitante escolheu**
  Quem visitou `/en` tem o cookie `x-locale=en`. Um pedido a `/favicon.ico` com esse cookie volta sem
  `Set-Cookie` e o cookie continua `en`. O header de idioma enviado pelo navegador é sobrescrito na
  reescrita, nunca somado. Fica registrado que `/` sempre redireciona para `/pt-br/` e regrava o cookie,
  independentemente do cookie anterior; isso vem de antes desta tarefa e não depende da reescrita.
  ✅ (curl com jar de cookies no build de produção; `proxyLocale.test.ts`)

- [x] **`/en/zzz` e `/es/zzz` continuam localizados**
  O 404 dentro de um idioma explícito não muda: `/en/zzz` mostra "Page not found", `lang="en"` e "Back to
  home" para `/en`; `/es/zzz` mostra "Página no encontrada", `lang="es"` e "Volver al inicio" para `/es`.
  Caminho sem idioma que não está na lista, como `/zzz` ou `/favicon.icoX`, continua recebendo 307 para
  `/pt-br/...`.
  ✅ (`agent-browser` e curl no build de produção)

- [x] **A página 404 da raiz funciona em light, dark, desktop e mobile**
  Em 1280 px e 390 px, nos temas claro e escuro, o título, a descrição e o botão de voltar aparecem sem
  rolagem horizontal, com header e footer da landing. No escuro o fundo do `body` mede `lab(4.0 …)` e o
  `h1` `lab(95.9 …)`; no claro o fundo mede `lab(98.3 …)` e o `h1` `lab(8.3 …)`. O seletor de idioma
  continua funcionando a partir da página: escolher English leva a `/en/favicon.ico`, que mostra o 404 em
  inglês.
  ✅ (`agent-browser` no build de produção)

- [x] **A reescrita mantém os headers de segurança da landing**
  A resposta de `/favicon.ico` traz `content-security-policy-report-only`, `x-content-type-options:
  nosniff`, `x-frame-options`, `referrer-policy` e `strict-transport-security`, como as outras páginas.
  ✅ (curl no build de produção; teste `web proxy root not found`)

- [x] **A home não ganha erro novo no console**
  A home em pt-br declara os ícones em `/-/icon.png` e `/-/apple-icon.png`; o navegador não pede
  `/favicon.ico` nela, e o console só mostra o aviso já existente de Firebase não configurado. Nenhum erro
  de página.
  ✅ (`agent-browser`, console e `performance` da home). O `pnpm lighthouse` não rodou.

- [x] **Fechar o menu móvel da app com Esc devolve o foco ao botão do menu**
  Na app a 390 px, com o usuário comum do emulador, abrir o menu lateral pelo botão "Alternar barra
  lateral" e apertar Esc fecha a folha e deixa o foco no próprio botão (`data-sidebar="trigger"`). O
  seletor agora vem de `SIDEBAR_TRIGGER_SELECTOR` do design system, com o mesmo valor literal de antes.
  ✅ (Playwright temporário contra o emulador, removido depois; `sidebarMobileCloseOnNavigate.test.tsx`)

- [x] **No diálogo de alterações não salvas aberto pelo menu móvel, o foco vai para o lugar certo**
  Com o formulário de nova entidade alterado, seguir um link do menu móvel abre o diálogo. "Continuar
  editando" fecha só o diálogo, a folha continua aberta e o foco volta ao link clicado ("Playground"). "Sair
  sem salvar" fecha a folha e o foco vai para o botão do menu.
  ✅ para o foco (Playwright temporário contra o emulador; `unsavedDialogFocusOpener.test.tsx`).
  A navegação depois de "Sair sem salvar" não terminou em 1,5 s no `next dev` e não foi esperada; quem a
  cobre é o teste jsdom "sair sem salvar navega e fecha o menu".

- [x] **O import de `formattedError.ts` resolve pelo nome do pacote sem mudar comportamento**
  `@repo/shared` importa `globalTranslations` de `@repo/internationalization/translations/global`. As
  suítes de shared, app, web e api seguem verdes e o typecheck dos workspaces afetados passa.
  ✅ (suítes Vitest e typecheck)

- [x] **`docs/AUTH-PANEL.md` documenta o guard de direitos do titular**
  O doc cita `requireAccountDataRightsApi`, as rotas de exportação e exclusão de conta, as recusas
  `ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN` e `AUTH_REQUEST_IMPERSONATION_FORBIDDEN`, e
  `AUTH_EMAIL_VERIFICATION_REQUIRED` na tabela de erros. A conferência contra o código foi do `/review`.
  ✅ (`grep -c AccountDataRights docs/AUTH-PANEL.md` = 4; leitura do `/review`)

- [x] **A suíte do repositório continua verde**
  `pnpm test` da raiz, incluindo `test:emulator`, termina com todas as tasks verdes. Nenhum teste foi
  desativado ou afrouxado.
  ✅ (`pnpm test`, 15/15 tasks)
