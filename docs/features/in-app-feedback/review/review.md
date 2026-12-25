# Revisão: enviar feedback de dentro do painel

Escopo: `git diff origin/main...HEAD` até `b8c6a77e` (68 arquivos). A revisão leu o código e rodou os gates
estáticos. Nenhum app subiu e nenhuma suíte Vitest rodou, fora a paridade de i18n.

**Veredito:** nada bloqueante. O corte de MVP da spec está coberto, e nada do que ela deixou de fora entrou.

## Branch

`feat/in-app-feedback`, nomeada pelo board e reutilizada. Passa no regex de `.claude/rules/git-commits.md`.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🔴 | | nenhum | |
| 🟡 | `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/loading.tsx:6` | O esqueleto não tinha a descrição nem o filtro. A tabela descia quando a tela real entrava (`DESIGN.md` §4) | corrigido |
| 🟡 | `FeedbackListClient.tsx:167` | O `Select` do filtro tinha rótulo visível e nenhum `id`, então o `<label>` não se ligava ao campo. O `combobox` ficava sem nome acessível, e o leitor de tela anunciava só o valor (WCAG 4.1.2) | corrigido |
| 🟡 | `docs/SECURITY.md:20` | O texto dizia 69 rotas e 21 sem guard. O repositório tem 80 e 25. Quatro rotas públicas não apareciam na tabela, e a frase sobre feedback cortava a lista de guards ao meio | corrigido |
| 🟡 | `docs/SUBPROCESSORS.md:33`, `:36` | A coleção `feedback` faltava na linha do Firestore, e `feedback-notice.ts` faltava entre as chamadas da Resend | corrigido |
| 🟢 | `apps/app/shared/components/ui/FeedbackDialog.tsx:141` | `pressable` num `<a>` inline não faz nada: `transform` não se aplica a elemento inline | corrigido |
| 🟢 | `adminFeedbackList.test.tsx`, `feedbackDialog.test.tsx`, `profileDropdownFeedback.test.tsx` | `afterEach(cleanup)` repetia o que o `vitest.setup.ts` já faz (checklist §6) | corrigido |
| 🟢 | `README.md` | O recurso não constava na lista de funcionalidades nem na de rotas | corrigido |
| 🟢 | `FeedbackListClient.tsx:68-79` | Se a consulta ao Firebase Auth falhar, a lista diz "Conta indisponível" para todos, igual a uma conta arquivada. O log `sender-lookup-failed` diferencia os dois casos | registrado; é o que o plano pede |
| 🟢 | `FeedbackListClient.tsx:30` | O filtro não vai para a URL | registrado; igual à auditoria |
| 🟢 | `FeedbackListClient.tsx:125` | A linha usa um botão, não o `ActionsMenu`. Há uma ação só, reversível | registrado; desvio aceito |
| 🟢 | `FeedbackDialog.tsx:140` | O link de suporte abre outra aba sem avisar o leitor de tela. "Ajuda e contato" já faz isso no menu | registrado; vale corrigir os dois juntos |

## Segurança

Revisão focada no diff, com a skill `security-audit` em modo de orientação. Nenhum achado com principal afetado e
efeito concreto.

| Fronteira | O que o código garante |
|---|---|
| `POST /feedback` | `requireCommonPanelApi`. O dono é `ctx.subjectProfile.id`, e o Zod descarta `userId`, `status` e `quotaKey` do corpo |
| Lista e `PUT` | `requireAdminApi`. Id malformado ou inexistente responde `404 FEEDBACK_NOT_FOUND` |
| Personificação | Os dois guards recusam escrita com `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` antes do handler. O botão desabilitado só explica a recusa |
| Teto diário | A contagem e a gravação ficam na mesma transação (`createWithinLimit`), que `entity` já usa e que `entityPlanLimit.emulator.test.ts` testa em corrida |
| Limite por endereço | `/feedback` está na lista estrita só para `POST`. Sem `ARCJET_KEY` ele não existe, e o teto por pessoa continua |
| Rules | A negação padrão de `firestore.rules` cobre a coleção nova |
| E-mail | Assunto fixo e destino definido no servidor. O React escapa nome, mensagem e página. Com a Resend ligada, o guard exige e-mail confirmado, então o `replyTo` é um endereço verificado |
| Log | `sender-lookup-failed` leva só o nome do erro. `sendEmail` não registra destinatário nem corpo |
| Exportação e exclusão | As duas filtram por `userId`. `quotaKey` não sai no arquivo, porque o mapper não o lê |

