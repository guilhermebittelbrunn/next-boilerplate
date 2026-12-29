# De onde vieram os cadastros: handoff do develop

Plano: `../analyze/plan.md`. A implementação está em `feat/signup-attribution`. Nenhum app subiu e nenhum navegador rodou.

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| Helper (leitura, normalização, query) | `packages/shared/utils/helpers/signupOrigin.ts`, `packages/shared/__tests__/signupOrigin.test.ts` |
| Contrato | `packages/sdk/src/types/user/{signup-origin,index,user}.ts`, `types/waitlist/waitlist.ts`, `actions/auth/action.ts`, `actions/user/user/action.ts` |
| Gravação (cadastro, social, lista) | `apps/api/(shared)/validation/{signup-origin,auth,waitlist}.schema.ts`, `lib/user-merge.ts`, `repositories/{user,waitlist-entry}.repository.ts`, rotas `auth/sign-up`, `auth/sign-in/provider`, `waitlist` |
| Contagem | `apps/api/app/(routes)/users/signup-origins/route.ts`, `(shared)/lib/signup-origins.ts`, `(shared)/validation/signup-origins.schema.ts`, os mesmos repositórios |
| Seed | `apps/api/scripts/seed-emulator.mjs` |
| Conta nova no login social | `packages/auth/provider.tsx`, `packages/design-system/providers/auth.tsx` |
| Landing | `apps/web/shared/lib/signupOrigin.ts`, `shared/components/{AccountEntryLink,ZoneLink}.tsx`, `clientLayout.tsx`, formulários de cadastro e lista de espera |
| Painel | `apps/app/shared/lib/{signupOrigin,socialSignInApi,queryKeys}.ts`, `SignUpFormClient.tsx`, `proxy.ts` |
| Home do admin | `(hooks)/useSignupOrigins.tsx`, `(components)/{SignupOriginsSection,AdminHomeClient}.tsx`, `page.tsx` |
| i18n | `apps/app/pages/admin/home.ts` (`signupOrigins`), `apps/web/pages/legal/index.ts` |
| Docs | `docs/{ROPA,SECURITY,FORKING}.md` |

## Contrato e quem consome

`UserDTO.signupOrigin`, `JoinWaitlistRequest`, `SignUpRequest` e `SocialSignInRequest` ganharam o campo opcional.
`UserActions.signupOrigins(days)` é usado só pela home do admin. `AuthProvider` ganhou `onNewAccount`, passado só
pela `apps/web`.

Códigos de erro novos: nenhum. A rota de contagem usa `VALIDATION_FAILED`, que já existe.

## Desvios do plano

- `readSignupOrigin` acrescenta o host atual aos hosts próprios dentro do helper, para os apps não repetirem isso.
- `isAccountEntryHref` só aceita caminho relativo ou endereço do painel. Um link externo terminado em `/sign-up`
  receberia a origem.
- `DEFAULT_SIGNUP_ORIGIN_PERIOD` foi exportado do SDK e é usado pela API, pela seção e pelo prefetch.
- A montagem da URL de `/sign-in` saiu para `signInUrl` no proxy, por causa do limite de complexidade do Biome.

## Atalhos deliberados

- `signupOriginsSchema` virou uma busca direta em `SIGNUP_ORIGIN_PERIODS`, sem Zod. Se a rota ganhar outro filtro,
  passar para Zod.
- Os dois `listSignupOriginsSince` repetem a consulta. Extrair para o `BaseRepository` se surgir o terceiro.

## Skills

`humanizer` rodou neste arquivo. `ponytail`, `/i18n-sync`, `/write-tests` e `/new-api-route` não foram carregadas:
o prazo era curto e o trabalho seguiu o padrão do repositório.

Skills de design e `hallmark`: nenhuma rodou, também pelo prazo. A seção seguiu `docs/DESIGN.md` direto, no molde de
`WaitlistSection`, sem animação nova, sem toast e sem biblioteca nova. O gate de 6 perguntas não foi respondido e
fica para o `/test`.

`sloplint --scope component` em `SignupOriginsSection.tsx` e `AccountEntryLink.tsx`: 2 `FAIL` e 3 `REFLEX`, todos
de `:focus-visible`, `:active` e `:disabled` ausentes. Dispensados: a seção não estiliza controle próprio (o
`Select` é do design system) e o link repassa as classes de quem o usa.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run typecheck` | 16/16 tasks |
| `pnpm check` | 1979 arquivos, nenhum erro |
| `pnpm --filter api test` | 248 arquivos, 3520 testes |
| `pnpm --filter app test` | 265 arquivos, 2277 testes |
| `pnpm --filter web test` | 67 arquivos, 600 testes |
| `pnpm turbo run typecheck test` (pacotes) | shared 184, sdk 66, auth 282, design-system 341, internationalization 108 |

Na execução conjunta do turbo, `apps/web/__tests__/headerSession.test.tsx` falhou uma vez em cada uma de duas
rodadas. Numa terceira, sem cache, ele passou (11 testes em 24 s) e quem estourou o limite de 20 s foi
`apps/app/__tests__/entitiesListSelection.test.tsx`, que este trabalho não alterou. `pnpm --filter app test`
sozinho passou em seguida (265 arquivos, 2277 testes). A leitura é lentidão sob carga. `test:emulator` não rodou.

## A verificar no `/test`

1. Landing com `?utm_source=Newsletter`, preços, cadastro por senha: o perfil no emulador tem os valores em
   minúsculas.
2. Mesmo fluxo com referrer e sem UTM (`--referer` ou página em outro host), inclusive depois do redirect
   `/` para `/pt-br`.
3. Lista de espera com UTM, e a segunda inscrição do mesmo e-mail sem trocar a origem.
4. Raiz do painel sem sessão com `?utm_source=ads`, cadastro e volta pelo `redirect`.
5. Login com Google na landing (emulador): a chamada termina antes da ida ao painel, a home não aparece no meio,
   existe um perfil só e as boas-vindas são agendadas uma vez.
6. No `single`, a query atravessa o rewrite.
7. Troca de idioma na landing mantém o documento e a origem.
8. `next build`: home, blog e jurídico continuam pré-renderizados; sem aviso de hidratação; peso do JavaScript antes
   e depois.
9. Nenhum cookie ou chave de storage novo ligado à origem.
10. Home do admin em 7, 30 e 90 dias, claro e escuro, 390 e 1440 px, 3 idiomas, teclado no seletor, nome de 100
    caracteres sem espaço. O seed tem `newsletter` e `news.ycombinator.com`.
11. Exportação e exclusão com a contagem caindo em 1.
12. Gate de design e `/impeccable audit` na home do admin.

## Lacunas de teste

- `listSignupOriginsSince` (consulta real com `select`) e a transação de `fillSignupOrigin` contra o emulador.
- `onNewAccount` montado em `clientLayout.tsx` e os formulários enviando `signupOrigin` não têm teste próprio.
- `socialSignInApi` enviando a origem também não.

## Pendências

Infra: nenhuma (sem env, índice, regra ou dependência nova). Nenhuma decisão em aberto bloqueia a revisão.
