# De onde vieram os cadastros: relatório de QA

Resultado: **bloqueado por um defeito**. A origem por UTM, a lista de espera, a contagem do admin, a exportação e a
exclusão funcionam. O domínio de origem se perde quando a pessoa chega pelo endereço sem idioma, que é o link mais comum.

## Defeito

### D1. O redirect da raiz da landing apaga o referrer

- Onde: `apps/web/proxy.ts:136-150`. `applySecurityHeaders` põe `Referrer-Policy: no-referrer` também na resposta 307 do
  redirect de idioma, e o navegador aplica essa política à requisição redirecionada.
- Reprodução: numa página em `http://blog.exemplo.localhost:33080/`, um link para `http://localhost:33001/`. Ao clicar, a
  landing abre em `/pt-br` com `document.referrer` vazio e os links de cadastro sem `referrer_domain`. O mesmo link para
  `http://localhost:33001/pt-br` entrega o referrer e os links levam `referrer_domain=blog.exemplo.localhost`.
- `curl -I http://localhost:33001/` mostra `307`, `location: /pt-br/` e `referrer-policy: no-referrer`.
- Efeito: quem divulga o domínio puro em fórum, rede social ou blog vê "Sem origem identificada". Fere o item "Sem UTM,
  grava só o domínio de onde a pessoa veio" do corte.
- Correção sugerida, não testada: não enviar `Referrer-Policy: no-referrer` nas respostas de redirect da landing, ou usar
  `strict-origin-when-cross-origin` nelas. Os caminhos sem idioma além da raiz passam pelo mesmo redirect.
- UTM não é afetada: a query atravessa o redirect.

## Risco aberto, anterior a esta feature: perfil duplicado

`findOrCreateProfile` lê e cria fora de transação. Medi no emulador, com 20 contas Google novas em cada par:

| Chamadas simultâneas | Contas com 2 perfis |
|---|---|
| `GET /auth/me` + `GET /auth/me` (caminho que já existia) | 18 de 20 |
| `POST /auth/sign-in/provider` + `GET /auth/me` | 2 de 20 |

Numa rodada anterior de 8 pares com a rota do provedor, 1 duplicou. Nas duplicadas pela rota do provedor, um perfil ficou
com origem e o outro sem, e a contagem do admin soma os dois. Com a chamada antecipada em 30, 100 ou 300 ms houve um
perfil só (uma medição de cada).

A feature não criou a corrida. Ela acrescenta uma chamada concorrente apenas quando a API passa dos 3 s de espera da
landing. Não forcei a lentidão da API, porque isso exigiria editar código de produto; medi a sobreposição disparando as
chamadas juntas. Recomendação: spec própria, com criação atômica por `reference_id`. Não bloqueia este card.

## Verificar no `/test`

| # | Item | Veredito |
|---|---|---|
| 1 | Login com Google na landing cria um perfil só | Impossível de concluir pela tela: o popup do emulador não fechou no navegador automatizado. Pela API, a corrida existe (acima) |
| 2 | A espera do Google não mostra tela vazia | 🔒 na tela. Teste novo confirma o formulário de cadastro presente e desabilitado. O login e a popup cancelada ficaram sem teste |
| 3 | UTM e referrer atravessam o caminho | UTM **confirmada** (home, preços, inglês, login, cadastro). Referrer **derrubado** pela raiz (D1) |
| 4 | `NEXT_PUBLIC_APP_URL` com barra | **Confirmado**: com a barra, os links da landing levaram a origem. O caso do link de preços sem assinatura tem teste; não abri a tela de preços nesse modo com a origem |
| 5 | Layout `single` | 🔒 não subi |
| 6 | Chegada direta ao painel com UTM | **Confirmado** até `/sign-in` com `redirect` e parâmetro |
| 7 | Nada novo no navegador | **Confirmado**: só `x-locale`, storages vazios |
| 8 | Home do admin | **Confirmado** (detalhes abaixo). O vazio não foi visto na tela. A largura do seletor muda: 151 px em "30 dias", 141 px em "7 dias" |
| 9 | `next build` da landing | Build passou. Home, blog, jurídico, contato e cadastro pré-renderizados. Sem comparação com a base, sem peso de JavaScript e sem checar hidratação em produção |
| 10 | Suíte da `apps/web` | **Confirmado**: 68 arquivos, 606 testes |

Itens do handoff fora dessa lista: cadastro por senha com UTM **confirmado**; lista de espera com segunda inscrição
**confirmado**; exportação e exclusão **confirmados**; `/impeccable audit` **não executado**.

## Testes

