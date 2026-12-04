# Relatório do `/test`: ui-ux-design-review

O `/test` desta feature roda em duas partes. A parte 1 (este documento, seção abaixo) cobre as suítes, o `pnpm e2e`,
os builds de produção e a medição estática do bundle. A parte 2 cobre a passada no navegador com `agent-browser`,
`impeccable` e Lighthouse, e ganha seção própria neste arquivo.

## Parte 1: suítes, E2E, builds e critérios

Data: 2026-12-03. Branch `fix/ui-ux-design-review`, 34 commits sobre `origin/main` (`179a2347`), já pushada. Esta
parte não abriu navegador, não criou branch nem commitou.

Esta execução retomou uma sessão interrompida, que tinha deixado três testes novos e dois ajustes no working tree. Os
cinco passavam, mas três deles reprovavam no `pnpm check` (veja "Testes criados ou ajustados").

### JDK 21

A máquina tem o JDK 21 instalado, mas o padrão do sistema é o 17. É por isso que o `/develop` e o `/review` não
rodaram o `test:emulator` nem o `pnpm e2e`. Nesta parte, os dois comandos rodaram com:

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
export PATH="$JAVA_HOME/bin:$PATH"
```

`java -version` passou a responder `21.0.13.1`.

### Suítes

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test test:emulator --continue` (primeira rodada) | 30 de 31 tarefas. Falhou o `//#lint`: 4 erros do Biome nos arquivos de teste da sessão interrompida (regex fora do escopo do módulo, `document.cookie` sem `biome-ignore` e formatação). Nenhum teste reprovado |
| `pnpm turbo run lint typecheck test test:emulator --continue` (depois da correção dos testes) | 31 de 31 tarefas, 19 do cache do turbo, 2m28s |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes, paridade dos três idiomas |

Contagem por workspace na rodada verde:

| Workspace | Arquivos | Testes | Cache |
|---|---|---|---|
| `app` | 201 | 1790 | executou |
| `web` | 46 | 426 | executou |
| `api` (`test`) | 167 | 2595 | executou |
| `api` (`test:emulator`, Firestore e Storage) | 16 | 348 | nunca vem do cache |
| `@repo/design-system` | 22 | 300 | executou |
| `@repo/auth` | 18 | 260 | cache |
| `@repo/email` | 8 | 234 | cache |
| `@repo/shared` | 8 | 125 | cache |
| `@repo/internationalization` | 8 | 74 | cache |
| `@repo/security` | 3 | 65 | cache |
| `@repo/analytics` | 4 | 55 | executou |
| `e2e` (Vitest dos helpers) | 4 | 41 | cache |
| `@repo/next-config` | 2 | 39 | cache |
| `@repo/sdk` | 6 | 35 | cache |
| `@repo/payments` | 3 | 19 | cache |

Sem `--force`: as tarefas que o diff toca executaram de verdade, e não houve motivo para desconfiar do cache das
outras. Nenhuma rodada falhou por carga da máquina.

### E2E

`pnpm e2e` com o JDK 21: 44 de 44 passaram em 7,6 min (projetos `setup`, `chromium` e `mobile` a 390 × 844). O
Playwright subiu sozinho o emulador (Auth e Firestore, projeto demo), a `api`, o `app` e a `web`, e derrubou tudo no
fim.

O item 0 da lista "Verificar no `/test`" era o `crossAppSignOut.spec.ts`, reescrito no `/review` sem execução. Ele
passou em 15,8 s. O log da `web` mostra a sequência que o teste espera: `GET /pt-br/sign-in` com `POST
/api/auth/custom-token 200` (a página adotou a sessão do painel), depois `GET /pt-br` (o redirecionamento para a home
da landing, porque o stack do E2E roda sem `NEXT_PUBLIC_APP_URL`) e, depois do logout no painel, `GET /pt-br/sign-in`
de novo com o formulário. A asserção do aviso de sessão encerrada não volta: o teste passou sem ela.

Também passaram, entre outros, `a11yDark.spec.ts` (axe sem violação séria no tema escuro em 12 rotas da landing e do
painel), `landing.spec.ts` (CTA de cadastro da home e 404 traduzida, em desktop e a 390 px), `signIn.spec.ts`,
`signUp.spec.ts` com onboarding, `organizationOwnership.spec.ts` (convite) e `focusNotObscured.spec.ts`.

O log tem quatro `Error: aborted` com `ECONNRESET` (um no `app` durante o setup, três na `web` logo depois do
`crossAppSignOut`). São requisições cortadas quando o teste fecha o contexto do navegador; nenhum teste falhou por
causa delas.

### Builds e rotas

`pnpm --filter web build` e `pnpm --filter app build`: saída 0 nos dois.

Landing (`apps/web`):

| Rota | Tipo antes (`sweep-perf.md`) | Tipo depois |
|---|---|---|
| `/[locale]` (home) | ƒ | ● `pt-br`, `en`, `es` |
| `/[locale]/legal/privacy` | ƒ | ● três idiomas |
| `/[locale]/legal/terms` | ƒ | ● três idiomas |
| `/[locale]/contact` | ƒ | ● três idiomas |
| `/[locale]/sign-up` | ƒ | ● três idiomas |
| `/[locale]/sign-in` | ƒ | ƒ |
| `/[locale]/pricing` | ƒ | ƒ |
| `/[locale]/[...rest]` | ƒ | ƒ |

O `lang` do `<html>` no HTML pré-gerado bate com a URL nas 15 páginas `●` (home, contato, cadastro e as duas legais,
nos três idiomas).

Painel (`apps/app`): 28 rotas `ƒ` mais o proxy, e só `icon.png` e `apple-icon.png` como `○`. Nenhuma rota mudou de
tipo.

O build da web imprimiu duas vezes o aviso `metadataBase property in metadata export is not set` na fase de gerar as
páginas estáticas. O handoff do bloco 3 dizia que o aviso tinha sumido no último build, e isso não se confirmou aqui.
O aviso não quebra nada: as páginas da landing usam `buildLocaleMetadata`, que define `metadataBase`, e o mais provável
é que venha das páginas `_not-found` e `_global-error`. Fica como observação, sem bloquear.

### Primeira carga de JavaScript

Instrumento: `node docs/features/ui-ux-design-review/analyze/firstload.mjs apps/<app>/.next`, KB gzip com os
`rootMainFiles` (129 KB na web, 130 KB no painel). "Antes" é a tabela do `sweep-perf.md`, medida no build de
2026-12-02 sem as mudanças.

Landing:

| Rota | Antes | Handoff | Agora |
|---|---|---|---|
| `/[locale]` (home) | 387 | 336 | 336 |
| `/[locale]/legal/privacy`, `/legal/terms` | 384 | 333 | 333 |
| `/[locale]/contact` | 443 | 372 | 372 |
| `/[locale]/sign-in` | 445 | 413 | 413 |
| `/[locale]/sign-up` | 445 | 413 | 413 |
| `/[locale]/pricing` | 384 | 333 | 333 |

A home caiu 51 KB gzip. O chunk do `firebase/auth` (`static/chunks/3ysvug064pv-y.js`) tem 37.017 bytes gzip, cerca de
36 KB, e a queda passa disso, como o critério do lote 17 pede.

Painel:

