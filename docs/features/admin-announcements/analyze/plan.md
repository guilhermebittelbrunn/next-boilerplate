# Plano: avisos do admin para todos no painel

- **Spec de origem:** `specs/features/admin-announcements.md` (aprovada no board)
- **Branch:** `feat/admin-announcements`
- **Data:** 2026-12-23

O admin publica um aviso com prazo e ele aparece no topo do painel de todas as pessoas, no idioma de cada uma. A pessoa
pode fechar. Quando o prazo acaba, o aviso some sem que ninguém precise fazer nada.

---

# Etapa 1: análise

## 1. Contexto

| Item | Resposta |
|------|----------|
| Apps impactados | `apps/api`, `apps/app`, `packages/sdk`, `packages/internationalization`, `packages/shared` (validador de link), documentação |
| `apps/web` | sem código; muda o texto da política de privacidade, que mora no pacote de i18n |
| Área do painel | as duas: gestão em `(admin)/admin`, faixa em `(common)` |
| `NEXT_PUBLIC_PRODUCT_MODE` | N/A, o comportamento é igual em `subscription` e `simple` |
| `NEXT_PUBLIC_APP_LAYOUT` | a faixa entra em `split` e `single`; `admin` já está em `APP_ZONE_LOCALE_SEGMENTS`, então a rota nova não muda o contrato das zonas |
| Assinatura/plano | N/A |
| Dependência, env ou serviço novo | nenhum |
| Genérico ou específico | genérico, mas é funcionalidade de app: fica em `apps/*`. Só o validador de link vai para `packages/shared`, porque API e app usam o mesmo |

### 1.1 Corte de MVP (da spec, sem alteração)

1. O admin cria, edita e encerra um aviso com texto curto, nível (informação ou atenção), início, fim e link opcional.
2. O texto é escrito por idioma. O idioma padrão é obrigatório e cobre os vazios.
3. O aviso ativo aparece no topo do painel comum, no idioma da pessoa, em `split` e `single`.
4. A pessoa fecha o aviso e ele não volta naquele navegador. Se o admin mudar o texto, reaparece.
5. Publicar, editar e encerrar ficam na trilha de auditoria.
6. Só um aviso aparece por vez: atenção vence informação e, no empate, vale o mais recente.

### 1.2 Fora de escopo

Da spec: mostrar o aviso no painel admin, segmentar por plano ou organização, enviar por e-mail, bloquear o painel e
mostrar na landing.

Deste plano, por não estar no corte: excluir aviso, reabrir aviso encerrado, duplicar, pré-visualizar, contar quem viu ou
fechou, e atualizar em tempo real uma aba que já está aberta.

### 1.3 Referências não lidas

Nenhuma. Não há ClickUp, Figma nem anexo. As páginas de mercado citadas na spec não foram reabertas, porque a evidência já
é decisão tomada.

### 1.4 Onde a spec e o código divergem

| Spec | Código | Efeito no plano |
|------|--------|-----------------|
| "Uma leitura a mais por abertura do painel" | o guard comum também lê o Firestore (cerca de três leituras: comentário em `apps/app/shared/lib/pagination.ts`) | o cache poupa a consulta do aviso, não o custo do guard. Aceito |
| `apps/web` N/A | a política de privacidade lista os cookies por nome, com teste (`packages/internationalization/__tests__/legalSections.test.ts:11-20`) | o cookie do fechamento obriga a mudar o texto nos 3 idiomas |
| impacto em pacotes: "textos e códigos de erro" | o link precisa da mesma regra na API, no formulário e na renderização | entra um helper em `packages/shared` |
| "Infra/env: nenhum" | confirmado: a consulta usa um campo só, e o índice é automático | nada a publicar |

## 2. Dados (Firestore)

### 2.1 Coleção `announcement`

| Campo | Tipo | `null`? | Regra |
|-------|------|---------|-------|
| `level` | `"info" \| "warning"` | não | sem default na API; o formulário abre em `info` |
| `messages` | mapa `{ "pt-br", en, es }` de `string \| null` | valor sim, chave não | até 200 caracteres depois do `trim`; vazio vira `null` |
| `defaultLocale` | `"pt-br" \| "en" \| "es"` | não | idioma que cobre os vazios; `messages[defaultLocale]` é obrigatório |
| `linkUrl` | `string` | sim | `https` ou caminho interno; até 2048 caracteres |
| `startsAt` | `Timestamp` | não | pode estar no passado |
| `endsAt` | `Timestamp` | não | depois do início e depois de agora |
| `endedAt` | `Timestamp` | sim | preenchido só pelo encerramento manual |
| `createdByUserId` | `string` | não | id do perfil do admin que publicou |
| `createdAt`, `updatedAt`, `deletedAt` | padrão do `BaseRepository` | `deletedAt` sim | `deletedAt` fica sempre `null` neste corte |

**Fim obrigatório.** A spec fala em "aviso com prazo" e usa "opcional" só para o link. Sem fim, o aviso dependeria de
alguém lembrar de encerrar.

**`defaultLocale` fica gravado no documento.** `NEXT_PUBLIC_DEFAULT_LOCALE` é documentada para `app` e `web`, não para a
API (`docs/FORKING.md:640`), então os dois lados poderiam discordar sobre qual é o idioma padrão. O formulário envia
`resolveLocale(undefined)`, e a API confere `messages[defaultLocale]`. Se o fork trocar o idioma padrão depois, os avisos
antigos continuam com um texto de reserva válido.

### 2.2 Situação do aviso

A situação é calculada na leitura e nunca gravada:

```
endedAt preenchido  ou  agora >= endsAt   → ended
agora < startsAt                          → scheduled
senão                                     → active
```

A API calcula e devolve `status` no DTO. Assim há um relógio só, e a lista do admin não diverge entre servidor e
navegador na hidratação.

