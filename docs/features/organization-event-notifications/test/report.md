# Relatório do `/test`: Notificações dos eventos da organização

Rodada autônoma do `/cycle`, em 2026-11-30. Branch `guilhermebittelbrunn/claude-cycle-sequential-specs`
(não protegida; o nome fora do padrão é decisão pendente do `/review`). Nenhum commit, nenhuma branch
criada.

Resultado final, depois da rodada 2: 16 critérios aprovados, nenhum reprovado, nenhum sem verificação.
Na primeira rodada o critério 13 reprovou (corpo cortava e-mail longo); o revisor corrigiu e a rodada 2
remediu. Todas as suítes passam.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter api test` | 164 arquivos, 2510 testes, todos passando |
| `pnpm --filter app test` | 178 arquivos, 1641 testes, todos passando |
| `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes, todos passando (paridade) |
| `pnpm test` (raiz, com cache, JDK 21 no `PATH`) | 15/15 tasks, 4 do cache, 2m16s. Inclui `api:test:emulator` com 15 arquivos e 343 testes |
| `pnpm --filter api typecheck` | ok |
| `pnpm exec biome check apps/api/__tests__/organizationInvitation.emulator.test.ts` | sem correção |

`pnpm check` completo e o typecheck dos outros workspaces não foram remedidos: só um arquivo de teste mudou
nesta etapa, e o `/review` mediu 1313 arquivos sem correção e 4/4 tasks de typecheck.

### Teste criado

`apps/api/__tests__/organizationInvitation.emulator.test.ts`, caso novo "returns who sent the invitation,
read from the stored document, when it is accepted". O convite é emitido pelo `issue()` real do
repositório e aceito pelo `acceptByTokenHash()` real, contra o emulador do Firestore, e o outcome tem de
ser `{ status: "accepted", organizationId, invitedByUserId: <dono> }`. O arquivo passou de 7 para 8 testes,
todos verdes.

## Decisões de custo de teste

- **Faixa cara, criado:** o caso de emulador acima. Ele prova que `invitedByUserId` é gravado pelo `issue()`
  e lido do documento dentro da transação do aceite. Os testes de rota mockam o repositório e devolvem o
  outcome que o teste escolhe, então não provam isso. Entrou num arquivo que já sobe o emulador, sem infra
  nova.
- **`notifications/route.ts`, `notification-actors.ts`:** nada novo. `notificationActors.test.ts` e
  `notificationsRoute.test.ts` já cobrem resolução, deduplicação, perfil arquivado, `displayName` antes do
  e-mail e falha do Auth com mock, e a regra não depende de consulta composta nem de índice.
- **Rotas de aceite, remoção, transferência e saída:** nada novo. Os testes de rota do `/develop` cobrem
  emissão no sucesso, ausência de emissão nas recusas e resposta intacta quando a emissão ou a leitura
  extra falha.
- **`apps/app/shared/lib/notifications.ts`:** nada novo. `notificationCopy.test.ts` cobre interpolação,
  `unknownActor` nos três idiomas, `href` e níveis.

## Verificar no `/test` (os oito itens do `review.md`)

1. **`invitedByUserId` lido do documento real na transação.** Confirmado. O teste de emulador novo passa.
   No navegador, os três aceites (`POST /invitations/accept` 200) geraram "Novo membro na organização" no
   sino da dona `qa-org-notif-owner@example.com`. Ressalva: o envio de convite pela UI respondeu
   `503 EMAIL_NOT_CONFIGURED` no emulador (sem Resend, comportamento anterior a esta feature), então os
   convites do e2e foram gravados pelo helper `seedInvitation` de `apps/e2e`, o mesmo da suíte Playwright,
   com `invitedByUserId` da dona.
