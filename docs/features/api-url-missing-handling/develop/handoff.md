# Handoff do develop: api-url-missing-handling

Implementei o blueprint do `analyze/plan.md` sem desvio de desenho. Não houve plano errado. Os ajustes abaixo
são de contagem e de um teste existente que o plano não listou.

## Blueprint → arquivos

| item | arquivos |
|------|----------|
| 10.1 helper | `apps/app/shared/lib/apiUrl.ts` (novo), `apps/web/shared/lib/apiUrl.ts` (novo) |
| 10.2 cliente da app | `apps/app/shared/lib/client.ts` |
| 10.3 hook | `apps/app/shared/hooks/useSignedInRedirect.ts` (guarda antes de `establishSession` + uma frase no JSDoc) |
| 10.4 rota de sessão | `apps/app/app/api/auth/session/route.ts` (`POST` → `503` `API_NOT_CONFIGURED` sem a URL; `DELETE` inalterado) |
| 10.5 cliente da landing | `apps/web/shared/lib/client.ts` (mesmo interceptor da app, mensagem cita `apps/web/.env.local`) |
| 10.5 dependência | `apps/web/package.json` (`"axios": "^1.21.1"`, a faixa da app e do SDK), `pnpm-lock.yaml` (+3 linhas, só a ligação do importer `apps/web` a `axios 1.21.1`, versão que o lock já tinha) |
| 10.6 env | `apps/web/env.ts` (`NEXT_PUBLIC_API_URL: … \|\| undefined`) |
| 10.7 páginas e formulário | `apps/web/app/[locale]/contact/page.tsx`, `apps/web/app/[locale]/sign-up/page.tsx`, `apps/web/app/[locale]/sign-up/components/sign-up-form.tsx`, `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx` |
| 10.8 doc | `docs/SETUP.md` (linha de `NEXT_PUBLIC_API_URL`) |
| i18n | `packages/internationalization/translations/apps/web/pages/signUp/index.ts` (`unavailable.title`, `unavailable.description`), `packages/internationalization/translations/packages/shared/utils.ts` (`apiErrors.API_NOT_CONFIGURED`), as três nos três idiomas com o texto da tabela do plano |

Testes:

| arquivo | situação |
|---------|----------|
| `apps/app/__tests__/useSignedInRedirect.test.tsx` | `vi.stubEnv` da URL no `beforeEach`; caso novo para URL vazia e ausente |
| `apps/app/__tests__/authSessionRouteApiUrl.test.ts` | novo (5 casos) |
| `apps/app/__tests__/authFormsPersistedSessionRedirect.test.tsx` | `vi.stubEnv` da URL no `beforeEach` (ver desvios) |
| `apps/web/__tests__/apiClientUrl.test.ts` | novo, cópia do da app |
| `apps/web/__tests__/contactPageAvailability.test.tsx` | casos atuais com a URL stubada; caso novo para URL vazia e ausente com inbox válida |
| `apps/web/__tests__/signUpPageAvailability.test.tsx` | novo |
| `apps/web/__tests__/signUpFormUnavailable.test.tsx` | novo (aviso no lugar do formulário, Google e link de login ficam, sem `type="email"`/`type="submit"`, `signUp` não chamado; com `available` o formulário volta) |
| `signUpAnalytics`, `signUpFormApi`, `signUpFormSubmitLock`, `signUpFormValidation`, `signUpVerificationCode` | passam `available` |

## Contrato

Nenhum DTO nem action do `@repo/sdk` mudou. A prop `available` de `SignUpForm`/`SignUpFormClient` passou a ser
obrigatória; os únicos consumidores são `sign-up/page.tsx` e os testes da landing (`grep -rn "SignUpForm" apps/web`).

## Códigos de erro novos

`API_NOT_CONFIGURED` (503), emitido só pelo `POST /api/auth/session` da `apps/app`. Tem entrada em `apiErrors`
em pt-br, en e es. O provider de `packages/auth` continua mostrando `session.notEstablished` para essa recusa,
como o plano decidiu (pergunta 2).

## Desvios

- O plano contava 9 renderizações de `<SignUpFormClient>` nos testes da landing. São 10
  (`grep -c "SignUpFormClient available" apps/web/__tests__/signUp*.test.tsx`: 5 + 2 + 1 + 1 + 1). Todas passam
  `available`.
