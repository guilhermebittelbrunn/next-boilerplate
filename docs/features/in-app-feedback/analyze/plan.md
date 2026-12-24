# Plano: enviar feedback de dentro do painel

- **Spec:** [`specs/features/in-app-feedback.md`](../../../../specs/features/in-app-feedback.md), corte de MVP inteiro.
- **Aprovação:** o usuário aprovou a spec no board em 2026-12-23. Problema, evidência e corte não estão em discussão aqui.
- **Rodada:** autônoma, dentro de um ciclo do board. Ninguém foi consultado; as escolhas estão em
  "Decisões tomadas sem você".
- **Branch:** `feat/in-app-feedback`, base `17081a3d`.
- **O que foi executado nesta etapa:** só leitura de código e documentação. Nenhum teste, lint ou typecheck rodou.

## Resumo

Uma coleção nova, `feedback`, guarda um documento por envio: pessoa, tipo, mensagem, página, idioma e situação. O recurso
é da pessoa (`userId`), como `notification`, e não da organização.

A API ganha três operações. `POST /feedback` passa pelo guard do painel comum, grava com teto de 10 envios por pessoa por
dia e, se houver e-mail configurado, avisa a caixa de suporte depois de responder. `GET /feedback` e `PUT /feedback/[id]`
são do admin: lista paginada com filtro por situação, e troca de situação.

Na app, "Enviar feedback" entra no menu do perfil, que já é o mesmo na barra lateral e na navegação superior. O admin ganha
a tela `/admin/feedback`, no molde da auditoria. O feedback entra na exportação e sai num passo próprio da exclusão de conta.

Não há variável de ambiente, dependência nem componente de design system novo. Há um índice composto a publicar.

## Fontes lidas

| Fonte | O que dela entra no plano |
|---|---|
| `specs/features/in-app-feedback.md` | corte, fora do corte, riscos, nasce ligado |
| `.claude/cycle-policy.md`, `.claude/rules/board-mode.md` §2.1 | escada de decisão, modo degradado, registro das decisões |
| Slice `entity`, rota e repositório de `notification` | posse por pessoa, `createWithinLimit`, exportação e expurgo |
| `audit-events` (API, SDK, tela) | lista paginada do admin com filtro, 400 de cursor e 503 de índice |
| `contact` e `waitlist` | aviso por e-mail, envio com `after()`, 503 quando o recurso está desligado |
| `docs/DESIGN.md`, `docs/review-checklist.md`, `docs/feature-analysis-guide.md` | contrato visual, invariantes, roteiro deste arquivo |
| `docs/ROPA.md`, `docs/PRE-PRODUCTION.md`, `docs/SECURITY.md`, `docs/FORKING.md`, `docs/SUBPROCESSORS.md` | o que muda na documentação |

**Referências não lidas:** o plugin de feedback do Makerkit, citado na spec como evidência. Não muda o plano.

---

# Etapa 1: análise

## 1. Contexto

### 1.1 Objetivos

1. A pessoa manda uma sugestão ou relata um problema sem sair da tela em que está.
2. O admin lê os envios, sabe de que tela veio cada um e separa o que já resolveu.
3. O envio funciona num fork sem nenhuma variável de e-mail.
4. O dado respeita os direitos do titular: exportação e exclusão.

### 1.2 Fora de escopo

Captura de tela, NPS, votação ou roadmap público, conversa dentro do painel, busca por texto no servidor, exclusão de um
envio pelo admin e prazo automático de retenção. Nada disso está no corte da spec.

### 1.3 Quem é impactado

| Pergunta | Resposta |
|---|---|
| Apps e pacotes | `apps/api`, `apps/app`, `packages/sdk`, `packages/shared`, `packages/email`, `packages/internationalization` |
| Área comum | item no menu do perfil e diálogo, nos layouts `split` e `single` |
| Área admin | tela `/admin/feedback` e item no menu lateral |
| `subscription` × `simple` | igual nos dois; o recurso não depende de plano nem de assinatura |
| Organização | não participa. Um membro envia em nome próprio |
| Admin no próprio painel | não vê o item; não há a quem enviar, e a API recusa com `COMMON_PANEL_FORBIDDEN` |
| Admin personificando | vê o item, abre o diálogo em modo leitura e não envia |

### 1.4 O que existe e o que falta

| Peça | Origem hoje | Falta |
|---|---|---|
| Item no menu | `apps/app/shared/components/ui/ProfileDropdown.tsx:127-134` ("Ajuda e contato"), usado por `Navbar.tsx:34` e `TopNavbar.tsx:311` | item "Enviar feedback" |
| Diálogo com formulário | `account/(components)/AccountEmailChangeDialog.tsx` | `FeedbackDialog` |
| Nome e e-mail de quem envia | `ctx.user` (`UserRecord`) no guard, `common-panel.ts:17-22` | nada |
| Nome e e-mail na lista do admin | `authUsersByUid` em `organization-member-profiles.ts`, usado por `notification-actors.ts` | uma função para a lista de feedback |
| Limite por pessoa | `createWithinLimit`, `base.repository.ts:213-231` | chave diária para contar |
| Aviso por e-mail | `packages/email/templates/contact.tsx` | assunto e linhas próprias de feedback |
| Tela paginada com filtro | `admin/(pages)/audit/` | cópia adaptada |

## 2. Dados (Firestore)

### 2.1 Coleção `feedback`

| Campo | Tipo | Observação |
|---|---|---|
| `userId` | string | id do perfil Firestore, `ctx.subjectProfile.id`. Nunca vem do corpo |
| `type` | `"suggestion" \| "problem" \| "other"` | |
| `message` | string, 1 a 2000 | aparada |
| `page` | string, até 512 | caminho sem idioma, sem query e sem hash |
| `locale` | `"pt-br" \| "en" \| "es"` | idioma da tela no envio |
| `status` | `"open" \| "resolved"` | nasce `open` |
| `quotaKey` | string `<userId>_<AAAA-MM-DD>` | dia em UTC. Só persistência: não entra no DTO, na lista nem na exportação |
| `createdAt`, `updatedAt`, `deletedAt` | carimbos do `BaseRepository` | `deletedAt` fica sempre `null` |

`quotaKey` segue o precedente de `expiresAt` em `auditEvent`, campo que existe só na gravação
(`audit-event.repository.ts`, `withExpiry`). `toCreatedDTO` passa pelo mapper, então ele não vaza na resposta.