| Rota | Antes | Handoff (rodada 2) | Agora |
|---|---|---|---|
| `/` (início) | 654 | 429 | 429 |
| `/entities` | 654 | 438 | 439 |
| `/entities/create` | 658 | 476 | 477 |
| `/entities/edit/[id]` | 658 | 476 | 477 |
| `/organization` | 658 | 443 | 444 |
| `/account` | 671 | 476 | 476 |
| `/playground` | 661 | 446 | 446 |
| `/admin` | 652 | 426 | 426 |
| `/admin/users` | 649 | 433 | 433 |
| `/admin/users/create` | 651 | 435 | 436 |
| `/admin/users/edit/[id]` | 651 | 436 | 437 |
| `/admin/audit` | 652 | 461 | 462 |
| `/admin/account` | 667 | 472 | 473 |
| `/sign-in` | 453 | 411 | 411 |
| `/sign-up` | 452 | 411 | 411 |
| `/sign-in/email-link` | 448 | 404 | 405 |
| `/sign-in/second-factor` | 441 | 401 | 401 |
| `/forgot-password` | 443 | 399 | 400 |
| `/reset-password` | 443 | 402 | 403 |
| `/onboarding` | 436 | 413 | 413 |
| `/confirm-email` | 442 | 414 | 414 |
| `/invite` | 354 | 362 | 363 |
| `/verify-email` | 350 | 358 | 358 |

Os números batem com o handoff com diferença de até 1 KB. Oito das 13 telas do painel ficam abaixo de 450 KB; as cinco
acima carregam `DayPicker` ou `input-otp` porque usam esses campos, como o handoff registrou. `/invite` e
`/verify-email` subiram 8 a 9 KB em relação ao "antes". O handoff já mostrava isso e atribui a alta ao
`PreferenceControls` do lote 11, que leva o seletor de idioma às telas de autenticação.

### Chunks pesados por rota

Busca nos chunks que o `firstload.mjs` lista para cada rota (segundo argumento), somados aos `rootMainFiles`.

Landing, `identitytoolkit` (o endpoint do Firebase Auth):

| Rota | Chunks | Com `identitytoolkit` |
|---|---|---|
| home, privacidade, termos, contato, preços, `[...rest]` | 15 a 18 | 0 |
| `sign-in`, `sign-up` | 21 | 1 (o chunk do `firebase/auth`) |

Nos chunks da home, `custom-token` não aparece. A palavra `firebase` aparece em um chunk, o do dicionário (texto da
política de cookies e dos `apiErrors`), como o handoff descreveu. `googletagmanager` aparece em um chunk da home: é a
URL do script que o consentimento carrega depois do aceite. Se ele é pedido antes do aceite, só a aba Rede da parte 2
responde.

Painel, marcadores de biblioteca (`recharts-`, `cmdk-`, `vaul-`, `rdp-`/`DayPicker`, `input-otp`):

| Rota | recharts | cmdk | vaul | day-picker | input-otp |
|---|---|---|---|---|---|
| `/entities` | 0 | 0 | 0 | 0 | 0 |
| `/admin/users` | 0 | 0 | 0 | 0 | 0 |
| `/` (início do painel) | 0 | 0 | 0 | 0 | 0 |
| `/admin` | 0 | 0 | 0 | 0 | 0 |
| `/onboarding` | 0 | 0 | 0 | 0 | 0 |
| `/entities/create` | 0 | 0 | 0 | 1 | 0 |

O marcador do `recharts` existe no build (um chunk de 100.402 bytes gzip), e o do `DayPicker` acha o chunk em
`/entities/create`, então os zeros valem. `cmdk` e `vaul` não aparecem em nenhum chunk do build do painel.

### Server Actions do dicionário

Os dois builds têm 48 arquivos `server-reference-manifest.json`. `grep -rl "internationalization/server"` neles não
devolve nada, e uma busca por `getTranslations` e `getDictionary` também não. O critério do lote 0 vale nos dois apps.

### Regra do Biome contra os barrels

Três arquivos de sonda temporários, com `import { Select } from "@repo/design-system/components/ui"` e
`import { HookFormInput } from "@repo/design-system/components/form/hookform"`, em `apps/app/shared/`,
`apps/web/shared/` e `apps/app/__tests__/`. O `npx biome lint` reprovou as duas linhas nos dois primeiros com
`lint/style/noRestrictedImports` (4 erros) e nenhuma no terceiro, que a regra exclui. As sondas foram apagadas no mesmo
comando, e o `git status` foi conferido depois.

### Testes criados ou ajustados

Todos estavam no working tree quando a sessão caiu. Esta parte revisou cada um, rodou, corrigiu o lint e manteve.

| Arquivo | O que prova | Faixa |
|---|---|---|
| `packages/design-system/__tests__/hitArea.test.ts` (novo, 2 testes) | O `@utility hit-area` do `globals.css`, compilado com `@tailwindcss/postcss`, vira `position: relative` com um `::after` absoluto só sob `@media (pointer: coarse)`, e o `inset` de `-1.5` unidades leva o menor controle (16 px) a 28 px, acima dos 24 px do WCAG 2.5.8 | barata (compila o CSS em memória, 15 ms) |
| `packages/design-system/__tests__/shadcnDivergences.test.ts` (+2 testes) | O `button.tsx` mantém `pressable` na classe base do `cva` e publica `data-variant={variant}`, que a regra global do anel usa para pular a variante destrutiva | barata (leitura de arquivo) |
| `apps/web/__tests__/clientLayoutPostLogin.test.tsx` (novo, 2 testes) | Com `NEXT_PUBLIC_APP_URL`, o `ClientLayout` passa `postLoginNavigation="full-page"` e resolve o destino para `<painel>/<locale>`; sem a variável, navegação cliente e destino `null` (o provedor usa o padrão) | barata (jsdom, provedor mockado) |
| `apps/web/__tests__/languageSwitcherQuery.test.tsx` (novo, 3 testes) | Em `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount`, escolher English faz `router.push("/en/sign-in?redirect=%2Fpt-br%2Faccount")` e grava `x-locale=en`; Ctrl+clique não intercepta e o `href` fica sem a query; só o idioma atual tem `aria-checked="true"` | barata (jsdom) |
| `apps/web/__tests__/signInFormRedirect.test.tsx` (+1 teste) | Quem chega já logado em `sign-in` com `NEXT_PUBLIC_APP_URL` definido vai por `location.assign` para `<painel>/en`, sem `router.push` | barata (jsdom) |
| `packages/CLAUDE.md` (tabela de divergências) | A linha do `button.tsx` passa a citar o `shadcnDivergences.test.ts` como guarda do `pressable` e do `data-variant` | documentação |

Correções desta parte nesses arquivos, todas de lint. No `languageSwitcherQuery.test.tsx`, a regex `/English/` virou a
constante `ENGLISH_NAME` no topo do módulo e o `document.cookie` ganhou o mesmo `biome-ignore` que o
`globalErrorLocale.test.tsx` usa. No `shadcnDivergences.test.ts`, `/\bpressable\b/` virou a constante `PRESSABLE` e o
arquivo foi formatado. Nenhum código de produção mudou.

Esta parte não criou nenhum teste da faixa cara. O `pnpm e2e` e o `test:emulator` já existiam e rodaram como estavam.

### Decisões de custo por módulo

- `button.tsx` e `globals.css` (`hit-area`): leitura e compilação do CSS bastam para guardar a regra. O tamanho do
  alvo na tela é medição da parte 2, não um teste.