2. **Os outros três fluxos.** Confirmado.
   - Transferência: Marcos viu "Propriedade da organização transferida para você" / "QA Owner Olivia passou
     a propriedade da organização para você. Agora você gerencia membros e convites."
   - Saída: depois de Olivia sair (`POST /organization/leave` 204), Marcos, agora dono, viu "Um membro saiu
     da organização" / "QA Owner Olivia saiu da organização." O nome resolveu com Olivia fora da lista.
   - Remoção: Rita viu, em es e escuro, "Acceso a la organización finalizado" / "El propietario de la
     organización te quitó del equipo. Volviste a tu propia organización.", com ícone
     `lucide-triangle-alert text-warning`.
   - Todos os links apontam para `/<locale>/organization`. Clicar em "Um membro saiu da organização" levou a
     `/pt-br/organization` e o contador caiu de 3 para 2 não lidas.
3. **Texto da remoção.** Confirmado. A `/es/organization` de Rita mostrou uma equipe só com ela, papel
   "Dueño".
4. **Nome ausente.** Confirmado. Com o perfil de Olivia arquivado (`deletedAt` preenchido), o sino de Marcos
   mostrou "Un miembro te transfirió la propiedad…" (es) e "Um membro passou a propriedade…" (pt-br). "A
   member" em en está coberto pelo `notificationCopy.test.ts`.
5. **Conta sem `displayName`.** Confirmado. Com o `displayName` apagado no Auth, o corpo trouxe o e-mail
   completo da conta, não texto vazio.
6. **Membros desligados.** Confirmado. Com a variável vazia na API e no app, `user@example.com` (seed com 25
   notificações) abriu o sino com 10 itens dos tipos antigos e `GET /notifications?limit=10` respondeu 200.
7. **E-mail longo sem espaço, em 390 px.** Derrubado. O item não estoura a largura, mas o corpo não quebra
   o e-mail: `scrollWidth` 499 px para `clientWidth` 249 px no mobile e 267 px no desktop. O trecho final
   do endereço fica invisível, sem reticências. Ver "Defeito".
8. **Admin personificando o dono.** Confirmado. `admin@example.com`, no painel do usuário com "QA Member
   Marcos" selecionado, viu os três avisos com nomes resolvidos. "Marcar todas como lidas" e os dois
   "Marcar como lida" estavam com `disabled=true`.

## Critérios de aceite

| # | Critério | Status | Meio |
|---|----------|--------|------|
| 1 | Quem convidou é avisado no aceite | PASS | emulador + rota + e2e |
| 2 | Quem convidou e saiu não recebe | PASS | rota |
| 3 | O removido é avisado | PASS | rota + e2e (es, escuro) |
| 4 | O removido volta para a própria organização | PASS | e2e |
| 5 | O novo dono é avisado da transferência | PASS | rota + e2e (en, escuro; pt-br, claro, mobile) |
| 6 | O dono é avisado da saída | PASS | rota + e2e |
| 7 | `displayName`, e na falta dele o e-mail | PASS | helper + e2e |
| 8 | Ator ausente vira "Um membro" nos três idiomas | PASS | unit + e2e (pt-br, es) |
| 9 | Link para a equipe, marca como lido | PASS | unit + e2e |
| 10 | Textos nos três idiomas | PASS | paridade + e2e (pt-br, en, es) |
| 11 | Tema claro e escuro | PASS | e2e |
| 12 | Mobile em 390 px | PASS | e2e |
| 13 | E-mail longo continua legível | PASS na rodada 2 (FALHOU na 1) | e2e (medição de `scrollWidth`, linhas e reticências) |
| 14 | Admin personificando vê sem marcar | PASS | e2e; bloqueio de escrita pelo guard já coberto pelos testes existentes de `impersonation-read-only` |
| 15 | Membros desligados não quebram o sino | PASS | e2e com servidores reiniciados sem a variável |
| 16 | Documento e exportação sem nome | PASS | rota + typecheck (`NotificationDTO` sem `actorName`) |

## Defeito (rodada 1, corrigido na rodada 2)

**Corpo da notificação corta e-mail longo** (critério 13, severidade baixa).

