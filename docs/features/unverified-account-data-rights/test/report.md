# Relatório do `/test`: exportar e excluir a conta sem ter confirmado o e-mail

Branch: `feat/unverified-account-data-rights` (não protegida). Nada commitado, nenhuma branch criada.
Resultado: aprovado. Nenhum defeito de produção encontrado.

## Cobertura: comandos e números

| comando | resultado |
|---------|-----------|
| `pnpm turbo run test --filter=api --filter=app --filter=@repo/internationalization` | `api` 167 arquivos / 2574 testes; `app` 185 / 1687; `@repo/internationalization` 7 / 67 (paridade pt-br/en/es + `apiErrors`). Tudo passa, cache do turbo (12 de 12) |
| `pnpm test` (raiz, `turbo test test:emulator`), com `JAVA_HOME` no openjdk@21 | 15 de 15 tarefas, saída 0, 58 s. Além dos acima: `api:test:emulator` 16 arquivos / 348 testes, `web` 355, `e2e` 41, `design-system` 252, `auth` 245, `email` 234, `shared` 125, `next-config` 39, `security` 65, `analytics` 41, `sdk` 35, `payments` 19 |
| `pnpm turbo run typecheck --filter=api --filter=app --filter=@repo/internationalization` | 3 de 3, cache |

Sem `--force`: não houve motivo para desconfiar do cache, e a suíte de emulador (que nunca vem do cache) rodou de
verdade. Não apareceu `Timeout starting forks runner`. `pnpm check` não foi remedido: o `/review` mediu
`Checked 1335 files` sem erro e esta etapa não alterou código nem teste.

Testes criados nesta etapa: nenhum (ver decisões de custo).

## Critérios de aceite: status por item

| # | critério | status | meio |
|---|----------|--------|------|
| 1 | Conta não confirmada exporta os próprios dados | PASS | rota (`accountExportRoute.test.ts`) + e2e (API real e tela) |
| 2 | Conta não confirmada exclui a conta com a senha atual | PASS | rota (`accountDeletionRoute.test.ts`) + e2e |
| 3 | Senha errada recusa a exclusão sem apagar nada | PASS | rota + e2e |
| 4 | Exclusão de conta não confirmada preserva convites endereçados ao e-mail dela | PASS | rota (argumento `email: null`) + e2e com Firestore do emulador |
| 5 | Conta confirmada mantém a varredura de convites | PASS | rota (regressão `email` preenchido) + e2e via API contra o emulador |
| 6 | O resto do painel continua fechado para a conta não confirmada | PASS | guard (`commonPanelEmailVerification.test.ts`) + curl na API real |
| 7 | Guard novo mantém as outras recusas | PASS | guard (12 testes) |
| 8 | Personificação continua sem exportar nem excluir | PASS | rota (`ACCOUNT_EXPORT_IMPERSONATION_FORBIDDEN`, `AUTH_REQUEST_IMPERSONATION_READ_ONLY`). Não percorrido no browser |
| 9 | Seção recolhida em `/confirm-email` | PASS | componente + e2e |
| 10 | Textos nos três idiomas | PASS | paridade i18n + e2e em pt-br, en, es |
| 11 | Tema e largura | PASS | e2e light/dark, 1280 e 375 px |
| 12 | Conta não confirmada sem senha recebe `ACCOUNT_DELETION_REAUTH_UNSUPPORTED` | não coberto no e2e | só rota com mock; o caso exige provedor social com e-mail não verificado |

## Decisões de custo de teste

- `apps/api/app/(guards)/common-panel.ts`: o `commonPanelEmailVerification.test.ts` já cobre o guard novo
  (passa a conta não confirmada; recusa admin, sem token e escrita sob personificação) e o controle de que
  `requireCommonPanelApi` segue recusando. Nenhum teste novo.
- `account/export/route.ts`: o caso novo em `accountExportRoute.test.ts` (27 testes) já prova o `200`.
  Nenhum teste novo.
- `account/deletion/route.ts`: `accountDeletionRoute.test.ts` (19 testes) confere `email: null` para a conta
  não confirmada e `email` preenchido para a confirmada. O que ficava aberto era a infra: o `runAccountErasure`
  real contra o Firestore. Medi isso uma vez no emulador, pelo browser e pela API (abaixo), em vez de criar um
  teste de emulador. O motivo: com `email: null` o erasure nem chega a consultar o Firestore
  (`account-erasure.ts` pula `purgeByEmail`), então um teste de emulador só repetiria um `if` que o teste de rota
  já trava pelo argumento. A rede de regressão fica no teste de rota.
