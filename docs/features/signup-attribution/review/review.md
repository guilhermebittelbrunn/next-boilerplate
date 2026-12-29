# De onde vieram os cadastros: revisão

Escopo: `git diff origin/main...HEAD` inteiro (61 arquivos), contra `docs/review-checklist.md`, a spec e o plano.
Nenhum app subiu e a suíte de testes não rodou nesta etapa.

Nada bloqueia. Um defeito de comportamento e uma piora de tela foram corrigidos aqui.

## Branch

`feat/signup-attribution`, nomeada pelo board e reutilizada. O regex de `.claude/rules/git-commits.md` respondeu
`branch OK`. A base é `origin/main`, já incorporada.

## Achados

| Sev | Arquivo:linha | Problema | Ação |
|---|---|---|---|
| 🟡 | `apps/web/shared/lib/signupOrigin.ts:19-28` | Com `NEXT_PUBLIC_APP_URL` terminada em barra, o link de preços em `split` sem assinatura (`resolvePlanCtaHref` devolve `appUrl` cru) não era reconhecido como entrada de conta e perdia a origem. O plano pede "com ou sem barra", e só o caso sem barra tem teste | Corrigido |
| 🟡 | `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx:131`, `sign-in/components/sign-in-form-client.tsx:87` | O login com Google espera até 3 s pelo registro da conta nova. Nesse tempo `user` já existe e os dois formulários devolviam `null`: a pessoa via o miolo da página vazio | Corrigido |
| 🟡 | `packages/auth/provider.tsx:561-577`, `apps/api/(shared)/lib/user-merge.ts:80-104` | `findOrCreateProfile` lê e cria fora de transação. Se a chamada da landing passar dos 3 s, ela continua viva na API enquanto o painel abre e chama `/auth/me`, e as duas podem criar perfil para o mesmo uid. A falha é anterior, mas a landing não tinha essa segunda chamada | Aberto, ver "Decisões" |
| 🟡 | `docs/SECURITY.md:21-23` | O total de rotas mudou só no segundo parágrafo. O primeiro ainda dizia 101 arquivos e 74 com guard | Corrigido: 102 e 75, recontados |
| 🟡 | `develop/handoff.md` | O gate de 6 perguntas de `docs/DESIGN.md` ficou sem resposta e nenhuma skill de design rodou | Respondido abaixo no que a leitura alcança |
| 🟢 | `apps/api/(shared)/lib/user-merge.ts:49-79` | A função nova entrou entre `findOrCreateProfile` e o JSDoc dela, e o texto sobre perfil arquivado passou a descrever a função errada | Corrigido |
| 🟢 | `apps/web/shared/lib/signupOrigin.ts:36` | `href` com um segundo `?` sem codificar perdia o que vinha depois. Só um link escrito à mão num post chega a isso | Corrigido |
| 🟢 | `apps/app/.../(components)/SignupOriginsSection.tsx:70` | O estado vazio não dizia o que fazer em seguida (checklist §5.1) | Corrigido com a dica de `utm_source` que já existia |
| 🟢 | `apps/app/.../admin/(pages)/page.tsx:28-34` | O cache de 60 s é do cliente. O prefetch do servidor repete a leitura a cada abertura da home: até 4.002 documentos no teto, sobre uma cota gratuita de 50 mil leituras por dia no Firestore | Mantido. O custo só aparece com milhares de cadastros em 30 dias |
| 🟢 | `packages/internationalization/translations/apps/app/pages/admin/home.ts` (`truncated`) | "2.000" está escrito no texto e em `SIGNUP_ORIGINS_READ_LIMIT`. Quem mudar o limite precisa mudar os três idiomas | Mantido |

### Conforme

- A rota nova usa `requireAdminApi`, valida `days` contra a lista fechada e responde `VALIDATION_FAILED`, que já existe
  em `apiErrors`.
- O prefetch usa a mesma `queryKey` do hook, dentro de `if (!(await isImpersonating()))`, com `getServerApiClient`.
- As duas consultas filtram e ordenam só por `createdAt`. `firestore.indexes.json` não tem exceção para esse campo em
  `user` nem em `waitlistEntry`, então o índice automático atende.
- O mapper devolve `createdAt` como `Date`, então a comparação da janela de 300 s funciona.
- `toSessionUser` é lista fechada: a origem não vai para a sessão nem para `/auth/me`.
- Os textos existem nos 3 idiomas, e os dois `replace` usam os mesmos marcadores.

## Segurança

Passada da `security-audit` em modo de orientação, por leitura, só no diff. Nenhuma vulnerabilidade confirmada.

- **Origem é texto de terceiro.** O navegador e a API normalizam: sem caracteres de controle, 100 caracteres, minúsculas.
  A tela a mostra como texto em JSX, sem link. Ela não entra em log nem no CSV da lista de espera. O agrupamento usa
  `Map`.