- Arquivo: `apps/app/shared/components/notifications/NotificationItem.tsx:108`. O `ItemDescription` usa
  `line-clamp-3 text-pretty` sem `[overflow-wrap:anywhere]`; o título, na linha 96, já tem a classe.
- Repro: emulador com `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"`. Uma conta sem `displayName` e com
  e-mail longo sem espaço aceita um convite. A dona abre o sino em 390 px ou 1280 px. O corpo mostra
  "qa-org-notif-" e a linha seguinte cortada na borda direita; o resto do endereço não aparece.
- Correção sugerida, não aplicada: acrescentar `[overflow-wrap:anywhere]` ao `className` do
  `ItemDescription`. Hipótese não medida.
- A feature torna o caso comum: o e-mail é o nome de reserva de qualquer conta sem `displayName`.

## Observações sem reprovação

- Com o ator ausente, `organizationMemberLeft` fica com título e corpo iguais ("Um membro saiu da
  organização" / "Um membro saiu da organização."). Copy repetida, sem perda de informação.
- Com membros desligados, avisos de organização já gravados continuam no sino e o link deles cai em 404.
  Só acontece num fork que liga e depois desliga a feature.
- No `next dev`, o primeiro clique em "Aceitar convite" logo depois de abrir a página não disparou
  requisição (hidratação ainda em curso). O segundo funcionou. Não conferido em build de produção e fora
  do diff.

## Evidências e2e

Elemento que vence a tela do sino: o título do aviso em negrito com o ponto de não lida, seguido do corpo
com o nome do ator.

- Dona, pt-br, escuro, desktop: três itens "Novo membro na organização" com corpos "QA Member Marcos…",
  "QA Removed Rita…" e o e-mail longo. Badge com 4.
- Dona, en, claro, 390 px: popover de 12 a 378 px, `documentElement.scrollWidth` 375, corpos em inglês
  ("accepted your invitation and joined the organization.").
- Rita, es, escuro: aviso de remoção com ícone de alerta, badge 2.
- Marcos, en, escuro, e pt-br, claro, 390 px: avisos de transferência e de saída com o nome de Olivia,
  nenhum parágrafo com overflow.
- Marcos, es, claro, 390 px: os dois avisos com "Un miembro" depois do arquivamento.
- Admin personificando Marcos, pt-br, escuro: avisos visíveis, botões desabilitados.

Os prints de apoio estão em `test/e2e/` (`01-owner-bell-ptbr-desktop.png` a
`07-admin-impersonating-ptbr.png`), que o `.gitignore` descarta.

## Ambiente do e2e

Todas as portas estavam livres no início, então tudo foi subido e derrubado por esta etapa.

- Emulador (`pnpm emulators`: auth, firestore, storage, projeto `demo-next-boilerplate`) com JDK 21 do
  Homebrew no `PATH`, mais `pnpm seed`.
- API em 3002 e app em 3000 com `next dev`, usando o ambiente que `apps/e2e/support/stackEnv.ts` monta
  (emulador, chaves reais esvaziadas, membros ligados), passado por variável de processo. Nenhum `.env`
  local foi criado ou alterado. Para o item 6, os dois foram reiniciados com a variável de membros vazia.
- No fim, os processos foram encerrados pelos PIDs guardados e seus descendentes. 3000, 3001, 3002, 3003,
  8080, 9099, 9199, 4001, 4400, 4500 e 9150 ficaram livres. As sessões do `agent-browser` foram fechadas.
- Os `firestore-debug.log` gerados (raiz e `apps/api`, ambos no `.gitignore`) foram apagados. Os scripts
  auxiliares ficaram fora do repo.

## Dados de QA

Tudo no emulador. Os dados sumiram quando o processo morreu e nada foi criado em projeto Firebase real,
então não há o que limpar nem entrada nova em `docs/PRE-PRODUCTION.md`.

- Contas: `qa-org-notif-owner@example.com` ("QA Owner Olivia", perfil arquivado no fim),
  `qa-org-notif-member@example.com` ("QA Member Marcos"), `qa-org-notif-removed@example.com` ("QA Removed
  Rita") e uma quarta com e-mail longo `qa-org-notif-avery…@example.com`, sem `displayName`. Senha: a do
  seed do emulador, documentada em `docs/SETUP.md`.
- Contas do seed usadas: `admin@example.com`, `user@example.com`.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Nenhum teste contra o emulador lê `invitedByUserId` do outcome do aceite | Fechada aqui, com o caso novo em `organizationInvitation.emulator.test.ts`. |
| Nenhum teste de componente renderiza `NotificationItem` com `actorName` | Continua aberta no código. A renderização com nome foi conferida no navegador nos três idiomas, e foi essa passada que achou o defeito do critério 13. Um teste de componente não mediria a largura, então não foi criado. |

## Estado do gate

O `review` segue `in-progress` no `STATE.md` sem commit da feature (`git log origin/main..HEAD` vazio). É
o esperado no `/cycle`, que não commita, mas o gate de revisão continua aberto.

## Rodada 2: critério 13 depois da correção

O revisor acrescentou `[overflow-wrap:anywhere]` ao `ItemDescription` em
`apps/app/shared/components/notifications/NotificationItem.tsx:108`. Esta rodada remediu só o item 9 do
"Verificar no `/test`" do `review.md` e a suíte da app.

### Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter app test` (com cache) | 178 arquivos, 1641 testes, todos passando |

Nada mais foi remedido: a correção mexe numa classe de um componente da app.

### Medição

Uma conta sem `displayName` e com o e-mail longo de 80 caracteres aceitou um convite da dona, e a dona
abriu o sino em `/pt-br/organization`. Medidas do parágrafo do corpo:

| Viewport | Tema | `scrollWidth` / `clientWidth` | Linhas visíveis | Texto cortado | Popover / página |
|----------|------|-------------------------------|-----------------|---------------|------------------|
| 390 px | claro | 264 / 264 | 3 (63 px de 105 px) | sim, com reticências | 12 a 378 px, `scrollWidth` da página 375 |
| 390 px | escuro | 264 / 264 | 3 (63 px de 105 px) | sim, com reticências | 12 a 378 px, `scrollWidth` da página 375 |
| 1280 px | claro | 282 / 282 | 3 (63 px de 84 px) | sim, com reticências | 671 a 1055 px |
| 1280 px | escuro | 282 / 282 | 3 (63 px de 84 px) | sim, com reticências | 671 a 1055 px |

O estilo computado é `overflow-wrap: anywhere` e `-webkit-line-clamp: 3`. No mobile o e-mail inteiro
aparece em três linhas ("qa-org-notif-" / "averyveryverylongaddresswithoutanysp" /
"acesatall0123456789@example.com…"), e a reticência fica no fim da terceira linha. No desktop a terceira
linha termina em "aceitou …". Antes da correção eram 499 px de `scrollWidth` para 249 px de
`clientWidth`, com o fim do endereço invisível. Veredito: aprovado.

Prints de apoio (descartados pelo `.gitignore`): `test/e2e/r2-390-light.png`, `r2-390-dark.png`,
`r2-1280-light.png`, `r2-1280-dark.png`.

### Ambiente e dados

As portas estavam livres de novo. Subi emulador, `pnpm seed`, API (3002) e app (3000) com o mesmo ambiente
da rodada 1, e no fim encerrei tudo pelos PIDs guardados. 3000, 3001, 3002, 3003, 8080, 9099, 9199, 4001,
4400, 4500 e 9150 ficaram livres. Nenhum `.env` foi alterado e o `firestore-debug.log` gerado foi apagado.

Contas criadas, só no emulador e já descartadas com ele: `qa-org-notif-owner@example.com` e a conta de
e-mail longo `qa-org-notif-avery…@example.com`.