**Encerrar** grava `endedAt = agora`. A alternativa era sobrescrever `endsAt`, mas isso apaga o fim planejado e deixa a
janela invertida quando o aviso cancelado ainda não tinha começado. Encerrar é definitivo.

**Excluir** não existe neste corte. A spec pede criar, editar e encerrar, e o aviso encerrado serve de histórico.

**O que dá para editar:**

| Situação | Campos editáveis |
|----------|------------------|
| `scheduled` | todos |
| `active` | todos; mover o início para o futuro tira o aviso do ar e agenda de novo |
| `ended` | nenhum: `409 ANNOUNCEMENT_ENDED`. O admin cria outro |

### 2.3 Consultas

**Aviso ativo.** `where("endsAt", ">", agora).orderBy("endsAt").limit(100)`. É filtro e ordenação no mesmo campo, então o
índice automático resolve. Em memória, a API descarta `endedAt`, `deletedAt` e `startsAt` no futuro, e ordena por:

1. `warning` antes de `info`;
2. `startsAt` mais recente;
3. `createdAt` mais recente;
4. id decrescente, para o resultado ser estável.

"Mais recente" quer dizer o que entrou no ar por último. Um aviso criado há um mês e agendado para hoje vence um criado
ontem e já no ar, porque é ele a novidade para quem lê.

O limite de 100 só passaria a cortar avisos com mais de 100 documentos com fim no futuro. O corte atingiria os de fim mais
distante.

**Lista do admin.** `paginate` sobre a coleção inteira, do mais novo para o mais antigo, 20 por página. Sem filtro de
`deletedAt`, pela mesma razão do `auditEventRepository` (`audit-event.repository.ts:89`): nada preenche o campo, e o
filtro exigiria índice composto.

`firestore.indexes.json` e `firestore.rules` não mudam. As regras já negam tudo ao cliente.

### 2.4 Dados existentes

Coleção nova, sem migração. O seed do emulador (`apps/api/scripts/seed-emulator.mjs`) **não** ganha aviso: um aviso ativo
apareceria em todas as telas da suíte E2E e do `showcase`. O QA cria pela interface.

## 3. Contrato `@repo/sdk`

Tipos e action novos, registrados em `packages/sdk/src/client/index.ts`. Dois enums existentes crescem, `AuditAction` e
`AuditTargetType` (`packages/sdk/src/types/audit/audit.ts:2` e `:41`), e isso quebra o typecheck até que estes lugares
acompanhem:

| Lugar | O que falta |
|-------|-------------|
| `apps/api/(shared)/lib/audit-level.ts:12` | `Record<AuditAction, AuditLevel>` |
| `translations/apps/app/pages/admin/auditTrail.ts:19`, `:91`, `:160` | `actionLabels` nos 3 idiomas |
| `translations/apps/app/pages/common/account.ts` | frases da atividade da conta nos 3 idiomas, tipadas por `accountActivityCopy.ts:4` |
| `apps/api/__tests__/auditLevel.test.ts:21` | `SENSITIVE_ACTION_COUNT` de 23 para 26, e o texto do teste que cita o número |

## 4. API

### 4.1 Rotas

| Método e rota | Guard | O que faz |
|---------------|-------|-----------|
| `GET /announcements` | `requireAdminApi` | lista paginada |
| `POST /announcements` | `requireAdminApi` | cria |
| `GET /announcements/[id]` | `requireAdminApi` | detalhe |
| `PUT /announcements/[id]` | `requireAdminApi` | edita |
| `POST /announcements/[id]/end` | `requireAdminApi` | encerra |
| `GET /announcements/active?locale=` | `requireCommonPanelApi` | aviso a mostrar, ou `null` |

`active` é segmento estático e vence `[id]`, como `entities/summary`.

A leitura usa `requireCommonPanelApi` porque `docs/review-checklist.md:64` reserva `requireOwnAccountApi` às rotas de
`/account`. O que acontece em cada caso:

| Quem pede | Resultado |
|-----------|-----------|
| pessoa comum | aviso no idioma pedido |
| admin personificando | o mesmo que a pessoa vê |
| admin sem personificação | `403 COMMON_PANEL_FORBIDDEN`; o layout já o leva para `/admin` |
| e-mail não confirmado | `403 AUTH_EMAIL_VERIFICATION_REQUIRED`; o layout já redireciona |
| onboarding pendente | a rota responde; o layout redireciona antes de mostrar o painel |

### 4.2 Validação

- `level` e `defaultLocale` por enum; datas em ISO 8601 com fuso; textos com `trim`, até 200 caracteres.
- `messages[defaultLocale]` preenchido. No `PUT`, a checagem roda sobre o documento já mesclado, porque a edição pode
  trocar só um dos dois.
- Janela (`endsAt > startsAt` e `endsAt > agora`) conferida no `POST` e no `PUT` mesclado: `400 ANNOUNCEMENT_WINDOW_INVALID`.
- `PUT` com corpo vazio: `400 VALIDATION_FAILED`, como no `entity.schema.ts`.
- `locale` da rota pública é tolerante, como em `payments.schema.ts:28`: valor inválido cai no `defaultLocale` do aviso.

**Link.** Um validador só, em `packages/shared`, usado na API, no formulário e na renderização:

| Entrada | Resultado |
|---------|-----------|
| vazio | `null` |
| `/account`, `/account?tab=x#y` | aceito como interno |
| `/en/account` | aceito; a API grava `/account`, para cada pessoa seguir no próprio idioma |
| `https://exemplo.com/status` | aceito como externo |
| `http://`, `javascript:`, `data:`, `mailto:` | recusado |
| `//host`, `/\host`, `/x/..//host`, com tab ou quebra de linha | recusado |
| `https://usuario:senha@host` | recusado |
| mais de 2048 caracteres | recusado |

O cuidado com `\`, tab e `//` já existe em `packages/auth/redirect.ts:22`. O helper novo segue a mesma técnica (resolver
contra uma origem fictícia e conferir o caminho), sem mexer no de login.

