# Handoff do develop: lista de espera na landing

Implementação do plano em `analyze/plan.md`, rodada autônoma do `/cycle`. Nada foi commitado e nenhuma branch foi
criada. O working tree também carrega a feature `kickoff-market-fields` (`scripts/kickoff/*`, `README.md`,
`.claude/commands/kickoff.md`, `specs/`) e um trecho dela em `docs/FORKING.md`; esses arquivos não são desta feature,
exceto as duas seções de `FORKING.md` listadas abaixo.

## Blueprint para arquivos

| Item do plano | Arquivos |
|---|---|
| Contrato SDK (10.1) | `packages/sdk/src/types/waitlist/{waitlist,index}.ts`, `packages/sdk/src/types/index.ts`, `packages/sdk/src/actions/waitlist/action.ts`, `packages/sdk/src/client/index.ts` (campo `waitlist`) |
| Lib, schema, mapper, repositório (4.2, 4.3, 10.3) | `apps/api/(shared)/lib/waitlist.ts`, `apps/api/(shared)/validation/waitlist.schema.ts`, `apps/api/(shared)/mappers/waitlist-entry.mapper.ts`, `apps/api/(shared)/repositories/waitlist-entry.repository.ts` |
| Rotas (10.2) | `apps/api/app/(routes)/waitlist/route.ts` (POST), `.../waitlist/leave/route.ts` (POST), `.../waitlist/summary/route.ts` (GET admin), `.../waitlist/export/route.ts` (GET admin) |
| Proxy e env da API | `apps/api/proxy.ts` (`/waitlist` e `/waitlist/leave` no orçamento estrito, `/waitlist` só no POST, parágrafo no comentário), `apps/api/env.ts`, `apps/api/.env.example` |
| Template de e-mail | `packages/email/templates/waitlist-confirmation.tsx`, `templates/previews/waitlist-confirmation.{en,es}.tsx`, `preview-data.ts` |
| Web: interruptor e formulário | `apps/web/env.ts`, `apps/web/.env.example`, `apps/web/shared/lib/prelaunch.ts`, `apps/web/app/[locale]/paths.ts`, `apps/web/app/[locale]/components/waitlist/{waitlist-form,waitlist-form-client}.tsx`, `.../waitlist/validations/waitlist.ts` |
| Web: troca dos chamados | `(home)/components/hero.tsx`, `(home)/components/cta.tsx`, `components/header/index.tsx`, `pricing/page.tsx` |
| Web: página de saída | `apps/web/app/[locale]/waitlist/leave/{page,leave-waitlist-client}.tsx` |
| Admin (5.2) | `apps/app/shared/lib/{queryKeys,buildCsv,downloadTextFile}.ts`, `(admin)/admin/(pages)/(hooks)/{useWaitlistSummary,useWaitlistExport}.tsx`, `(components)/WaitlistSection.tsx`, `(components)/AdminHomeClient.tsx`, `page.tsx` (prefetch dentro do bloco `isImpersonating`) |
| i18n (10.5) | `translations/apps/web/pages/waitlist/index.ts` (novo) + `pages/index.ts`, `components/header/index.ts` (`joinWaitlist`), `apps/app/pages/admin/home.ts` (`waitlist`), `packages/email/index.ts` (`waitlistConfirmation`), `packages/shared/utils.ts` (`WAITLIST_UNAVAILABLE`) |
| Docs (10.6) | `docs/FORKING.md` (linha na tabela "Produto" do §8 e seção "Ligar a lista de espera" no §10), `docs/ROPA.md` (registro 13 novo; o `[FORK]` passou para 14), `docs/PRE-PRODUCTION.md` (item 22) |

## Contrato

Recurso novo `apiClient.waitlist` com `join`, `leave`, `summary` e `export`. Tipos novos: `WaitlistSource`,
`JoinWaitlistRequest`, `WaitlistJoined`, `LeaveWaitlistRequest`, `WaitlistLeft`, `WaitlistSummaryDTO`,
`WaitlistEntryDTO`. Consumidores: `apps/web` (formulário e página de saída) e `apps/app` (seção do admin). Nenhum tipo
existente mudou. `downloadTextFile` ganhou um terceiro parâmetro opcional (MIME) com o padrão anterior; o único
chamador antigo, `AccountRecoveryCodes.tsx`, não muda.