Nome e e-mail não são gravados. A lista do admin os resolve no Firebase Auth na leitura, e por isso ficam atuais.

### 2.2 Consultas e índices

| Consulta | Uso | Índice |
|---|---|---|
| `orderBy createdAt desc, __name__ desc` | lista sem filtro | automático de campo único |
| `status == X` + `orderBy createdAt desc, __name__ desc` | lista filtrada | **composto `feedback(status ASC, createdAt DESC)`** |
| `quotaKey == X`, `count()` em transação | limite diário | automático |
| `userId == X`, com limite | exportação e expurgo | automático |

A conta da spec ("um índice composto") está certa, com uma condição: a lista **não** pode filtrar `deletedAt`. Nada nesse
recurso usa soft delete, e filtrar uma coluna sempre nula alargaria o índice. É a mesma escolha de `auditEvent`.

**Sem o índice publicado:** "Todas" continua funcionando. "Abertas" e "Resolvidas" respondem
`503 PAGINATION_INDEX_MISSING`, e a tela mostra o erro com os filtros ainda visíveis. Por isso o filtro inicial é "Todas".
O emulador serve a consulta sem índice, então o teste estático de `firestoreIndexes.test.ts` é a única trava local.

### 2.3 Volume e dados existentes

A coleção nasce vazia e não há backfill. `paginate()` lê `limit + 1` documentos por página, e o teto de 10 por pessoa por
dia segura o crescimento. A resolução de nomes custa uma leitura de perfil por remetente distinto da página, no máximo 20 na
página padrão, e uma chamada ao Firebase Auth.

`firestore.rules` nega tudo por padrão e já cobre a coleção nova. Não muda.

## 3. Contrato `@repo/sdk`

Arquivo novo `packages/sdk/src/types/feedback/feedback.ts`, exportado no barrel `packages/sdk/src/types/index.ts`, e ação
nova `packages/sdk/src/actions/feedback/action.ts`, registrada em `packages/sdk/src/client/index.ts` como `feedback`.

| Ação | Rota | Contexto |
|---|---|---|
| `create(data)` | `POST /feedback` | comum |
| `list(query?)` | `GET /feedback` | admin |
| `updateStatus({ id, status })` | `PUT /feedback/:id` | admin |

`AccountDataExportDTO` (`types/account/account.ts:153-175`) ganha `feedback: { items, truncated }`. O acréscimo não quebra
quem já lê o arquivo. `format.version` continua `1`, como quando `notifications` e `purchases` entraram.

## 4. API

### 4.1 Rotas e guards

| Rota | Guard | Resposta |
|---|---|---|
| `POST /feedback` | `requireCommonPanelApi` | `201 { data: { id } }` |
| `GET /feedback?status=&limit=&cursor=` | `requireAdminApi` | `200 { data: { items, nextCursor } }` |
| `PUT /feedback/[id]` | `requireAdminApi` | `200 { data: { id } }` |

`requirePlanApi` não entra: ouvir quem ainda não assina é parte do motivo do recurso.

### 4.2 Validação

- `type`: um dos três valores. `locale`: um dos `locales`. Os dois obrigatórios.
- `message`: `trim`, mínimo 1, máximo 2000. Só espaços é `400 VALIDATION_FAILED`.
- `page`: o servidor corta em `?` ou `#`, depois exige `^\/[^\s?#\\]*$` e no máximo 512 caracteres. Cortar, em vez de recusar,
  garante que o parâmetro nunca é gravado e não perde a mensagem de quem usou outro cliente.
- `status` no filtro e no corpo do `PUT`: `open` ou `resolved`.
- `userId`, `status` e `quotaKey` no corpo do `POST` são descartados pelo Zod.

### 4.3 Limite de envio

São duas barreiras:

1. **Por pessoa, no Firestore:** 10 envios por dia UTC, contados e gravados na mesma transação. Vale sem `ARCJET_KEY` e
   para quem troca de rede. O décimo primeiro responde `429 FEEDBACK_LIMIT_REACHED` com `Retry-After` até a virada do dia.
2. **Por endereço, no Arcjet:** `/feedback` entra em `STRICT_RATE_LIMITED_PATHS` (`apps/api/proxy.ts:88-119`), só para
   `POST` (`STRICT_RATE_LIMITED_METHODS`, `:122-127`), porque cada envio aceito manda um e-mail. A lista do admin segue no
   orçamento padrão. Sem `ARCJET_KEY`, essa barreira não existe, como nas outras rotas.

A janela é fixa, então a virada do dia permite 20 envios em sequência. É aceitável para um formulário de texto.

### 4.4 Aviso por e-mail

O registro é gravado primeiro. O aviso sai com `after()`, como em `waitlist/route.ts`, e só quando `supportInbox()` e
`isEmailEnabled()` são verdadeiros. `sendEmail` não lança e já registra a falha sem dado pessoal, então a resposta é `201`
nos dois casos.

