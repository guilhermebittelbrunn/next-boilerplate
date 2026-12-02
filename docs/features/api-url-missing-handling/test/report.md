# Relatório de QA: api-url-missing-handling

Branch: `fix/cycle-backlog-2026-12-02` (não protegida). Rodada autônoma do `/cycle`, em 2026-12-02.

Resultado: todos os critérios passaram. Não achei defeito de produção. A única falha da rodada foi do
`api#test:emulator` na primeira execução do `pnpm test`, causada por outro checkout rodando emuladores ao mesmo
tempo; a mesma suíte passou inteira na repetição (detalhe em "Cobertura").

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm --filter app test` | 192 arquivos, 1733 testes, todos passando |
| `pnpm --filter web test` | 42 arquivos, 378 testes, todos passando |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes (paridade incluída), todos passando |
| `pnpm test` (raiz, `turbo test test:emulator`, com JDK 21) | 14 de 15 tasks ok (11 do cache); `api#test:emulator` falhou em `storageRules.emulator.test.ts` (20 testes pulados, "An unexpected error has occurred") |
| `pnpm --filter api test:emulator` (repetição isolada) | 16 arquivos, 348 testes, todos passando |
| `pnpm --filter app build` com `NEXT_PUBLIC_API_URL=""` | passa |
| `pnpm --filter web build` com `NEXT_PUBLIC_API_URL=""` | passa (`/[locale]/contact` e `/[locale]/sign-up` dinâmicas) |
| `pnpm e2e` | 45 testes passando em 4,8 min, desktop e celular |

A falha do `test:emulator` no `pnpm test` não tem relação com o diff, que não toca a `apps/api` deste pacote nem o
Storage. O `firebase-debug.log` mostra `ENOENT` em `/var/folders/.../T/firebase/storage/blobs/...` e o
firebase-tools avisou "you are running multiple instances of the emulator suite". Havia um emulador de outro
workspace subindo no mesmo minuto, e o diretório temporário do Storage é compartilhado na máquina. A falha deixou
um Firestore emulador órfão na porta 8080, que era meu e derrubei pelo PID. Repeti só o `test:emulator` e ele
passou com 348 testes. Não usei `--force`.

Não rodei `pnpm check` nem `typecheck`: o `/review` mediu os dois, e esta etapa não alterou código nem teste.

### Testes criados

Nenhum. Os caminhos novos já têm teste unitário (`useSignedInRedirect.test.tsx`,
`authSessionRouteApiUrl.test.ts`, `apiClientUrl.test.ts` da landing, `contactPageAvailability.test.tsx`,
`signUpPageAvailability.test.tsx`, `signUpFormUnavailable.test.tsx`). O que faltava (o provider de
`packages/auth` reagindo ao `503` e o build com a env vazia) só se prova rodando o produto, e foi medido no
navegador e no build abaixo.

## Decisões de custo de teste

| módulo tocado | decisão |
|---------------|---------|
| `apps/app/shared/hooks/useSignedInRedirect.ts` | o teste de hook com `vi.stubEnv` (vazia e ausente) já prova que não há `fetch` nem navegação; o navegador confirmou com Firebase de verdade |
| `apps/app/app/api/auth/session/route.ts` | o teste de rota com `vi.mock` cobre `503`, `error.code` e delegação; `curl` contra o build confirmou o corpo |
| `apps/web/shared/lib/client.ts` | o teste de módulo com adapter falso prova a recusa e o console único; nenhum teste caro acrescentaria algo |
| páginas e formulário da landing | testes de página e de componente cobrem `available` e o aviso; o visual foi medido no navegador |

Nenhum teste da faixa cara foi criado: nada aqui depende de consulta real ao Firestore nem de regra de segurança.

## Critérios de aceite

