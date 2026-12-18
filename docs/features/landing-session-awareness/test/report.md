# QA: landing que reconhece a sessão

Rodada autônoma do `/cycle` (passo 5), 2026-12-17, branch `feat/app-layout-single-domain`. Nada foi commitado nem
pushado. A rodada 1 achou um defeito de produção: o aviso de saída com formulário alterado aparecia depois que a
impersonação já tinha terminado (seção 3, item 6). O `/review` corrigiu, e a rodada 2 (no fim deste arquivo) mediu a
correção no navegador: o defeito não se reproduz mais. Resultado final: sem defeito aberto; o resto passou ou ficou
registrado como não verificável com motivo.

## 1. Cobertura de testes

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter @repo/auth exec vitest run __tests__/sessionSummaryRoute.test.ts` | 9 testes ok (7 antes + 2 novos) |
| `pnpm --filter app exec vitest run __tests__/profileDropdownSiteLink.test.tsx` | 9 testes ok (6 antes + 3 novos) |
| `pnpm turbo run test --filter=@repo/auth --filter=@repo/sdk --filter=web --filter=app --filter=@repo/internationalization` | 10 tarefas ok, 4 do cache: auth 282, sdk 41, web 502, app 1987, i18n 74 (paridade), design-system 311, next-config 77, security 65, shared 128, analytics 58 |
| `pnpm turbo run test` (sem `--force`) | 14 tarefas ok, 12 do cache, 21 s: os números acima mais api 2836, email 260, payments 19, e2e 41 |
| `pnpm turbo run typecheck --filter=app --filter=@repo/auth` | 2/2 ok, executados (sem cache) |
| `pnpm exec biome check` nos dois arquivos de teste tocados | sem correção |

A paridade de i18n veio do cache (74 testes); o pacote não mudou desde a revisão. `pnpm check` completo não foi
remedido: só arquivos de teste mudaram, e o Biome passou neles.

### Testes criados

- `packages/auth/__tests__/sessionSummaryRoute.test.ts`: `it.each` com `Sec-Fetch-Site: same-site` e `cross-site`
  sem `Origin`. Os dois esperam 403, nenhuma leitura de sessão e `private, no-store` com `Vary: Cookie`.
- `apps/app/__tests__/profileDropdownSiteLink.test.tsx`: `it.each` com Ctrl, Cmd e Shift no clique em "Voltar ao
  site" personificando no `single`, esperando `setPanelEnvironment(ADMIN)` e nenhuma chamada a `leaveImpersonation`.
  Conferi que o teste prende o comportamento: com a checagem de tecla trocada por `false` em `useSiteLink.ts`, os três
  casos falham; o arquivo foi restaurado e conferido com `diff`.

### Decisões de custo de teste

| Módulo tocado | Decisão |
|---------------|---------|
| `sessionSummaryGET` | unitário com `Request` montado bastou para a lógica; os cabeçalhos da resposta real (que o Next poderia reescrever) foram medidos por `curl` contra `next start`, sem teste novo da faixa cara |
| `createSessionSummaryReader` | T2 com axios mockado já cobre; a chamada real a `/auth/me` e `/account` foi medida no navegador (admin, conta sem confirmação) |
| `useSiteLink` / `ProfileDropdown` | os 3 casos novos de clique modificado, na faixa barata |
| `sessionSlot` / `useLandingSession` | T5 cobre montagem, sair, duplo clique e falha; o resto foi medido no navegador |
| `TopNavbar`, `SidebarSiteLink`, `GlobalSidebar` | T9 e T10 já cobriam; largura e foco medidos no navegador |
| `apps/web/proxy.ts` (CSP) | `securityPolicySources.test.ts` já cobria; o relatório de CSP do avatar foi medido no navegador |

Nenhum teste da faixa cara foi criado.

## 2. Critérios de aceite, item a item

| Critério | Status | Meio |
|----------|--------|------|
| Landing mostra a sessão no cabeçalho | PASS | e2e nos dois modos, 390/768/1024/1440 px. `prelaunch` com sessão: não coberto |
| Rótulo e destino do botão da área | PASS | e2e (comum e admin, `split` e `single`); `split` sem `NEXT_PUBLIC_APP_URL` por unitário (`landingSessionLinks.test.ts`) |
| Menu do avatar da landing | PASS | e2e: itens e `href` lidos do DOM; nome de 61 caracteres truncado, gatilho 32 px |
| Links da landing para o painel no `single` | PASS | e2e: um marcador em `window` sumiu depois de "Minha área" (documento novo); "voltar" devolveu `/pt-br` logado, sem erro |
| "Ir para o painel" no `split` sem aba nova | PASS | e2e: o clique navegou a própria aba (2 abas antes e depois) |
| Sessão sem Firebase e depois do load | PASS | e2e + build (seção 4) |
| Rota de leitura da sessão | PASS | `curl` contra `next start` nos dois modos + unitário |
| Nada de sessão em cache | PASS | `curl -i` nas três respostas, nos dois modos |
| Sem salto de layout | PASS | `PerformanceObserver` em 30 cargas (seção 4) |
| Lighthouse não piora | PASS | 4 rodadas (seção 5) |
| Sair pela landing encerra a sessão | PASS | e2e nos dois modos, incluindo duplo clique e falha simulada |
| "Ver o site" no `split` | PASS | e2e: rodapé, menu do avatar, tooltip com a barra recolhida |
| "Voltar ao site" no `single` | PASS | e2e: ícone, `Sheet` e menu do avatar no comum; rodapé e menu no `/admin` |
| Cabeçalho do `single` cabe com o ícone | PASS | e2e: 1024 comum e 1280 admin personificando, 3 idiomas |
| Ir ao site encerra a impersonação | PASS | e2e: `single` com clique normal e com Cmd+Enter; `split` com aba nova |
| Formulário alterado ao sair para o site | FALHOU na rodada 1; **PASS na rodada 2** | e2e (seção 3, item 6, e "Rodada 2") |
| `split` e visitante sem regressão | não coberto (E2E) | `pnpm e2e` bloqueado pela porta 8080; fluxo percorrido à mão |
| Três idiomas em paridade | PASS | teste de paridade + rótulos lidos no navegador em pt-br, en e es |
| Tema claro e escuro | PASS | e2e: contraste calculado, anel de foco, `prefers-reduced-motion` |

## 3. Verificar no `/test` (lista do `review.md`)

1. **Cabeçalhos de cache na resposta real: confirmado.** `split`, web em 3001: sem cookie 200 `{"data":null}`; cookie
   inválido 200 `{"data":null}` sem `Set-Cookie`; sem `Sec-Fetch-Site` nem `Origin` 403
   `{"error":{"code":"AUTH_FORBIDDEN_ORIGIN"}}`; `Sec-Fetch-Site: same-site` e `cross-site` 403; `Origin:
   https://evil.example` 403 sem nenhum `Access-Control-*`. As cinco trazem `cache-control: private, no-store` e
   `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Cookie, Accept-Encoding`. O
   Next acrescenta valores ao `Vary`, mas mantém `Cookie`. O app em 3000 respondeu igual. No `single`, a resposta por
   3001 tem a assinatura da `apps/app`: `content-security-policy` aplicada e `x-robots-tag: noindex`, idênticos à
   resposta direta de 3000. No `split`, a web responde com `content-security-policy-report-only` e sem `x-robots-tag`.
