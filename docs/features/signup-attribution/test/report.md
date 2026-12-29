# De onde vieram os cadastros: relatório de QA

Resultado da segunda rodada (2026-12-29): **aprovado**. O defeito que bloqueou a primeira rodada não se reproduz. O
domínio de origem agora é gravado quando a pessoa chega pelo endereço sem idioma, na landing e no painel. Não achei
defeito que peça reimplementação.

O que é desta rodada está marcado como R2. O que vem da primeira (R1) e não foi remedido está dito como tal.

## Verificar no `/test`

| # | Item do review | Veredito |
|---|---|---|
| 1 | Domínio gravado ao chegar pela raiz da landing | **Confirmado** no build de produção. `/` e `/pricing` chegaram com `document.referrer` e links com `referrer_domain=blog.exemplo.localhost`; cadastro por senha gravou `{"referrer":"blog.exemplo.localhost"}` |
| 2 | Todos os saltos do redirect | **Confirmado**. `curl -L -D -` em `/`, `/pricing` (landing) e `/`, `/sign-up` (painel): os 307 e 308 saem sem `Referrer-Policy`, o 200 final com `no-referrer` |
| 3 | O mesmo no painel, sem sessão | **Confirmado**. Link para a raiz do painel e para `/sign-up`; os dois perfis com o domínio. Painel em `next dev` |
| 4 | Build de produção | **Confirmado** para a landing (`next build` e `next start`). O painel não teve build de produção |
| 5 | Layout `single` | **Confirmado** em `next dev`. `/sign-up` externo sem idioma gravou o domínio; com `utm_source=Zona`, gravou `zona` |
| 6 | Código na URL | **Confirmado**, com uma ressalva de desenvolvimento: a única requisição com o código no `Referer` foi `__nextjs_font`, do overlay do Next, na mesma origem. `/invite` e `/verify-email` só por cabeçalho |
| 7 | Login com Google na landing | **Confirmado**. Botões visíveis e desabilitados durante a popup, também com o processo da API pausado; um perfil com `source: "ads"`; fechar a popup no login devolveu os botões |
| 8 | Artigo do blog sem tradução | 🔒 Não verificável: o único artigo existe nos três idiomas |
| 9 | Vazio com a dica e `/impeccable audit` | **Confirmado** o vazio; audit abaixo |

No item 7, o primeiro envio da popup não registrou o clique e precisei repeti-lo. Não medi em que momento a landing
desistiu de esperar a API, então a sobreposição acima de 3 s continua sem prova pela tela.

### Itens do handoff

Cadastro por senha com UTM, lista de espera (inscrição nova), raiz do painel com UTM e troca de período: confirmados em
R1, com o essencial repetido no `single` em R2. Segunda inscrição com o mesmo e-mail, cookies e storages, exportação e
exclusão: só R1. Troca de idioma mantendo a origem: só R1. Boas-vindas agendadas uma vez: não conferido em R2.

## Testes

| Comando | Resultado (R2) |
|---|---|
| `pnpm turbo run test --concurrency=2 --continue` | 15 de 18 tasks. `api`, `app` e `web` falharam sob carga (média entre 18 e 36), detalhes abaixo |
| `pnpm --filter api test` (depois) | 248 arquivos, 3520 testes, todos passaram |
| `pnpm --filter web test` (depois) | 68 arquivos, 609 testes, todos passaram |
| `app` (na execução do turbo) | 2278 de 2280. As 2 falhas, em `entitiesListSearch` e `entitiesListSelection`, passaram sozinhas (17 de 17) |
| `pnpm --filter @repo/security test` | 4 arquivos, 71 testes, já com o arquivo novo |
| `shared` / `internationalization` / `sdk` / `auth` / `design-system` | 184 / 108 / 66 / 282 / 341 testes, todos passaram |
| `pnpm turbo run typecheck` (`app`, `web`, `api`, `security`), sem cache | 4 de 4 |
| `pnpm check` | 1982 arquivos, sem erro |

Na execução do turbo, a `api` teve 5 erros `Timeout starting forks runner`, a `web` 4 falhas em `headerSession` e o
`app` estourou tempo em 2 testes de entidades, que o diff não toca. Uma primeira repetição da `web` ainda falhou em 1
caso de `headerSession`; o arquivo passou sozinho (11 de 11) e a suíte inteira passou na segunda repetição.

Não rodei `pnpm test` no root porque ele inclui `test:emulator`, que usa a porta 8080, ocupada por outro processo. Usei
`pnpm turbo run test`, que é o que o `build` exige.

### Teste novo

`packages/security/__tests__/redirectHeaders.test.ts`: redirects 301, 302, 303, 307 e 308 saem sem `Referrer-Policy` e
mantêm a CSP; resposta comum sai com `no-referrer`. É unitário, sem emulador. Para as rotas e telas do diff não criei
outros: os testes da R1 e os da correção já cobrem.

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| `applySecurityHeaders` com `Location` no próprio `@repo/security` | Fechada |
| Redirect para o login do painel sem `Referrer-Policy` | Fechada por medição (`curl` e navegador), sem teste próprio; o teste do pacote cobre a condição |
| Transação de `fillSignupOrigin` contra o emulador | Aberta (só mock) |
| `listSignupOriginsSince` contra o emulador | Aberta como teste automatizado; medida à mão em R1 e R2 |
| Login da landing com Google pendente | Aberta como teste automatizado; medida no navegador |
| `onNewAccount`, formulários e `socialSignInApi` enviando a origem; barra no fim; dica no vazio | Fechadas na R1 |

