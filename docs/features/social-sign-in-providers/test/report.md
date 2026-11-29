# Relatório do `/test`: login com GitHub e Microsoft

Rodada autônoma do `/cycle`, 2026-11-28, branch `feat/cycle-remaining-specs` (não protegida). Nada commitado, índice
do git intocado. Resultado: 15 critérios ✅, 0 ❌, 4 🔒 (detalhe em `test/criterios-aceite.md`). Nenhum defeito de
produção encontrado.

## Cobertura

| Comando | Resultado |
|---|---|
| `pnpm turbo run test --filter=api --force` (3 rodadas, `--force` porque o objeto era a intermitência) | 3/3 passaram: 142 arquivos, 2093 testes cada; 16,9 s, 36,6 s e 47,5 s |
| `pnpm turbo run test typecheck --filter=app --filter=@repo/auth --filter=@repo/sdk --filter=@repo/internationalization --filter=api` | 17/17 tasks. app 169/1532, api 142/2093, auth 17/243, sdk 4/15, internationalization 7/67 (paridade de i18n inclusa), typecheck dos cinco sem erro |
| `pnpm test` (raiz, com JDK 21) | 15/15 tasks. Além dos acima: web 347, design-system 245, email 234, shared 125, security 65, analytics 41, next-config 39, payments 19, `api:test:emulator` 13 arquivos / 304 testes |

`pnpm check` não foi remedido: esta etapa não editou código nem teste.

Testes criados: nenhum. Os casos de unidade e de rota já cobrem o que a feature decide (claim, provedor ligado,
idade do token, ordem dos botões, troca de sessão, aba Segurança). O que faltava era o claim real do Firebase, e ele
foi medido no emulador nesta passada.

## Decisões de custo de teste

- `POST/GET /auth/sign-in/provider`: `authSignInProviderRoute.test.ts` e `googleSignInProfile.test.ts`, com mock de
  `getIdTokenSession`, já cobrem validação, claim, provedor desligado, idade e formato da resposta. A única coisa
  que o mock não prova é o valor de `sign_in_provider` que o Firebase emite. Medi isso no emulador (critério 3)
  em vez de criar teste permanente, porque a suíte `test:emulator` sobe só Firestore e Storage; incluir o Auth
  emulator mudaria o harness (`scripts/emulator-tests.mjs`) e acrescentaria custo a toda PR. Fica como lacuna
  aberta, com recomendação abaixo.
- `account/password/set`: `accountPasswordSetRoute.test.ts` e `recentSocialSignIn.test.ts` cobrem provedor
  vinculado e não vinculado. O fluxo completo foi percorrido no navegador.
- App (`socialSignInApi`, `SocialSignInButtons`, aba Segurança): os testes de componente e de hook existentes
  bastavam; spinner e duplo clique conferidos no navegador.

## Verificar no `/test` (lista do `review.md`)

1. Falha intermitente de `api#test`: **🔒 não reproduzida**. Três rodadas com `--force` passaram, duas sob carga
   (app, API e emulador compilando ao mesmo tempo). Sem saída de falha não dá para classificar como `Timeout
   starting forks runner` nem como defeito.
2. Claim real do emulador: **confirmado**. GitHub e Microsoft deram `sign_in_provider` `github.com` e
   `microsoft.com`, tanto pelo `signInWithIdp` do emulador via REST quanto pelo popup no navegador (cookie
   `access-token` decodificado depois do login). A rota respondeu 200 nos dois.
3. Provedor desligado depois do popup: **confirmado**. API reiniciada sem as variáveis com a tela aberta (botões em
   cache por 5 min). Popup do GitHub concluído, rota `404 AUTH_SIGN_IN_PROVIDER_DISABLED`, toast "Entrar por este
   provedor não está disponível. (Código do erro: ...)", sem cookie e com o armazenamento do Firebase vazio.
4. Variável não é barreira: **confirmado**. Com GitHub desligado na API, o token do GitHub em
   `POST /api/auth/session` deu 200 com cookie, e `GET /auth/me` deu 200 criando o perfil. A documentação corrigida
   descreve isso.
5. Token inválido no servidor real: **confirmado**, `400 {"error":{"code":"AUTH_INVALID_TOKEN"}}`.
6. Modo degradado: **confirmado**, `{"data":{"providers":["google.com"]}}` e só o botão do Google em login e cadastro.
7. Google sem mudança visível: **confirmado**. `POST /auth/sign-in/provider` 200 e zero `/auth/sign-in/google` no log
   da API; a conta nova foi para o onboarding.
8. Aba Segurança com provedor vinculado e desligado: **confirmado**. A linha do GitHub continua "Vinculado" e
   "Desvincular GitHub" funcionou. A linha da Microsoft, não vinculada e desligada, não aparece.
9. Definir senha numa conta só GitHub e textos: **confirmado**. Senha definida pelo popup do GitHub
   (`POST /account/password/set` 200), sessões encerradas. Textos em pt-br, en e es lidos na tela (critério 14).
10. Conta existente com outro método: **🔒**. O emulador não reproduz pela UI (critério 8). Pela REST, com
    `email_verified: false`, o emulador responde `needConfirmation: true`. Nenhuma conta duplicada.