2. **Navegador manda `Sec-Fetch-Site: same-origin`: confirmado.** O `fetch` do cabeçalho volta 200 com `data`
   preenchido nos dois modos. Pela Resource Timing, ele começa entre 132 e 328 ms, depois do `loadEventEnd` (222 ms na
   carga medida).
3. **Admin vê nome e avatar na landing: confirmado.** Dei nome e foto (um PNG abstrato de duas cores, gerado para o
   teste) ao admin do seed pela tela de conta. A leitura devolveu `displayName`, `email`, `avatarUrl` (Storage do
   emulador) e `kind: "admin"`; a imagem carregou com 96 px de largura natural, e o menu mostra o nome, o e-mail,
   "Área admin" e "Configurações da conta".
4. **Conta comum sem e-mail confirmado continua logada: confirmado.** `qa-landing-session@example.com`, recém-criada e
   parada no onboarding, recebeu `{ displayName: null, email, avatarUrl: null, kind: "common" }`; a landing mostra o
   avatar com o e-mail e "Ir para o painel".
5. **Impersonação encerrada ao ir ao site: confirmado.** `single`, clique normal no ícone do `TopNavbar` personificando
   `user2@example.com`: a landing abriu na mesma aba com o menu do admin; o cookie `bp:panel-request-role` passou a
   `admin` e `bp:impersonate-firebase-uid` sumiu; "Área admin" levou a `/pt-br/admin` com barra lateral e o seletor
   "Ambiente" em "Administração". `single` com Cmd+Enter no ícone (clique confiável com `metaKey: true`, capturado por
   um listener): a landing abriu em outra aba com o admin, e a aba original foi para `/pt-br/admin`, com barra lateral
   e sem "Atuando como". Ctrl e Shift ficaram cobertos pelo unitário novo. `split`, "Ver o site" na barra lateral
   personificando: a landing abriu em aba nova com o admin e a aba do painel foi para `/pt-br/admin`
   ("Administração", "Olá, QA").