- **Quem escreve.** A pessoa só grava a origem da própria conta: o uid vem do token verificado e recente. O valor pode ser
  forjado, o que o tipo no SDK já avisa, e nenhuma autorização depende dele.
- **Redirect do proxy.** O destino é fixo em `/{locale}/sign-in`. Só quatro nomes de parâmetro passam, por
  `searchParams.set`, e `redirect` continua validado por `postAuthRedirectTarget`.
- **Privacidade.** O diff não grava cookie, `localStorage` nem `sessionStorage`. Caminho e query do referrer são
  descartados no navegador, e a API recusa `referrer` que não seja hostname.

## Interface

`web-design-guidelines` em `SignupOriginsSection.tsx` e `AccountEntryLink.tsx`: a tabela tem `caption` e `scope`, o seletor
tem rótulo, os números usam `Intl` e `tabular-nums`, e nome longo quebra dentro da célula. O período não vai para a URL, como
nas outras seções da home. O `sloplint` repetiu 2 `FAIL` e 3 `REFLEX`, todos sobre foco e estados de controle. A dispensa
do handoff procede: nenhum dos dois arquivos estiliza controle próprio.

Gate de `docs/DESIGN.md` §5:

1. Específico: a seção cruza cadastro e lista de espera por canal, os dois números que o core já mede.
2. Evidência: etapa pulada, sem chave de ThinkUI ou Uizze.
3. Estados: os quatro existem no código. Ninguém os viu renderizados.
4. Conteúdo: nenhum nome ou número de exemplo no markup.
5. Hierarquia: a coluna de cadastros, em ordem decrescente. Falta confirmar na tela.
6. Limites: tudo que depende de renderizar está em "Verificar no `/test`".

## Correções aplicadas

- `apps/web/shared/lib/signupOrigin.ts`: o caminho perde a barra final antes da comparação, e a query inteira depois do
  primeiro `?` é mantida.
- `sign-up-form-client.tsx` e `sign-in-form-client.tsx`: o formulário continua visível, com os botões desabilitados,
  enquanto o login com Google está em andamento. Quem chega já logado segue vendo a tela vazia até o redirect, como antes.
- `SignupOriginsSection.tsx`: a dica de `utm_source` também aparece no estado vazio.
- `apps/api/(shared)/lib/user-merge.ts`: o JSDoc voltou para `findOrCreateProfile`.
- `docs/SECURITY.md`: contagem de rotas e data da medição.

## Raio de impacto

| Mudança | Consumidores | Efeito |
|---|---|---|
| `AuthProvider.onNewAccount` | `AuthProviderWithAlerts` na `apps/web` e no `DesignSystemProvider` da `apps/app` | O painel não passa a prop, e sem ela nada muda. `signIn`, Google e link por e-mail passam pelo mesmo `onSignedInWith`; na landing só o Google cria conta |
| `POST /auth/sign-in/provider` | painel e, agora, landing | Conta nova pelo Google na landing passa a agendar as boas-vindas nesse momento |
| Campos opcionais no SDK | `signUp`, `signInWithProvider`, `waitlist.join` | Corpo antigo continua aceito |
| `getMergedUserByUid(uid, options)` | 5 chamadas na API | Só a rota do provedor passa origem |
| `ZoneLink` | header, hero, CTA, preços, posts, menu da sessão | Só entrada de conta muda de `href`. Painel e conta de quem está logado ficam iguais |
| `queryKeys.users.signupOrigins` | home do admin | Fica sob `users.all`, então criar ou remover usuário invalida a contagem |

## Critérios da spec

| Critério | Pela leitura |
|---|---|
| UTM gravada no cadastro | atendido |
| Sem UTM, só o domínio | atendido |
| Lista de espera, senha e login social, em `split` e `single` | atendido no código; a travessia do rewrite e o login social precisam de execução |
| Home do admin por origem e período | atendido no código; tela não vista |
| Exportação e exclusão | atendido para o perfil. A inscrição na lista de espera não faz parte da conta: ela não sai na exportação nem some com a exclusão (D9 do plano) |

O que foi implementado corresponde ao corte de MVP.

## Verificar no `/test`

Em ordem de risco. Os 12 itens do handoff continuam valendo; estes são os que a leitura não resolveu.

1. **Login com Google na landing cria um perfil só.** No emulador, criar conta por `/sign-up?utm_source=ads` e contar os
   documentos de `user` com o mesmo `reference_id`. Repetir com a API atrasada além de 3 s (breakpoint ou `sleep` local
   na rota) e contar de novo.