- `clientLayout.tsx`, `sign-in-form-client.tsx` e `language-switcher.tsx`: a lógica de destino e de query cabe em
  jsdom com o provedor mockado. O caminho real entre as origens já tem rede no `crossAppSignOut.spec.ts`.
- `PreferenceControls.tsx`: sem teste próprio. O componente só compõe `LanguageSwitcher` e `ModeToggle`, sem lógica. O
  `authLayoutBrand.test.tsx` confere os dois botões no layout de autenticação, e o `sharedComponentCopy.test.tsx` cobre
  o seletor nos três idiomas.
- Regra do Biome: sem teste versionado. Um teste que rodasse o Biome ficaria num workspace cujo hash do turbo não
  inclui o `biome.jsonc` da raiz, então voltaria do cache quando a regra mudasse. O próprio `//#lint` reprova qualquer
  import do barrel em `apps/**`, e a sonda desta parte confirmou que a regra está ativa.
- Firebase fora da home: sem teste versionado. A prova depende do build de produção, e um teste sobre `.next` seria
  caro sem ganho; a medição fica neste relatório.

### "Verificar no `/test`" do `review.md`

| Item | Veredito |
|---|---|
| 0. `pnpm e2e`, em especial `crossAppSignOut.spec.ts` | Confirmado: 44 de 44, o spec reescrito passou em 15,8 s |
| 1. Rotas `●` e `firebase/auth` só em `sign-in` | Confirmado, com um ajuste: o chunk aparece em `sign-in` e em `sign-up`, que montam o `AuthProvider` pelo layout do segmento. Home, legais, contato e preços sem `identitytoolkit` |
| 2. Entrar pela landing com `NEXT_PUBLIC_APP_URL` leva ao painel autenticado | Parte 2. A lógica tem teste de unidade (`clientLayoutPostLogin`, `signInFormRedirect`); o cookie entre origens só no navegador |
| 3. `?redirect=` sobrevive à troca de idioma | Confirmado em unidade (`languageSwitcherQuery.test.tsx`); o login caindo no destino fica para a parte 2 |
| 4. Consentimento numa página estática | Parte 2 (aba Rede com `NEXT_PUBLIC_GA_MEASUREMENT_ID` de teste) |
| 5. `not-found.tsx` cliente nos três idiomas | Parcial: o E2E confirmou `/pt-br/esta-pagina-nao-existe` com status 404, título e texto traduzidos, em desktop e a 390 px; `en` e `es` ficam para a parte 2 |
| 6. Nenhum `server-reference-manifest.json` com o `server.ts` do i18n | Confirmado nos dois builds (48 manifestos, zero ocorrências) |
| 7. Anel de foco a 70 % e `hit-area` a 390 px | Parte 2. O `hitArea.test.ts` cobre a regra compilada |
| 8. Profiler do `useAuthActions()` | Parte 2. O E2E confirmou entrar, sair, cadastro com onboarding e convite; link por e-mail e segundo fator não estão na suíte E2E |
| 9. "Tentar de novo" com a API bloqueada e `error.tsx` com o shell | Parte 2 |
| 10. Navbar do admin a 390 px com `Select` dentro do `Popover` | Parte 2 |

Os itens "a verificar" dos três blocos do handoff que dependem de tela continuam para a parte 2. Os que esta parte
alcança:

- os builds com `server-only` passam (bloco 1);
- o `firstload.mjs` repete os números (blocos 2 e 3);
- o aviso do `metadataBase` voltou a aparecer (bloco 3): derrubado, sem impacto funcional;
- `Entrar` e `Cadastrar` estão no HTML pré-gerado da home nos três idiomas, com o rótulo do idioma por extenso em
  `hidden xl:inline` (bloco 3, metade estática do item do cabeçalho).

### Lacunas de teste herdadas

| Lacuna (`review.md`) | Veredito |
|---|---|
| `hit-area` sem teste versionado | Fechada: `hitArea.test.ts`. A medição do alvo a 390 px segue para a parte 2 |
| `pressable` do `button.tsx` sem guarda | Fechada: `shadcnDivergences.test.ts`, com a tabela do `packages/CLAUDE.md` atualizada |
| `Popover`/`Select` do navbar mobile mockados | Aberta, vai para a parte 2: a interação real das camadas do Radix só aparece no navegador |
| `PreferenceControls` sem teste próprio | Fora de escopo: componente sem lógica; a composição já aparece em `authLayoutBrand.test.tsx` e o texto em `sharedComponentCopy.test.tsx` |
| Regra do Biome contra os barrels sem teste | Aberta, aceita: o `//#lint` é a guarda, e um teste versionado ficaria preso ao cache do turbo. Regra conferida por sonda nesta parte |
| Curto-circuito do lote 9 só em unidade | Aberta, vai para a parte 2: a sobreposição com o `/auth/me` só aparece no log da API |
| Firebase fora da home sem teste | Fechada por medição nesta parte (grep nos chunks do build), sem teste versionado; a aba Rede como visitante fica para a parte 2 |
| Fechamento do menu por `focusin` sem Tab real | Aberta, vai para a parte 2 |
| Pós-login para o painel sem teste próprio | Fechada em unidade: `clientLayoutPostLogin.test.tsx` e o caso novo do `signInFormRedirect.test.tsx`. O login real entre origens fica para a parte 2 |
| Seletor de idioma preservando a query sem teste | Fechada: `languageSwitcherQuery.test.tsx` |

### Critérios de aceite

O checklist completo está em `test/criterios-aceite.md`, no formato da §9.1. Contagem da parte 1: 17 critérios
passaram com medição desta parte, 48 dependem de render e ficam para a parte 2, nenhum falhou.

Quatro critérios que pareciam prontos ficaram para a parte 2:

- "Cadastro da landing com autocomplete" e "Aviso de termos no cadastro". O build rodou sem `NEXT_PUBLIC_API_URL`, e
  nesse caso a página `●` de cadastro sai com o aviso de cadastro indisponível no lugar do formulário. Sem formulário no
  HTML, não há atributo para conferir. Isso vale para quem publica um fork: como a página é estática, o formulário só
  existe se a variável estiver definida no momento do build.
- "Entrada e cadastro continuam com sessão" e "Troca de seção da conta pede confirmação". Os testes cobrem a lógica,
  mas o critério fala do fluxo real (Google, cookie entre origens, diálogo).

### Ambiente

- Nenhum serviço do usuário estava de pé: as portas 3000, 3001, 3002, 3003, 9099, 8080, 4001 e 9199 estavam livres
  antes de começar.
- O `test:emulator` subiu e derrubou o próprio emulador (Firestore e Storage). O `pnpm e2e` subiu e derrubou emulador,
  `api`, `app` e `web` pelo `webServer` do Playwright.
- Depois do E2E e no fim desta parte, as mesmas portas (mais 4400, 4500 e 9150) estavam livres. Nenhum processo foi
  morto à mão.
- Os builds de produção ficaram em `apps/web/.next` e `apps/app/.next`, no lugar dos anteriores. A parte 2 pode
  reaproveitá-los ou refazê-los.

### Estado de dev alterado

Nenhum. O E2E usa o emulador com o projeto demo e reinicia o seed no setup; as contas que ele cria morrem com o
processo. Nenhuma conta foi criada em projeto Firebase real.

### Para a parte 2

Além dos critérios marcados como parte 2 no checklist, sobram desta parte:

- `en` e `es` da 404 da landing;
- o `googletagmanager` presente num chunk da home: confirmar na aba Rede que nada é pedido antes do aceite;
- cadastro e termos da landing num build com `NEXT_PUBLIC_API_URL` definido;
- link por e-mail e segundo fator funcionando depois da troca para `useAuthActions()`, que a suíte E2E não cobre.

## Parte 2: navegador

Data: 2026-12-03. Mesma branch, sem commit, sem branch nova e sem push. Esta parte dirigiu o produto com o
`agent-browser`, rodou o detector do `impeccable` renderizado, o `sloplint` e o Lighthouse mobile, e mediu `main` numa
worktree temporária para a nota "antes".

### Ambiente

Tudo contra o emulador do Firebase (projeto `demo-next-boilerplate`), com o ambiente que o `apps/e2e` monta: as
variáveis saíram do próprio `buildStackEnv` de `apps/e2e/support/stackEnv.ts`, executado com `jiti`, e o seed foi o
`apps/api/scripts/seed-emulator.mjs`, como no `global.setup.ts`. JDK 21 exportado à mão. Por cima do ambiente do
E2E, a landing recebeu `NEXT_PUBLIC_APP_URL=http://localhost:3000`, `NEXT_PUBLIC_WEB_URL=http://localhost:3001` e
`NEXT_PUBLIC_GA_MEASUREMENT_ID=G-TEST000000` (fictício), e a API recebeu uma `AUTH_SECOND_FACTOR_KEY` gerada na hora,
para o segundo fator. Nenhuma credencial real.

| Serviço | Como subiu | Porta |
|---|---|---|
| Emulador (Auth, Firestore, Storage) | `pnpm emulators` | 9099, 8080, 9199, 4001, 4400, 4500, 9150 |
| `api` | `next dev` | 3002 |
| `app` | `next dev` (as medidas do painel são de dev) | 3000 |
| `web` | `next build` com as variáveis acima + `next start` (as medidas da landing são de produção) | 3001 |
| Proxy de medição | script Node na pasta temporária da sessão, entre o `app` e a API, com marca de tempo por requisição e corte de rota sob demanda | 3012 |

O proxy serviu para dois fins: medir a ordem das chamadas do servidor do painel (lote 9) e derrubar uma rota da API
de cada vez para produzir os estados de erro (lote 10). O `app` rodou apontado para ele durante essa parte e voltou a
apontar direto para a API depois.

Antes de subir, as portas 3000, 3001, 3002, 9099, 8080, 4001 e 9199 estavam livres. Nada foi reaproveitado do
usuário.

Incidente: no meio da passada, o processo Node do emulador (Auth e Storage) caiu com `ENOENT` num blob temporário do
Storage, e as sessões abertas no painel passaram a receber `app/network-error` na verificação do cookie. A máquina tinha
mais emuladores de Firestore de outras sessões rodando (o próprio `firebase-tools` avisou "multiple instances"),
que dividem o diretório temporário. O emulador foi reiniciado e semeado de novo, e as medidas feitas depois do
incidente foram refeitas com sessão nova. Nenhuma medida deste relatório depende do período em que o emulador estava
fora.

### Nota "antes": worktree de `main`

`git worktree add --detach` de `origin/main` (`179a2347`) na pasta temporária da sessão, `pnpm install
--frozen-lockfile` e o mesmo ambiente (o `buildStackEnv` de `main` gerou variáveis idênticas às da branch). As duas
versões rodaram em sequência nas mesmas portas, nunca juntas. O emulador ficou o mesmo. Em `main`, o build da web saiu
com todas as rotas da landing `ƒ`, como o `sweep-perf.md` registrou.

### `impeccable`

O lançador funcionou (`impeccable context` e `impeccable detect`). O detector rodou renderizado nas mesmas telas, a
1280 e a 390 px: por URL na landing e por CDP nas sessões autenticadas do `agent-browser` no painel. Só comandos de
leitura; o relatório não foi gravado pelo `audit-storage`.

O detector deu o mesmo resultado nas duas versões, tela a tela:

| Tela | Achados (antes e depois) |
|---|---|
| Landing, home | `overused-font` (Geist, que é a fonte do contrato) e 2 × `nested-cards` (lista do FAQ e `dl` de recursos com borda dentro de seção com borda) |
| Landing, privacidade a 1280 px | `line-length`: cerca de 94 caracteres por linha em dois parágrafos |
| Landing, preços, contato, entrada, cadastro | só `overused-font` |
| Painel: entidades, conta, organização, admin, usuários, edição de usuário | `overused-font` e, a 1280 px, 1 `nested-cards`: o `SidebarInset` arredondado em volta do cartão da tabela ou da seção |

Nenhum achado é P0 ou P1. A diferença entre as versões está no que o detector não mede e esta passada mediu. Notas
de 0 a 4 por dimensão, antes → depois, cada uma apoiada nas medidas desta seção e da seção de critérios:

| Tela | Acessibilidade | Performance | Tema | Responsivo | Integridade | Total |
|---|---|---|---|---|---|---|
| Painel comum (entidades, conta, organização) | 2 → 3 | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 13 → 15 |
| Admin (início, usuários, edição) | 2 → 3 | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 13 → 15 |
| Autenticação do painel, onboarding, convite | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 14 → 15 |
| Landing, home | 2 → 3 | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 13 → 15 |
| Landing, entrada e cadastro | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 14 → 15 |
| Landing, preços, contato e legais | 3 → 3 | 2 → 3 | 3 → 3 | 3 → 3 | 3 → 3 | 14 → 15 |

O que move cada nota:

- Acessibilidade: o anel de foco foi de 1,88:1 (claro) e 2,17:1 (escuro) em `main` para 3,35:1 e 4,38:1; o trilho do
  switch desligado, de 1,44:1 e 1,31:1 para 3,16:1 e 4,23:1; o gatilho de idioma deixou de se chamar "🇧🇷 Trocar
  idioma"; a entrada e o cadastro da landing ganharam `autocomplete` e erro com `role="alert"` no formulário. Não chega
  a 4 por causa do anel vermelho do campo inválido (1,4:1 e 1,96:1) e do gatilho de aba que mostra o anel no clique.
- Performance: a home e as legais saíram estáticas e sem a chamada de sessão para o visitante (`main` fazia `POST
  /api/auth/custom-token` e recebia 401 em toda visita); o painel caiu para 425 a 477 KB gzip (parte 1) e busca a
  lista em paralelo ao `/auth/me`; a edição de usuário não busca mais no navegador.
- Tema, responsivo e integridade não mudaram de nota. Nenhuma tela do diff estoura na horizontal a 390 px nos dois
  temas e nos três idiomas; o detector acusa o mesmo nas duas versões.

`critique` nas telas novas:

- Convite com falha de rede: título que diz o que aconteceu ("Não foi possível carregar o convite"), uma frase que
  tranquiliza ("O convite continua valendo") e uma ação só. Separa bem o erro de rede do convite inválido, que antes
  se confundiam. Sem ressalva.
- Aviso de termos no cadastro: frase única acima do botão, com os dois links no texto e contorno sólido no foco. Sem
  ressalva.
- `error.tsx` e `PageRenderError`: não produzidos (não há gatilho sem editar código), então sem crítica renderizada.

### `sloplint`

Rodou com `--render --url`, mas a camada renderizada não executou: o script não achou `puppeteer-core` local nem
global. Valem os achados estáticos, contados por regra nos arquivos `.tsx` e `.css` do diff:

| Conjunto | FAIL | Por regra |
|---|---|---|
| `apps/web` (25 arquivos) | 7 | 4 × 26a, 1 × 27, 2 × 34 |
| `apps/app` (63 arquivos) | 13 | 12 × 26a, 1 × 34 |
| `packages/design-system` (17 arquivos) | 48 | 40 × 48, 7 × 10a, 1 × 20 |

Leitura: 26a ("sem `:focus-visible`") é falso positivo, porque o anel vem da regra global do `globals.css`, medida
acima. 48 marca os tokens do bloco `.dark` do `globals.css`, que são a definição dos tokens. 20 (carimbo) e os três
10a do `sidebar.tsx` estão dispensados na seção 3.3 do plano; os quatro 10a restantes são o `accordion-down`/`up`, que
anima altura e fica desligado com movimento reduzido (medido). Sobram como observação a 27 no `header/index.tsx:264`
(`animate-in` sem variante `motion-reduce`, coberta pela regra global que zera escala e translação) e a 34 (`overflow-x:
clip` ausente em `html`/`body`), sem estouro medido.

### Lighthouse mobile

`lighthouse@12.8.2` (a versão do `apps/e2e/lighthouse`), com os mesmos argumentos do `pnpm lighthouse`, contra o
`next start` de cada versão, mediana de três execuções válidas por rota. A máquina estava carregada por outras sessões;
execuções com `NO_NAVSTART` foram descartadas e repetidas.

| Rota | Versão | Perf. | LCP | CLS | TBT | TTFB | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|---|
| `/pt-br` | antes | 78 | 4429 ms | 0 | 310 ms | 145 ms | 100 | 96 | 83 |
| `/pt-br` | depois | 84 | 3668 ms | 0 | 287 ms | 32 ms | 100 | 100 | 100 |
| `/pt-br/pricing` | antes | 76 | 3351 ms | 0 | 418 ms | 160 ms | 100 | 96 | 83 |
| `/pt-br/pricing` | depois | 89 | 3245 ms | 0 | 234 ms | 137 ms | 100 | 100 | 100 |
| `/pt-br/sign-in` | antes | 83 | 4150 ms | 0 | 192 ms | 47 ms | 100 | 93 | 50 |
| `/pt-br/sign-in` | depois (1ª rodada) | 73 | 4736 ms | 0 | 394 ms | 53 ms | 100 | 93 | 66 |
| `/pt-br/sign-in` | depois (2ª rodada, sem navegador aberto) | 84 | 4616 ms | 0 | 34 ms | 21 ms | 100 | 93 | 66 |

A primeira rodada de `sign-in` na branch saiu com quatro sessões do `agent-browser` abertas; a segunda, com elas
fechadas, ficou em 84. O LCP de `sign-in` continua uns 450 ms acima do "antes" nas duas rodadas, dentro do ruído desta
máquina, mas vale repetir numa máquina parada. O SEO de `sign-in` fica abaixo de 100 por causa do `noindex`, que é
intencional; o BP de 93 vem do `POST /api/auth/custom-token` com 401 que a página de entrada faz para adotar uma
sessão do painel.

Elemento de LCP: nas três rotas é um parágrafo (o subtítulo do hero, `max-w-[52ch]` na home e `max-w-[56ch]` em
preços, e a descrição do formulário em `sign-in`), não o `h1`. A pergunta do C119 (quanto o `h1` espera pela Geist)
não se aplica como estava escrita: o que pesa no LCP é o parágrafo, também em Geist.

INP com CPU 4× mais lenta não foi medido.

### "Verificar no `/test`": itens da parte 2

| Item | Veredito |
|---|---|
| 2. Entrar pela landing com `NEXT_PUBLIC_APP_URL` leva ao painel autenticado | Confirmado: e-mail e senha em `/es/sign-in` levam a `http://localhost:3000/es` com sessão; o Google do emulador leva ao onboarding do painel; com sessão aberta, `/pt-br/sign-in` da landing manda para o painel |
| 3. `?redirect=` sobrevive à troca de idioma e o login cai no destino | Metade derrubada. A query sobrevive (`/en/sign-in?redirect=%2Fpt-br%2Faccount`, `x-locale=en`), mas o login cai em `http://localhost:3001/pt-br/account`, a 404 da landing. Ver "Defeitos" |
| 4. Consentimento numa página estática | Confirmado: nada do Google antes do aceite, nada depois da recusa, `consent default` com `granted` ao recarregar depois do aceite, banner sem aparecer para quem decidiu nos três idiomas |
| 5. `not-found.tsx` cliente nos três idiomas | Confirmado: `/en/...` com "Page not found" e `lang="en"`, `/es/...` com "Página no encontrada" e `lang="es"`, status 404 |
| 7. Anel a 70 %, vermelho no destrutivo e `hit-area` a 390 px | Confirmado, com valores na seção de critérios. O anel do campo inválido fica abaixo de 3:1 (sugestão) |
| 8. Profiler do `useAuthActions()`; entrar, sair, link por e-mail, convite, segundo fator | Parcial. Profiler não produzido (sem gatilho de renovação). Entrar, sair, Google, cadastro, convite (as duas telas) e segundo fator funcionaram. Link por e-mail não exercitado: exige o Resend para enviar, e sem ele a opção não aparece |
| 9. "Tentar de novo" com a API fora e `error.tsx` com o shell | Primeira metade confirmada em sete telas; `error.tsx` não produzido |
| 10. Navbar do admin a 390 px com `Select` dentro do `Popover` | Confirmado: os dois seletores abrem e funcionam dentro do `Popover`, sem salto ao recarregar |

Os itens "a verificar" dos três blocos do handoff que dependem de tela estão cobertos pelos critérios. Os que não
viraram critério: o usuário sem nome na lista do admin mostra "Não informado" (texto para leitor de tela) e o build da
web voltou a imprimir o aviso do `metadataBase` (parte 1).

### Lacunas, veredito final

| Lacuna | Veredito |
|---|---|
| `Popover`/`Select` do navbar mobile mockados | Fechada por medição no navegador (item 10) |
| Curto-circuito do lote 9 só em unidade | Fechada por medição: `GET /entities` sai 3 ms depois do `GET /auth/me`, antes de ele terminar |
| Fechamento do menu por `focusin` sem Tab real | Fechada: Tab real fecha o menu ao sair do último item |
| Pós-login para o painel | Fechada para e-mail, Google e sessão existente; aberta para o `?redirect=` (defeito) |
| Firebase fora da home | Fechada: a aba Rede do visitante não tem `custom-token` nem `identitytoolkit` |
| Regra do Biome sem teste versionado | Continua aberta, aceita (parte 1) |
| `PreferenceControls` sem teste próprio | Fora de escopo (parte 1); visualmente, entrada, onboarding e convite mostram idioma e tema lado a lado, sem bandeira |
| Profiler da renovação de token | Aberta: precisa de gatilho de renovação ou de sessão manual com o React DevTools |
| Link por e-mail depois do `useAuthActions()` | Aberta: precisa do Resend ou de um caminho que use o código do emulador |
| AVIF e miniatura dos avatares | Aberta: precisa de foto num host que o otimizador aceita (Google real ou bucket do Storage) |

### Defeitos