### 4.3 Cache

`apps/api/(shared)/lib/active-announcement-cache.ts`, em memória do processo, no molde do `plan-catalog-cache.ts`.

- **TTL de 30 segundos.** A spec aceita "alguns segundos de atraso".
- **Guarda a lista de candidatos, não o vencedor.** A janela é avaliada a cada pedido, então um aviso vencido nunca sai do
  cache para a tela, e um agendado entra na hora certa.
- **Promessa compartilhada.** Pedidos simultâneos fazem uma consulta só. Falha é descartada, e o próximo pedido tenta de novo.
- **Invalidação.** Criar, editar e encerrar limpam o cache da instância que atendeu. As outras podem servir a versão
  anterior por até 30 segundos. Isso vale também para o encerramento manual.

### 4.4 Erros

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `ANNOUNCEMENT_NOT_FOUND` | 404 | id inexistente |
| `ANNOUNCEMENT_ENDED` | 409 | editar ou encerrar um aviso já encerrado ou vencido |
| `ANNOUNCEMENT_WINDOW_INVALID` | 400 | fim antes do início ou no passado |
| `VALIDATION_FAILED` | 400 | já existe |
| `PAGINATION_CURSOR_INVALID` | 400 | já existe |
| `ADMIN_FORBIDDEN` | 403 | já existe |
| `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | 403 | já existe |

Os três primeiros entram em `apiErrors` (`translations/packages/shared/utils.ts`) nos 3 idiomas.

## 5. Front

### 5.1 Leitura no layout comum

`apps/app/lib/server/activeAnnouncement.ts` exporta `resolveActiveAnnouncement(locale)`:

1. Lê o cookie de avisos fechados.
2. Monta o cliente com `getServerApiClient("common")` (`apiServerClient.ts:15`). Se `mayBeImpersonating()`
   (`panelSnapshot.ts:49`) disser que sim, aplica o contexto de `deriveAuthRequestProps` (`authRequestHeaders.ts:38`). O
   prefetch comum pula a personificação; aqui ela precisa funcionar, senão o admin não vê o que a pessoa vê.
3. Chama a action, que tem timeout de 1 segundo.
4. Devolve `null` se não houver aviso, se a chave estiver no cookie ou se **qualquer** coisa falhar. A função nunca rejeita.

O layout dispara a promessa no começo e só espera por ela depois dos redirecionamentos, então a leitura corre em paralelo
com `/auth/me`. O pior caso é a API lenta: o painel espera até 1 segundo e abre sem o aviso. `Suspense` foi descartado
porque a faixa chegaria depois e empurraria o conteúdo.

Efeito colateral aceito: um admin que abre o painel comum sem personificar dispara um pedido que responde 403 antes de ser
levado para `/admin`.

A faixa fica acima da `EmailNotVerifiedNotice`, nos dois arranjos (`layout.tsx:82` e `:95`).

O layout não roda de novo na navegação entre telas. Uma aba aberta só descobre um aviso **novo** ao recarregar ou trocar de
idioma. O **fim** é tratado na aba aberta por um `setTimeout`, com o tempo restante calculado no servidor.

### 5.2 Fechar sem piscar

- **Cookie `bp:dismissed-announcements`**, gravado no navegador com `setCookie` e
  `PREFERENCE_COOKIE_MAX_AGE_SECONDS` (`packages/shared/utils/helpers/cookies.ts:10`, 180 dias). O servidor lê antes de
  renderizar. Com `localStorage`, a faixa apareceria e sumiria a cada carregamento.
- **Guarda as 10 últimas chaves**, não uma só. Com uma só, fechar o segundo aviso faria o primeiro voltar.
- **Categoria "preferência"**, como `sidebar_state` e `x-theme`. Não guarda dado pessoal e não depende do consentimento de medição.
- **Chave (`dismissKey`)**: hash do id com os textos dos três idiomas. Muda quando o texto muda; prazo, nível e link não a
  alteram. Corrigir só o texto em inglês faz o aviso reaparecer para todos, inclusive para quem lê em português.
- **Fechar o vencedor não revela o segundo colocado.** A spec pede um aviso por vez, e quem acabou de fechar um não espera
  outro no lugar. O segundo aparece quando o primeiro acabar.
- Na personificação, fechar grava o cookie no navegador do admin. Nada é escrito na conta da pessoa.

**Limite conhecido:** o Safari reduz para 7 dias a validade de cookie gravado por JavaScript. Um aviso com prazo maior pode
voltar lá depois disso. O mesmo já acontece com os outros cookies de preferência do repositório.

### 5.3 Faixa

`apps/app/shared/components/announcements/AnnouncementBanner.tsx`, em cima do `Alert` do design system.

- Propósito da superfície: ler. O texto do aviso é o elemento que vence; ícone e nível são apoio.
- `role="region"` com nome acessível, no lugar do `role="alert"` padrão do `Alert`. O aviso já está na página quando ela
  carrega, e `alert` interromperia o leitor de tela a cada abertura.
- Nível em ícone **e** palavra ("Informação", "Atenção"). `text-warning` só no ícone e no título. O teste de contraste não
  cobre `warning` sobre `card`, que é o fundo do `Alert`: entram os dois pares, claro e escuro, em `themeContrast.test.ts`.
- O texto vai na `AlertDescription`. O `AlertTitle` tem `line-clamp-1` e cortaria.
- `lang` no texto quando ele vem do idioma de reserva; `[overflow-wrap:anywhere]` para palavra longa.
- Botão de fechar de 36 px, `pressable`, com `aria-label`. Depois de fechar, o foco vai para um "Aviso fechado" visível só
  para leitor de tela, senão ele cairia no `body`.
- Link com rótulo fixo do dicionário ("Saiba mais"). Interno usa `next/link` com a proteção de alterações não salvas;
  externo abre em nova aba com `rel="noopener noreferrer"` e o texto `siteLink.opensInNewTab`, que já existe.
- No `single`, caminho interno fora da zona do painel (`isAppZonePath` falso) usa `<a>` comum, porque quem responde é a landing.
- Sem animação. A faixa nasce com a página, e animar a altura moveria o conteúdo.

### 5.4 Páginas do admin

| Rota | Conteúdo |
|------|----------|
| `/admin/announcements` | tabela: texto no idioma padrão, nível, situação, início, fim, ações |
| `/admin/announcements/create` | formulário |
| `/admin/announcements/edit/[id]` | formulário; aviso encerrado abre só para leitura, com explicação e sem botão de salvar |

Estados da lista: esqueleto, vazio com botão de criar, erro com tentar de novo (`LoadErrorState`) e busca sem resultado.
Encerrar passa pela confirmação do menu de ações (`onDelete` com `deleteLabels` "Encerrar", em
`packages/design-system/components/ui/action-menu.tsx:91`), que diz que a ação não tem
volta. Editar e encerrar somem das linhas encerradas.

| Campo | Componente | Observação |
|-------|-----------|-----------|
| Nível | `HookFormRadioGroup` | Informação, Atenção |
| Texto (3) | `HookFormTextarea` | idioma padrão primeiro e obrigatório; dica nos outros dizendo o que acontece se ficarem vazios |
| Link | `HookFormInput` | opcional |
| Início | `HookFormDateInput` + `HookFormInput type="time"` | abre em agora |
| Fim | `HookFormDateInput` + `HookFormInput type="time"` | abre vazio, obrigatório |

**Fuso.** O `DateInput` só trabalha com `YYYY-MM-DD`, daí o par com a hora. O formulário converte no fuso do navegador e
mostra o nome do fuso na dica (`useDisplayTimeZone()`). O valor inicial é preenchido em `useEffect`, porque servidor e
navegador têm relógios e fusos diferentes.

### 5.5 Decisões de design

As telas do admin copiam `users` e `entities`; só a faixa é componente novo. Consultei `docs/DESIGN.md`, o começo da
`design-taste-frontend-v1` e da `find-animation-opportunities`. Não rodei `brainstorming`, `frontend-design` nem
`ui-ux-pro-max`: a spec aprovada e o contrato de design já resolvem o que elas perguntariam. ThinkUI e Uizze não foram
consultados (sem chave). `pick-ui-library` não se aplica, porque nenhuma biblioteca entra.

Direção: variação baixa, movimento zero, densidade igual à do painel.

- **Novo, para a `hallmark` no `/develop`:** `AnnouncementBanner` (escopo de componente).
- **Para `/impeccable audit` no `/test`:** home comum com a faixa, lista e formulário do admin.

### 5.6 i18n

Página admin, faixa, rotas, ações da trilha, atividade da conta, `apiErrors` e política de privacidade, nos 3 idiomas. A
árvore está em 10.6.

## 6. Autorização, segurança e privacidade

- **Escrita sob personificação:** `requireAdminApi` já recusa com 403. Nenhum código novo.
- **O que a rota pública devolve:** `dismissKey`, `level`, `text`, `locale`, `linkUrl` e `endsAt`. Sem id do aviso, sem id
  do admin e sem os textos dos outros idiomas.
- **Texto do aviso:** renderizado como texto pelo React. Sem Markdown nem HTML.
- **Trilha:** três ações, `announcement.create`, `announcement.update` e `announcement.end`, com nível `SENSITIVE`, porque
  atingem todo mundo. O alvo é `AuditTargetType.ANNOUNCEMENT`, com `targetUserId` e `targetLabel` nulos. A trilha guarda os
  **nomes** dos campos alterados, nunca texto nem link. `PUT` que não muda nada responde 200 sem gravar nem registrar.
- **Exclusão da conta do admin:** `createdByUserId` continua no documento. Vira um id sem perfil, como já acontece com
  `entity.userId` e com os ids da trilha. `account-erasure.ts` não muda.
- **Exportação de dados:** o aviso não é dado da pessoa e não entra. Os eventos de auditoria do admin já entram, com o novo tipo.

## 7. Testes

Nenhum precisa de emulador: a consulta usa índice automático e as regras não mudam.

| Workspace | Arquivo | Nível | O que prova |
|-----------|---------|-------|-------------|
| `shared` | `linkTarget.test.ts` | função pura | a tabela da 4.2, linha a linha |
| `api` | `announcementSchema.test.ts` | schema | limites, texto obrigatório, corpo vazio, datas |
| `api` | `announcementMapper.test.ts` | mapper | `Timestamp` para ISO, chaves de idioma ausentes viram `null` |
| `api` | `announcementStatus.test.ts` | função pura | bordas: `agora == startsAt`, `agora == endsAt`, encerrado antes de começar |
| `api` | `activeAnnouncement.test.ts` | função pura | prioridade, empates, idioma de reserva, chave estável com prazo novo e diferente com texto novo |
| `api` | `activeAnnouncementCache.test.ts` | relógio falso | TTL, pedido em voo compartilhado, falha descartada, aviso vencido dentro do TTL não sai |
| `api` | `announcementRoutes.test.ts` | rota com `vi.mock` | códigos de erro, `PUT` mesclado, `PUT` sem mudança, evento sem texto, invalidação do cache |
| `api` | `auditLevel.test.ts` | existente | contagem 26 |
| `app` | `announcementFormSchema.test.ts` | schema | janela, texto padrão, conversão local para ISO e volta |
| `app` | `dismissedAnnouncements.test.ts` | função pura | lista de 10, valor corrompido, chave repetida |
| `app` | `activeAnnouncement.test.ts` | mock do cliente | `null` em erro e em timeout, aviso fechado, cabeçalhos sob personificação |
| `app` | `announcementBanner.test.tsx` | componente | fechar grava cookie e move o foco, some no fim, tipos de link, `lang` |
| `app` | `useAnnouncementCrud.test.tsx` | hook | invalidação, inclusive quando encerrar devolve 409 |
| `app` | `commonLayoutByAppLayout.test.tsx`, `panelLayoutEmailGate.test.ts` | existentes | precisam do mock novo; o primeiro ganha a faixa nos dois arranjos |
| `app` | `panelTitles.test.ts`, `accountActivityCopy.test.ts` | existentes | falham até as telas e frases novas entrarem |
| `internationalization` | `parity.test.ts`, `legalSections.test.ts` | existentes | paridade; o cookie novo entra em `COOKIE_NAMES` |
| `design-system` | `themeContrast.test.ts` | existente | `warning` sobre `card` |

## 8. O que o `/test` vai percorrer

Com emulador e seed, usando um admin e uma pessoa comum em navegadores separados.

| Fluxo | Como chegar ao estado |
|-------|-----------------------|
| F1. Publicar e ver | admin cria com 3 idiomas; a pessoa recarrega em até 30 s |
| F2. Idioma e reserva | criar só com o idioma padrão; abrir em `/en` e `/es` |
| F3. Fechar | fechar, recarregar, navegar; editar o prazo (não volta); editar o texto (volta) |
| F4. Fim automático | fim daqui a 2 minutos; uma aba aberta e outra recarregada depois |
| F5. Prioridade | dois avisos no ar, um de cada nível; depois dois do mesmo nível |
| F6. Encerrar | pela lista, com confirmação; depois abrir a edição pela URL |
| F7. Agendado | início no futuro: a lista diz "Agendado" e a faixa não aparece |
| F8. Link | interno, externo e os recusados da 4.2 |
| F9. API fora do ar | derrubar a API e abrir o painel; ele abre sem o aviso (o resto da tela mostra os próprios erros) |
| F10. Personificação | o admin vê o aviso que a pessoa vê |
| F11. Trilha | os três eventos em `/admin/audit`, sem o texto do aviso |

- **Temas:** claro e escuro. **Larguras:** 375 px e desktop. **Idiomas:** os três.
- **Arranjos:** `split` por completo; `single` ao menos em F1, F3 e F8.
- **Pior caso:** 200 caracteres sem espaço, faixa junto com a de e-mail não confirmado, lista vazia e lista com mais de 20.
- **Medir:** ausência de salto (a faixa está no HTML do servidor) e foco depois de fechar pelo teclado.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Publicar um aviso sem deploy**
  O admin preenche nível, texto no idioma padrão, início e fim, e salva. Em até 30 segundos, qualquer pessoa que abrir ou
  recarregar o painel comum vê o aviso no topo. Clicar duas vezes em salvar cria um aviso só.

- [ ] **Texto do idioma padrão é obrigatório**
  Sem o texto do idioma padrão, o formulário mostra o erro no campo e não envia. A API recusa o mesmo pedido com
  `400 VALIDATION_FAILED`, inclusive no `PUT` que apaga esse texto ou troca o `defaultLocale` para um idioma vazio. Texto só
  com espaços conta como vazio, e o limite é de 200 caracteres.

- [ ] **Cada pessoa lê no seu idioma**
  Com os três textos preenchidos, `/pt-br`, `/en` e `/es` mostram cada um o seu. Com um deles vazio, aparece o texto do
  idioma padrão, com o atributo `lang` do idioma em que está escrito. Trocar o idioma do painel troca o texto do aviso.

- [ ] **Janela de exibição**
  O aviso só aparece entre o início e o fim. Fim igual ou anterior ao início, ou no passado, devolve
  `400 ANNOUNCEMENT_WINDOW_INVALID`; início no passado é aceito. As datas são digitadas e exibidas no fuso do admin, e o
  formulário mostra qual é.

- [ ] **O aviso some sozinho no fim**
  Passado o fim, uma página recarregada não traz mais o aviso, mesmo com o cache da API ainda válido. Numa aba que ficou
  aberta, a faixa sai no horário, sem recarregar. A lista do admin passa a mostrar "Encerrado".

- [ ] **Encerrar antes do prazo**
  Encerrar pede confirmação e tira o aviso do ar em até 30 segundos. Funciona também para um aviso agendado, que nunca
  chega a aparecer. Encerrar de novo, ou editar um encerrado, devolve `409 ANNOUNCEMENT_ENDED`.

- [ ] **Aviso encerrado é só leitura**
  Na lista, as linhas encerradas não oferecem editar nem encerrar. Abrir a edição pela URL mostra os dados com uma
  explicação e sem botão de salvar. Um id inexistente mostra o estado de não encontrado (`404 ANNOUNCEMENT_NOT_FOUND`).

- [ ] **Só um aviso por vez**
  Com um aviso de atenção e um de informação no ar, aparece o de atenção, mesmo que o outro seja mais novo. Com dois do
  mesmo nível, aparece o que entrou no ar por último. Fechar o que está na tela não faz o outro aparecer.

- [ ] **Fechar vale para aquele navegador**
  Depois de fechar, o aviso não volta ao recarregar, navegar ou trocar de idioma, e não pisca no carregamento. Em outro
  navegador ele continua aparecendo. Fechar um segundo aviso não traz o primeiro de volta.

- [ ] **Texto novo reaparece, prazo novo não**
  Mudar o texto em qualquer idioma faz o aviso voltar para quem tinha fechado. Mudar só início, fim, nível ou link não faz.
  Salvar sem alterar nada não reabre o aviso nem gera evento na trilha.

- [ ] **Link seguro**
  O formulário e a API aceitam só `https` ou caminho interno. `http://`, `javascript:`, `//host`, caminho com `\` e
  endereço com usuário e senha são recusados com `400 VALIDATION_FAILED`. Sem link, a faixa não mostra "Saiba mais"; link
  interno mantém o idioma da pessoa, e o externo abre em nova aba.