6. **Formulário alterado + "Voltar ao site" + ficar: derrubado na rodada 1 (defeito de produção), corrigido e
   confirmado na rodada 2.** Repro, `single` com `next
   start`:
   1. Admin escolhe "Área do usuário", personificando `user2@example.com`.
   2. Entidades, "Mais ações", "Editar" na entidade "Alex Moreira" (de `user2`). O formulário é editável e o "Salvar"
      está desabilitado (modo somente leitura).
   3. Altera o Nome. Um `beforeunload` cancelável disparado na página volta com `defaultPrevented: true`: o aviso
      nativo seria mostrado.
   4. Clica no ícone "Voltar ao site". O `agent-browser` aceita o `beforeunload` sozinho, então reproduzi a escolha
      "ficar" com um listener de clique em `window` que chama `preventDefault()` no link depois do `onClick` do React.
      É o mesmo estado de quem cancela o aviso: o `onClick` já rodou e a navegação não aconteceu.

   O que a tela mostra: URL continua em `/pt-br/entities/edit/<id>`; o seletor do topo passou a "Administração", o
   avatar passou ao do admin ("QA"); o aviso "Modo somente leitura / Atuando como" sumiu; o formulário continua com os
   dados da entidade de `user2` (nome alterado, descrição "Belongs to the second common user", data de nascimento) e
   o **"Salvar" ficou habilitado**. Cookies: `bp:panel-request-role=admin`, sem `bp:impersonate-firebase-uid`.
   Clicar em "Salvar" mandou `PUT http://localhost:3002/entities/<id>` com `x-request-role: admin`, `x-role: admin`,
   `x-user-role: admin`, `x-request-user-id` e `x-user-id` com o uid do próprio admin, e `x-user-timezone`; nenhum
   cabeçalho de impersonação. A API respondeu **403** (log da API: `PUT /entities/<id> 403 in 120ms`) e a tela mostrou
   o toast "Esta ação não está disponível para o seu perfil." com o código do erro. Nada foi gravado. A navegação
   seguinte (Entidades, "Sair sem salvar") mandou as requisições com `x-request-role: admin` e mostrou a lista
   vazia do próprio admin.

   Por que é defeito: o dado de outra pessoa continua na tela sob um cabeçalho que diz que o admin não está mais
   personificando, e uma ação de escrita fica disponível na interface. A API segura a escrita (403), então não há
   gravação indevida nem vazamento além do que o admin já via, mas a interface contradiz o próprio estado e leva a um
   erro genérico. A recomendação (a) da revisão dependia de não haver dado errado na tela; há. Correção sugerida,
   opção (b) da revisão: no `single`, encerrar a impersonação no `pagehide` (que só dispara quando a navegação de fato
   acontece) em vez de no clique; se a pessoa ficar, nada muda. Alternativa menor: quando o guard de formulário
   alterado estiver ativo, não chamar `leaveImpersonation()` no clique e deixar a landing encerrar a impersonação na
   chegada. Arquivo: `apps/app/shared/hooks/useSiteLink.ts:50`.
