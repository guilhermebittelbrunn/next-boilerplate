# Handoff do develop: exportar e excluir a conta sem ter confirmado o e-mail

Implementação do blueprint de `analyze/plan.md`, sem desvio de decisão. Nada commitado, nenhuma branch criada.

## Blueprint → arquivos

| item do blueprint | arquivos |
|-------------------|----------|
| Guard `requireAccountDataRightsApi` + opção interna `requireConfirmedEmail` (padrão `true`) em `guardSubject`/`resolveSubject` | `apps/api/app/(guards)/common-panel.ts` |
| `GET /account/export` troca de guard | `apps/api/app/(routes)/account/export/route.ts` |
| `POST /account/deletion` troca de guard e passa `email: null` a `runAccountErasure` quando `requiresEmailCodeVerification` é verdadeiro | `apps/api/app/(routes)/account/deletion/route.ts` |
| Prop opcional `dataRights?: ReactNode`, renderizada entre o cartão e o botão de sair | `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailClient.tsx` |
| Componente novo: `Collapsible` fechado, gatilho `ghost`, `Card` com descrição e `AccountPrivacyPanel account={undefined}` | `apps/app/app/[locale]/(authenticated)/confirm-email/(components)/ConfirmEmailDataRights.tsx` |
| Página passa `<ConfirmEmailDataRights />` | `apps/app/app/[locale]/(authenticated)/confirm-email/page.tsx` |
| Chaves `emailVerification.code.dataRights.{toggle,description}` em pt-br, en e es | `packages/internationalization/translations/apps/app/pages/emailVerification/index.ts` |
| Testes | `apps/api/__tests__/commonPanelEmailVerification.test.ts`, `apps/api/__tests__/accountExportRoute.test.ts`, `apps/api/__tests__/accountDeletionRoute.test.ts`, `apps/app/__tests__/confirmEmailClient.test.tsx`, `apps/app/__tests__/confirmEmailDataRights.test.tsx` (novo) |

## Contrato

`packages/sdk` não mudou. `exportData` e `deleteAccount` seguem com os mesmos tipos. A única mudança de contrato é de
autorização: as duas rotas passam a responder à conta comum não confirmada com os códigos que a conta confirmada já
recebia. `requireCommonPanelApi` e `requireOwnAccountApi` mantêm o comportamento, porque a opção nova tem `true` como
padrão.

## Códigos de erro novos

Nenhum. Nada a acrescentar em `apiErrors`.

## Desvios em relação ao plano

Nenhum de decisão. Dois detalhes de execução:

- Os testes do `ConfirmEmailClient` conferem a posição do nó passado em `dataRights` com
  `section.nextElementSibling === signOut`. A primeira versão usava `compareDocumentPosition` com `&`, e o Biome
  recusa operador bitwise (`lint/suspicious/noBitwiseOperators`).
- O `ConfirmEmailDataRights` leva um comentário de três linhas explicando por que o painel recebe `account={undefined}`
  (`GET /account` recusa a conta não confirmada). É uma restrição que não se deduz lendo o componente.

## Decisões em aberto

Nenhuma nova. A pergunta 4 do plano (conta não confirmada sem senha recebe `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` por
toast) segue como adotada; vira achado 🟢 se o `/test` alcançar o caso.

## Validação (o que foi medido)