| Comando | Resultado |
|---|---|
| `pnpm turbo run test` (root, sem `--force`) | 15 de 18 tasks; `web#test` falhou em 4 testes de `headerSession` sob carga (média acima de 30) e o turbo interrompeu o resto |
| `pnpm --filter web test` | 68 arquivos, 606 testes, todos passaram |
| `pnpm --filter api test` | 248 arquivos, 3520 testes, todos passaram |
| `pnpm --filter app test` (1ª, já com os testes novos) | 265 de 266 arquivos; `entitiesListSelection` estourou 20 s. Sozinho: 11 de 11 |
| `pnpm --filter app test` (2ª) | 266 arquivos, 2279 testes, todos passaram |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `typecheck` de `app`, `web`, `api` | sem erro |
| `pnpm check` | 1981 arquivos, sem erro |
| `pnpm --filter api test:emulator` | não rodou (ver abaixo) |

`headerSession` e `entitiesListSelection` passaram fora da carga e o diff não toca o teste de entidades. A leitura é
lentidão da máquina, a mesma que o handoff registrou. Depois do teardown, o `pnpm turbo run test` inteiro foi repetido
e passou: 18 de 18 tasks (web 606, api 3520, app 2279 testes), com `pnpm check` limpo. JDK 21 existe na máquina; `test:emulator` ficou de fora por tempo.

### Testes criados ou estendidos

- `apps/web/__tests__/signupOriginSubmit.test.tsx`: conta social nova, cadastro por senha e lista de espera enviam a origem.
- `apps/web/__tests__/signupOriginLinks.test.tsx`: URL do painel com barra, `?` repetido e fragmento.
- `apps/web/__tests__/signUpGoogleRedirect.test.tsx`: formulário na tela durante o Google.
- `apps/app/__tests__/socialSignInApi.test.ts`: o painel manda a origem.
- `apps/app/__tests__/useSignupOrigins.test.tsx`: período escolhido na chamada e na chave do cache.
- `apps/app/__tests__/signupOriginsSection.test.tsx`: dica de `utm_source` no vazio.

Nenhum teste novo pede emulador. Não escrevi teste para D1: ele deve nascer com a correção.

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| `listSignupOriginsSince` contra o emulador | Fechada pela passada manual (contagem real com 70 ou mais perfis), sem teste automatizado |
| Transação de `fillSignupOrigin` contra o emulador | Aberta (só mock) |
| `onNewAccount` e formulários enviando a origem | Fechada |
| `socialSignInApi` enviando a origem | Fechada |
| Barra no fim, `?` repetido, fragmento | Fechada |
| Cadastro com Google pendente | Fechada no cadastro, aberta no login |
| Vazio com a dica; período diferente do padrão | Fechada |

## O que vi no navegador

- Cadastro por senha pela landing: perfil com `{"source":"newsletter","medium":"email","campaign":"lancamento"}` e
  boas-vindas `pending`.
- Cadastro pelo painel vindo de outro site: `{"referrer":"blog.exemplo.localhost"}`.
- Home do admin, 30 dias: `ads`, `newsletter 2`, `blog.exemplo.localhost 1`, `news.ycombinator.com 1`, "Sem origem
  identificada". Os números altos de `ads` e "sem origem" vêm das contas da medição de corrida.
- pt-br, en e es com título, descrição, período, colunas e linha final traduzidos.
- 390 px: `scrollWidth` 390, números terminando em 374 px, seletor com 36 px de altura.
- Erro: "Um erro inesperado aconteceu", botão "Tentar de novo", seletor no lugar e focado.
- Console em desenvolvimento: aviso de `script` dentro de componente React no provedor de tema, alheio ao diff.

Prints enviados ao board: home do admin claro e escuro, 390 px claro e escuro com nome longo, e landing com lista de
espera claro e escuro. A primeira imagem "390 px com nome longo, tema claro" saiu em escuro; a segunda, com o mesmo nome,
é a correta.

## Design

`/impeccable audit` e `critique` não foram executados, e `sloplint` renderizado também não: o prazo ficou nos testes e no
fluxo. Não há nota por dimensão. O que medi à mão:

- O que vence a tela é a tabela, com a coluna de cadastros em ordem decrescente. Fecha o item 5 do gate de
  `docs/DESIGN.md`.
- P3: o seletor muda 10 px de largura ao trocar o período.
- P3: seletor com 36 px de altura no celular, abaixo dos 44 px recomendados. É o `Select` compartilhado.

## Ambiente

Subi a minha pilha: emuladores de Auth (39099), Firestore (38080) e Storage (39199), `app` (33000), `web` (33001),
`api` (33002) e uma página estática (33080), com configuração em `/tmp/qa-signup` e env montada a partir dos
`.env.example`. Não reutilizei nem derrubei nada em 3000, 3002 ou 8080. Conferi as portas depois: todas livres, e as
sessões `qa-signup*` do navegador foram fechadas.

Dados criados só no emulador (contas `qa-signup-*@example.com`), descartados com ele.

## Cross-check pendente

`single`, admin personificando, modo `simple` no painel, leitor de tela e contraste.

## Pendências de infraestrutura

Nenhuma.