- [ ] **Falha na leitura não derruba o painel**
  Com a API fora do ar ou respondendo devagar, o painel abre sem o aviso e sem mensagem de erro sobre ele. A espera pela
  leitura do aviso não passa de 1 segundo.

- [ ] **Sem salto de layout, nos dois arranjos**
  A faixa vem no HTML do servidor, em `split` e em `single`, acima da faixa de e-mail não confirmado. O conteúdo não se
  move depois da pintura. Em 375 px, 200 caracteres sem espaço não criam rolagem horizontal.

- [ ] **Faixa acessível**
  O nível aparece em palavra, não só em cor, e o contraste passa em claro e escuro. O botão de fechar tem nome acessível e
  funciona pelo teclado. Depois de fechar, o foco vai para a confirmação "Aviso fechado", não para o começo da página.

- [ ] **Só o admin gerencia**
  Pessoa comum recebe `403 ADMIN_FORBIDDEN` nas rotas de gestão. Admin personificando vê o aviso como a pessoa, e qualquer
  escrita responde `403 AUTH_REQUEST_IMPERSONATION_READ_ONLY`. A rota do aviso ativo não devolve id do aviso nem do admin.

- [ ] **Trilha de auditoria**
  Criar, editar e encerrar geram um evento cada, com quem fez e quais campos mudaram. O texto e o link do aviso não aparecem
  no evento. Os rótulos existem nos três idiomas em `/admin/audit` e na atividade da conta do admin.