- **Destino:** a caixa de `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, fixa no servidor.
- **Responder para:** `ctx.user.email`, do Firebase Auth. Sem e-mail na conta, o cabeçalho não vai.
- **Idioma:** o da tela de quem enviou, como no contato.
- **Injeção:** o assunto é texto fixo do dicionário. Mensagem, nome e página vão no corpo, e o React escapa o HTML.

### 4.5 Erros

| `error.code` | HTTP | Quando | Novo |
|---|---|---|---|
| `FEEDBACK_UNAVAILABLE` | 503 | o fork desligou o recurso | sim |
| `FEEDBACK_LIMIT_REACHED` | 429 | 11º envio no dia | sim |
| `FEEDBACK_NOT_FOUND` | 404 | id inexistente ou inválido no `PUT` | sim |
| `VALIDATION_FAILED` | 400 | corpo ou filtro inválido | não |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | `POST` personificando | não |
| `COMMON_PANEL_FORBIDDEN` | 403 | admin sem personificar no `POST` | não |
| `PAGINATION_CURSOR_INVALID` | 400 | cursor inválido ou de documento apagado | não |
| `PAGINATION_INDEX_MISSING` | 503 | filtro sem o índice publicado | não |
| `AUTH_RATE_LIMITED` | 429 | orçamento do Arcjet | não |

## 5. Front-end

### 5.1 Item do menu e diálogo

O item fica logo depois de "Ajuda e contato". Aparece quando
`isFeedbackEnabled() && (profileKind === "common" || isImpersonating)`, com os dois valores vindos de
`useAuthRequestPanel()`, que o componente já usa (`ProfileDropdown.tsx:45`).

O diálogo tem, nesta ordem: título, descrição, tipo (`HookFormRadioGroup`, "Sugestão" marcada), mensagem
(`HookFormTextarea`), aviso do que vai junto com o caminho exato da página, frase que aponta para "Ajuda e contato" e os dois
botões. Personificando, `ImpersonationReadOnlyNotice` aparece no topo e o envio fica desabilitado.

Regras de comportamento:

- Fechar (Cancelar ou Esc) guarda o rascunho enquanto a pessoa estiver no painel. Só o envio aceito limpa.
- Erro mantém o diálogo aberto e a mensagem digitada. O texto do erro vem do `apiErrors`.
- Ao fechar, o foco volta ao botão do menu do perfil. O menu já saiu da tela, então o Radix não tem para onde devolver.
- O arquivo do diálogo é carregado com `next/dynamic` só no primeiro clique, como os gráficos de `CommonHomeClient.tsx:21`.
  O menu está em todas as telas e não deve levar RHF e Zod junto.

### 5.2 Página enviada

`usePathname()` já vem sem query e sem hash. Uma função em `apps/app/shared/lib/feedbackPage.ts` remove o prefixo de idioma,
que tem campo próprio, e corta em 512. A home vira `/` no `split` e `/dashboard` no `single`.

Ids no caminho ficam (`/entities/edit/abc123`), porque ajudam a reproduzir o problema e a pessoa vê o texto antes de
enviar. As rotas autenticadas do core não têm token nem dado pessoal no caminho. O fork que tiver precisa mascarar nessa
função, e o `FORKING.md` avisa.

O admin vê o caminho como texto em fonte mono, sem link. Ele abriria a tela dele, não a da pessoa.

### 5.3 Tela do admin

`/admin/feedback`, no molde de `admin/(pages)/audit/`: `Header`, `PageHeader`, filtro, `Table` com "carregar mais" e prefetch
no servidor. O filtro é um `Select` só, aplicado na troca; não precisa do formulário com "Aplicar" da auditoria.

| Coluna | Conteúdo |
|---|---|
| Quando | `createdAt` com `useFormatDisplayDateTime` |
| Pessoa | nome e e-mail; "Conta indisponível" quando o perfil foi arquivado |
| Tipo | `Badge` `secondary` com texto |
| Mensagem | quebras preservadas, 3 linhas e "Ver mais" quando passa disso |
| Página | mono, `translate="no"`, quebra em qualquer ponto |
| Situação | `Badge` `warning` "Aberto" ou `success` "Resolvido" |
| Ação | botão "Marcar como resolvido" ou "Reabrir" |

A ação não pede confirmação, porque desfazer é um clique. Depois do sucesso, `invalidateQueries(queryKeys.feedback.all)`:
com o filtro "Abertas", a linha some, que é o esperado. Durante a chamada, só o botão daquela linha fica carregando.

A busca em memória do `Table` cobre só as páginas carregadas, como na auditoria.

### 5.4 Direção de design

Superfície de operação, com os mostradores que `docs/DESIGN.md` §2 fixa para o painel (variação 3, movimento 3, densidade
6). Eles vencem os padrões da `design-taste-frontend-v1`.

| Skill | O que ficou decidido |
|---|---|
| `design-taste-frontend-v1` | mostradores do painel; nenhum cartão dentro do diálogo; um acento só |
| `ui-ux-pro-max`, `frontend-design` | não acionadas: a tela e o diálogo são cópia de moldes que já seguem o contrato |
| `brainstorming` | não acionada: exige aprovação de pessoa, e a spec aprovada já traz o desenho do corte |
| `find-animation-opportunities` | não acionada; `docs/DESIGN.md` §4 basta. Valem a entrada padrão do diálogo e o press do botão. "Ver mais" e a troca de situação não animam |
| `ask-sonner` | não acionada: o toast usa `useAlert()`, padrão do repo |
| `pick-ui-library` | N/A, nada novo a instalar |
| ThinkUI e Uizze | passo pulado, sem chave nesta rodada |

- **Elemento que vence:** no diálogo, o campo de mensagem. Na tela do admin, a coluna da mensagem.
- **Novos, para a `hallmark` no `/develop`:** `FeedbackDialog` (escopo de componente) e `FeedbackListClient` (escopo de tela).
- **Para `/impeccable audit` no `/test`:** `/admin/feedback` e o diálogo aberto sobre a home comum.

### 5.5 Estados

| Superfície | Carregando | Vazio | Erro | Excesso |
|---|---|---|---|---|
| Diálogo | botão com `loading` | N/A | toast, rascunho mantido | 2000 caracteres sem espaço, rolagem interna |
| Lista | `PageSkeleton` + `TableSkeleton` | "Nenhum feedback por aqui." | `LoadErrorState` abaixo do filtro | mensagem longa, e-mail longo, página de 512 |

## 6. Autorização e segurança

- O dono é sempre `ctx.subjectProfile.id`.
- `POST` sob personificação para em `impersonation-read-only.ts:19-31`, antes do handler. O diálogo só explica a recusa.
- `GET` e `PUT` exigem perfil admin. Usuário comum recebe a recusa do `requireAdminApi`.
- Texto da pessoa é renderizado como texto em toda parte. Não há `dangerouslySetInnerHTML` nem link montado com `page`.
- Nenhum log leva mensagem, nome, e-mail ou página.
- A trilha de auditoria **não** registra envio nem mudança de situação. Todas as ações dela tratam de conta, acesso,
  assinatura ou equipe, e o evento apareceria na atividade da conta da pessoa.
- `resolvedBy` não é gravado, então a exclusão de um admin não deixa resíduo nesta coleção.

### 6.1 Exportação e exclusão

- **Exportação:** `account-export.ts:151-208` ganha o bloco, sempre presente, até `EXPORT_MAX_RECORDS`.
- **Exclusão pelo titular:** passo `feedback` depois de `notifications`, em `ErasureStepName`
  (`account-erasure.ts:30-41`), `STEPS_AFTER_BILLING` (`:210-221`) e `eraseData` (`:223-261`).
- **Exclusão pelo admin** (`DELETE /users/[id]`) é arquivamento e não apaga dado hoje. Os envios ficam.
- **E-mail já enviado:** a cópia na caixa de suporte não é alcançada pela exclusão. O registro novo da ROPA diz isso.

## 7. Como o fork esconde o recurso

`packages/shared/utils/helpers/feedback.ts` exporta `isFeedbackEnabled = (): boolean => true`, ao lado dos limites. O fork
troca para `false` numa linha. App e API leem a mesma função, então não existe estado em que uma está ligada e a outra não.

| Desligado | Comportamento |
|---|---|
| Menu do perfil e menu do admin | sem o item |
| `/admin/feedback` | `notFound()` |
| `POST /feedback` | `503 FEEDBACK_UNAVAILABLE`, antes de ler o corpo |
| `GET` e `PUT` | continuam, para não prender dado já gravado |
| Exportação e exclusão | continuam: são direitos do titular |

## 8. Testes

Todos no nível unitário ou de rota com mocks. **Nenhum precisa de emulador**: a transação do limite é a de
`createWithinLimit`, que `entity` já usa, e o emulador não cobra índice composto.

| Arquivo | Nível | O que prova |
|---|---|---|
| `apps/api/__tests__/feedbackSchema.test.ts` | função pura | limites da mensagem, só espaços, corte de `?` e `#`, página sem `/`, 512 e 513, `userId` do corpo descartado, filtro inválido |
| `apps/api/__tests__/feedbackQuota.test.ts` | função pura | chave do dia em UTC e segundos até a virada, inclusive às 23:59:59 |
| `apps/api/__tests__/feedbackMapper.test.ts` | função pura | `Timestamp` para ISO e `quotaKey` fora do DTO |
| `apps/api/__tests__/feedbackRepository.test.ts` | Firestore falso | lista com e sem `status`, sem filtro de `deletedAt`, conta por `quotaKey`, `null` no teto |
| `apps/api/__tests__/feedbackRoutes.test.ts` | rota | 201, 503 desligado, 429 com `Retry-After`, e-mail só com caixa e Resend, falha do e-mail não muda o 201, `replyTo` do servidor, lista, 400 de cursor, 503 de índice, `PUT` 404 e reabertura |
| `apps/api/__tests__/feedbackSenders.test.ts` | lib | perfil arquivado vira `null`; falha do Auth não derruba a lista |
| `apps/api/__tests__/proxyFeedbackBudget.test.ts` | proxy | `POST` no estrito, `GET` e `PUT` fora dele |
| `apps/api/__tests__/firestoreIndexes.test.ts` | estático | o índice novo declarado |
| `apps/api/__tests__/accountErasure.test.ts:359-377`, `:404-416` | ajuste | duas listas exatas de passos ganham `feedback` |
| `apps/api/__tests__/accountExportRoute.test.ts:644-661` | ajuste | a lista exata de seções ganha `feedback` |
| `packages/sdk/__tests__/feedbackAction.test.ts` | SDK | URL, método, id codificado, parâmetros omitidos |
| `packages/email/__tests__/templates.test.tsx` | template | assunto de feedback, tipo e página no corpo, HTML escapado, contato sem mudança |
| `apps/app/__tests__/feedbackPage.test.ts` | função pura | tira o idioma, home nos dois layouts, corta em 512, `/entities` não perde o `/en` inicial |
| `apps/app/__tests__/feedbackDialog.test.tsx` | componente | envia o payload certo, mostra a página, mantém rascunho no erro e ao fechar, limpa no sucesso, bloqueia sob personificação |
| `apps/app/__tests__/profileDropdownFeedback.test.tsx` | componente | item para comum e personificando; some para admin e com o recurso desligado; foco volta ao gatilho |
| `apps/app/__tests__/adminFeedbackList.test.tsx` | componente | filtro muda a consulta, resolver e reabrir chamam a ação certa, erro mantém o filtro |