11. Duplo clique: **confirmado**, uma janela só.
12. CSP: **🔒** para os domínios reais. No emulador, zero violações no console. Em dev o CSP tem
    `frame-src http://127.0.0.1:9099`.
13. Visual: **confirmado** (critério 16).

## Evidências e2e (o que vi)

- `/pt-br/sign-in` degradado: botões "Entrar" e "Continuar com Google", nada mais.
- Ligado, nos 3 idiomas: "Continuar com Google / GitHub / Microsoft", "Continue with ...", "Continuar con ...", em
  login e cadastro.
- 375 px claro: botões em x = 40, y = 530 / 582 / 634, 295 x 44 px; `scrollWidth` 375. Escuro (en): fundo dos botões
  translúcido sobre o cartão, ícones GitHub e Microsoft na cor do texto, Google colorido. O elemento que vence a
  tela é o botão "Entrar" (único preenchido na cor primária); os sociais são `outline`.
- Foco: Tab do Google para o GitHub dá `:focus-visible` com anel de 3 px na primária a 40%.
- Durante o popup: três botões `disabled`, spinner e `aria-busy="true"` só no clicado. Popup fechado: toast
  "Login cancelado." e botões de volta em 3 s.
- Aba Segurança (conta só GitHub, pt-br): "GitHub / Vinculado / É o único método de login da conta e não pode ser
  removido." e "Desvincular GitHub" desabilitado. Vincular a Microsoft levou a linha a "Vinculado"; desvincular
  abriu "Desvincular Microsoft?" e terminou com "Método de login removido.".
- Aba Segurança em 375 px escuro (en): cartões sem rolagem horizontal, selo "Linked" em verde, e o botão de definir
  senha é o único preenchido.

Prints em `test/e2e/01` a `11` (descartados pelo `.gitignore`; o texto acima é a prova).

## Achado fora do escopo do código

No emulador, um popup do GitHub com o e-mail de uma conta de senha **não verificada** removeu o método de senha
e deixou a conta só com `github.com`. Com a conta verificada, o emulador vinculou o GitHub sem perguntar. É a regra
de "provedor confiável" do Firebase, que o emulador aplica a qualquer IdP que declare e-mail verificado; no Firebase
real o GitHub e a Microsoft não são provedores confiáveis, e o esperado é `account-exists-with-different-credential`.
Não é defeito desta feature, mas a primeira validação em projeto real deve conferir esse caso (critério 8).

## Ambiente do e2e

Todas as portas estavam livres no início; nada do usuário foi reutilizado. Subi, guardando o PID:

- `pnpm emulators` (auth, firestore, storage; projeto `demo-next-boilerplate`, JDK 21 por `JAVA_HOME`);
- `apps/api` em 3002 (três vezes: degradado, ligado e degradado de novo) e `apps/app` em 3000, com o ambiente
  montado por `buildStackEnv` de `apps/e2e/support/stackEnv.ts`, sem tocar o `.env` local.

Derrubei todos por PID, inclusive os filhos `next-server`, `firebase.js` e o `java` do Firestore. Conferido com
`lsof`: 3000, 3002, 8080, 9099, 9199, 4001, 4400, 4500 e 9150 livres. Apaguei o `firestore-debug.log` criado na
raiz (já ignorado pelo git). Os scripts auxiliares ficaram no scratchpad da sessão, fora do repo.

Observação de ferramenta: com a janela de 1280 x 577 do `agent-browser`, o clique por referência num botão abaixo
da dobra caiu no `<html>`. Não é defeito da app; repeti com a janela em 900 px de altura.

## Lacunas

| Lacuna | Veredito |
|---|---|
| Claim real `sign_in_provider` contra o emulador (handoff) | fechada por medição e2e; continua sem teste automatizado. Recomendação: se o core quiser essa garantia em CI, incluir o Auth emulator no `test:emulator` com um teste que emite token pelo `signInWithIdp` |
| Spinner só no botão clicado com a mutation real (handoff) | fechada no navegador |
| Texto pt-br com `{provider}` (review) | já fechada na revisão; textos novos lidos na tela |
| Nenhum teste fixa que a variável não impede sessão (review) | fechada como verificação (item 4); sem teste, como a revisão decidiu |
| `account-exists-with-different-credential` com toast | aberta, depende de projeto real |
| Login real com apps OAuth e CSP dos domínios reais | aberta, pré-requisito de infra |
| Intermitência de `api#test` | aberta, não reproduzida |

## Estado de dev alterado

Nenhum. Todas as contas ficaram no emulador e sumiram com ele: `qa-social-google`, `qa-social-github`,
`qa-social-microsoft`, `qa-social-github-ms` (vinculada), `qa-social-password`, `qa-social-verified`,
`qa-social-verified2`, `qa-social-curl-gh`, `qa-social-curl-gh2`, `qa-social-curl-gh3`, `qa-social-curl-ms`,
`qa-social-curl-ms2` e `qa-social-curl-google`, todas `@example.com`. Nenhuma conta em projeto Firebase real; o
`docs/PRE-PRODUCTION.md` não precisa de atualização.

## Cross-check

A `apps/web` não foi percorrida: ela usa `useAuth().signInWithGoogle`, que só mudou por dentro, e a suíte da web
passou (347). Admin e personificação não mudam nada na feature (a rota é pública e o perfil é do dono do token).
Modo `subscription` × `simple` não se aplica.
