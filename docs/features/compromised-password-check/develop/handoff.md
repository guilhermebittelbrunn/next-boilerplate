# Recusar senha comum ou vazada: handoff

Plano: [`analyze/plan.md`](../analyze/plan.md). Tudo está no working tree, sem commit.

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| Lista local | `apps/api/(shared)/lib/common-password-list.ts` (3.921 entradas e as duas licenças MIT), `common-passwords.ts` |
| Consulta ao Pwned Passwords | `apps/api/(shared)/lib/pwned-passwords.ts` |
| Recusa e resposta | `apps/api/(shared)/lib/compromised-password.ts`, `(shared)/validation/password.schema.ts` |
| Cinco rotas | `auth/sign-up`, `auth/password/reset`, `account/password`, `account/password/set`, `users` |
| Variável | `apps/api/env.ts`, `apps/api/.env.example`, `scripts/env-doctor/rules.mjs`, `scripts/vercel-provision/{variables.mjs,.env.example,__tests__/variables.test.mjs}` |
| Auxiliar de tela | `packages/shared/utils/helpers/passwordRefusal.ts` |
| Telas em `apps/app` | `SignUpFormClient`, `ResetPasswordForm`, `AccountSecurityForm`, `AccountPasswordSetForm`, `users/(pages)/create/page.tsx`, e os hooks `useAccountMutations`, `useSignInMethodMutations`, `useUserCrud` |
| Tela em `apps/web` | `sign-up-form-client.tsx` |
| Textos | `packages/internationalization/translations/packages/shared/utils.ts` |
| Documentação | `docs/{SECURITY,PRE-PRODUCTION,SUBPROCESSORS,ROPA,SETUP,FORKING}.md` |

## Contrato

`packages/sdk` não muda. As cinco rotas ganham uma resposta: `400 { "error": { "code": "AUTH_PASSWORD_COMPROMISED" } }`.
O código tem texto em `apiErrors` nos 3 idiomas.

## Desvios do plano

- O script avulso que gerou a lista também escreveu o cabeçalho, lendo os dois arquivos `LICENSE` baixados, em vez de
  o cabeçalho ser acrescentado à mão. O hash do arquivo de origem bateu e saíram 3.921 entradas. O script ficou fora do
  repositório.
- As telas de troca, primeira senha e criação pelo admin são testadas juntas em `passwordRefusalScreens.test.tsx`, com
  os hooks reais e o `apiClient` mockado.

## Decisões novas

| # | Adotado | Regra | Produto, escopo ou nome visível? |
|---|---|---|---|
| D13 | cabeçalho de licença gerado pelo script | menor impacto | não |
| D14 | um arquivo de teste para as três telas autenticadas | menor impacto | não |
| D15 | sem `hallmark` e sem exploração visual: nenhuma tela ou componente novo | padrão do repo (plano, seção 1) | não |

## Atalhos deliberados

- O auxiliar só conhece o campo `password`, que é o nome nas seis telas. Um formulário com outro nome de campo precisa
  de um parâmetro novo.
- A lista local é um arquivo estático, sem rotina de atualização. A consulta externa cobre a diferença enquanto estiver
  ligada.
- A consulta não tem nova tentativa nem cache.
- Na troca, na primeira senha e na criação pelo admin, o erro no campo sai do `onError` passado ao `mutate`. O React
  Query não chama esse retorno se o componente desmontar durante o envio, e nesse caso a recusa não aparece em lugar
  nenhum.

## Skills de design

| Skill | Resultado |
|---|---|
| `web-design-guidelines` | conferi nas regras o que se aplica: erro junto do campo, foco no primeiro erro, texto com o próximo passo ("Escolha outra"). Nada a mudar |
| `thinkui-anti-slop` (gate de `DESIGN.md` §5) | específico: não há tela nova. Evidência: passo pulado, sem chave e sem decisão de desenho. Estados: erro visto em teste com DOM; excesso a verificar no `/test`. Conteúdo: nenhum dado inventado na tela. Hierarquia: não muda. Limites: nada foi renderizado em navegador |
| `break-ui` | não rodada como skill. O pior caso é o texto longo, com o identificador da requisição, numa coluna estreita; só se vê renderizando |
| `anti-ui-slop`, `emil-design-eng`, `mobile-native` | puladas: nenhum layout, interação ou alvo de toque mudou |
| skills de movimento, `ask-sonner`, `pick-ui-library`, `hallmark` | puladas: sem animação, toast novo, biblioteca nova ou tela nova |