`profileDropdownHelpLink.test.tsx:82-100` compara a ordem exata dos itens, mas o mock dele não define `profileKind`. O item
fica oculto ali e o teste segue verde. `panelTitles.test.ts` e a paridade de i18n cobrem a tela e as chaves novas sozinhos.

## 9. O que o `/test` vai percorrer

Marcado com "Verificar no `/test`" o que a leitura de código não fecha.

1. Usuário comum: menu, diálogo, envio, toast. Repetir com `NEXT_PUBLIC_APP_LAYOUT=single`.
2. **Verificar no `/test`:** foco. Abrir pelo teclado, conferir onde ele entra e se volta ao botão do menu ao cancelar, ao
   usar Esc e depois de enviar. Menu que fecha enquanto diálogo abre é a parte mais frágil.
3. **Verificar no `/test`:** abrir de `/entities?x=1#y` e conferir no documento que `page` é `/entities`.
4. **Verificar no `/test`:** 10 envios seguidos no emulador e o 11º recusado, com `Retry-After`.
5. Sem variável de e-mail: `201` e o registro no admin.
6. Admin: lista, filtro, resolver, reabrir, "carregar mais" com mais de 20 registros.
7. Personificando: aviso, botão desabilitado e `403` na chamada direta.
8. Exportar com um envio gravado; excluir a conta e conferir que o documento sumiu.
9. **Verificar no `/test`:** `isFeedbackEnabled` em `false`, provisoriamente, nas duas apps. Desfazer depois.
10. **Verificar no `/test`:** mensagem de 2000 caracteres sem espaço e página de 512, a 390 px.

Temas claro e escuro, 390 px e 1440 px, nos três idiomas. O índice publicado, o e-mail real pela Resend e o limite do Arcjet
dependem de infraestrutura e não são verificáveis no emulador.

# Critérios de Aceite (Checklist)

- [ ] **Envio pelo usuário comum**
  Com mensagem válida, "Enviar feedback" responde `201`, fecha o diálogo e mostra o toast de sucesso. O documento tem
  `userId` do perfil, tipo, mensagem aparada, página, idioma e `status: "open"`. Clicar duas vezes no botão grava um só.

- [ ] **Aviso do que vai junto**
  O diálogo diz que nome, e-mail, idioma e página acompanham a mensagem e mostra o caminho exato. O caminho exibido é igual
  ao gravado, inclusive quando a pessoa navega e abre o diálogo de novo.

- [ ] **Página sem parâmetros**
  Aberto de uma URL com query e hash, o envio grava só o caminho, sem o prefixo de idioma. Uma chamada direta à API com
  `page: "/entities?token=x#y"` também grava `/entities`; `page` sem barra inicial responde `400 VALIDATION_FAILED`.