7. **CLS da troca menor que 0,01: confirmado.** Seção 4.
8. **Lighthouse depois: confirmado dentro da variação.** Seção 5.
9. **Sair pela landing derruba o app: confirmado.** `split` a 1440 px: duplo clique em "Sair" gerou um único `DELETE
   /api/auth/session` com status 200 (contado num wrapper de `fetch`); o cabeçalho voltou a "Entrar"/"Cadastrar"; o foco
   ficou em "Entrar" (`href="/pt-br/sign-in"`). A aba do painel, recarregada, foi para
   `/pt-br/sign-in?redirect=%2Fpt-br`. `single` a 390 px: depois de "Sair", o foco ficou em `#main-content` e
   `/pt-br/dashboard` levou a `/pt-br/sign-in?redirect=%2Fpt-br%2Fdashboard`. Falha simulada (`DELETE` respondendo
   500): o cabeçalho continuou logado, o menu ficou aberto e apareceu o toast "Não foi possível sair. Tente de novo.".
   O T12 (Playwright) não rodou: ver seção 8.
10. **Firebase fora da landing: confirmado.** Baixei cada script da página logada e procurei assinaturas do SDK
    (`@firebase/`, `identitytoolkit`, `securetoken.googleapis`, `initializeApp(`, `getAuth(`). No `single`, 20
    scripts e nenhuma ocorrência. No `split`, a única ocorrência foi falso positivo: o chunk do dicionário, com as
    mensagens de erro do Firebase e o texto "emuladores do Firebase:". Nenhuma requisição a `identitytoolkit`,
    `securetoken` ou à porta 9099. No Lighthouse (visitante), nenhuma URL de Firebase e uma única chamada a
    `/api/auth/session` por página. O build listou `/pt-br`, `/en`, `/es`, `contact`, `legal/*` e `sign-up` como `●`
    nos três builds da web desta rodada (padrão, `split` e `single`).
11. **Ícone do `TopNavbar` a 1024 e 1280 px: confirmado.** Comum a 1024 px e admin personificando a 1280 px, nos três
    idiomas: `scrollWidth` igual ao `clientWidth` no documento e no `header`; o avatar termina em 992 px (1024) e
    1248 px (1280); o ícone tem `aria-label` traduzido ("Voltar ao site", "Back to site", "Volver al sitio") e o
    tooltip mostrou o mesmo texto. A 390 px o ícone some e o `Sheet` tem "Voltar ao site" com `href="/pt-br"` e 44 px de
    altura.
12. **Avatar do Google e avatar enviado sem relatório de CSP: parcial.** O avatar enviado, servido pelo emulador do
    Storage (`http://127.0.0.1:9199/...`), gera relatório `csp-violation` de `img-src` com disposição `report` na
    landing (três relatórios lidos com `ReportingObserver`); a imagem carrega. É o desvio 2 do handoff, aceito na
    revisão. Em produção, a URL assinada do Storage é de `storage.googleapis.com`, que está no `img-src`. O avatar do
    Google (`lh3.googleusercontent.com`) é 🔒: o emulador não emite foto do Google; a origem está no `img-src` servido
    (lido no cabeçalho da resposta).

## 4. Evidências e2e

Medições de CLS (`PerformanceObserver` de `layout-shift`, `buffered: true`, somado até 3 s depois do `load`):

| Modo | Conta | Largura | pt-br | en | es |
|------|-------|---------|-------|----|----|
| `split` | comum | 1440 | 0 | 0,0001 | 0 |
| `split` | comum | 390 | 0 | 0 | 0 |
| `split` | admin | 1440 | 0 | 0 | 0 |
| `split` | admin | 390 | 0 | 0 | 0 |
| `split` | admin | 768 / 1024 | | | 0 / 0 |
| `single` | comum | 1440 | 0 | 0 | 0 |
| `single` | comum | 390 | 0 | 0 | 0 |
| `single` | admin | 1440 | 0 | 0 | 0 |
| `single` | admin | 390 | 0 | 0 | 0 |

No pior caso (`es`, admin, 1024 px), o estado logado mede 216 px e o de visitante 219 px; a célula da grade fica com
219 px. O único deslocamento medido (0,0001, `en`, comum, `split`) veio do cluster da direita.

Outras observações:

- Menu da landing a 390 px: vai de 43 a 299 px, dentro da tela; itens com 32 px de altura.
- Contraste (calculado no DOM): texto do menu 15,39:1 (escuro) e 17,76:1 (claro); e-mail 6,91:1 e 6,02:1; botão
  "Área admin" 6,17:1 no claro.