2. **A espera do Google não mostra tela vazia nem a home.** Com a mesma API lenta, observar cadastro e login da landing: o
   formulário fica visível e desabilitado até a ida ao painel. A popup cancelada devolve os botões.
3. **UTM e referrer atravessam o caminho inteiro.** `/?utm_source=Newsletter` → preços → troca de idioma → cadastro. Depois
   sem UTM, com `--referer https://blog.exemplo.com/post?id=1`, passando pelo redirect `/` → `/pt-br`.
4. **`NEXT_PUBLIC_APP_URL` com barra no fim.** Em `split` sem assinatura, o botão de preços leva `utm_source`.
5. **Layout `single`.** A query chega ao cadastro do painel pelo rewrite, e o domínio do produto não vira origem.
6. **Chegada direta ao painel.** Raiz sem sessão com `?utm_source=ads` → `/sign-in` → cadastro. A origem é gravada e o
   `redirect` funciona.
7. **Nada novo no navegador.** Listar cookies e storages antes e depois do fluxo, com cookies recusados.
8. **Home do admin.** 7, 30 e 90 dias, vazio com a dica, erro, nome de 100 caracteres, 390 e 1440 px, claro e escuro, 3
   idiomas, teclado. Conferir se a largura do seletor muda ao trocar o período.
9. **`next build` da landing.** Home, blog e jurídico seguem pré-renderizados, sem aviso de hidratação. Medir o JavaScript.
10. **Suíte da `apps/web`.** Rodar inteira: as correções mexeram nos dois formulários e em `ZoneLink`.

## Lacunas de teste

Do handoff:

- `listSignupOriginsSince` e a transação de `fillSignupOrigin` contra o emulador: aberta. A transação tem teste com mock
  (`userRepositorySignupOrigin.test.ts`); a consulta, nenhum.
- `onNewAccount` em `clientLayout.tsx` e os formulários enviando `signupOrigin`: aberta. É a mais importante, porque uma
  regressão ali grava tudo como "sem origem" sem erro.
- `socialSignInApi` enviando a origem: aberta, pelo mesmo motivo.

Novas, pelas correções desta etapa:

- `isAccountEntryHref` com `NEXT_PUBLIC_APP_URL` terminada em barra, e `withSignupOrigin` com dois `?` e com fragmento.
- Cadastro e login da landing com `user` presente e Google pendente: o formulário continua na tela.
- Estado vazio da seção com a dica.
- O prefetch e o hook sem teste de período diferente do padrão (`useSignupOrigins(7)` chama a API com 7).

## Decisões em aberto

Nenhuma impede a etapa seguinte. As tomadas aqui:

| Decisão | Alternativa | Regra | Produto |
|---|---|---|---|
| Manter a criação de perfil fora de transação e levar a corrida para medição. Recomendação: spec própria, com criação atômica por `reference_id` | trocar agora a criação, que é usada por todos os caminhos de cadastro | `policy` (§3, dívida adjacente vira backlog) | não |
| Mostrar o formulário desabilitado durante o login com Google, também na tela de login | só na de cadastro | `least_impact` | sim |
| Repetir a dica de `utm_source` no estado vazio | texto novo | `repo_pattern` | sim |
| Manter o prefetch da contagem | carregar só no cliente | `repo_pattern` | não |

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1979 arquivos, nenhum erro |
| `typecheck` | `api`, `app`, `web`, `sdk`, `shared`, `auth`, `design-system`, `internationalization`: 8 de 8 |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |

Infra: nenhuma pendência (sem env, índice, regra ou dependência nova).

## Plano de commits

1. `docs(api): fix misplaced profile creation comment`: `apps/api/(shared)/lib/user-merge.ts`
2. `fix(web): keep the sign-up origin when the panel URL ends with a slash`: `apps/web/shared/lib/signupOrigin.ts`
3. `fix(web): keep the account forms visible during Google sign-in`:
   `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx`,
   `apps/web/app/[locale]/sign-in/components/sign-in-form-client.tsx`
4. `fix(app): show how to tag a link when no sign-ups are found`:
   `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/(components)/SignupOriginsSection.tsx`
5. `docs: update the API route count`: `docs/SECURITY.md`
6. `docs(features): record signup-attribution review`: `docs/features/signup-attribution/review/review.md`,
   `docs/features/signup-attribution/STATE.md`

Commits realizados:

- `95c34d03` docs(api): fix misplaced profile creation comment
- `618724ef` fix(web): keep the sign-up origin when the panel URL ends with a slash
- `db382cc8` fix(web): keep the account forms visible during Google sign-in
- `506d4155` fix(app): show how to tag a link when no sign-ups are found
- `8c973894` docs: update the API route count

Este arquivo e o `STATE.md` entram no commit seguinte, e os seis sobem juntos para `origin/feat/signup-attribution`.