- [ ] **Validação da mensagem**
  Vazia ou só com espaços mostra o erro no campo e não chama a API. Com 2000 caracteres passa; com 2001 o campo acusa, e a
  chamada direta responde `400 VALIDATION_FAILED`.

- [ ] **Rascunho preservado**
  Cancelar ou usar Esc e reabrir mantém tipo e mensagem. Erro da API também mantém o diálogo aberto com o texto. Depois de um
  envio aceito, o diálogo reabre vazio.

- [ ] **Sem e-mail configurado**
  Sem `RESEND_TOKEN`, `RESEND_FROM` ou `NEXT_PUBLIC_APP_SUPPORT_EMAIL`, o envio responde `201` e aparece no admin. Nenhum erro
  é mostrado à pessoa, e nenhum e-mail é tentado.

- [ ] **Com e-mail configurado**
  A caixa de suporte recebe um aviso com assunto próprio de feedback, tipo, página e mensagem, e o "responder para" é o
  e-mail da conta. Se o provedor recusar, a resposta continua `201`. O e-mail do formulário de contato mantém o assunto atual.

- [ ] **Limite por pessoa**
  O 11º envio no mesmo dia UTC responde `429 FEEDBACK_LIMIT_REACHED` com `Retry-After`, sem gravar nem mandar e-mail. O limite
  vale sem `ARCJET_KEY` e não afeta outra pessoa.

- [ ] **Personificação**
  O admin que personifica vê o item e abre o diálogo com o aviso de somente leitura e o botão desabilitado. A chamada direta
  responde `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY` e nada é gravado.

- [ ] **Quem vê o item**
  O usuário comum vê "Enviar feedback" nos dois layouts, com ou sem assinatura, em `subscription` e em `simple`. O admin no
  próprio painel não vê, e o `POST` dele responde `403 COMMON_PANEL_FORBIDDEN`. Sem sessão, a resposta é `401`.

- [ ] **Lista do admin**
  Mostra os mais recentes primeiro, 20 por vez, com pessoa, tipo, mensagem, página e situação. Usuário comum não acessa a
  tela nem `GET /feedback`. Sem registro, aparece o estado vazio.

- [ ] **Filtro por situação**
  "Abertas" e "Resolvidas" buscam no servidor e a paginação continua dentro do filtro. `status=xyz` na API responde
  `400 VALIDATION_FAILED`. Com `503 PAGINATION_INDEX_MISSING`, a tela mostra o erro e deixa voltar para "Todas".

- [ ] **Resolver e reabrir**
  "Marcar como resolvido" muda a situação e o botão vira "Reabrir", que desfaz. Com o filtro "Abertas", a linha resolvida sai
  da lista. Id inexistente responde `404 FEEDBACK_NOT_FOUND`.

- [ ] **Remetente arquivado**
  Se o admin arquivou a conta, o envio continua na lista com "Conta indisponível". Falha ao consultar o Firebase Auth também
  não derruba a lista; só faltam nome e e-mail.

- [ ] **Exportação**
  O arquivo de `/account/export` traz `feedback.items` com os envios da pessoa, sem `quotaKey` e sem envios de terceiros. Quem
  nunca enviou recebe a lista vazia e `truncated: false`.

- [ ] **Exclusão da conta**
  Depois de `POST /account/deletion`, nenhum documento da pessoa resta em `feedback`. O log mostra o passo `feedback` com a
  contagem, sem conteúdo.

- [ ] **Recurso desligado pelo fork**
  Com `isFeedbackEnabled()` em `false`, os dois itens de menu somem, `/admin/feedback` dá 404 e o `POST` responde
  `503 FEEDBACK_UNAVAILABLE`. Exportação e exclusão continuam tratando os envios antigos.

- [ ] **Idiomas, tema e tela pequena**
  Diálogo, lista, toasts e erros aparecem traduzidos em pt-br, en e es. A 390 px o diálogo cabe na tela com os botões
  alcançáveis, e mensagem longa não estoura a tabela em tema claro ou escuro.

- [ ] **Teclado e foco**
  O diálogo abre com o foco dentro dele, percorre tipo, mensagem e botões na ordem visual e fecha com Esc. Ao fechar, o foco
  volta ao botão do menu do perfil.

---

# Etapa 2: blueprint técnico

## 10. Ordem de execução

Contrato e constantes primeiro, depois API, i18n junto de quem usa a chave, app e documentação.

### 10.1 `packages/shared`

Criar `utils/helpers/feedback.ts`:

```ts
export const FEEDBACK_MESSAGE_MAX_LENGTH = 2000;
export const FEEDBACK_PAGE_MAX_LENGTH = 512;

/** Return `false` to hide the feature from the panel and refuse new messages. */
export const isFeedbackEnabled = (): boolean => true;
```

Em `utils/helpers/log.ts:5-16`, acrescentar `"feedback"` a `LogScope`.

### 10.2 `packages/sdk`

```ts
// src/types/feedback/feedback.ts
export enum FeedbackType {
    SUGGESTION = "suggestion",
    PROBLEM = "problem",
    OTHER = "other",
}

export enum FeedbackStatus {
    OPEN = "open",
    RESOLVED = "resolved",
}

export type FeedbackDTO = {
    id: string;
    userId: string;
    type: FeedbackType;
    message: string;
    page: string;
    locale: string;
    status: FeedbackStatus;
    createdAt: string;
    updatedAt: string;
};

/** Name and address are resolved on read and never stored with the message. */
export type FeedbackListItemDTO = FeedbackDTO & {
    senderName: string | null;
    senderEmail: string | null;
};

export type CreateFeedbackRequest = Pick<
    FeedbackDTO,
    "type" | "message" | "page" | "locale"
>;
export type UpdateFeedbackStatusRequest = Pick<FeedbackDTO, "id" | "status">;
export type FeedbackListQuery = { status?: FeedbackStatus };
```

A ação segue `actions/audit/action.ts`, com `encodeURIComponent(id)` no `PUT`, como em `actions/notification/action.ts`.

### 10.3 `apps/api`