| critério | status | meio |
|----------|--------|------|
| A1. Login da app sem a URL não entra em laço | ✅ aprovado | e2e manual (build de produção), unit de hook |
| A2. Login pelo formulário sem a URL: `503 API_NOT_CONFIGURED`, toast, sem navegação | ✅ aprovado | e2e manual nos 3 idiomas, `curl`, unit de rota |
| A3. Com a URL, login e redirecionamento como antes | ✅ aprovado | e2e manual (`next dev`) e `pnpm e2e` |
| W1. Landing sem a URL não chama a própria origem | ✅ aprovado | e2e manual (rede), unit do cliente |
| W2. Aviso de contato e cadastro nos 3 idiomas, claro/escuro, desktop/390 px | ✅ aprovado | e2e manual (24 combinações) |
| W3. Com a URL, contato e cadastro como antes | ✅ aprovado | e2e manual (`next dev`), `pnpm e2e` (landing e cadastro) |
| B1. Build com a variável vazia | ✅ aprovado | `next build` das duas apps |
| Autorização e sessão | ✅ aprovado | `curl` no `POST`/`DELETE`, leitura do cookie |
| Repetição e corrida | ✅ aprovado | três envios seguidos no navegador; `isMutating` por unit |

O texto completo de cada critério está em `test/criterios-aceite.md`.

## Verificar no `/test` (itens do `review.md`)

1. **A1, confirmado.** Loguei a conta do seed do emulador com a app em `next dev` e a URL configurada, troquei o
   servidor pelo `next start` do build feito com `NEXT_PUBLIC_API_URL=""` na mesma porta e abri `/pt-br` no mesmo
   navegador. Rede em 12 s: um `GET /pt-br` (307), um `GET /pt-br/sign-in` (200), um `accounts:lookup` no
   emulador e um `POST /api/auth/session/refresh` (200). Nenhum `GET /pt-br` repetido, URL parada em
   `/pt-br/sign-in`, formulário "Entrar" com e-mail e senha visível. No reload: um único
   `POST /api/auth/custom-token` (200), `signInWithCustomToken` e `lookup` no emulador, nenhuma navegação. O
   cadastro da app (`/pt-br/sign-up`) se comportou igual. O console registra uma vez por carga a mensagem do
   interceptor da app ("NEXT_PUBLIC_API_URL is not set, so the app cannot reach the API...").
2. **A2, confirmado.** Enviei o formulário com a mesma conta: `signInWithPassword` 200 no emulador, depois
   `POST /api/auth/session` 503. Toast em pt-br "Não foi possível iniciar sua sessão. Tente entrar novamente.",
   em en "Your session could not be started. Try signing in again.", em es "No se pudo iniciar tu sesión.
   Intenta iniciar sesión de nuevo." A URL ficou em `/<locale>/sign-in` nos três. O `curl` do review devolveu
   `HTTP/1.1 503` e `{"error":{"code":"API_NOT_CONFIGURED"}}`, com e sem o cabeçalho `Origin`. O `DELETE` da
   rota respondeu 200 e limpou o cookie `access-token`.
3. **B1, confirmado.** Os dois builds passaram com a variável vazia. O chunk do cliente da landing contém
   `ERR_API_URL_NOT_CONFIGURED`, então o interceptor entrou no bundle.
4. **W1, confirmado na parte de rede; console coberto por unit.** Em 36 cargas de contato e cadastro sem a URL, as
   únicas chamadas fetch/XHR fora de navegação RSC foram `POST /api/auth/custom-token` (401, sem sessão), rota
   `/api/auth/*` da landing. O console ficou vazio: com os dois canais indisponíveis nenhum componente chama o
   `apiClient`, então a mensagem do interceptor não tem como aparecer no navegador. A mensagem única e a recusa
   sem rede estão provadas em `apps/web/__tests__/apiClientUrl.test.ts`.
5. **W2, confirmado.** Medido no `next start` da landing, com `NEXT_PUBLIC_APP_SUPPORT_EMAIL` válido, nas 24
   combinações (2 páginas, 3 idiomas, claro e escuro, 1280 px e 390 px). Em todas: zero campo de e-mail, zero
   `textarea` e zero botão de enviar; sem rolagem horizontal. O espaço entre o fim da descrição do aviso e o
   botão Google é de 28 px em todas as combinações do cadastro. Título do card 24 px, título do aviso 18 px.
   A descrição usa `text-muted-foreground`: no claro dá cerca de 5,7:1 sobre o fundo, no escuro cerca de 7,8:1
   (calculado a partir dos valores `lab()` computados).
6. **A3 e W3, confirmados.** Com a URL em `next dev`: logado, `/pt-br/sign-in` levou a `/pt-br`; o contato
   mostrou nome, e-mail, mensagem e "Enviar mensagem"; o cadastro mostrou e-mail, senha e botão de enviar. O
   envio do contato saiu para `POST http://localhost:3002/contact` (origem da API) e recebeu
   `503 CONTACT_UNAVAILABLE`, porque a API do emulador não tem envio de e-mail configurado, comportamento
   anterior a esta mudança. `pnpm e2e` passou com 45 testes.