- Foco: o gatilho do avatar, alcançado por Tab, mostra anel de 3 px na cor primária com 70% de opacidade; o "Voltar ao
  site" do rodapé da barra mostra anel de 2 px. Isso derruba o FAIL 26a do `sloplint` em `SidebarSiteLink.tsx`.
- Com `prefers-reduced-motion: reduce`, o contêiner do estado logado fica com `animation-name: none`.
- Elemento que vence cada tela: na landing logada, o h1 do hero, e no cabeçalho o botão da área (única ação primária);
  no painel, o h1 da página.
- `break-ui`: nome de 61 caracteres truncado no menu, gatilho com 32 px, sem rolagem horizontal; sem nome, iniciais do
  e-mail ("us" para `user@example.com`, em minúsculas).
- Duas sessões de navegador ao mesmo tempo (admin e a conta de QA) mostraram cada uma o próprio cabeçalho.
- O HTML servido de `/pt-br` não contém nome, e-mail nem avatar.

Screenshots em `test/e2e/` (descartados pelo `.gitignore`; o texto acima é a prova): `01` a `16`. O `01` não foi
gravado (a pasta ainda não existia). Só contas do seed e a conta de QA aparecem; o avatar é um PNG de duas cores.

## 5. Lighthouse

Base do handoff: commit `80c44071`, `pnpm --filter web build && pnpm lighthouse --port 3011`. Depois: mesmo build da web
(env do `.env`, como na base), quatro rodadas. A máquina estava com load average entre 6 e 24 durante as rodadas.

| Página | Base | Rodada 1 | Rodada 2 | Rodada 3 | Rodada 4 |
|--------|------|----------|----------|----------|----------|
| /pt-br (perf / a11y / BP / SEO, CLS, TBT) | 87/100/100/100, 0, 40 ms | 83/100/100/100, 0, 93 ms | 87/100/100/100, 0, 52 ms | 83/100/100/100, 0, 101 ms | 87/100/100/100, 0, 80 ms |
| /pt-br/pricing | 89/100/100/100, 0, 38 ms | NO_NAVSTART | NO_NAVSTART | 85/100/100/100, 0, 28 ms | 86/100/100/100, 0, 30 ms |
| /pt-br/contact | 89/100/96/100, 0, 28 ms | 95/100/96/100, 0, 18 ms | 85/100/96/100, 0, 25 ms | 91/100/96/100, 0, 43 ms | 85/100/96/100, 0, 20 ms |

As rodadas 1 e 2 usaram `--port 3011` (o comando sobe o próprio servidor); `pricing` falhou nas duas com
`NO_NAVSTART`, erro de gravação do trace. Subi um `next start -p 3011` à parte (`pricing` respondeu 200 em 0,27 s) e
rodei as 3 e 4 com `--url`. Mediana da home: 85, dois pontos abaixo da base; TBT mediano 86 ms (+46 ms). Contato, que
compartilha o cabeçalho e não tem outra mudança, variou de 85 a 95 entre rodadas. CLS 0 em todas, "Best Practices" e
acessibilidade iguais à base, `errors-in-console` com nota 1 e sem itens. Leio a diferença de performance como variação
da ferramenta nesta máquina.

## 6. Impeccable

`detect` nos cinco arquivos do diff (tier de regex): 0 achados. `detect` por URL em `/pt-br` (visitante, `single`):
`overused-font` (Geist em 83% do texto) e `nested-cards` 2×, os mesmos achados da feature anterior, fora do diff. O
motor não tem sessão, então o estado logado foi medido com o `agent-browser` (seção 4).

| Tela | A11y | Perf | Tema | Responsivo | Integridade |
|------|------|------|------|------------|-------------|
| Cabeçalho logado da landing | 3 | 4 | 4 | 3 | 4 |
| Menu, rodapé e `TopNavbar` do painel | 3 | 4 | 4 | 4 | 3 |

Nenhum P0 ou P1 de design. O defeito da seção 3, item 6, é de estado, não de layout.

`sloplint` com `--url`: o tier renderizado não rodou (sem `puppeteer-core` local). Estático: `SidebarSiteLink.tsx` 1
FAIL 26a, derrubado pela medição do anel de foco; 3 REFLEX 26b (`:active`/`:disabled`), que vêm do design system.