- `apps/app/__tests__/authFormsPersistedSessionRedirect.test.tsx` não estava no plano. Ele monta as telas de
  login e cadastro e testa o caminho com a URL configurada; sem a env no ambiente de teste, a guarda nova
  deslogava antes do `fetch` e 10 casos falharam. Adicionei `vi.stubEnv("NEXT_PUBLIC_API_URL", …)` no
  `beforeEach` e `vi.unstubAllEnvs()` no `afterEach`. As asserções não mudaram.
- Rodei `pnpm fix` na raiz uma vez, para formatar o `sign-up-form-client.tsx`. O working tree já tinha mudanças de
  outro pacote (`apps/api`, `specs/`, `docs/ROPA.md`). O `pnpm check` depois disso respondeu "No fixes
  applied", mas não tenho como provar que o `fix` não reformatou algum desses arquivos. O `/review` deve olhar
  o diff deles antes de montar os commits.

## Decisões em aberto

Nenhuma nova. As quatro perguntas do plano seguem com a opção adotada lá.

## Validação

| comando | resultado |
|---------|-----------|
| `pnpm --filter app test` | 192 arquivos, 1733 testes, todos passando |
| `pnpm --filter web test` | 42 arquivos, 378 testes, todos passando |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes (paridade incluída), todos passando |
| `pnpm --filter app typecheck` / `pnpm --filter web typecheck` | sem erro |
| `pnpm check` | 1348 arquivos, "No fixes applied" |
| `pnpm install --frozen-lockfile --prefer-offline` | passa |
| mutação: guarda do hook e da rota trocadas por `if (false && …)` | 4 dos 19 testes de `useSignedInRedirect` + `authSessionRouteApiUrl` falham; com a guarda de volta, 19 passam |

## A verificar no `/test`

Nada abaixo foi medido no `/develop`: não subi app nem browser.

- A1: o C3 de `small-runtime-fixes-2` repetido (roteiro no §8.1 passo 1 do plano). Medir na aba de rede que não há
  `GET /pt-br` repetido em 10 s e que o reload faz no máximo um `POST /api/auth/custom-token`.
- A2: login pelo formulário da app com `NEXT_PUBLIC_API_URL=""`. Esperado `POST /api/auth/session` → `503`
  `{"error":{"code":"API_NOT_CONFIGURED"}}`, toast `session.notEstablished` e URL parada. Repro rápido do status:
  `curl -i -X POST localhost:3000/api/auth/session -H 'Content-Type: application/json' -d '{"idToken":"x"}'`.
- A3: com a URL, login e redirecionamento de quem já está logado como antes; `pnpm e2e`.
- W1: no navegador, a landing sem a URL não faz XHR para a própria origem fora das rotas `/api/auth/*` e escreve
  a mensagem do console uma vez.
- W2: aviso do cadastro e do contato em pt-br, en e es, claro e escuro, 390 px e desktop. O aviso do cadastro
  usa a mesma marcação do aviso do contato (`h2` `text-lg` + `p` `text-muted-foreground`), dentro do card com
  `space-y-7`; o espaçamento entre o aviso e o botão Google não foi visto renderizado.
- W3: contato e cadastro com a URL, como hoje.
- B1: `pnpm --filter app build` e `pnpm --filter web build` com `NEXT_PUBLIC_API_URL=""`. Não rodei build.

## Gate de design (`docs/DESIGN.md` §5)

1. Específico: o aviso reaproveita o padrão do aviso do contato que já existe na landing; nada novo a julgar.
   Instrumento: leitura de `contact-form-client.tsx:79-89`.
2. Evidência: passo pulado, sem referência externa. A decisão veio do padrão interno acima.
3. Estados: o aviso é estático; carregando e erro do formulário não mudaram. Renderização em navegador: a
   verificar no `/test`.
4. Conteúdo: o texto vem do dicionário; `signUpFormUnavailable.test.tsx` confere título e descrição em en.
5. Hierarquia: o `h1` do card continua vencendo; o aviso é `h2` menor. Confirmar visualmente no `/test`.
6. Limites: não renderizei a tela, não medi contraste nem layout em 390 px.

## Lacunas de teste conhecidas

- Nenhum teste cobre o provider de `packages/auth` recebendo o `503` (o toast `notEstablished`); fica para o
  passo 2 do §8.1 no navegador.
- O build com a env vazia não tem teste automatizado; é o B1.
