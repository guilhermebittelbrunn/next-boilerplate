# Relatório de QA: atividade da conta visível para a própria pessoa

Rodada autônoma do `/cycle`, na branch `guilhermebittelbrunn/claude-cycle-sequential-specs` (não protegida; o nome
não passa no padrão, como o `review.md` já registrou). Nada foi commitado.

Resultado: os oito itens de "Verificar no `/test`" foram medidos ou classificados, as duas lacunas herdadas foram
fechadas e a suíte inteira passou. Sobrou um achado 🟡 de layout em 375 px (data cortada dentro da tabela em pt-br e
en), que é o comportamento do `Table` compartilhado e também aparece no painel de sessões. O 503 sem índice continua
🔒.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm turbo run typecheck test --filter=api --filter=app --filter=@repo/sdk --filter=@repo/internationalization` | 16 de 16 tasks (13 do cache). `api` 167 arquivos / 2565 testes, `app` 184 / 1684, `sdk` 6 / 35, i18n 7 / 67 |
| `pnpm --filter api test:emulator` (JDK 21, emuladores próprios do script) | 16 arquivos / 348 testes, incluindo o novo `accountActivity.emulator.test.ts` (3 testes) |
| `pnpm test` (raiz, com cache, sem `--force`) | 15 de 15 tasks (12 do cache). `api:test:emulator` 348, `api` 2565, `app` 1684, `web` 355, `e2e` 41, `design-system` 252, `auth` 245, `email` 234, `shared` 125, i18n 67, `security` 65, `analytics` 41, `next-config` 39, `sdk` 35, `payments` 19 |
| `pnpm turbo run typecheck --filter=api` (depois do teste novo) | 1 de 1, sem cache |
| `pnpm exec biome check apps/api/__tests__/accountActivity.emulator.test.ts` | sem erro |

Paridade de i18n: os 67 testes do pacote passam, incluindo os de paridade pt-br/en/es.

### Teste criado

`apps/api/__tests__/accountActivity.emulator.test.ts`, faixa cara, contra o emulador do Firestore:

- percorre todas as páginas de 20 com 24 eventos do titular, 6 deles no mesmo milissegundo (metade gravada como
  `Timestamp`, metade como `Date`) e com o empate atravessando a fronteira entre a página 1 e a 2. Compara com a ordem
  `createdAt desc, id desc` lida direto do Firestore: nada repetido, nada pulado, e o evento de outra pessoa no mesmo
  instante não entra;
- para cada um dos 6 eventos empatados, monta o cursor e confere que a página seguinte começa no evento certo;
- um cursor que nomeia o evento de outra pessoa no mesmo instante lança `PaginationCursorError`.

Na primeira versão o teste falhou por erro do próprio teste (um evento espalhado caía no mesmo instante do empate e
dava 7 em vez de 6). Corrigi o instante; o código de produção não mudou.

## Decisões de custo de teste

| módulo tocado | decisão |
|---------------|---------|
| `AuditEventRepository.listPageForInvolvedUser` | teste de emulador novo. Prova o que o fake não prova: que o Firestore serve `array-contains` + `createdAt ==`, que a igualdade com `Date` casa com `Timestamp` gravado e que o `startAfter` no snapshot respeita o desempate por id |
| `GET /account/activity` | nada novo. `accountActivityRoute.test.ts` já cobre guard, escopo, personificação, 400, 503 e erro que sobe |
| `account-activity.ts` (hash, cursor) | nada novo. `accountActivity.test.ts` cobre codificação e as recusas |
| `parseListParams` | nada novo. `paginationQuery.test.ts` cobre precedência e clamp |
| hook, painel, copy, `AccountSecurityForm` | nada novo. Os quatro arquivos de teste do app cobrem estados, retry e o ramo `passwordOnly` |
| página admin montada | sem teste de unidade novo; a ausência do bloco foi medida no browser (abaixo) |

## Critérios de aceite

| critério | status | meio |
|----------|--------|------|
| Pessoa comum vê a própria atividade no fim da aba Segurança | ✅ PASS | e2e |
| Resposta sem dado de terceiros | ✅ PASS | e2e (`curl` com a sessão) + rota |
| Escopo vem da sessão (`?userId=` ignorado, 401 sem sessão) | ✅ PASS | `curl` |
| Admin personificando vê a trilha sem vazamento | ✅ PASS | e2e + `curl` com os mesmos cabeçalhos do SDK |
| Admin sem personificação: sem bloco, 403 na rota | ✅ PASS | e2e + `curl` |
| "Carregar mais" sem repetir nem pular | ✅ PASS | e2e + emulador |
| Cursor adulterado: 400 e estado de erro com retry | ✅ PASS | `curl` + e2e |
| `limit` validado na borda | ✅ PASS | `curl` |
| 503 sem índice degrada o bloco | 🔒 não verificável | coberto só por teste de rota e de componente |
| Estados vazio e carregando | ✅ PASS | e2e |
| Evento novo no topo depois de recarregar | ✅ PASS | e2e |
| Três idiomas, tema e foco | ✅ PASS | e2e |
| Leitura em 375 px | ❌ na rodada 1 (pt-br e en); ✅ PASS na rodada 2 | e2e |

## Verificar no `/test`

1. **Personificação sem vazamento: confirmado.** Admin no "Painel do usuário" com `user@example.com` selecionado.
   Percorri as 2 páginas (27 itens) com os cookies do browser e os cabeçalhos `x-request-user-id`/`x-request-role` que
   o SDK manda. Chaves dos itens: `action`, `actorRole`, `createdAt`, `id`. Procurei na resposta e nos cursores
   decodificados o uid, o id de perfil e o e-mail do admin, o e-mail e o uid do titular, a string `imp_` e os 2 ids
   reais de documentos `impersonation.session`: nenhum aparece. O cursor decodificado tem só `v`, `at`, `ref`, inclusive
   quando o último item da página é o evento de personificação (`limit=1`), e esse cursor leva ao item seguinte.
   `actorRole` vem `operator` só em `impersonation.session` e `self` no resto.
2. **"Carregar mais" contra o emulador: confirmado.** No browser, 26 eventos semeados (pares no mesmo milissegundo):
   a primeira página teve 20 linhas e o botão; depois do clique, 26 linhas, sequência contínua por minuto e o botão
   sumiu. Com `curl` e `limit=1`, dois eventos do mesmo milissegundo vieram um em cada página, na ordem. O teste de
   emulador fecha o caso do empate na fronteira de página.
3. **Cursor adulterado: confirmado.** Trocar o primeiro caractere do `ref`, `cursor=abc`, `cursor=%%%`, versão 2 e o id
   cru `qa-activity-25` respondem 400 `PAGINATION_CURSOR_INVALID`. No app, apaguei no emulador o evento âncora entre a
   primeira página e o clique em "Carregar mais": a requisição real voltou 400 e o bloco mostrou "A navegação expirou.
   Recarregue a lista." com o código de erro e "Tentar de novo". O clique em "Tentar de novo" trouxe de volta 20 linhas
   e o botão "Carregar mais".
4. **`?userId=<outro>`: confirmado.** Com a sessão de `user@example.com` e o id de perfil de `user2@example.com` na
   query, a resposta foi a mesma de sem o parâmetro (mesmo primeiro item, mesmo `nextCursor`).
5. **Evento novo no topo: confirmado.** Abri uma segunda sessão do mesmo usuário em outro browser, encerrei pelo painel
   "Sessões ativas" e recarreguei: a primeira linha virou "Você encerrou uma sessão", seguida de "Um administrador
   acessou sua conta para dar suporte".
6. **Admin sem o bloco: confirmado.** `/pt-br/admin/account?tab=security` tem os títulos "Minha conta", "Segurança" e
   "Senha", nenhum "Atividade da conta", e nenhuma requisição a `/account/activity`. A rota com a sessão do admin
   responde 403 `COMMON_PANEL_FORBIDDEN`.
7. **`LoadErrorState`, light/dark e 375 px: confirmado em parte.** O estado de erro aparece em light e dark sem cartão
   dentro do cartão (ícone, mensagem e botão direto no `SettingsSection`). Em 375 px a página não tem rolagem
   horizontal, mas a tabela tem: largura do conteúdo 344 px para 303 px visíveis em pt-br e 321 para 303 em en. A hora
   fica cortada ("30 de nov. de 2026, 03" em pt-br, "3:06 AM" encostando na borda em en) até a pessoa rolar a tabela
   de lado. Em es cabe (303 de 303). O painel "Sessões ativas", que já existia, tem o mesmo comportamento (332 para
   303), porque é o `overflow-x-auto` do `Table` compartilhado.
8. **503 real sem índice: 🔒 não verificável.** O emulador serve a consulta sem índice.

## Evidências e2e

Ambiente: emulador com `pnpm seed` mais 26 eventos de auditoria semeados para `user@example.com`
(`qa-activity-00` a `qa-activity-25`, pares por minuto, ações `account.session.revoke`, `account.password.change` e
`account.email.change`).

- Frases em pt-br: "Você trocou sua senha", "Você encerrou uma sessão", "Você trocou o e-mail da conta", "Um
  administrador acessou sua conta para dar suporte". Datas como "27 de nov. de 2026, 03:12".
- en: título "Account activity", colunas "What happened" / "When", "You ended a session", "An administrator accessed
  your account to provide support", "Nov 30, 2026, 3:06 AM", botões "Refresh" e "Load more".
- es: "Actividad de la cuenta", "Qué pasó" / "Cuándo", "Cerraste una sesión", "Un administrador accedió a tu cuenta
  para darte soporte", "30 nov 2026, 3:06", "Actualizar" e "Cargar más".
- Vazio (`user2@example.com` sem eventos): "Nenhuma atividade registrada ainda." com ícone de caixa.
- Carregando: logo após abrir a página, a tabela estava com `aria-busy="true"` e linhas de esqueleto.
- Foco: Tab a partir de "Actualizar" leva a "Cargar más" com `:focus-visible` e anel visível no dark.
- Hierarquia (pergunta 5 do gate): a frase do evento vence; a data fica em cinza à direita, com `tabular-nums`. O ícone
  de escudo na linha de personificação é a única marca extra.
- `prefers-reduced-motion`: não medi; o bloco não tem animação própria além do esqueleto do `Table`.

Os prints ficaram em `test/e2e/` (`01` a `10`; o `.gitignore` os descarta). Nenhum mostra e-mail real: só as contas
`@example.com` do seed.

Sobre a ferramenta: o `click` por ref do `agent-browser` não disparou "Carregar mais" porque o `<html>` tem
`scroll-smooth` e o clique saiu antes de a rolagem terminar. Com o botão já na tela, o clique de mouse funcionou. Não é
defeito do produto.

## Ambiente do e2e

Todas as portas (3000, 3002, 8080, 9099, 9199, 4001, 4400, 4500, 9150) estavam livres. Subi e derrubei por PID:

- `pnpm emulators` com `JAVA_HOME` do `openjdk@21`, só na sessão do shell;
- `pnpm --filter api dev` e `pnpm --filter app dev` com as variáveis do `.env.example` de cada app exportadas no
  processo, sem criar `.env`;
- o `pnpm test` da raiz reaproveitou esses emuladores; o `test:emulator` da segunda rodada subiu e derrubou os seus.

No fim, todas as portas acima voltaram vazias e os browsers do `agent-browser` foram fechados. Apaguei o script
temporário de semente que criei em `apps/api/scripts/`.

## Lacunas

| lacuna | veredito |
|--------|----------|
| Sem teste de emulador para `listPageForInvolvedUser` (handoff e review) | fechada: `accountActivity.emulator.test.ts` |
| Sem teste da página admin montada provando a ausência do bloco | fechada por medição no browser; continua sem teste automatizado, o que basta porque o ramo `passwordOnly` já tem teste de componente |
| 503 real sem índice | continua aberta (🔒), depende de projeto real sem o índice publicado |
| Revogar sessão não atualiza a lista na hora | fora do escopo, decisão do plano |
| Se o "carregar mais" falha, as linhas já carregadas somem | confirmada no browser (0 linhas no estado de erro); fica como o review registrou, 🟢 |

## Achados

- 🟡 **Data cortada (corrigido no painel na rodada 2; ver abaixo) em 375 px (pt-br e en).** Repro: janela 375×812, `/pt-br/account?tab=security`, bloco "Atividade
  da conta". O contêiner `overflow-x-auto` da tabela tem `scrollWidth` 344 e `clientWidth` 303; a hora só aparece
  rolando a tabela de lado. Sugestão para o `/develop`: deixar a data quebrar no mobile (`sm:whitespace-nowrap`) ou
  empilhar a data embaixo da frase abaixo de `sm`. Como o painel de sessões tem o mesmo comportamento, a correção na
  raiz seria no `Table`, fora do corte desta feature. Não bloqueia a entrega.

## Estado de dev alterado

Nada em projeto Firebase real. Todo o dado criado (seed, 26 eventos `qa-activity-*`, as janelas de personificação e
a revogação de sessão) viveu só nos emuladores e morreu com eles. Nenhuma conta `qa-activity-*@example.com` foi criada;
usei as contas do `pnpm seed`, cuja senha pública de emulador está documentada em `docs/SETUP.md`. Nenhuma senha,
token ou uid está neste arquivo.

## Rodada 2

O revisor dividiu a célula de data do `AccountActivityPanel.tsx` em dois `span` com `whitespace-nowrap` (data e hora).
O `Table` e o painel "Sessões ativas" não mudaram; o caso deles virou achado de backlog. Remedi o item 9 do
"Verificar no `/test`" do `review.md`.

**Item 9: confirmado.** Medi o wrapper `overflow-x-auto` do bloco "Atividade da conta" e a posição dos dois trechos da
primeira linha, em light e dark, nos 3 idiomas:

| viewport | idioma | `scrollWidth` / `clientWidth` | célula | hora |
|----------|--------|-------------------------------|--------|------|
| 375×812 | pt-br | 303 / 303 | `30 de nov. de 2026,` + `03:17` | linha de baixo (topo 470 → 490), borda direita em 230 px para o wrapper em 339 |
| 375×812 | en | 303 / 303 | `Nov 30, 2026,` + `3:17 AM` | linha de baixo, borda direita em 266 |
| 375×812 | es | 303 / 303 | `30 nov 2026,` + `3:17` | linha de baixo, borda direita em 250 |
| 1280×577 | pt-br | 552 / 552 | `30 de nov. de 2026, 03:17` | mesma linha (topo 273 nos dois) |
| 1280×577 | en | 552 / 552 | `Nov 30, 2026, 3:17 AM` | mesma linha |
| 1280×577 | es | 552 / 552 | `30 nov 2026, 3:17` | mesma linha |

Os números foram iguais em light e dark (confirmei a classe `dark` no `<html>` em cada passada). Em todas as
combinações, a célula de data de todas as linhas termina dentro do wrapper. O `innerText` da célula é o mesmo formato
da rodada 1 (`27 de nov. de 2026, 03:12` naquela, `30 de nov. de 2026, 03:17` nesta), com um espaço entre data e hora.
Esta rodada usou 5 eventos sem personificação, então a frase longa do acesso de suporte não estava na tela; ela fica
na coluna de evento, que já quebrava linha na rodada 1.

**Gate:** `pnpm --filter app test` → 184 arquivos / 1684 testes, com `accountActivityPanel.test.tsx` (7 testes) verde.
O script roda Vitest direto, sem turbo, então não há cache.

**Ambiente:** portas 3000, 3002, 8080, 9099, 9199, 4001, 4400, 4500 e 9150 livres no início. Subi emulador (JDK 21 só na
sessão), API e app com as variáveis do `.env.example`, rodei `pnpm seed` e semeei 5 eventos `qa-activity-r2-*` no
emulador. Derrubei tudo por PID; as portas voltaram vazias. Prints em `test/e2e/r2-*.png` (descartados pelo
`.gitignore`), só com contas `@example.com` do seed.

Com isso o critério "Leitura em 375 px" passa. O 🟡 deixa de valer para o bloco de atividade e continua valendo para
"Sessões ativas", agora como achado de backlog.