1. **Login da landing com `?redirect=` cai na 404 da própria landing** (P2, funcional).
   Repro: com `NEXT_PUBLIC_APP_URL` definido na web, abrir `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount`, trocar ou não
   o idioma e entrar com e-mail e senha. O navegador vai para `http://localhost:3001/pt-br/account` e mostra "Página não
   encontrada". Esperado: `http://localhost:3000/pt-br/account`, ou o painel no idioma da rota.
   Causa provável: `completeSignIn` em `packages/auth/provider.tsx:513-519` resolve o destino com
   `resolvePostLoginPath`, que devolve o `redirect` relativo quando ele existe, e no modo `full-page` faz
   `window.location.replace(destination)` na origem atual. O `getRedirectPath` que a landing passa
   (`apps/web/app/[locale]/clientLayout.tsx:35-41`) só vale quando não há `redirect`. Correção sugerida: no modo
   `full-page`, prefixar o `redirect` com a origem do painel, ou ignorar o `redirect` na landing. Nenhum fluxo do repo
   gera hoje esse `redirect` na entrada da landing, por isso a severidade baixa.
2. **Critério "Fechar do sheet com o anel do contrato" sem superfície** (P3, critério ❌).
   O único `Sheet` do app é o da sidebar a 390 px, e ali o "Fechar" tem `display: none` por causa de `[&>button]:hidden`
   em `packages/design-system/components/ui/sidebar.tsx:215` (herdado do shadcn, igual em `main`). Tab não chega a ele.
   Não é regressão; o `/review` decide entre expor o fechar (o sheet hoje fecha por Escape e pelo fundo) ou reescrever
   o critério.

Nenhum P0 ou P1 de `impeccable` ou da medição.

### Sugestões de design (P2/P3)

- P2: o anel do campo com `aria-invalid` usa `ring-destructive/20` no claro e `/40` no escuro, 1,4:1 e 1,96:1. A borda
  vermelha sólida segura o sinal, mas o anel de foco desse campo fica abaixo de 3:1. Subir para `/70`, como no botão,
  resolve.
- P2: a borda dos campos de texto fica em 1,44:1 (claro) e 1,43:1 (escuro) sobre o cartão, e 1,38:1 e 1,52:1 sobre o
  fundo. Num formulário real (`/pt-br/entities/create`), o rótulo acima e o placeholder identificam o campo vazio, mas o
  contorno é quase invisível no claro. Registro para a decisão 7 (escurecer ou não o `--input`).
- P3: o gatilho de aba da conta clicado com o mouse fica com `:focus-visible` e desenha o anel; o mesmo em `main`.
- P3: clicar em "Atualizar" desabilita o botão e o foco cai no `body`.
- P3: uma resposta 503 com código desconhecido aparece como "503 - Service Unavailable", em inglês, no `LoadErrorState`
  em português. Com falha de rede, a mensagem é a genérica traduzida. Vem do `FormattedError`, fora do diff.
- P3: o erro de e-mail já usado no cadastro da landing termina com "(Error code: <uuid>)". Se o código é para suporte,
  vale um rótulo traduzido.
- P3: dois parágrafos da política de privacidade passam de 90 caracteres por linha a 1280 px.

### Lentes da passada

- `mobile-native` a 390 px: busca a 16 px (sem zoom no iOS), alvos de 36 px no seletor de idioma, 28 px no olho da
  senha e 38 × 30 px no switch sob toque emulado; o menu da landing fecha por Tab; nenhuma tela estoura na horizontal.
  Teclado virtual cobrindo campo e área segura não se medem em Chrome headless.
- `animation-performance` e `review-animations`: as animações do diff usam `transform`, `opacity` e `width` (sidebar,
  dispensada); todas desligam ou desaceleram com movimento reduzido (valores nos critérios). Quadros perdidos com CPU
  4× mais lenta não foram medidos.
- `break-ui`: o playground já traz nome longo e e-mail sem quebra na tabela de exemplo, renderizados sem estouro a 390
  px; número grande (`123.456.789`) e lista vazia ("Todavía no hay miembros…") também. A lista de usuários do admin com
  nome vazio mostra "Não informado" para o leitor de tela.
- `seo-audit` e `ai-seo` no HTML servido: um `h1`, `title` e `description` por idioma, `hreflang` para `pt-br`, `en`,
  `es` e `x-default`, `canonical` na origem de `NEXT_PUBLIC_WEB_URL`, Open Graph com imagem de 1200 × 630, JSON-LD com
  `Organization`, `WebSite` e `FAQPage` (5 perguntas com resposta), `noindex, follow` em entrada e cadastro. Para
  citação por LLM, as respostas do FAQ estão no JSON-LD do HTML estático, então não dependem de JavaScript.

### Cross-check

| Eixo | O que foi visto |
|---|---|
| `apps/app` × `apps/web` | Sessão entre origens: entrar na landing abre o painel autenticado; com sessão no painel, a entrada da landing manda para ele. Anel, contorno e seletor de idioma iguais nos dois apps |
| comum × admin × impersonação | Comum: entidades, conta, organização, playground. Admin: início, usuários, edição, auditoria. Impersonando `user2@example.com`: lista dele, aviso de somente leitura, gatilho compacto com o e-mail |
| `subscription` × `simple` | Só `subscription` (o padrão do E2E). O pós-login para o painel vale nos dois modos por decisão do usuário; `simple` não foi exercitado |
| mobile × desktop | 390 e 1440 px em todas as telas do diff (1280 px no detector e no hero) |
| claro × escuro | Contrastes nos dois temas; varredura de estouro horizontal nos dois |
| 3 idiomas | Varredura de título, `lang` e estouro em pt-br, en e es para painel, admin e landing; 404, termos, divisor, seletor de impersonação e playground conferidos nos três |

### Estado de dev alterado

Só no emulador, que foi derrubado no fim (os dados morrem com ele): contas `qa-ui-ux-design-review@example.com`
(Google do emulador) e `qa-ui-ux-design-review-web@example.com` (cadastro da landing), segundo fator ligado na conta
semeada `user@example.com`, foto de perfil e foto de uma entidade enviadas ao Storage emulado. Nenhuma conta em projeto
Firebase real; nada para o `docs/PRE-PRODUCTION.md`. As senhas das contas do emulador são as do seed (`docs/SETUP.md`)
e não estão neste arquivo.

O build de produção em `apps/web/.next` agora é o desta parte, feito com `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`,
`NEXT_PUBLIC_WEB_URL` e o `G-TEST000000`. Um `pnpm --filter web build` comum o substitui. O emulador deixou
`firebase-debug.log` e `firestore-debug.log` na raiz, ambos no `.gitignore`.

Prints em `test/e2e/` (descartados pelo `.gitignore`): `01-cookie-prefs-390.png` a `10-landing-es-390-banner.png`.

### Teardown

Encerrados por PID os processos que esta parte abriu: `api`, `app` e `web` das duas versões, o proxy de medição, o
processo de emulação de toque por CDP e o emulador (SIGINT; o Firestore órfão da queda foi encerrado por PID). Depois,
3000, 3001, 3002, 3012, 9099, 8080, 9199, 4001, 4400, 4500 e 9150 estavam livres. Os outros quatro emuladores de
Firestore da máquina são de outras sessões e ficaram como estavam. A worktree de `main` foi removida com `git worktree
remove`, e `git worktree list` mostra só o checkout principal e esta branch. As sessões do `agent-browser` foram
fechadas.