### Sugestões de design (P2/P3, sem bloquear)

- P3: itens do menu da landing com 32 px de altura a 390 px; o gatilho do avatar tem 32 px com `hit-area`. Acima do
  mínimo de 24 px da WCAG 2.5.8, abaixo dos 44 px recomendados.
- P3: iniciais do e-mail em minúsculas ("us"); o painel faz igual.
- P2/P3 da landing (Geist, cartões aninhados) são anteriores à feature.

## 7. Ambiente do e2e

Portas checadas com `lsof` antes de subir; todas livres, exceto a 8080 (emulador de outra sessão, PID 29249, não
tocado e de pé no fim).

| O que subi | Porta | Como terminou |
|------------|-------|---------------|
| Emuladores Auth/Firestore/Storage (config alternativa no scratchpad, JDK 21 Zulu) + `pnpm seed` | 9099, 8085, 9199, 4001, 4401, 4501, 9151 | `SIGINT`, todas livres |
| `next start` da web para o Lighthouse | 3011 | derrubado pelo PID, livre |
| `api` com `next dev` (`split`, depois `single`) | 3002 | derrubada pelo PID |
| `app` com `next start` (build `split`, depois `single`) | 3000 | derrubado pelo PID |
| `web` com `next start` (build `split`, depois `single`) | 3001 | derrubado pelo PID |
| Sessões `agent-browser` `lsa-split`, `lsa-unv`, `lsa-single` | n/a | fechadas |

Variáveis passadas na linha de comando; os `apps/*/.env` não foram editados. No `split` em localhost o cookie é
host-only (`SESSION_COOKIE_DOMAIN` vazio, como manda `docs/AUTH-SSO.md`), e as portas 3000 e 3001 compartilham a
sessão. O primeiro build `split` da web saiu com as URLs coladas numa variável só (o zsh não separa palavras numa
variável sem aspas); refiz o build antes de qualquer medição. Estado do `.next`: `apps/app/.next` e `apps/web/.next`
ficaram com o build `single` (`NEXT_PUBLIC_APP_LAYOUT=single`), sobrescrevendo o que havia.

## 8. Lacunas herdadas

| Lacuna | Origem | Veredito |
|--------|--------|----------|
| Estado logado nunca renderizado em navegador real | handoff, review | **fechada** (seções 3 e 4) |
| T12 (`crossAppSignOut.spec.ts`) nunca rodou | handoff, review | **continua aberta**, 🔒: `pnpm e2e` sobe o Firestore na 8080 fixa (`apps/e2e/support/urls.ts`), ocupada pelo emulador de outra sessão; com `reuseExistingServer` a suíte gravaria nele. O mesmo fluxo foi provado à mão (seção 3, item 9). Roda no job `e2e` do CI |
| `authApi.me()` + `account.me()` contra a API real | handoff, review | **fechada** (seção 3, itens 3 e 4) |
| Clique modificado no `single` personificando | review | **fechada**: 3 casos unitários + Cmd+Enter no navegador |
| `same-site` e `cross-site` sem `Origin` | review | **fechada**: 2 casos unitários + `curl` |
| Rate limit/Arcjet do `GET` da landing | review (🟡) | **fora de escopo**; registrado para o `/deliver` |
| Avatar do emulador gera relatório de CSP na landing | handoff (desvio 2), review | **confirmada e aceita**; só em dev com emulador |
| Rodapé vazio da barra lateral no `split` sem `NEXT_PUBLIC_WEB_URL` | handoff, review | **continua aberta**; não medido (os builds tinham a variável) |
| `prelaunch` com sessão | plano | **continua aberta**; não medido nem coberto por teste |

## 9. Observações (não são defeitos desta feature)

- No `split`, a aba do painel que estava aberta, recarregada depois do "Sair" pela landing, foi para o sign-in com
  `?redirect=`, sem aviso de sessão encerrada visível. O critério do plano fala no aviso "na próxima carga ou
  renovação"; não medi a renovação em segundo plano.
- O admin chega à área comum como ele mesmo depois da navegação seguinte do item 6 (lista de entidades vazia do
  próprio admin). É o comportamento já existente de admin sem impersonação na área comum.

## 10. Estado de dev alterado e dados de QA