| Arquivo | Mudança |
|---|---|
| `(shared)/lib/feedback-quota.ts` | novo: `FEEDBACK_DAILY_LIMIT = 10`, `feedbackQuotaKey(userId, now)`, `secondsUntilNextUtcDay(now)` |
| `(shared)/mappers/feedback.mapper.ts` | novo, molde `notification.mapper.ts` |
| `(shared)/repositories/feedback.repository.ts` | novo |
| `(shared)/validation/feedback.schema.ts` | novo: `parseCreateFeedback`, `parseUpdateFeedbackStatus`, `parseFeedbackListQuery` |
| `(shared)/lib/feedback-senders.ts` | novo: `withSenders(items)`, molde `notification-actors.ts` |
| `(shared)/lib/feedback-notice.ts` | novo: `sendFeedbackNotice(...)` |
| `app/(routes)/feedback/route.ts`, `feedback/[id]/route.ts` | novos |
| `proxy.ts:88-127` e comentário `:39-87` | `/feedback` no estrito, só `POST` |
| `(shared)/lib/account-export.ts:145-208` | bloco `feedback` |
| `(shared)/lib/account-erasure.ts:30-41`, `:210-221`, `:241-243` | passo `feedback` |
| `firestore.indexes.json` (raiz) | índice composto |

```ts
// (shared)/repositories/feedback.repository.ts
class FeedbackRepository extends BaseRepository<FeedbackDTO> {
    constructor() {
        super(db, "feedback", feedbackMapper);
    }

    createForToday(
        data: CreateRequest<FeedbackDTO>,
        now: Date
    ): Promise<FeedbackDTO | null> {
        const quotaKey = feedbackQuotaKey(data.userId, now);
        const scope = this.db
            .collection(this.table)
            .where("quotaKey", "==", quotaKey);
        // `quotaKey` only exists in the document: the mapper keeps it out of the DTO.
        return this.createWithinLimit(scope, FEEDBACK_DAILY_LIMIT, {
            ...data,
            quotaKey,
        } as CreateRequest<FeedbackDTO>);
    }

    listPage(filters: FeedbackListQuery, page: PageRequest) {
        const collection = this.db.collection(this.table);
        return this.paginate(
            filters.status
                ? collection.where("status", "==", filters.status)
                : collection,
            page
        );
    }

    // findAllByUserId(userId, limit) e purgeAllByUserId(userId):
    // mesma forma de notification.repository.ts:156-180
}
```

```ts
// app/(routes)/feedback/route.ts
export const POST = requireCommonPanelApi(async (req, ctx) => {
    if (!isFeedbackEnabled()) return feedbackUnavailable();

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = parseCreateFeedback(parsedBody.value);
    if (!parsed.ok) return parsed.response;

    const now = new Date();
    const created = await feedbackRepository.createForToday(
        {
            ...parsed.value,
            userId: ctx.subjectProfile.id,
            status: FeedbackStatus.OPEN,
        },
        now
    );
    if (!created) return limitReached(secondsUntilNextUtcDay(now));

    after(() => sendFeedbackNotice({ feedback: created, sender: ctx.user }));

    return Response.json(
        { data: { id: created.id } },
        { status: HTTP_STATUS.CREATED }
    );
});

export const GET = requireAdminApi(async (req) => {
    // audit-events/route.ts, trocando os filtros e passando page.items por withSenders()
});
```

```ts
// app/(routes)/feedback/[id]/route.ts
export const PUT = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    if (!(await feedbackRepository.findById(id))) return notFound();
    // parseRequestJson → parseUpdateFeedbackStatus
    // update({ id, status }); isNotFoundError → 404, para o registro apagado no meio
    return Response.json({ data: { id } });
});
```

`sendFeedbackNotice` lê `supportInbox()` e `isEmailEnabled()`, sai cedo se faltar um deles e chama `sendEmail` com o
template de contato. O nome é `displayName`, senão o e-mail, senão o id do perfil.

Exemplo:

```http
POST /feedback
{ "type": "problem", "message": "O botão salvar não responde.", "page": "/entities/create", "locale": "pt-br" }

201 { "data": { "id": "Zk3…" } }
429 { "error": { "code": "FEEDBACK_LIMIT_REACHED" } }   Retry-After: 8130
```

Índice, ao fim de `firestore.indexes.json`:

```json
{
  "collectionGroup": "feedback",
  "queryScope": "COLLECTION",
  "fields": [
    { "fieldPath": "status", "order": "ASCENDING" },
    { "fieldPath": "createdAt", "order": "DESCENDING" }
  ]
}
```

### 10.4 `packages/email`

`ContactData` (`templates/contact.tsx:11-15`) ganha um campo opcional. Sem ele, o e-mail de contato é o mesmo de hoje.

```diff
 export type ContactData = {
     readonly name: string;
     readonly email: string;
     readonly message: string;
+    readonly feedback?: {
+        readonly type: "suggestion" | "problem" | "other";
+        readonly page: string;
+    };
 };
-    subject: (copy) => copy.contact.subject,
+    subject: (copy, data) =>
+        data.feedback ? copy.contact.feedback.subject : copy.contact.subject,
```

Com `feedback`, o corpo troca `intro` e `footerNote` pelos textos próprios e mostra tipo e página acima da mensagem. A
mensagem desse caso leva `whiteSpace: "pre-wrap"`, para os passos de um problema não virarem uma linha só. Quando a conta não
tem e-mail, `email` vai vazio, e o `intro` de feedback não o cita.

### 10.5 `apps/app`

| Arquivo | Mudança |
|---|---|
| `shared/lib/feedbackPage.ts` | novo: `feedbackPageFrom(pathname)` |
| `shared/hooks/useSendFeedback.ts` | novo: mutation com `apiClient.feedback.create` e `useAlert()` |
| `shared/lib/feedbackSchema.ts` | novo: `buildFeedbackSchema(dictionary)` |
| `shared/components/ui/FeedbackDialog.tsx` | novo |
| `shared/components/ui/ProfileDropdown.tsx` | item, `ref` no gatilho e diálogo irmão do `DropdownMenu` |
| `shared/lib/queryKeys.ts` | `feedback: { all, list(filters?) }` |
| `shared/lib/pagination.ts` | `FEEDBACK_PAGE_SIZE = 20` |
| `shared/lib/panelTitles.ts:40-41` | `"/admin/feedback"` |
| `(admin)/admin/paths.ts:32-38` | `feedback.list` |
| `(admin)/admin/routes.tsx:18-47` | item condicional, `MessageSquareTextIcon`, depois de Auditoria |
| `(admin)/admin/(pages)/feedback/(hooks)/useListFeedback.tsx`, `useFeedbackStatus.tsx` | novos |
| `(admin)/admin/(pages)/feedback/(components)/FeedbackMessage.tsx` | novo: 3 linhas e "Ver mais" com `aria-expanded` |
| `(admin)/admin/(pages)/feedback/(pages)/(home)/page.tsx`, `loading.tsx`, `FeedbackListClient.tsx` | novos |