## Decisões do usuário sobre os defeitos (2026-12-03)

Os dois defeitos e a medição da borda dos campos voltam ao `/review` com estas decisões:

| Item | Decisão | Alternativa descartada |
|---|---|---|
| P2: login na landing com `?redirect=` relativo cai na 404 da landing (`packages/auth/provider.tsx:513-519`) | No modo `full-page`, prefixar o destino relativo com a origem do painel (`NEXT_PUBLIC_APP_URL`), sempre depois do saneador do `redirect` | Ignorar o `redirect` na landing e mandar sempre para a home do painel |
| P3: o "Fechar" do sheet da sidebar a 390 px está escondido por `[&>button]:hidden` (`sidebar.tsx:215`) e o Tab não chega nele | Expor o botão, focável e com rótulo traduzido, registrado como divergência do shadcn com guarda no `shadcnDivergences.test.ts` | Reescrever o critério e aceitar Esc ou toque fora como única forma de fechar |
| Borda dos campos `--input` a 1,44:1 (claro) e 1,43:1 (escuro), abaixo dos 3:1 do WCAG 1.4.11 | Escurecer o token no `globals.css` até pelo menos 3:1 contra `--card` e `--background` nos dois temas, nesta feature | Backlog, ou manter e registrar a exceção no `docs/DESIGN.md` |

Depois das correções, o `/test` mede de novo só estes três itens e o que eles tocam: o login da landing com e sem
`redirect`, o sheet a 390 px pelo teclado e o contraste da borda dos campos nos dois temas.

## Parte 3: reteste da segunda rodada

Data: 2026-12-03. Branch `fix/ui-ux-design-review`, 45 commits, em dia com o remoto e com o working tree limpo no
início. Escopo: os 11 commits de `2de459fa..HEAD`. Esta parte não criou branch, não commitou e não fez push; deixa
alterados só os dois arquivos do `test/` e o `STATE.md`.

### Suítes

JDK 21 exportado à mão (`export JAVA_HOME=$(/usr/libexec/java_home -v 21)`), `java -version` em `21.0.13.1`.

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test test:emulator --continue` | 28 de 31 tarefas, 19 do cache, 5m40s. `//#lint`, todos os `typecheck` e o `api#test:emulator` (16 arquivos, 348 testes) passaram. Falharam `app#test`, `api#test` e `web#test`, só por carga: dois testes do `googleSignInProfile.test.ts` e um do `securityPolicySources.test.ts` estouraram os 20 s, e a `web` teve "Timeout starting forks runner" com os 426 testes passando |
| `pnpm turbo run test --filter=app --filter=api --filter=web --concurrency=1` | 13 de 13 tarefas, 3m28s. `app` 201 arquivos e 1792 testes, `api` 167 e 2595, `web` 46 e 426, `@repo/design-system` 22 e 309, `@repo/auth` 19 e 266, tudo passando |
| `pnpm e2e` | 44 de 44 em 5,4 min (projetos `setup`, `chromium` e `mobile` a 390 × 844), incluindo `signIn`, `crossAppSignOut`, `landing` e `signUp` |

Sem `--force`. A paridade de i18n não rodou à parte porque a rodada não tocou o `@repo/internationalization`; o
pacote passou dentro da segunda linha (8 arquivos, 74 testes).

### Ambiente

O mesmo jeito da parte 2: as variáveis de cada app saíram do `buildStackEnv` de `apps/e2e/support/stackEnv.ts`
(executado com `jiti`), o seed foi o `apps/api/scripts/seed-emulator.mjs` e tudo apontou para o emulador do projeto
`demo-next-boilerplate`. A landing recebeu por cima `NEXT_PUBLIC_APP_URL=http://localhost:3000` e
`NEXT_PUBLIC_WEB_URL=http://localhost:3001`. Nenhuma credencial real.

| Serviço | Como subiu | Porta |
|---|---|---|
| Emulador (Auth, Firestore, Storage) | `pnpm emulators` | 9099, 8080, 9199, 4001, 4400, 4500, 9150 |
| `api` | `next dev` | 3002 |
| `app` | `next dev` | 3000 |
| `web` | `next build` com as variáveis acima + `next start` | 3001 |

As portas 3000, 3001, 3002, 9099, 8080, 4001 e 9199 estavam livres antes. Nada do usuário foi reaproveitado. As
contas usadas foram as do seed (`user@example.com` e `admin@example.com`); a senha é a do seed e não está aqui.

### 1. Login da landing com e sem `redirect`

Veredito: **confirmado**.

| Entrada (landing, build de produção) | Onde terminou |
|---|---|
| `/pt-br/sign-in`, sem `redirect` | `http://localhost:3000/pt-br`, título "Painel do usuário", "Olá" e o menu do perfil |
| `/pt-br/sign-in?redirect=%2Fpt-br%2Faccount` | `http://localhost:3000/pt-br/account?tab=profile`, "Minha conta" |
| mesma URL, trocando para English antes (`/en/sign-in?redirect=%2Fpt-br%2Faccount`, botão "Sign In") | `http://localhost:3000/pt-br/account?tab=profile`, `lang="pt-br"` |
| `?redirect=%2F%2Fevil.com` | `http://localhost:3000/pt-br` |
| `?redirect=https%3A%2F%2Fevil.com` | `http://localhost:3000/pt-br` |
| `?redirect=%2F%5Cevil.com` | `http://localhost:3000/pt-br` |

Nenhum caso saiu do host do painel.

### 2. Fechar do sheet da sidebar a 390 px

Veredito: **confirmado**. O critério que falhou na parte 2 passa.

Em `/{locale}/entities` a 390 × 844, com foco no "Alternar barra lateral" e Enter, o sheet abre e um Tab leva ao
fechar. Valores por tema, iguais nos três idiomas:

| | Claro | Escuro |
|---|---|---|
| Rótulo (`.sr-only`) | "Fechar" / "Close" / "Cerrar" | "Fechar" / "Close" / "Cerrar" |
| `:focus-visible` e anel | sim, 3 px, `--ring` a 70 % | sim, 3 px, `--ring` a 70 % |
| Anel contra o fundo da sidebar | 3,19:1 | 4,46:1 |
| Ícone (70 % de opacidade) contra o fundo | 6,16:1 | 9,01:1 |
| Enter | fecha; foco no `sidebar-trigger` | fecha; foco no `sidebar-trigger` |

Com o mouse pressionado sobre o X, o `transform` fica em `matrix(0.97, 0, 0, 0.97, 0, 0)`; ao soltar, o sheet fecha e
o foco volta ao gatilho. O cabeçalho tem `padding-right: 40px`. Com a marca trocada no DOM por um nome de 53
caracteres, o texto corta com reticências em x = 243 px e o X começa em x = 255 px, sem sobreposição. O botão mede 16 ×
16 px; o cabeçalho ao lado não é clicável, então a exceção de espaçamento do WCAG 2.5.8 vale.

### 3. Contraste renderizado da borda `--input` e hover do `Select`

Veredito: **confirmado**, com diferença de arredondamento em relação ao cálculo do `/review`.

A medida compõe as camadas de fundo reais do elemento (cores computadas, desenhadas num canvas) e calcula a razão do
WCAG.