## Evidências e2e

Qual elemento vence cada tela (pergunta 5 do gate de design): no cadastro da landing, o título do card
"Cadastrar" continua no topo; o aviso vem logo abaixo como bloco secundário, e o botão Google é o único
clicável do card. No contato, o título da página "Fale com a equipe" (48 px) vence, e o aviso ocupa o card da
coluna do formulário. Na app, o formulário "Entrar" vence, com o toast no canto inferior direito.

Textos exatos medidos no navegador:

| página | pt-br | en | es |
|--------|-------|----|----|
| aviso do cadastro | Cadastro por e-mail indisponível | Email sign-up unavailable | Registro por correo no disponible |
| aviso do contato | Canal de contato indisponível | Contact channel unavailable | Canal de contacto no disponible |
| botão mantido no cadastro | Continuar com Google | Continue with Google | Continuar con Google |

Prints de apoio em `test/e2e/` (descartados pelo `.gitignore`): `01-app-signin-sem-url-a1.png`,
`02-app-login-form-sem-url-toast.png`, `11` a `28` (landing em 1280 px), `41` a `52` (landing em 390 px) e
`60-web-*-com-url.png`. Nenhum mostra dado de pessoa real; o único e-mail visível é o da conta do seed do
emulador.

Não medi `prefers-reduced-motion` nem foco por Tab: o aviso é estático e não acrescenta nenhum clicável.

## Ambiente do e2e

Todas as portas estavam livres no início; não reutilizei nada do usuário.

| serviço | como subi | derrubado |
|---------|-----------|-----------|
| emuladores (auth, firestore, storage) | `pnpm emulators` com JDK 21 | sim, SIGINT no PID |
| `api` | `next dev -p 3002` com o ambiente de emulador do `apps/e2e/support/stackEnv.ts` | sim |
| `app` com URL | `next dev -p 3000` | sim |
| `app` sem URL | `next start -p 3000` do build com `NEXT_PUBLIC_API_URL=""` | sim (o `next-server` ficou órfão e foi morto pelo PID) |
| `web` sem URL | `next start -p 3001` do build com a variável vazia e `NEXT_PUBLIC_APP_SUPPORT_EMAIL` de exemplo | sim |
| `web` com URL | `next dev -p 3001` | sim |
| `pnpm e2e` | Playwright subiu e derrubou `api`, `app` e `web` sozinho e reaproveitou os meus emuladores | sim |

No fim, as portas 3000, 3001, 3002, 3003, 9099, 8080, 9199, 4001, 4400, 4500 e 9150 estavam livres. O
emulador do outro workspace (porta aleatória) não foi tocado. As duas sessões do `agent-browser` foram fechadas.
O ambiente foi gerado num script no diretório temporário da sessão; a cópia que pus em `apps/e2e/` para resolver
os imports foi apagada em seguida, e o `git status` terminou igual ao do início.

## O que falta testar / lacunas

| lacuna | veredito |
|--------|----------|
| Provider de `packages/auth` recebendo o `503` e mostrando `notEstablished` (handoff e review) | fechada no navegador, nos três idiomas; continua sem teste automatizado, o que é aceitável porque o provider não mudou |
| Build com a env vazia (handoff e review) | fechada (B1) |
| Mensagem do interceptor da landing no console do navegador | continua só por unit: nenhuma tela chama o `apiClient` quando os canais estão indisponíveis |
| Variável ausente (não definida) em vez de vazia, no navegador | fora da passada; o navegador usou string vazia. A forma ausente tem teste unitário em todos os pontos (`vi.stubEnv` com `undefined`) |
| Contato enviado com sucesso com a URL | fora de escopo: depende do envio de e-mail da API, que o emulador não tem |

## Estado de dev alterado

Nenhum. Usei só as contas do seed do emulador, que morrem com o processo; o `pnpm e2e` ainda reseta os
emuladores ao seed no início. Nenhuma conta foi criada em projeto Firebase real e nada foi para o
`docs/PRE-PRODUCTION.md`. O build de produção deixou `apps/app/.next` e `apps/web/.next`, ambos ignorados pelo git.