```tsx
// ProfileDropdown.tsx
const FeedbackDialog = dynamic(() =>
    import("./FeedbackDialog").then((module) => module.FeedbackDialog)
);

const canSendFeedback =
    isFeedbackEnabled() && (profileKind === "common" || isImpersonating);

<>
    <DropdownMenu>
        {/* depois de helpHref */}
        {canSendFeedback && (
            <DropdownMenuItem onClick={openFeedback}>
                <MessageSquarePlusIcon className="text-muted-foreground" />
                <span>{profileDropdown.sendFeedback}</span>
            </DropdownMenuItem>
        )}
    </DropdownMenu>
    {feedbackRequested && (
        <FeedbackDialog
            onOpenChange={setFeedbackOpen}
            open={feedbackOpen}
            returnFocusRef={triggerRef}
        />
    )}
</>
```

`feedbackRequested` vira `true` no primeiro clique e não volta, e é isso que mantém o rascunho com o diálogo fechado.
`usePathname()` fica dentro do `FeedbackDialog`, para os testes atuais do menu não precisarem de mock novo.

`/admin` já está em `APP_ZONE_LOCALE_SEGMENTS`, então a tela nova não muda o contrato do domínio único.

## 11. Textos

### 11.1 Menu e diálogo

`apps.app.shared.profileDropdown.sendFeedback` e o arquivo novo `translations/apps/app/shared/feedback.ts`. O rótulo "Ajuda e
contato" não muda.

| Chave | pt-br | en | es |
|---|---|---|---|
| `sendFeedback` | Enviar feedback | Send feedback | Enviar comentarios |
| `title` | Enviar feedback | Send feedback | Enviar comentarios |
| `description` | Conte uma ideia ou um problema que você encontrou. A mensagem vai para a equipe do produto, que pode não responder. | Share an idea or a problem you found. It goes to the product team, who may not reply. | Cuéntanos una idea o un problema que encontraste. El mensaje llega al equipo del producto, que puede no responder. |
| `typeLabel` | Tipo | Type | Tipo |
| `types.suggestion` | Sugestão | Suggestion | Sugerencia |
| `types.problem` | Problema | Problem | Problema |
| `types.other` | Outro | Other | Otro |
| `messageLabel` | Mensagem | Message | Mensaje |
| `messagePlaceholder` | O que aconteceu ou o que poderia ser melhor? | What happened, or what could be better? | ¿Qué pasó o qué podría mejorar? |
| `disclosure` | Também enviamos seu nome, seu e-mail, o idioma e esta página: | We also send your name, your email, the language and this page: | También enviamos tu nombre, tu correo, el idioma y esta página: |
| `supportPrompt` | Precisa de uma resposta? Fale com o suporte em | Need a reply? Reach support through | ¿Necesitas una respuesta? Habla con soporte en |
| `submit` | Enviar feedback | Send feedback | Enviar comentarios |
| `cancel` | Cancelar | Cancel | Cancelar |
| `sent` | Feedback enviado. Obrigado! | Feedback sent. Thank you! | Comentarios enviados. ¡Gracias! |
| `validation.messageRequired` | Escreva a mensagem. | Write your message. | Escribe el mensaje. |
| `validation.messageTooLong` | A mensagem passou de 2.000 caracteres. Encurte o texto. | The message is over 2,000 characters. Shorten it. | El mensaje supera los 2.000 caracteres. Acórtalo. |

O link do `supportPrompt` usa `helpAndContact` como texto. A frase inteira some quando `contactPageUrl()` é `null`.

### 11.2 Admin

`apps.app.pages.admin.routes.platform.feedback.list` e o arquivo novo `translations/apps/app/pages/admin/feedback.ts`.

| Chave | pt-br | en | es |
|---|---|---|---|
| `routes.platform.feedback.list` | Feedback | Feedback | Comentarios |
| `description` | O que as pessoas enviaram de dentro do painel. | What people sent from inside the panel. | Lo que las personas enviaron desde el panel. |
| `empty` | Nenhum feedback por aqui. | No feedback here. | No hay comentarios aquí. |
| `searchPlaceholder` | Buscar na lista carregada | Search the loaded list | Buscar en la lista cargada |
| `columns.createdAt` | Quando | When | Cuándo |
| `columns.sender` | Pessoa | Person | Persona |
| `columns.type` | Tipo | Type | Tipo |
| `columns.message` | Mensagem | Message | Mensaje |
| `columns.page` | Página | Page | Página |
| `columns.status` | Situação | Status | Estado |
| `columns.actions` | Ações | Actions | Acciones |
| `senderUnavailable` | Conta indisponível | Account unavailable | Cuenta no disponible |
| `status.open` | Aberto | Open | Abierto |
| `status.resolved` | Resolvido | Resolved | Resuelto |
| `filters.label` | Situação | Status | Estado |
| `filters.all` | Todas | All | Todos |
| `filters.open` | Abertas | Open | Abiertos |
| `filters.resolved` | Resolvidas | Resolved | Resueltos |
| `actions.resolve` | Marcar como resolvido | Mark as resolved | Marcar como resuelto |
| `actions.reopen` | Reabrir | Reopen | Reabrir |
| `actions.showMore` | Ver mais | Show more | Ver más |
| `actions.showLess` | Ver menos | Show less | Ver menos |
| `messages.resolved` | Feedback marcado como resolvido. | Feedback marked as resolved. | Comentario marcado como resuelto. |
| `messages.reopened` | Feedback reaberto. | Feedback reopened. | Comentario reabierto. |

Os rótulos de tipo saem de `apps.app.shared.feedback.types`, sem repetir.

### 11.3 `apiErrors`

| Código | pt-br | en | es |
|---|---|---|---|
| `FEEDBACK_UNAVAILABLE` | O envio de feedback não está disponível. | Sending feedback is not available. | El envío de comentarios no está disponible. |
| `FEEDBACK_LIMIT_REACHED` | Você chegou ao limite de envios de hoje. Tente de novo amanhã. | You reached today's limit. Try again tomorrow. | Llegaste al límite de envíos de hoy. Inténtalo de nuevo mañana. |
| `FEEDBACK_NOT_FOUND` | Feedback não encontrado. | Feedback not found. | Comentario no encontrado. |

### 11.4 E-mail

`contact.feedback`, em `translations/packages/email/index.ts`.