| Onde | Claro | Escuro | Previsto pelo `/review` |
|---|---|---|---|
| `/pt-br/entities/create`, nome, "Tipo" e descrição, contra o cartão | 3,37:1 | 3,29:1 | 3,36 / 3,29 |
| os mesmos, contra o fundo da página | 3,22:1 | 3,51:1 | 3,22 / 3,50 |
| busca de `/pt-br/entities` (fica sobre o fundo) | 3,22:1 | 3,51:1 | 3,22 / 3,50 |

No escuro, a borda contra o preenchimento do próprio campo (`bg-input/20` sobre o cartão) fica em 2,75:1. O limite que
conta para o WCAG 1.4.11 é o de fora, contra o cartão, e esse passa.

Placeholder do `Select` sob o mouse, no escuro: nenhuma tela do app deixa um `Select` vazio (o "Tipo" da entidade
começa em "Cliente", os filtros da auditoria em "Todos os…"). O estado foi produzido acrescentando `data-placeholder`
ao gatilho real de "Todos os níveis" em `/pt-br/admin/audit`, o que liga a mesma classe `text-muted-foreground` que o
placeholder usa. Parado, sobre `--input` a 20 %: 6,12:1. Sob o mouse, sobre `--input` a 30 %: **5,45:1** (previsto
5,41:1). No claro, sob o mouse: 6,02:1.

### 4. Campos sem regressão e o peso do contorno

Veredito dos campos: **sem regressão**.

| Estado | Claro | Escuro |
|---|---|---|
| Foco por Tab no nome | borda na cor do `--ring`, 6,44:1 contra o cartão; anel de 3 px a 70 %, 3,48:1 | borda 7,29:1; anel 4,08:1 |
| `aria-invalid` (Salvar com o nome vazio) | borda no `--destructive`, 6,38:1; "Informe o nome." | borda 6,28:1 |
| Botão `outline` ("Escolher imagem", "Voltar", "Reiniciar playground") | 3,14 a 3,37:1 conforme o fundo | 3,09 a 3,51:1 |
| `Toggle` `outline` ("Contorno", "Pequeno") | 3,14:1 | 3,09:1 |
| Separador do `ButtonGroup` (1 × 32 px) | 3,14:1 | 3,09:1 |

**Veredito do contorno: não ficou pesado no botão `outline` nem no `Toggle`.** No formulário de entidade, "Escolher
imagem" e "Voltar" têm o mesmo contorno dos campos ao lado, e o conjunto lê como um sistema só; no playground, o
`Toggle` "Contorno" fica no mesmo peso de um campo. Não recomendo token próprio para esses dois.

A exceção é o `ButtonGroup` do playground. "Anterior" e "Próxima" (botões `outline`) e os dois separadores estão a
cerca de 3,1:1, mas o miolo "Página 1" é um `ButtonGroupText` com `border` comum (`--border`) e fica a 1,20:1 (claro) e
1,17:1 (escuro). O grupo deixou de ler como uma peça: as pontas aparecem contornadas e o meio quase some. Antes da
rodada, tudo estava perto de 1,2 a 1,4:1 e o grupo era uniforme. Não bloqueia: o `ButtonGroup` só existe no
playground. Recomendação, fora desta feature: o `ButtonGroupText` usar `border-input`, como os botões do grupo, em vez
de criar um token novo.

### 5. `impeccable`

Lançador funcionando; só `detect`, que é leitura. A landing foi lida por URL e o painel por CDP, na sessão
autenticada do `agent-browser`.

| Tela | Viewport | Achados |
|---|---|---|
| Entrada da landing (`/pt-br/sign-in`) | 1280 × 800 e 390 × 844 | `overused-font` (Geist, a fonte do contrato) |
| Formulário (`/pt-br/entities/create`) | 1280 × 800 | `overused-font` e 1 `nested-cards` (o `SidebarInset` arredondado em volta do cartão, o mesmo da parte 2) |
| Sheet mobile aberto (`/pt-br/entities`) | 390 × 844 | `overused-font` |

Nenhum P0 ou P1. As notas da parte 2 não mudam nessas telas, com uma ressalva em acessibilidade: o que a segura em 3
continua sendo o anel vermelho do campo inválido (sugestão da parte 2, fora desta rodada); a borda dos campos e o
fechar do sheet, que também pesavam, foram resolvidos e medidos acima.

`sloplint` estático em `sidebar.tsx`, `select.tsx`, `native-select.tsx` e `clientLayout.tsx`: 4 FAIL, todos
anteriores à rodada. São os três 10a da largura da sidebar (dispensados no plano) e um 27 no `select.tsx:61`
(`animate-in` do conteúdo, coberto pela regra global de movimento reduzido).

### "Verificar no `/test`" da segunda rodada

| Item | Veredito |
|---|---|
| 1. Login da landing chega ao painel autenticado, com e sem `redirect`, com troca de idioma e com `//evil.com` | Confirmado |
| 2. Fechar do sheet a 390 px: Tab, anel, Enter, foco de volta, três idiomas, dois temas, marca fora do X | Confirmado |
| 3. Borda dos campos 3,36/3,29 contra o cartão e 3,22/3,50 contra o fundo | Confirmado: 3,37/3,29 e 3,22/3,51 |
| 4. Campos sem regressão; peso do `ButtonGroup` e do `Toggle` | Confirmado sem regressão; contorno aceito no botão e no toggle; `ButtonGroup` com miolo desigual (sugestão) |
| 5. Hover do `Select` vazio no escuro, 5,41:1 | Confirmado: 5,45:1, com o estado vazio produzido por atributo |

### Lacunas

| Lacuna | Veredito |
|---|---|
| Login da landing com `?redirect=` medido só em unidade | Fechada no navegador |
| Visibilidade do fechar do sheet só por guarda de fonte | Fechada no navegador |
| `Select` vazio real no app | Continua aberta: nenhuma tela produz o estado; medido com `data-placeholder` no gatilho real |
| Profiler da renovação, link por e-mail, AVIF dos avatares, regra do Biome sem teste (parte 2) | Continuam abertas como estavam; a rodada não mexe nelas |

### Defeitos

Nenhum. Sugestão P3 nova: o miolo do `ButtonGroup` (`ButtonGroupText`) com `border-input`, descrita no item 4.

### Estado de dev alterado

Só no emulador, que foi derrubado no fim: sessões das contas do seed. Nenhuma conta criada, nada em projeto Firebase
real, nada para o `docs/PRE-PRODUCTION.md`. O `apps/web/.next` agora é o build desta parte, com `NEXT_PUBLIC_APP_URL`;
um `pnpm --filter web build` comum o substitui. Prints em `test/e2e/r3-*.png` (descartados pelo `.gitignore`).

### Teardown

Encerrados por PID: `web` (`next start`), `app` e `api` (`next dev`) e o emulador (SIGINT no `firebase-tools`, que
derrubou o Java do Firestore). Depois, nenhuma escuta em 3000, 3001, 3002, 9099, 8080, 4001, 9199, 4400, 4500 e 9150.
As sessões `qa-uiux` e `qa-uiux-admin` do `agent-browser` foram fechadas, e também a sessão `default`, que tinha
ficado com a aba do primeiro login desta parte.

Incidente: havia outra sessão do Claude na máquina usando o `agent-browser`. No começo desta parte, um `agent-browser
close --all` pode ter fechado um navegador dela, e o primeiro login rodou na sessão `default`, compartilhada. Daí em
diante, tudo rodou em sessões isoladas (`--session`). Nenhuma medida deste relatório veio da sessão compartilhada.