## Raio de impacto

- `contactEmail`: `/contact` não manda o campo `feedback`, então assunto, introdução, rodapé e estilo da mensagem
  seguem os ramos antigos.
- `AccountDataExportDTO` ganhou um campo obrigatório. O único produtor é `buildAccountDataExport`, e o typecheck passa.
- `ErasureStepName`: `STEPS_AFTER_BILLING` e `eraseData` têm o passo na mesma posição.
- `ProfileDropdown`: tirando a indentação, entraram o item, o `ref` do gatilho e o diálogo ao lado do menu. Os
  outros itens não mudaram.
- `apps/api/proxy.ts`: os outros caminhos mantêm o orçamento.

## Correções aplicadas

- `loading.tsx`: `PageSkeleton description` e um esqueleto na altura do filtro.
- `FeedbackListClient.tsx`: `id="feedback-status-filter"` no `Select`, que o componente repassa ao `htmlFor` do rótulo.
- `FeedbackDialog.tsx`: `inline-block` no link de suporte.
- Três testes da app: saiu o `cleanup` repetido. A suíte não rodou depois disso.
- `SECURITY.md`: contagens refeitas com o `find` e o `grep` que o próprio documento traz, mais três linhas na tabela
  (`waitlist`, `email-preferences/unsubscribe` e `cron/reengagement`).
- `SUBPROCESSORS.md` e `README.md`: feedback incluído.

## Verificar no `/test`

1. **Foco e clique depois de fechar.** Abrir o item pelo teclado; o foco deve cair na mensagem e voltar ao botão do
   menu com Cancelar, com Esc e depois do envio. Conferir que `document.body.style.pointerEvents` não fica `none`.
2. **Primeiro clique com rede lenta.** O diálogo vem por `next/dynamic`. Medir se há espera sem retorno visual ou foco
   perdido.
3. **Página gravada.** Abrir de `/entities?x=1#y`, enviar e ler o documento: `page` é `/entities`. Repetir com
   `NEXT_PUBLIC_APP_LAYOUT=single`.
4. **Teto em corrida.** Com 9 envios no dia, disparar dois `POST` em paralelo no emulador: um `201`, um
   `429 FEEDBACK_LIMIT_REACHED` com `Retry-After`, e 10 documentos.
5. **Sem e-mail configurado.** `201`, registro em `/admin/feedback` e nenhuma tentativa de envio no log.
6. **Personificação.** `POST` direto com os headers de personificação: `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` e
   nenhum documento. Na tela, aviso e botão desabilitado.
7. **Permissão.** `GET /feedback` e `PUT /feedback/:id` com usuário comum: `403 ADMIN_FORBIDDEN`. `POST` como admin sem
   personificar: `403 COMMON_PANEL_FORBIDDEN`.
8. **Duplo clique no envio** grava um documento.
9. **Admin.** Filtro, resolver, reabrir, "Ver mais" e "carregar mais" com 21 registros ou mais. Com "Abertas",
   resolver pelo teclado e ver para onde vai o foco quando a linha some.
10. **Prefetch.** Abrir `/admin/feedback` e conferir que o navegador não repete o `GET` inicial.
11. **Titular.** Exportar com um envio gravado (sem `quotaKey` no arquivo) e excluir a conta. O documento some, e o log
    traz o passo `feedback` com `count`.
12. **Recurso desligado.** `isFeedbackEnabled` em `false`, provisoriamente: menus sem o item, 404 na tela e 503 no
    `POST`. Desfazer depois.
13. **Excesso.** Mensagem de 2.000 caracteres sem espaço, e-mail longo e página de 512, a 390 px, nos dois temas e nos
    três idiomas. No diálogo, os botões têm de continuar alcançáveis.