Só os emuladores locais, que morreram com o processo: contas do seed (`admin@example.com`, `user@example.com`,
`user2@example.com`; senha em `docs/SETUP.md`), o admin com nome "QA Administradora Landing Sessao Nome Bem Comprido
Para Teste" e um avatar de duas cores, e a conta `qa-landing-session@example.com` (senha só usada no emulador, não
gravada). Nenhuma conta em projeto Firebase real; nada para o `docs/PRE-PRODUCTION.md`. Os resultados do Lighthouse
estão em `apps/e2e/lighthouse-results/`, fora do Git.

## 11. Cross-check

- `apps/app` × `apps/web`: conferidos nos dois modos.
- Comum × admin × admin personificando × visitante × conta sem confirmação: todos percorridos.
- `subscription` × `simple`: a rodada usou o modo do `.env`; a feature não depende dele.
- Mobile × desktop: 390, 768, 1024, 1280 e 1440 px.
- Claro × escuro: os dois, na landing e no painel.
- Três idiomas: pt-br, en e es no CLS, nos rótulos e no `TopNavbar`.

## 12. Roteiro manual para quem for repetir

1. Emuladores com JDK 21 e `pnpm seed`.
2. `split`: `pnpm --filter app build && next start -p 3000`; web com `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL` e
   `NEXT_PUBLIC_WEB_URL` na linha de comando, `build` e `next start -p 3001`; API em 3002.
3. Entrar no painel como `user@example.com`, "Ver o site" no rodapé: espera-se aba nova com o avatar e "Ir para o
   painel".
4. Na landing, "Sair" com duplo clique: espera-se um `DELETE` 200, "Entrar" com foco, e o painel recarregado no
   sign-in.
5. `single`: builds com `NEXT_PUBLIC_APP_LAYOUT=single` (web com `APP_ZONE_URL=http://localhost:3000`), tudo por 3001.
6. Admin, "Área do usuário" personificando, editar uma entidade, alterar o Nome, "Voltar ao site" e cancelar o aviso:
   o esperado é continuar personificando em somente leitura. Hoje o "Salvar" fica habilitado e o `PUT` volta 403.
7. `curl -i -H 'Sec-Fetch-Site: same-origin' http://localhost:3001/api/auth/session` com e sem cookie, e sem o
   cabeçalho: espera-se `cache-control: private, no-store` e `Cookie` no `Vary` nas três.

## Rodada 2: remedição da correção da impersonação

2026-12-17, depois da segunda passada do `/review`. Mudou só a `apps/app`: `shared/lib/leaveOnPageHide.ts` (novo),
`shared/hooks/useSiteLink.ts`, `AuthRequestPanelContext.tsx` e os testes. No `single`, o clique sem modificador agora
só arma a saída e quem encerra a impersonação é o `pagehide`. Não refiz a passada visual inteira nem o Lighthouse; os
números da rodada 1 (seções 4 e 5) continuam valendo, porque a web e o cabeçalho da landing não mudaram.