## Códigos de erro novos

`WAITLIST_UNAVAILABLE` (503), em `apiErrors` nos três idiomas. Paridade conferida por
`pnpm --filter @repo/internationalization test` (74 testes passando).

## Desvios em relação ao plano

1. **`NEXT_PUBLIC_WEB_URL` redeclarada em `apps/api/env.ts`.** O plano tratava a variável como já disponível na API
   pelo `core()`. Ela vem de lá, mas o próprio `env.ts` da API documenta que, com `skipValidation` em
   desenvolvimento, o `createEnv` descarta o que é herdado. Sem a redeclaração, o link de saída nunca seria montado
   em `pnpm dev`. Mesmo tratamento já dado a `NEXT_PUBLIC_APP_URL`.
2. **Log do e-mail pulado usa o escopo `email`.** O plano não definia o escopo. `LogScope` é uma lista fechada em
   `@repo/shared`; usar `email` (`waitlist-confirmation-skipped reason=no-web-url` e `waitlist-confirmation-failed`)
   evitou mexer no pacote compartilhado.
3. **Formulário empilhado também em telas largas.** O plano pedia e-mail e botão na mesma linha a partir de `sm`. O
   `HookFormInput` traz rótulo e mensagem de erro no mesmo bloco, e alinhar o botão ao campo exigiria margem mágica
   que quebra quando o erro aparece. O formulário ficou em coluna, `max-w-md`, botão `w-full` no celular e largura
   natural a partir de `sm`.
4. **A página de saída tira o token da barra de endereço** (`history.replaceState`) assim que monta. O plano pedia
   que o token não fosse para analytics; o page view do GA4 leva a URL inteira, com query. Se o page view sai antes
   do efeito, a medida não cobre o primeiro envio (ver "A verificar no `/test`").
5. **Sem `available` na página de saída.** Sem `NEXT_PUBLIC_API_URL` na web, o clique falha e mostra o erro
   traduzido genérico. Um estado próprio para esse caso de configuração quebrada não compensava.
6. **Texto `closedNotice` no admin.** Não estava na árvore de i18n do plano. Aparece quando a API diz
   `enabled: false` e ainda há inscritos, para explicar por que a seção continua ali.
7. **Testes agrupados.** Schema, helpers e mapper da API ficaram em `waitlistLib.test.ts`; entrada e saída em
   `waitlistRoutes.test.ts`; o teste do schema da web dentro de `waitlistForm.test.tsx`; o do hook de exportação dentro
   de `waitlistSection.test.tsx`. A cobertura pedida no §7 do plano está lá.
8. **Dois testes antigos ajustados**, sem afrouxar nada: `sitemap.test.ts` ganhou `/waitlist/leave` na lista de
   páginas não indexáveis (o teste descobre todo `page.tsx` e exige justificativa), e `adminHomeClient.test.tsx` e
   `adminHomeActivityDegraded.test.tsx` passaram a substituir `WaitlistSection` por um marcador, como já fazem com as
   outras seções.

Nenhuma decisão do plano estava errada a ponto de ser revertida.

## Atalhos deliberados

- A exportação lê a coleção inteira numa resposta (decisão do plano). Limite: dezenas de milhares de inscritos.
  Atualizar quando um fork medir lista maior: paginar `listForExport` e montar o CSV por partes.
- Enquanto o resumo carrega no cliente, a seção do admin aparece com esqueleto e some se a API disser
  `enabled: false, total: 0`. O prefetch RSC cobre o caso normal; sem ele (impersonação não se aplica, pois a seção é
  só do admin), há um salto de layout. Atualizar se o `/test` medir o salto com o prefetch ativo.

## Tela e componente novos (`hallmark`)