| afirmação | instrumento | resultado |
|-----------|-------------|-----------|
| Guard novo deixa passar a conta comum não confirmada com e-mail ligado; segue recusando admin na própria conta (`COMMON_PANEL_FORBIDDEN`), sem credencial (401 `AUTH_INVALID_TOKEN`) e escrita sob personificação (`AUTH_REQUEST_IMPERSONATION_READ_ONLY`); `requireCommonPanelApi` segue recusando a mesma conta com `AUTH_EMAIL_VERIFICATION_REQUIRED` | `pnpm vitest run __tests__/commonPanelEmailVerification.test.ts` em `apps/api` | 12 testes, todos passam |
| Conta não confirmada com e-mail ligado recebe 200 e o arquivo em `GET /account/export` | `__tests__/accountExportRoute.test.ts` | 27 testes passam. Com o guard antigo trocado de volta na rota, o caso novo falha (1 de 27), então o teste depende da mudança |
| Exclusão da conta não confirmada: 200, senha conferida, `runAccountErasure` chamado com `email: null`; senha errada: 400 `ACCOUNT_CURRENT_PASSWORD_INVALID` e nada apagado; conta confirmada com e-mail ligado: `email` preenchido | `__tests__/accountDeletionRoute.test.ts` | 19 testes passam |
| Seção começa fechada (`aria-expanded="false"`, sem os botões de exportar e excluir); aberta mostra descrição, exportar e excluir, e o clique em exportar chama a mutation uma vez | `__tests__/confirmEmailDataRights.test.tsx` | 2 testes passam |
| `ConfirmEmailClient` renderiza o nó de `dataRights` logo antes do botão de sair | `__tests__/confirmEmailClient.test.tsx` | 17 testes passam |
| Typecheck de `api`, `app` e `@repo/internationalization` | `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/internationalization` | 3 de 3 tarefas ok |
| Lint/format do repositório | `pnpm check` | `Checked 1335 files`, sem erro |
| Suítes inteiras dos workspaces tocados | `pnpm turbo run test --filter=api --filter=app` | `api` 2574 testes (167 arquivos), `app` 1687 testes (185 arquivos), todos passam |
| Paridade de i18n | `pnpm --filter @repo/internationalization test` | 67 testes passam |

Nenhum teste exige emulador. Não subi app nem browser.

## Gate de design (`docs/DESIGN.md` §5)

1. **Específico.** A seção é a saída de direitos do titular numa tela de confirmação por código; o texto diz que dá
   para agir sem confirmar. Instrumento: leitura do componente e das chaves.
2. **Evidência.** Passo pulado: não abri referência no ThinkUI nem no Uizze. A composição segue a decisão do plano
   (saída secundária, recolhida, com o peso do link de sair).
3. **Estados.** Os do próprio `AccountPrivacyPanel` (loading no botão, toast de erro). Não vi renderizado: a verificar
   no `/test`.
4. **Conteúdo.** Nenhum nome de exemplo no markup; todo texto vem do dicionário (`dataRights.*` e `account.privacy.*`).
5. **Hierarquia.** O cartão do código deve vencer; a seção é um botão `ghost` `size="sm"` abaixo dele. A verificar no
   `/test`, renderizado.
6. **Limites.** Não renderizei a tela em nenhum tema, largura ou idioma.

## A verificar no `/test`

Pré-condição: `RESEND_FROM` e `RESEND_TOKEN` preenchidos e uma conta nova com senha que não confirmou o código.

- A tela `/confirm-email` mostra a seção fechada abaixo do cartão e acima de "Sair e usar outro e-mail", em light, dark
  e 375 px, nos três idiomas.
- Aberta a seção, o vermelho da exclusão só aparece ali dentro, e o `Card` aninhado não estoura a largura de 440 px.
- Exportar baixa o JSON pela API de verdade (o teste de componente mocka a mutation): toast de sucesso, a pessoa continua
  na tela.
- Excluir com senha errada: toast traduzido e foco de volta ao campo. Com a senha certa: toast de conta excluída,
  sessão encerrada, volta ao login, e entrar de novo falha.
- Controle: a mesma conta continua recebendo `403 AUTH_EMAIL_VERIFICATION_REQUIRED` em `GET /account` (repro:
  `curl -i http://localhost:3002/account` com o cookie da sessão).
- Convite pendente para o e-mail da conta não confirmada continua no Firestore depois da exclusão (o teste de rota só
  confere o argumento `email: null`; `runAccountErasure` já pula a varredura com `null`).

## Lacunas de teste conhecidas

- Nenhum teste renderiza a página server (`page.tsx`) com o componente real; o encaixe está coberto pela prop no
  `ConfirmEmailClient` e pelo componente isolado.
- O diálogo de exclusão dentro da seção aberta não foi exercitado no teste novo; o `accountPrivacyPanel.test.tsx`
  cobre o diálogo com `account` definido. Com `account={undefined}`, o caminho é o mesmo do `PASSWORD_ACCOUNT` porque
  `lacksPasswordProvider(undefined)` é `false`.