| Chave | pt-br | en | es |
|---|---|---|---|
| `subject` | Novo feedback do painel | New feedback from the panel | Nuevo comentario desde el panel |
| `intro` | {name} enviou um feedback de dentro do painel: | {name} sent feedback from inside the panel: | {name} envió un comentario desde el panel: |
| `typeLabel` | Tipo | Type | Tipo |
| `pageLabel` | Página | Page | Página |
| `types.*` | Sugestão · Problema · Outro | Suggestion · Problem · Other | Sugerencia · Problema · Otro |
| `footerNote` | Você recebeu este e-mail porque este é o endereço de suporte de {brand}. | You received this email because this is the support address for {brand}. | Recibiste este correo porque esta es la dirección de soporte de {brand}. |

## 12. Documentação

| Arquivo | Mudança |
|---|---|
| `docs/ROPA.md` | registro **15. Feedback enviado pelo painel**; o `[FORK]` de domínio passa a 16. Prazo de guarda `[FORK]`, cópia na caixa de suporte, Resend como destino opcional |
| `docs/PRE-PRODUCTION.md` | §1.13 com o índice e o modo degradado; linha na tabela de §1.8, que hoje conta 11 entradas quando o arquivo tem 12 (falta a de `creditEntry`, documentada no item 24); passo `feedback` na declaração sobre a exclusão de conta |
| `docs/SECURITY.md` | rotas nos guards, `/feedback` na lista estrita e o limite diário |
| `docs/SUBPROCESSORS.md` | linha da Resend: nome, e-mail, mensagem e página do feedback |
| `docs/FORKING.md` | "Desligar o feedback do painel" na §10, com o aviso sobre dado pessoal no caminho; linha na §12 |

O `CHANGELOG.md`, `specs/` e o `BACKLOG.md` são do `/spec --close`.

As contagens do `SECURITY.md` já estão defasadas: ele fala em 69 rotas e o repositório tem 78; fala em 27 caminhos estritos e
o `proxy.ts` tem 30. Ao somar `/feedback`, meça de novo com o comando que o próprio documento traz.

## 13. Infraestrutura

- **Publicar o índice** `feedback(status, createdAt)` no projeto de referência e em cada fork:
  `npx -y firebase-tools@latest deploy --only firestore:indexes`. Sem ele, só o filtro por situação falha.
- **Prazo de guarda** do feedback: decisão do fork, registrada na ROPA. O core não apaga sozinho.
- O aviso por e-mail usa as três variáveis que o contato já usa. Nenhuma é obrigatória.

## 14. Plano de commits

1. `feat(shared): add feedback limits and switch`
2. `feat(sdk): add feedback contract`
3. `feat(internationalization): add feedback copy and error codes`
4. `feat(email): support feedback in the contact template`
5. `feat(api): add feedback storage, daily limit and routes` (com índice, proxy e testes)
6. `feat(api): export and erase feedback with the account`
7. `feat(app): send feedback from the profile menu`
8. `feat(app): add the admin feedback list`
9. `docs: document in-app feedback`
10. `docs(features): in-app-feedback`

A tradução vem antes do e-mail e da app porque o typecheck dos dois depende das chaves. O tipo da exportação vai no commit 6
com a API, ou o typecheck dela quebra no commit 2.

## 15. Riscos

| Risco | Tratamento |
|---|---|
| Foco perdido entre menu e diálogo | `onCloseAutoFocus` com `ref` do gatilho, teste de componente e passada no `/test` |
| Dado pessoal no texto livre ou no caminho | aviso no diálogo, sem log, ROPA e nota no `FORKING.md` |
| Índice não publicado | filtro inicial "Todas", 503 traduzido, pendência registrada |
| Confusão com "Ajuda e contato" | o diálogo diz que nem sempre há resposta e aponta o suporte |
| Texto malicioso lido pelo admin | renderizado como texto, sem link; escapado no e-mail |
| Mudança no template de contato | campo opcional e teste de que o contato não mudou |

## Decisões tomadas sem você

| # | Decisão | Descartado | Regra | Produto |
|---|---|---|---|---|
| 1 | Nasce ligado, para todo usuário comum, com ou sem assinatura, nos dois modos | nascer desligado; exigir plano | spec | sim |
| 2 | Limite de 10 envios por pessoa por dia UTC, contado no Firestore; o 11º recebe `429 FEEDBACK_LIMIT_REACHED` | só o Arcjet, que some sem chave; janela móvel, que pede outro índice | repo_pattern | sim |
| 3 | `POST /feedback` também no limite estrito por endereço, 20 por minuto | orçamento padrão | repo_pattern | não |
| 4 | O fork desliga em `isFeedbackEnabled()`, no código, e a API também recusa | variável nova, que a spec exclui; esconder só na tela | spec | não |
| 5 | Item no menu do perfil, depois de "Ajuda e contato"; o admin no próprio painel não vê | botão flutuante; item na barra lateral | spec | sim |
| 6 | Personificando, o item aparece e o diálogo abre em leitura | esconder o item | repo_pattern | sim |
| 7 | A página vai sem idioma e com ids; a pessoa vê o caminho antes de enviar | trocar ids por `[id]`, que tira a pista do problema | least_impact | sim |
| 8 | O admin pode reabrir um item resolvido | só resolver, sem volta em clique errado | least_impact | sim |
| 9 | Nome e e-mail são lidos do Firebase Auth na lista, não gravados | gravar cópia no documento | repo_pattern | não |
| 10 | Sem registro na trilha de auditoria e sem gravar quem resolveu | `resolvedBy` e eventos novos | repo_pattern | não |
| 11 | O e-mail reaproveita o template de contato, com assunto próprio e o idioma de quem enviou; falha não muda o envio | template novo; idioma padrão do fork | spec | não |
| 12 | Mensagem de até 2.000 caracteres | 5.000, como no contato | least_impact | sim |
| 13 | A lista abre em "Todas", que funciona sem o índice | abrir em "Abertas" | least_impact | sim |
| 14 | "Ajuda e contato" fica como está; o diálogo diz que nem sempre há resposta e aponta o suporte | renomear o item atual | spec | sim |
| 15 | Fechar o diálogo guarda o rascunho; "Sugestão" vem marcada | limpar ao fechar; tipo sem padrão | least_impact | sim |
| 16 | Sem prazo automático de retenção: fica até a exclusão da conta | TTL de 90 dias, como nas notificações | spec | sim |