O `/hallmark` não foi invocado como skill nesta rodada; o que rodou foi o `sloplint` dele. Escolhas feitas à mão, com
`docs/DESIGN.md` como sistema: nenhum token novo, acento só no botão principal ("Entrar na lista"), formulário sem
cartão no hero e com `bg-card shadow-card` no `/pricing` (como o contato), página de saída em cartão único,
botão de saída `variant="destructive"`, seção do admin com `MetricStrip` e `LoadErrorState`.

Saída do lint (`node .claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --scope component|app`):

- `waitlist-form-client.tsx` e `leave-waitlist-client.tsx` (`--scope component`): 2 FAIL (26a, sem
  `:focus-visible`), 4 REFLEX (26b, sem `:active` e `:disabled`).
- `WaitlistSection.tsx` (`--scope app`): 1 FAIL (26a), 2 REFLEX (26b).

Dispensados: os estados de foco, pressão e desabilitado moram nos componentes importados (`Button`, `Checkbox`,
`Input`), que o lint estático não segue. O único elemento interativo cru é o link da política no rótulo do
consentimento, com a mesma classe do link equivalente no cadastro (`sign-up-form-client.tsx`) e o contorno global
`outline-ring` do `globals.css`. Se o anel dele é visível fica para o `/test`.

## Skills de design

| Skill | Rodou? | O que mudou ou por que não |
|---|---|---|
| `sloplint` (`hallmark`) | sim | ver acima; nenhuma correção de código |
| `ponytail`, `anti-ui-slop`, `emil-design-eng`, `break-ui`, `web-design-guidelines`, `thinkui-anti-slop`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1`, `copywriting` | não | rodada autônoma com orçamento curto; o código seguiu os padrões existentes (contato e cadastro da web, seção de atividade do admin). A copy é o rascunho do plano revisado à mão, sem a skill `copywriting`. O `/review` deve rodar `web-design-guidelines` e `copywriting` nos arquivos da tabela acima |
| `find-animation-opportunities`, `animate`, `choreograph`, `review-animations`, `animation-performance`, `remove-animations`, `animation-vocabulary` | não | nada novo anima; a troca formulário → sucesso é instantânea, como no contato |
| `ask-sonner` | não | só `errorAlert` do `useAlert()`, igual ao contato |
| `pick-ui-library` | não | nenhuma biblioteca nova |
| `mobile-native` | não | nenhum gesto novo; alvos de toque vêm do `Button size="lg"`. A verificar no `/test` em 390 px |

Gate de 6 perguntas (`docs/DESIGN.md` §5), respondido sem renderizar:

1. Específico: o formulário diz o que o produto promete (aviso de lançamento) e a caixa de consentimento cita a
   política do fork; instrumento: leitura do código.
2. Evidência: passo pulado, sem chave de ThinkUI ou Uizze.
3. Estados: pronto, enviando, sucesso, erro de campo, erro de API, indisponível; saída: sem token, pronto, saindo,
   saiu, erro; admin: carregando, erro, zero, fechado com inscritos. Cobertos em teste de componente (ver Validação),
   não vistos renderizados.
4. Conteúdo: nenhum nome de exemplo no markup; placeholders `voce@exemplo.com` iguais aos do contato.
5. Hierarquia: no hero o `h1` continua vencendo; o formulário ocupa o lugar dos dois botões. No admin, o número de
   inscritos. Não conferido na tela.
6. Limites: nada foi renderizado em browser. Tema, 390 px e os três idiomas ficam com o `/test`.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm check` | `Checked 1422 files`, sem erro |
| `pnpm turbo run typecheck test --filter=api --filter=app --filter=web --filter=@repo/email --filter=@repo/sdk --filter=@repo/internationalization` | tudo verde; `api` 171 arquivos / 2642 testes, `app` 203 / 1805, `web` 49 / 451, `@repo/email` 8 / 247, `@repo/sdk` 6 / 35, `@repo/internationalization` 8 / 74 |
| `pnpm --filter @repo/internationalization test` | paridade dos três idiomas passando |