- [ ] **Lista do admin**
  A lista mostra a situação de cada aviso, do mais novo para o mais antigo, com 20 por página e "carregar mais". Tem estado
  de carregamento, vazio com atalho para criar, erro com nova tentativa e busca sem resultado.

- [ ] **Cookie declarado**
  `bp:dismissed-announcements` consta na política de privacidade nos três idiomas e na tabela de `docs/PRE-PRODUCTION.md`,
  como preferência. O cookie guarda só chaves dos avisos fechados, no máximo dez.

---

# Etapa 2: blueprint

Os trechos abaixo fixam contrato e forma. Nome interno pode mudar na implementação.

## 10.1 SDK

`packages/sdk/src/types/announcement/announcement.ts`:

```ts
import type { UserPreferences } from "../user/user";

export const ANNOUNCEMENT_LEVELS = ["info", "warning"] as const;
export type AnnouncementLevel = (typeof ANNOUNCEMENT_LEVELS)[number];
export type AnnouncementStatus = "scheduled" | "active" | "ended";

export type AnnouncementLocale = UserPreferences["locale"];
export type AnnouncementMessages = Record<AnnouncementLocale, string | null>;

export const ANNOUNCEMENT_MESSAGE_MAX_LENGTH = 200;

export type AnnouncementDTO = {
    id: string;
    level: AnnouncementLevel;
    messages: AnnouncementMessages;
    defaultLocale: AnnouncementLocale;
    linkUrl: string | null;
    startsAt: string;
    endsAt: string;
    endedAt: string | null;
    status: AnnouncementStatus;
    createdByUserId: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type CreateAnnouncementRequest = Pick<
    AnnouncementDTO,
    "level" | "messages" | "defaultLocale" | "linkUrl" | "startsAt" | "endsAt"
>;
export type UpdateAnnouncementRequest = Partial<CreateAnnouncementRequest>;

export type ActiveAnnouncementDTO = {
    /** Changes with the text, so a reworded announcement shows up again for who closed it. */
    dismissKey: string;
    level: AnnouncementLevel;
    text: string;
    /** Language of `text`, which may be the fallback one. */
    locale: AnnouncementLocale;
    linkUrl: string | null;
    endsAt: string;
};
```