14. **Filtro e esqueleto.** Clicar no rótulo "Situação" foca o campo, e a árvore de acessibilidade mostra o
    `combobox` com esse nome. Comparar a posição da tabela em `loading.tsx` e na tela pronta: a altura do filtro
    (`h-15.5`, 62 px) foi somada pela leitura do `Select`.
15. **Testes da app** que perderam o `cleanup` continuam verdes.

## Lacunas de teste

| Lacuna | Situação |
|---|---|
| `page.tsx` do admin (`notFound` e prefetch) e item condicional do `routes.tsx` | aberta, herdada do handoff |
| Exportação com envios reais (`accountExportRoute.test.ts` só cobre a lista vazia) | aberta, herdada |
| `FeedbackMessage` | fora do alcance do jsdom, que não mede altura; coberta pelo item 9 |
| Permissão nas rotas de feedback: `POST` personificando ou como admin, `GET` e `PUT` como usuário comum. Os guards têm teste próprio | aberta, nova |
| `feedbackRepository.findAllByUserId` (`truncated`) e `purgeAllByUserId` | aberta, nova |
| `PUT` com registro apagado entre a leitura e a gravação (404), e com `status` inválido (400) | aberta, nova |
| Troca do filtro e estado de erro em `FeedbackListClient`, previstos no plano e ausentes em `adminFeedbackList.test.tsx` | aberta, nova |
| Conteúdo do aviso (`sendFeedbackNotice`) para conta sem nome ou sem e-mail | aberta, nova |

## Decisões tomadas

| Decisão | Regra | Produto |
|---|---|---|
| Refazer as contagens e a tabela de rotas do `SECURITY.md`, que o handoff deixou para cá | `policy` (§4: afirmação barata de medir se corrige ao passar por ela) | não |
| Incluir o recurso no `README.md` | `repo_pattern` | não |
| Manter o botão direto na linha, sem `ActionsMenu` | `least_impact` | não |
| Manter "Conta indisponível" também quando a consulta ao Auth falha | `least_impact` | sim |

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1550 arquivos, sem erro, depois das correções |
| `pnpm turbo run typecheck` | 15 de 15 tarefas, depois das correções |
| `pnpm --filter @repo/internationalization test` | 74 de 74; nenhuma correção tocou o pacote |
| `sloplint` estático | 2 `FAIL` (26a) em `FeedbackMessage` e `FeedbackListClient`. São falsos positivos: os controles são `Button` e `Select`, que já trazem o anel de foco |

## Pendências de infraestrutura

- Publicar o índice `feedback(status, createdAt desc)` no projeto de referência e em cada fork (`PRE-PRODUCTION.md`
  §1.13). Sem ele, só "Abertas" e "Resolvidas" falham, com `503 PAGINATION_INDEX_MISSING`.
- Definir o prazo de guarda do feedback no fork e registrar na `ROPA.md`, registro 15.

Varredura por segredo e e-mail real nos artefatos da feature e na spec: nada encontrado.

## Plano de commits

1. `fix(app): label the feedback filter and match its loading skeleton`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/FeedbackListClient.tsx`
   - `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/feedback/(pages)/(home)/loading.tsx`
   - `apps/app/shared/components/ui/FeedbackDialog.tsx`
2. `test(app): drop the duplicated cleanup from the feedback tests`
   - `apps/app/__tests__/adminFeedbackList.test.tsx`
   - `apps/app/__tests__/feedbackDialog.test.tsx`
   - `apps/app/__tests__/profileDropdownFeedback.test.tsx`
3. `docs: recount the api routes and list feedback`
   - `docs/SECURITY.md`
   - `docs/SUBPROCESSORS.md`
   - `README.md`
4. `docs(features): review in-app-feedback`
   - `docs/features/in-app-feedback/review/review.md`
   - `docs/features/in-app-feedback/STATE.md`

## Commits realizados

- `fba4b3f4` fix(app): label the feedback filter and match its loading skeleton
- `85332780` test(app): drop the duplicated cleanup from the feedback tests
- `80a9344a` docs: recount the api routes and list feedback
- `docs(features): review in-app-feedback`, com este arquivo e o `STATE.md`

Os quatro vão para `origin/feat/in-app-feedback` no mesmo push.