- `ConfirmEmailDataRights.tsx`, `ConfirmEmailClient.tsx`, `page.tsx`: `confirmEmailDataRights.test.tsx` (2) e
  `confirmEmailClient.test.tsx` (17) cobrem estado fechado, abertura e posição. O encaixe na página server foi
  medido no browser. Nenhum teste novo.
- i18n: paridade coberta pela suíte do pacote.

## Verificar no `/test` (lista do `review.md`)

1. **Exclusão real da conta não confirmada não apaga convite endereçado a ela: confirmado.** Gravei no emulador
   um convite pendente (`organizationInvitation`, `email = qa-unverified-data-rights@example.com`,
   `organizationId = qa-udr-org`). Excluí a conta pela tela, com a senha certa: `POST /account/deletion 200`.
   Depois disso o documento seguia lá (`GET` no emulador `200`, `deletedAt` nulo), o perfil `user` com aquele
   `reference_id` não existia mais (consulta vazia) e o Auth emulator respondia `EMAIL_NOT_FOUND` ao login.
   Controle: uma conta comum confirmada (`qa-unverified-data-rights-confirmed@example.com`, `emailVerified` posto
   como `true` pelo Auth emulator) com convite igual foi excluída pela API (`200`, `{ confirmed: true }`) e o
   convite dela sumiu (`404` no emulador). A diferença de comportamento vem da mudança, não do ambiente.
2. **Exclusão de ponta a ponta: confirmado.** Senha errada (es, light, 375 px): `POST /account/deletion 400`,
   toast "La contraseña actual es incorrecta." com o código da requisição, diálogo aberto e foco no campo
   `currentPassword` com o texto selecionado; convite e conta intactos. Senha certa (pt-br, light, 1280 px):
   `200`, redirecionamento para `/pt-br/sign-in?redirect=%2Fpt-br`, toast "A sua conta foi excluída.", campos
   do login vazios. Novo login com o mesmo e-mail e senha: fica no login com o toast "Usuário não encontrado.".
3. **Exportar pela API real: confirmado.** "Baixar meus dados" baixou um JSON de 3396 bytes com as chaves
   `generatedAt, format, subject, account, records, auditEvents, storageObjects, sessions, notifications,
   membership, cookieConsent` e `account.type = common`. Toast "Os seus dados foram baixados.", URL continuou
   em `/pt-br/confirm-email`. Por curl, `GET /account/export` com o token da mesma conta respondeu `200`.
4. **Guard antigo não afrouxou: confirmado.** Com o token da conta não confirmada: `GET /account` respondeu
   `403 {"error":{"code":"AUTH_EMAIL_VERIFICATION_REQUIRED"}}`; o mesmo para `GET /account/sessions`,
   `GET /entities` e `POST /account/password` (rota de `requireOwnAccountApi`). `GET /auth/me` respondeu `200`
   com `emailVerificationRequired: true`.
5. **Layout: confirmado.** Fechada, a seção é um botão de texto "Exportar dados ou excluir a conta" entre o
   cartão do código e o link "Sair e usar outro e-mail". Aberta, um cartão com a descrição, o texto do canal de
   privacidade com link, o bloco neutro "Baixar meus dados" e o bloco vermelho "Excluir minha conta"; o vermelho
   só aparece ali dentro. Medido em light e dark, 1280 px (pt-br) e 375 px (en dark, es light): sem rolagem
   horizontal (`scrollWidth` 360 em viewport de 375), cartões com 328 px. No dark, o botão de exclusão fica com
   fundo vermelho escuro e texto vermelho claro, legível. Textos conferidos nos três idiomas.

## Evidências e2e

Elemento que vence a tela: com a seção fechada, o botão primário "Enviar código" (único acento azul). Com a
seção aberta, o bloco "Excluir minha conta" passa a disputar atenção pelo vermelho, o que é esperado depois de a
pessoa abrir a seção de propósito; o cartão do código continua acima, com o único botão primário.

Observações sem bloqueio:

- O gatilho da seção é um botão `ghost` sem ícone de expandir. O texto basta para entender a ação, mas nada
  indica visualmente que ele abre conteúdo. Fica como sugestão de polimento.
- Na primeira tentativa a 375 px o clique em "Eliminar mi cuenta" não abriu o diálogo; a segunda, com o botão
  rolado para a vista, abriu. Em pt-br a 1280 px abriu na primeira. Atribuo a primeira falha ao estado de rolagem
  deixado pela captura de página inteira, não ao componente. Não reproduzi.
- "Usuário não encontrado." no login depois da exclusão revela que o e-mail não existe. Comportamento anterior à
  feature, fora do escopo.