`packages/sdk/src/actions/announcement/action.ts`: `list(query?)`, `findById(id)`, `create(body)`, `update(id, body)`,
`end(id)` e `active(locale)`. Só a última leva timeout, como `CATALOG_TIMEOUT_MS` em `actions/payments/action.ts:25`:

```ts
const ACTIVE_ANNOUNCEMENT_TIMEOUT_MS = 1000;

async active(locale?: AnnouncementLocale): Promise<ActiveAnnouncementDTO | null> {
    const { data } = await this.client.request<Response<ActiveAnnouncementDTO | null>>({
        url: "/announcements/active",
        method: "GET",
        params: locale ? { locale } : {},
        timeout: ACTIVE_ANNOUNCEMENT_TIMEOUT_MS,
    });
    return data.data;
}
```

`types/audit/audit.ts`:

```ts
ANNOUNCEMENT_CREATE = "announcement.create",
ANNOUNCEMENT_UPDATE = "announcement.update",
ANNOUNCEMENT_END = "announcement.end",
// AuditTargetType
ANNOUNCEMENT = "announcement",
```

## 10.2 `packages/shared/utils/helpers/linkTarget.ts`

```ts
export const LINK_TARGET_MAX_LENGTH = 2048;
export type LinkTarget = { kind: "internal" | "external"; href: string };

/** `null` when the value is not a safe `https` address nor a path inside the product. */
export function parseLinkTarget(raw: string): LinkTarget | null;
```

Recusa espaço, caractere de controle e `\` antes de interpretar. Interno: começa com um `/` só, e o `pathname` resolvido
contra a origem fictícia não contém `//`. Externo: `^https://`, sem `username` nem `password`.

## 10.3 API

```
apps/api/(shared)/
  lib/announcement-status.ts            announcementStatusAt(row, now)
  lib/active-announcement.ts            pickActiveAnnouncement(rows, now) · toActiveAnnouncement(row, locale) · dismissKeyOf(row)
  lib/active-announcement-cache.ts      ACTIVE_ANNOUNCEMENT_TTL_MS · listActiveCandidatesCached() · resetActiveAnnouncementCache()
  mappers/announcement.mapper.ts
  repositories/announcement.repository.ts
  validation/announcement.schema.ts     parseCreateAnnouncement · parseUpdateAnnouncement · parseActiveAnnouncementQuery
apps/api/app/(routes)/announcements/
  route.ts · [id]/route.ts · [id]/end/route.ts · active/route.ts
```