## O que vi no navegador (R2)

- Perfis no emulador: três cadastros por link externo (landing, `/sign-up` do painel, raiz do painel) com
  `{"referrer":"blog.exemplo.localhost"}`; Google com `{"source":"ads"}`; `single` com `{"source":"zona"}` e
  `{"referrer":"blog.exemplo.localhost"}`.
- Lista de espera no `single`: inscrição com `{"source":"parceiro"}`. Com a API sem
  `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED`, a tela disse "A lista de espera não está aberta no momento"; era a minha
  configuração, e com a variável a inscrição gravou.
- Home do admin: `blog.exemplo.localhost 3`, dez linhas de origem, "Outras origens (5)" com 4 e 1, "Sem origem
  identificada 1". Vazio com "Nenhum cadastro nos últimos 30 dias." e a dica.
- 390 px: `scrollWidth` 390 na home do admin e no cadastro em en e es. Seletor com 36 px de altura; 151 px de largura em
  "30 dias" e 141 px em "7 dias".
- Seção em pt-br, en ("Sign-up sources") e es ("Origen de los registros").

Prints enviados ao board (10): home do admin claro, escuro, 390 px escuro, 390 px em inglês claro e vazio; cadastro da
landing claro e escuro; cadastro do painel claro e escuro; lista de espera após o envio, claro. Cópias em
`test/e2e/`, fora do git.

## Design

`/impeccable audit` na seção nova da home do admin, seguindo `reference/audit.md` e o detector (`[]`, sem achado).
`critique` não rodou.

| Dimensão | Nota | Base |
|---|---|---|
| Acessibilidade | 3 | Tabela com `caption` e `scope`, seletor rotulado, teclado medido. Contraste não medido |
| Performance | 3 | Sem animação. O prefetch relê a contagem a cada abertura da home |
| Tema | 4 | Só tokens; claro e escuro vistos |
| Responsivo | 3 | Sem rolagem lateral em 390 px; coluna de origem estreita |
| Integridade | 4 | Segue o molde das outras seções |
| Total | 17/20 | Bom |

Nenhum P0 ou P1. O que vence a tela é a tabela, com os cadastros em ordem decrescente. Nos formulários da landing o
diff muda comportamento, não desenho; não dei nota a eles.

### Sugestões de design (não bloqueiam)

- P3: com a coluna da lista de espera em 390 px e pt-br, a origem fica com cerca de 90 px e quebra
  `blog.exemplo.localhost` no meio.
- P3: o seletor tem 36 px de altura no celular e muda 10 px de largura com o período. É o `Select` compartilhado.

`sloplint`: 1 FAIL e 2 REFLEX sobre foco e estados, com a mesma dispensa do review (o arquivo não estiliza controle
próprio). A camada renderizada não rodou por falta de `puppeteer-core`. `seo-audit` e `ai-seo` não rodaram.

## Risco aberto, anterior à feature: perfil duplicado

Medição da R1, não repetida: `findOrCreateProfile` lê e cria fora de transação, e duas chamadas simultâneas a
`/auth/me` duplicaram o perfil em 18 de 20 contas. A feature acrescenta uma chamada concorrente só quando a API passa
dos 3 s. No único cadastro pelo Google desta rodada saiu um perfil. Continua valendo a recomendação de uma spec própria.

## Ambiente

Subi a minha pilha em portas livres: emuladores (47099, 47080, 47199, 47400, 47500, 47150), `app` (47000), `web`
(47001, primeiro em produção, depois em `dev` no layout `single`), `api` (47002) e uma página estática (47081). Não usei
nem derrubei 3002, 8080, 48080, 49150 nem 49199, que já estavam ocupadas. Ao final, todas as minhas portas estavam
livres e as sessões do navegador fechadas. Arquivos auxiliares em `/tmp/qa2-signup.CfLH`.

Dados criados só no emulador e descartados com ele: o seed; contas `qa-signup-attribution-{web,app,approot,google,
single,single-ref}@example.com`; inscrições `qa-signup-attribution-{wait,wl}@example.com`; dez perfis `qa-bulk-*`
gravados direto no banco. Para ver o vazio, recuei e depois restaurei as datas no emulador.

## Lacunas de cross-check

Admin personificando, modo `simple`, leitor de tela, contraste medido e popup do Google no painel.

## Pendências de infraestrutura

Nenhuma.

## Repetição da suíte antes do fechamento

`pnpm turbo run test --concurrency=3` passou em 17 de 18 tasks; `app#test` saiu com falha, com os 2280 testes verdes e a causa não capturada no log filtrado. `pnpm --filter app test`, rodado sozinho em seguida, passou nos 266 arquivos com código de saída 0. `test:emulator` não rodou nesta execução: a porta 8080 estava ocupada por outro processo.