Não medi foco visível por Tab nem `prefers-reduced-motion` na seção: o `Collapsible` e os botões são primitivos
do design system sem animação própria nesta tela.

Screenshots de apoio em `test/e2e/` (descartados pelo `.gitignore`): `01-confirm-email-fechado-light-ptbr.png`,
`02-secao-aberta-light-ptbr.png`, `03-export-toast-light-ptbr.png`, `04-secao-aberta-dark-ptbr.png`,
`05-secao-aberta-dark-375-en.png`, `06-fechado-light-375-es.png`, `07-aberta-light-375-es.png`,
`08-senha-errada-light-375-es.png`, `09-excluida-toast-ptbr.png`. Nenhum mostra dado de pessoa real; o e-mail
aparece mascarado (`q•••s@example.com`).

## Ambiente do e2e

- Como liguei o gate sem credencial: `RESEND_FROM=qa@example.com` e `RESEND_TOKEN=re_placeholder` só no ambiente
  dos processos, nada gravado em arquivo. Os valores passam na validação de `@repo/email/keys.ts` e ligam
  `isEmailEnabled()`. O envio do código falha no provedor por causa do token falso, e nenhum e-mail sai.
- Resto do ambiente: o mesmo que a suíte `apps/e2e` monta (`.env.example` + bloco do emulador, credenciais reais
  forçadas a vazio, membros de organização ligados), gerado por um script temporário fora do repo.
- Portas 3000 e 3002 estavam ocupadas por servidores de outro worktree (outra execução de agent, com outro
  código). Não reutilizei, porque testariam o código errado, e não derrubei. Subi `api` em 3102 e `app` em 3100
  (`next dev` com `CORS_ORIGIN` e URLs apontando para essas portas).
- Emuladores (9099 Auth, 8080 Firestore, Storage) já estavam de pé, iniciados pelo mesmo outro worktree, projeto
  `demo-next-boilerplate`. Reutilizei e não derrubei. A suíte `test:emulator` do `pnpm test` também os reutilizou
  (comportamento padrão do `scripts/emulator-tests.mjs`), com as regras carregadas por aquele worktree; este diff
  não toca `firestore.rules` nem `storage.rules`.
- Browser: `agent-browser` em sessão isolada `qa-udr`, comandos em sequência. Antes de isolar, rodei uma vez
  `agent-browser close --all` e um `open` na sessão padrão, que era usada por outra execução; isso pode ter
  fechado ou navegado o browser dela.
- Teardown: matei os PIDs que subi e os `next-server` filhos em 3100 e 3102; `lsof -ti tcp:3100` e
  `lsof -ti tcp:3102` saíram vazios. Fechei a sessão `qa-udr`. Portas 3000, 3002, 8080 e 9099 seguem com os
  processos do outro worktree, intocados.

## Dados de QA

Tudo no emulador, nada em projeto real:

- `qa-unverified-data-rights@example.com`: criada pela tela de cadastro e excluída pelo fluxo testado.
- `qa-unverified-data-rights-confirmed@example.com`: criada pelo Auth emulator, excluída pela API no controle.
- Dois convites em `organizationInvitation` com `organizationId = qa-udr-org`: o da conta confirmada foi apagado
  pela própria exclusão; o da conta não confirmada apaguei no fim.

Pode sobrar no emulador algum evento de auditoria da exclusão, gravado pelo próprio erasure por design. A senha
de QA não está neste arquivo; ela só existiu nos comandos da sessão. Nenhuma conta foi criada em projeto Firebase
real, então `docs/PRE-PRODUCTION.md` não muda.

## Lacunas herdadas

| lacuna (handoff/review) | veredito |
|-------------------------|----------|
| Página server (`page.tsx`) com o componente real não é renderizada em teste | continua aberta no Vitest; medida no browser (seção aparece só para a conta não confirmada, na posição certa) |
| Diálogo de exclusão dentro da seção aberta com `account={undefined}` | fechada pelo e2e: o diálogo pede a senha, recusa a errada e exclui com a certa |
| Convite de terceiro preservado depois da exclusão | fechada pelo e2e com controle (item 1); a rede de regressão segue sendo o teste de rota |
| Conta não confirmada sem senha (`ACCOUNT_DELETION_REAUTH_UNSUPPORTED`) | continua aberta no browser; caso raro, coberto só pelo teste de rota |
| Admin personificando faz GET pelo guard novo (nit do review) | fora de escopo; a recusa está no handler e tem teste de rota |

## Estado de dev alterado

Nenhum em projeto real. No emulador compartilhado, só as duas contas e os dois convites listados acima, já
removidos.