O repositório devolve `AnnouncementRow = Omit<AnnouncementDTO, "status">`; a rota acrescenta `status`. As datas são
gravadas como `Date`, em métodos próprios com entrada tipada, como `NotificationRecordInput` faz em
`notification.repository.ts`. Passar ISO direto ao `update` da base gravaria string, e o Firestore ordena por tipo antes de
valor (comentário em `base.repository.ts:275`): a consulta por `endsAt` deixaria de achar o aviso.

```ts
listPage(page: PageRequest) {
    return this.paginate(this.db.collection(this.table), page);
}

async findNotEndedAt(now: Date): Promise<AnnouncementRow[]> {
    const snapshot = await this.db
        .collection(this.table)
        .where("endsAt", ">", now)
        .orderBy("endsAt")
        .limit(ACTIVE_CANDIDATES_LIMIT)
        .get();
    // toDTO em cada documento
}
```

Rota pública:

```ts
export const GET = requireCommonPanelApi(async (req) => {
    const { locale } = parseActiveAnnouncementQuery(req);
    const winner = pickActiveAnnouncement(await listActiveCandidatesCached(), new Date());

    return Response.json({ data: winner ? toActiveAnnouncement(winner, locale) : null });
});
```

`PUT`, na ordem: `findById` (404) → situação `ended` (409) → corpo e schema (400) → mescla → texto padrão e janela (400) →
campos que mudaram → se nenhum, 200 → grava → limpa o cache → `recordAuditEvent`. `messages` é mesclado por idioma e
gravado inteiro.

```ts
await recordAuditEvent({
    action: AuditAction.ANNOUNCEMENT_UPDATE,
    actorUserId: ctx.actorProfile.id,
    actorUid: ctx.user.uid,
    actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
    targetType: AuditTargetType.ANNOUNCEMENT,
    targetUserId: null,
    targetLabel: null,
    changedFields,
    requestId: requestIdFrom(req),
});
```

Exemplo de `POST /announcements`:

```json
{
  "level": "warning",
  "messages": {
    "pt-br": "O painel fica fora do ar no sábado, das 2h às 4h.",
    "en": "The dashboard will be down on Saturday from 2 to 4 am.",
    "es": null
  },
  "defaultLocale": "pt-br",
  "linkUrl": "https://status.example.com",
  "startsAt": "2026-12-23T18:00:00.000Z",
  "endsAt": "2026-12-26T07:00:00.000Z"
}
```

Exemplo de `GET /announcements/active?locale=es`, que cai no idioma de reserva:

```json
{
  "data": {
    "dismissKey": "<16 caracteres hexadecimais>",
    "level": "warning",
    "text": "O painel fica fora do ar no sábado, das 2h às 4h.",
    "locale": "pt-br",
    "linkUrl": "https://status.example.com",
    "endsAt": "2026-12-26T07:00:00.000Z"
  }
}
```

`dismissKey` é o SHA-256 de `JSON.stringify([id, pt-br, en, es])`, nos 16 primeiros caracteres hexadecimais.

## 10.4 App: faixa

```
apps/app/lib/server/activeAnnouncement.ts
apps/app/shared/lib/dismissedAnnouncements.ts            nome do cookie · parse · append
apps/app/shared/components/announcements/AnnouncementBanner.tsx
```

Layout comum:

```diff
     const { locale } = await params;
+    const announcementPromise = resolveActiveAnnouncement(resolveLocale(locale));
     const snapshot = await resolvePanelSnapshot();
     ...redirecionamentos...
+    const announcement = await announcementPromise;
+    const announcementBanner = announcement ? (
+        <AnnouncementBanner announcement={announcement} key={announcement.dismissKey} />
+    ) : null;

     if (isSingleLayout()) {
         ...
                     <main className="relative flex w-full flex-1 flex-col">
+                        {announcementBanner}
                         <EmailNotVerifiedNotice />
     ...
                     <Navbar notifications={<NotificationsBell />} />
+                    {announcementBanner}
                     <EmailNotVerifiedNotice />
```

O helper devolve o `ActiveAnnouncementDTO` mais `expiresInMs`. O `setTimeout` é ignorado acima de 2^31-1 ms (cerca de 24
dias), porque o navegador estouraria o valor e dispararia na hora.

O cookie guarda as chaves separadas por `.`. A leitura aceita só `^[0-9a-f]{16}$` e descarta o resto.

## 10.5 App: admin

```
apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/
  (pages)/(home)/page.tsx · loading.tsx · AnnouncementsListClient.tsx
  (pages)/create/layout.tsx · page.tsx · loading.tsx
  (pages)/edit/[id]/layout.tsx · page.tsx · loading.tsx · EditAnnouncementClient.tsx
  (components)/AnnouncementFormFields.tsx
  (hooks)/useListAnnouncements.tsx · useFindAnnouncementById.tsx · useAnnouncementCrud.tsx
  (validations)/announcementFormSchema.ts
```

A árvore e os nomes seguem os de `users`.

| Arquivo existente | Mudança |
|-------------------|---------|
| `admin/paths.ts` | `announcements.{list,create,update(id)}` |
| `admin/routes.tsx` | item com `MegaphoneIcon`, entre auditoria e conta |
| `shared/lib/panelTitles.ts` | as três telas |
| `shared/lib/queryKeys.ts` | `announcements.{all,list,detail}` |
| `shared/lib/pagination.ts` | `ANNOUNCEMENTS_PAGE_SIZE = 20` |

`useAnnouncementCrud` expõe `create`, `update` e `end`. Quando `end` ou `update` devolver 409, a lista também é invalidada,
porque o que está na tela ficou velho.

## 10.6 i18n