### Testes

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app test` | 220 arquivos, 1993 testes ok (1987 na rodada 1, mais os 6 casos de `siteLinkImpersonationExit.test.tsx`) |
| `pnpm turbo run test` (sem `--force`) | 14 tarefas ok, 13 do cache, 1 min 26 s: app 1993, web 502, auth 282, sdk 41, i18n 74, api 2836, design-system 311, email 260, shared 128, next-config 77, security 65, analytics 58, e2e 41, payments 19 |

### Medição no navegador

Ambiente: build novo da `apps/app` com `NEXT_PUBLIC_APP_LAYOUT=single` e `next start`; a web com o build `single` da
rodada 1 (nenhum arquivo da web mudou desde então); API com `next dev`; emuladores com `pnpm seed`. Admin do seed
personificando `user2@example.com`, a 1280 px.

1. **Formulário alterado, escolher ficar: corrigido.** Mesmo repro da rodada 1: editar "Alex Moreira", alterar o Nome
   (o `beforeunload` cancelável volta com `defaultPrevented: true`) e clicar no ícone "Voltar ao site" com o listener
   que chama `preventDefault()` no link depois do `onClick` do React. Resultado: a URL fica em
   `/pt-br/entities/edit/<id>`; o seletor do topo continua mostrando `user2@example.com`; "Modo somente leitura" e
   "Atuando como: user2@example.com" seguem na tela; o "Salvar" continua desabilitado; os cookies continuam
   `bp:panel-request-role=common` e `bp:impersonate-firebase-uid` com o uid de `user2`.
2. **Interação depois de ficar desarma a saída: confirmado.** Na mesma página, uma tecla (Shift) e depois uma
   navegação para `/pt-br`: a landing carregou e os cookies continuaram `common` com o uid do alvo. A saída armada pelo
   clique anterior não disparou no `pagehide` seguinte.
3. **Formulário alterado, aceitar o aviso: confirmado.** Clique no ícone sem o listener; o `agent-browser` aceita o
   aviso nativo sozinho. A landing carregou em `/pt-br` com o menu do admin e "Área admin"; os cookies ficaram
   `bp:panel-request-role=admin`, sem `bp:impersonate-firebase-uid`.
4. **Voltar do navegador depois de aceitar: confirmado.** A aba foi para `/pt-br/admin`, com barra lateral, h1 "Olá",
   sem o formulário e sem "user2@example.com", "Alex Moreira" ou "Atuando como" no texto da página. A entrada de
   navegação é `back_forward` com documento novo: a página não voltou do bfcache, então quem levou ao `/admin` foi a
   carga normal com os cookies de admin. O ramo de restauração pelo bfcache (`restore` no `pageshow` com `persisted`)
   não foi exercitado no navegador; está coberto pelos casos unitários novos. O mesmo valeu para o clique sem
   formulário alterado seguido de "voltar": um marcador gravado em `window` antes do clique sumiu, e a aba terminou em
   `/pt-br/admin` sem dado do alvo.
5. **Sem formulário alterado, clique normal: confirmado.** A landing abriu na mesma aba, os cookies ficaram `admin` sem
   o uid, e "Área admin" levou a `/pt-br/admin` com o seletor "Ambiente" em "Administração".
6. **Cmd+Enter no ícone: igual à rodada 1.** Clique confiável com `metaKey: true`; a landing abriu em outra aba com o
   admin, e a aba original foi para `/pt-br/admin` com barra lateral, sem "Atuando como", cookie `admin`.
7. **`split` sem regressão: confirmado.** Builds `split` da `apps/app` e da web refeitos. Admin em "Painel do
   usuário" personificando `user2@example.com`, "Ver o site (abre em nova aba)" no rodapé: a landing abriu em aba nova
   com o menu do admin, e a aba do painel foi para `/pt-br/admin` com "Ambiente" em "Administração"; cookie `admin`.

Screenshots `r2-01-stay.png` e `r2-02-back.png` em `test/e2e/` (descartados pelo `.gitignore`).

### Ambiente da rodada 2

Portas checadas antes; todas livres, exceto a 8080 (PID 29249, de outra sessão, não tocado e de pé no fim).

| O que subi | Porta | Como terminou |
|------------|-------|---------------|
| Emuladores Auth/Firestore/Storage (mesma config da rodada 1) + `pnpm seed` | 9099, 8085, 9199, 4001, 4401, 4501, 9151 | `SIGINT`, todas livres |
| `api` com `next dev` (`single`, depois `split`) | 3002 | derrubada pelo PID |
| `app` com `next start` (build `single`, depois `split`) | 3000 | derrubado pelo PID |
| `web` com `next start` (build `single` da rodada 1, depois build `split` novo) | 3001 | derrubado pelo PID |
| Sessões `agent-browser` `lsa-r2` e `lsa-r2s` | n/a | fechadas |

Variáveis na linha de comando; os `.env` não foram editados. Estado do `.next` no fim: `apps/app/.next` e
`apps/web/.next` com o build `split`, ou seja, sem `NEXT_PUBLIC_APP_LAYOUT` (a web com `NEXT_PUBLIC_API_URL`,
`NEXT_PUBLIC_APP_URL` e `NEXT_PUBLIC_WEB_URL` das portas locais). Dados de QA: só as contas do seed, no emulador, que
morreu com o processo.

### Lacunas depois da rodada 2

- Restauração pelo bfcache levando ao `/admin`: **continua aberta** no navegador (as páginas do painel não entraram no
  bfcache nesta medição); coberta por teste unitário.
- As demais lacunas da seção 8 seguem com o mesmo veredito.