Testes novos: `apps/api/__tests__/{waitlistLib,waitlistRoutes,waitlistAdminRoutes,proxyWaitlistBudget}.test.ts`
(47 casos), `apps/web/__tests__/{prelaunchCta,waitlistForm,leaveWaitlist}.test.tsx` (22) mais 2 casos em
`pricingPage.test.tsx`, `apps/app/__tests__/{buildCsv.test.ts,waitlistSection.test.tsx}` (13), e casos do template
em `packages/email/__tests__/{templates,previews}.test.tsx`.

Caminho degradado, medido por teste:

- Sem a variável na API: `POST /waitlist` → `503 WAITLIST_UNAVAILABLE` para `undefined`, `""` e `"false"`, sem gravar
  (`waitlistRoutes.test.ts`).
- Saída funciona com a variável desligada (`waitlistRoutes.test.ts`); resumo responde `enabled: false`
  (`waitlistAdminRoutes.test.ts`).
- Sem `NEXT_PUBLIC_WEB_URL`, o e-mail não é enviado e nada é lançado; falha do provedor é engolida e o log não traz
  e-mail nem token (`waitlistLib.test.ts`). Sem Resend, quem pula e loga é o `sendEmail` existente.
- Sem a variável na web, hero e CTA final mantêm os links de cadastro e o `/pricing` mantém os dois links de plano
  (`prelaunchCta.test.tsx`, `pricingPage.test.tsx`).
- Nenhum caminho de configuração ausente responde 500: os testes acima cobrem os quatro casos da tabela 4.8 do
  plano que têm superfície na API.

Duas falhas apareceram e sumiram ao rodar de novo, ambas sob carga com tudo em paralelo:
`docsUrlEnv.test.tsx` e `securityPolicySources.test.ts` na web, e uma rodada de `api#test`. Isoladas passaram. Não
são desta feature, mas ficam registradas.

Não houve smoke local: nenhum app foi subido.

## A verificar no `/test`

- Hero, CTA final, header (desktop e menu móvel) e `/pricing` com o modo ligado, em claro, escuro, 390 px e
  1440 px, nos três idiomas. O header não tem teste unitário do modo ligado.
- Fluxo real contra o emulador: inscrever `qa-waitlist@example.com`, repetir com caixa diferente e espaços, conferir
  no admin que o total não sobe. Repro: `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED="true"` na api e na web, `pnpm dev`.
- As duas consultas reais do repositório (`count()` com `createdAt >=` e `orderBy("createdAt")`) rodando sem índice
  composto no emulador. O teste da rota usa repositório mockado.
- Saída: gerar um token, gravar o hash no documento, abrir `/<idioma>/waitlist/leave?token=...`, clicar, recarregar
  e clicar de novo; conferir que a query sai da barra de endereço e se o page view do GA (com consentimento) chega
  antes ou depois disso.
- Anel de foco do link da política dentro do rótulo do consentimento.
- CSV baixado abre no Excel/Numbers com acentos e com a célula `'+...` como texto.
- Salto de layout da seção do admin num fork que nunca ligou o modo.
- Entrega real do e-mail e clique dentro da caixa de entrada: exige Resend (🔒).
- Rate limit de 20 por minuto: exige `ARCJET_KEY` (🔒). O roteamento para o orçamento estrito está coberto por
  `proxyWaitlistBudget.test.ts`.

## Lacunas de teste conhecidas

- Header no modo ligado (componente cliente; só a lógica `waitlistHref` está testada).
- Repositório contra Firestore real ou emulador (`join` com `ALREADY_EXISTS`, `leaveByTokenHash`, contagens).
- Página `waitlist/leave/page.tsx` (servidor) além do metadata `noindex` coberto por `sitemap.test.ts`.

## Decisões em aberto

Nenhuma nova. As 15 decisões do plano seguem como estão. A menção à lista de espera na política de privacidade
continua `[FORK]` (registro 13 da `ROPA.md`).

## Para o commit

`docs/FORKING.md` tem hunks desta feature e da `kickoff-market-fields`; separar com `git add -p`. Os hunks desta são
a linha `NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED` na tabela "Produto" e a seção "Ligar a lista de espera".