```
apps.app.pages.admin.announcements
  list    { title, description, create, empty, columns{message, level, status, startsAt, endsAt, actions}, end{action, confirmTitle, confirmDescription} }
  level   { info, warning }
  status  { scheduled, active, ended }
  form    { createTitle, updateTitle, fields, hints{fallback, timeZone, link}, errors, endedNotice }
  toasts  { created, updated, ended }
apps.app.pages.admin.routes.platform.announcements { list, create, update }
apps.app.pages.admin.auditTrail … actionLabels       + 3
apps.app.pages.common.account … actions              + 3
apps.app.shared.announcement { regionLabel, info, warning, learnMore, close, closed }
packages.shared.utils.apiErrors                      + 3
apps.web.pages.legal                                 cookie novo na lista
```

| Chave | pt-br | en | es |
|-------|-------|----|----|
| nome da área | Avisos | Announcements | Avisos |
| nível `info` | Informação | Information | Información |
| nível `warning` | Atenção | Attention | Atención |
| `scheduled` · `active` · `ended` | Agendado · No ar · Encerrado | Scheduled · Live · Ended | Programado · Activo · Finalizado |
| `learnMore` | Saiba mais | Learn more | Más información |

## 10.7 Documentos que acompanham

| Documento | Mudança |
|-----------|---------|
| `README.md:143` | `announcements` na linha de rotas de admin, a leitura nas do painel comum, e as listas de funcionalidades |
| `docs/SECURITY.md:20-23` | a contagem está velha: diz 69 arquivos e 48 com guard; medi 78 e 53 hoje. Com esta feature serão 82 e 57. Meça de novo com os comandos do próprio texto |
| `docs/PRE-PRODUCTION.md:587-604` | décimo cookie na tabela; "nove" vira "dez" nas duas frases |
| `docs/SUBPROCESSORS.md:33` | coleção `announcement` |
| `docs/ROPA.md` | as três ações na trilha; a coleção guarda só o id do admin |
| `docs/GLOSSARY.md` | termo "Aviso", separado de "Notificação" |

`CHANGELOG.md` fica para o `/spec --close`. `docs/SETUP.md`, `docs/FORKING.md` e os `.env.example` não mudam.

## 10.8 Ordem de implementação e commits

| # | Commit | Conteúdo |
|---|--------|----------|
| 1 | `feat(sdk): add announcement contract and audit actions` | tipos, action, registro no client, enums |
| 2 | `feat(shared): add safe link target parser` | helper e teste |
| 3 | `feat(api): add announcement repository and validation` | mapper, repositório, schema, situação, testes |
| 4 | `feat(api): add admin announcement routes` | rotas de gestão, nível de auditoria, testes |
| 5 | `feat(api): serve the active announcement` | seleção, cache, rota pública, testes |
| 6 | `test(design-system): cover warning text on cards` | dois pares de contraste |
| 7 | `feat(app): add announcement management pages` | telas, hooks, menu, títulos, testes |
| 8 | `feat(app): show the active announcement in the common panel` | helper de servidor, cookie, faixa, layout, testes |
| 9 | `feat(internationalization): add announcement copy` | textos, `apiErrors`, trilha, política de privacidade, testes |
| 10 | `docs: document admin announcements` | tabela 10.7 |
| 11 | `docs(features): admin-announcements` | artefatos do fluxo |

A ordem segue `.claude/rules/git-commits.md`. Os commits de 1 a 8 não passam no typecheck sozinhos, porque os enums e os
textos se completam só no 9. Os gates valem para a ponta da branch. Ao programar, escreva os textos antes das telas.

## 10.9 Infra e env

Nenhuma variável, nenhum índice, nenhuma regra e nenhum serviço. Um fork que atualizar não precisa configurar nada.

## 10.10 Pontos de atenção

1. **Datas como `Date`, nunca ISO, na gravação.** Um aviso gravado com string não aparece e não dá erro (10.3).
2. **O cache guarda candidatos.** Guardar o vencedor faria um aviso vencido continuar por até 30 segundos.
3. **`resolveActiveAnnouncement` não pode rejeitar.** A promessa fica solta enquanto o layout redireciona; uma rejeição ali
   vira erro não tratado.
4. **Botão de fechar:** não junte `hit-area` com `absolute`. O utilitário define `position: relative`
   (`globals.css`, `@utility hit-area`). Com 36 px, ele não é necessário.
5. **Os testes do layout comum** quebram sem o mock do helper novo.

## 11. Decisões tomadas

| # | Decisão | Regra | Produto? |
|---|---------|-------|----------|
| 1 | Fim obrigatório | spec | sim |
| 2 | Encerrar grava `endedAt` e é definitivo; encerrado não é editável | least_impact | sim |
| 3 | Sem exclusão | spec | sim |
| 4 | "Mais recente" é o que entrou no ar por último | least_impact | sim |
| 5 | Fechar o aviso da tela não mostra o próximo | spec | sim |
| 6 | Mudar o texto em qualquer idioma reabre para todos | spec | sim |
| 7 | Texto até 200 caracteres; rótulo do link fixo, "Saiba mais" | least_impact | sim |
| 8 | Nome "Avisos" no menu, entre Auditoria e Minha conta | spec | sim |
| 9 | Cookie de preferência com as 10 últimas chaves | repo_pattern | não |
| 10 | Cache de 30 s por processo, com candidatos | spec | não |
| 11 | Consulta por `endsAt` com seleção em memória, sem índice composto | least_impact | não |
| 12 | Leitura com `requireCommonPanelApi` | repo_pattern | não |
| 13 | Promessa paralela no layout com teto de 1 s, sem `Suspense` | spec | não |
| 14 | `defaultLocale` gravado no documento | least_impact | não |
| 15 | Ações de auditoria `SENSITIVE`, sem texto nem link | repo_pattern | não |
| 16 | Validador de link em `packages/shared` | repo_pattern | não |
| 17 | Seed sem aviso ativo | least_impact | não |

## 12. Perguntas em aberto

Nenhuma.