`sloplint --scope component` nos seis `.tsx`: 4 `FAIL` e 8 `REFLEX`, todos das regras 26a e 26b (sem `:focus-visible`,
`:active` e `:disabled` no arquivo). Dispensados: esses estados vêm do `Button` e do `Input` do design system, e o diff
não toca em classe nenhuma.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test test:emulator` (JDK 21) | 36 de 37 tarefas passam; falha só `api#test:emulator` |
| testes dentro dessa linha | `api` 248 arquivos, `app` 265, `web` 66, `shared` 12, `internationalization` 13 |
| `pnpm check` | 1.972 arquivos, sem erro |
| `pnpm test:scripts` | 205 de 205 |
| `next build` da `api` com credenciais falsas | compila |

`test:emulator` não rodou: a porta 8080 já estava ocupada por outro processo (só o Firestore, sem o Storage), e o script
recusa essa combinação. Não derrubei o processo. A porta 3002 também estava ocupada, por uma API de outro worktree.

## Medido

- Serviço real, num teste temporário já removido: uma senha vazada fora da lista local voltou `true` e um UUID voltou
  `false` (`vitest run`, 810 ms para as duas chamadas).
- Recusa nas cinco rotas sem chamada ao Firebase, e o mesmo `oobCode` concluindo depois de uma recusa: testes de rota.
- Serviço fora do ar ainda cria a conta: `signUpPwnedLookupDown.test.ts`, com o módulo real e `fetch` rejeitando.
- Campo com `aria-invalid`, `aria-describedby`, foco e nenhum toast nas seis telas: testes em jsdom.
- A lista está no bundle de servidor da API: `grep -rl "q1w2e3r4t5y6" apps/api/.next/server` encontra o chunk. Nenhum
  arquivo de `apps/app`, `apps/web` ou `packages` importa `common-password` (`grep -rn`, sem resultado).

## A verificar no `/test`

1. As seis telas no navegador, em claro, escuro e 390 px, nos 3 idiomas: onde o texto quebra, principalmente nas
   colunas da troca, da primeira senha e da criação pelo admin.
2. Redefinição no emulador: "12345678" duas vezes, depois uma senha aceita com o mesmo link, e login com ela.
3. Primeira senha em conta só Google: a segunda tentativa reabre a janela do provedor.
4. Troca recusada não encerra a sessão.
5. Login com conta que já tinha senha comum (criar pelo Admin SDK no emulador).
6. Log da API depois dos fluxos: procurar as senhas digitadas.
7. `pnpm build` completo e procura de uma entrada da lista em `apps/app/.next/static` e `apps/web/.next/static`.
8. `pnpm e2e` e `test:emulator`, com as portas livres.
9. `PWNED_PASSWORDS_ENABLED="false"` com a API no ar e sem emulador de Auth: nenhum pedido sai (hoje só há teste de
   unidade).

## Infraestrutura

Nada obrigatório: o serviço não pede chave. A API precisa de saída HTTPS para `api.pwnedpasswords.com`. Opcional em cada
fork: `PWNED_PASSWORDS_ENABLED="false"` no projeto da API, e citar o serviço na política de privacidade com país e
contrato preenchidos em `SUBPROCESSORS.md`.

## Commits sugeridos

1. `feat(shared): add helper to show a refused password on its field`: `passwordRefusal.ts` e o teste.
2. `feat(internationalization): add copy for compromised passwords`: `utils.ts`.
3. `feat(api): add common password list and leaked password lookup`: os três módulos novos (lista, comparação,
   consulta), `env.ts`, `.env.example`, `commonPasswords.test.ts`, `pwnedPasswords.test.ts`.
4. `chore: register PWNED_PASSWORDS_ENABLED in env tooling`: os quatro arquivos de `scripts/`.
5. `feat(api): refuse compromised passwords on every route that sets one`: `compromised-password.ts`,
   `password.schema.ts`, as cinco rotas, `signUpPwnedLookupDown.test.ts` e os oito testes de rota alterados.
6. `feat(app): show refused passwords on the sign-up and reset fields`: `SignUpFormClient`, `ResetPasswordForm` e os
   testes `signUpFormApi`, `resetPasswordForm`, `accountApiErrorCopy`.
7. `feat(app): show refused passwords on the account and admin fields`: os dois formulários de conta, a página de
   criação, os três hooks e `passwordRefusalScreens.test.tsx`.
8. `feat(web): show refused passwords on the sign-up field`: a tela e `signUpPasswordRefusal.test.tsx`.
9. `docs: document the compromised password check`: os seis arquivos de `docs/`.
10. `docs(features): compromised-password-check`.
