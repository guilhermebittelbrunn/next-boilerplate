# Plano: ficha do usuário no painel do admin (`admin-user-overview`)

Spec de origem: [`specs/features/admin-user-overview.md`](../../../../specs/features/admin-user-overview.md), aprovada no
board. Problema, evidência e corte de MVP são da spec. Este plano trata do como. As decisões tomadas sem perguntar estão
em "Decisões tomadas sem você", com a alternativa descartada e a regra usada.

O que o `/develop` precisa saber antes de começar:

1. A ficha usa uma rota nova, `GET /users/:id/overview`. Não amplie `GET /users/:id`: ela alimenta a edição, devolve o
   documento inteiro e cria perfil quando recebe um uid sem cadastro (seção 1.3).
2. Vários métodos do repo parecem leitura e gravam. Use só os da tabela da seção 2.1.
3. A API decide quais blocos existem e manda `null` no que não se aplica. O app só confere `null`, sem repetir a regra.
4. A lógica das ações sai de `UsersListClient.tsx` para três componentes compartilhados. As mutations continuam no pai,
   e os testes atuais da listagem têm de passar sem alteração.
5. A ficha não mostra nem recebe IP, dispositivo, sessão ou segundo fator.

Atalho de caminho usado abaixo: `ADM` = `apps/app/app/[locale]/(authenticated)/(admin)/admin`.

## Etapa 1. Análise

### 1. Contexto

#### 1.1 Objetivo

O admin que atende um chamado abre uma pessoa e lê, numa tela só, quem ela é, o que paga, quando entrou pela última vez e
o que aconteceu com a conta. Hoje ele junta listagem, Stripe e trilha de auditoria.

#### 1.2 Escopo

Dentro, conforme a spec:

- clicar numa pessoa da lista abre a ficha com identidade, situação, formas de entrar, cadastro e último acesso;
- plano, situação da assinatura, saldo de créditos, compras e atalho para o cliente na Stripe;
- organização e papel, quando os membros estão ligados no fork;
- 10 eventos mais recentes e link para a trilha filtrada pela pessoa;
- editar, ver conta, desativar e arquivar, com as restrições da listagem.

Fora: conceder crédito, reembolsar, mudar plano, encerrar sessões, notas internas e os demais filtros da trilha na URL.

Impacto por app: `packages/sdk`, `packages/payments` (URL da Stripe), `apps/api`, `packages/internationalization` e
`apps/app` (área admin). `apps/web` e `apps/email`: N/A. Modo de produto: ambos; em `simple` o bloco de cobrança some.

#### 1.3 O que o código faz hoje, e o que mudou desde a spec

A spec foi escrita antes de 26 commits da `main`. Conferência de cada referência:

| Afirmação da spec | Código atual |
|---|---|
| `EditUserClient.tsx:102-126`, única tela por pessoa | Confere |
| `UsersListClient.tsx:86-231`, "Ver conta" só para comum, admin não desativa nem arquiva a si mesmo | Confere (`:200`, `:152`, `:221`). A seleção em lote só entrou em `entities`; a lista de usuários não tem seleção |
| `users/[id]/route.ts:101-117` já traz assinatura, acesso por compra, último acesso e cliente da Stripe | Confere, mas incompleto: a rota também aceita uid e, nesse caso, `getMergedUserByUid` cria perfil, organização, evento e notificação para uma conta do Auth sem cadastro (`apps/api/(shared)/lib/user-merge.ts:17-61`) |
| `user.ts:59-88` e `:114-136` | Confere |
| `credit.repository.ts:63`, `purchase.repository.ts:239`, `organization-member.repository.ts:58` | Confere. `listByUserId` de compras não tem `orderBy`: ordena em memória depois do `limit` |
| `audit-event.repository.ts:226-250` | Agora `:229-250` |
| Índice em `firestore.indexes.json:63-69` | Agora `:80-87`, `involvedUserIds CONTAINS` + `createdAt DESC` |
| `AuditListClient.tsx:28`, filtro só no estado | Confere |
| "Mostra a organização" | A organização não tem nome: o documento guarda só `ownerUserId`. A tela precisa identificar pelo dono |
| "Membros ligados no fork" | É a env `NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED`, lida pela API em `apps/api/(shared)/lib/organization-members.ts:5-7` |
| "Índices necessários já declarados" | Confere. A ficha não pede índice novo |

O modo da Stripe (teste ou produção) não é guardado em lugar nenhum do produto. Só o script
`apps/api/scripts/stripeSetupPlan.mjs` deduz isso, pelo prefixo da chave.

### 2. Dados (Firestore)

Nenhuma coleção, campo, índice ou regra nova. Nada é gravado ao abrir a ficha, além do carimbo de último acesso do próprio
admin que os guards já fazem.

#### 2.1 Leituras permitidas

| Dado | Método | Leituras | Observação |
|---|---|---|---|
| Perfil | `userRepository.findById(id)` | 1 | Arquivado volta `null` (`base.repository.ts:258-264`) |
| Conta do Auth | `getAuthInstance().getUser(profile.reference_id)` | Auth, não Firestore | Situação, nome, e-mail, foto, provedores |
| Nome do plano | `planLabelRepository.find(priceId)` | 1 | Cópia local; não chama a Stripe |
| Saldo | `creditRepository.getBalance(profile.id)` | 1 | Documento único; ausente vale 0. Não renova nem concede |
| Compras | `purchaseRepository.listByUserId(profile.id, 100)` | 1 por compra, até 101 | Índice de campo único, automático |
| Vínculo | `organizationMemberRepository.findByUserId(profile.id)` | 1 | Documento cuja chave é o id do perfil |
| Organização | `organizationRepository.findById(organizationId)` | 1 | Só quando o papel é `member` |
| Dono | `userRepository.findById(ownerUserId)` + `authUsersByUid([uid])` | 1 | Só quando o papel é `member` |
| Eventos | `GET /audit-events?userId=&limit=10` | até 11 | Requisição separada |

Custo típico por abertura: 5 a 7 leituras, mais as compras e os eventos, mais as do guard.

Não use nesta rota, porque gravam: `getMergedUserByUid`, `findOrCreateProfile`, `resolveOrganizationMembership`,
`ensureOrganizationMembershipQuietly` (`organization-membership.ts:72-84` cria vínculo e reivindica registros antigos).

#### 2.2 Limite de compras

A consulta não ordena no banco. Um limite baixo (10, por exemplo) devolveria 10 compras quaisquer, e não as 10 últimas. O
limite é 100 e a resposta traz `purchasesTruncated`; com `true`, a tela avisa que a lista está incompleta. Ordenar no banco
exigiria índice composto, e a spec diz que não há infra nova.

### 3. Contrato `@repo/sdk`

Ação nova `apiClient.user.overview(id)` e tipos novos em `packages/sdk/src/types/user/userOverview.ts`. Nenhum tipo
existente muda, então ninguém quebra. Código completo na seção 10.1.

### 4. API

| Situação | Resposta |
|---|---|
| Admin, pessoa existente (ativa ou desativada) | 200 com a ficha |
| Sem token ou token inválido | 401 `AUTH_INVALID_TOKEN` |
| Conta comum | 403 `ADMIN_FORBIDDEN` |
| Id inexistente, perfil arquivado, conta do Auth apagada, ou uid no lugar do id | 404 `USERS_NOT_FOUND` |
| Outra falha do Auth ou do Firestore | 500, como nas demais rotas |

Não há código de erro novo. `USERS_NOT_FOUND` já tem texto nos 3 idiomas
(`packages/internationalization/translations/packages/shared/utils.ts:31`, `:308`, `:586`).

**Quando cada bloco existe:**

- `billing` é `null` quando `isBillingEnabled()` é falso (`apps/api/(shared)/lib/billing.ts:33-39`). A função já junta
  modo `subscription`, as duas chaves da Stripe e a URL do app. Com `null`, a rota não lê créditos, compras nem nome do
  plano.
- `billing` também é `null` para perfil `ADMIN` sem `stripeCustomerId` e sem `subscription`. Admin não assina. Quem foi
  promovido depois de pagar mantém o bloco.
- Pessoa comum com cobrança ligada e nada comprado recebe `billing` preenchido, com `subscription: null`, saldo 0 e
  `purchases: []`.
- `organization` é `null` quando os membros estão desligados ou quando não há vínculo. Admin que nunca teve vínculo cai
  aqui.

**Endereço da Stripe.** Montado no servidor, em `packages/payments`, pelo prefixo da chave secreta: `sk_test_`/`rk_test_`
abrem `https://dashboard.stripe.com/test/customers/{id}`; `sk_live_`/`rk_live_` abrem
`https://dashboard.stripe.com/customers/{id}`. Outro prefixo resulta em `null`, e o botão não aparece. A API devolve só o
endereço pronto; a chave e o modo não saem.

### 5. Front-end

#### 5.1 Rota e arquivos

`/admin/users/[id]`. Os segmentos estáticos `create` e `edit` vencem o dinâmico no App Router. O item "Usuários" da barra
lateral continua marcado, porque `isNavUrlActive` aceita subcaminhos (`apps/app/shared/lib/navActive.ts`).

`page.tsx` faz prefetch da ficha com o cliente de servidor, como em `edit/[id]/page.tsx`, e pula o prefetch sob
personificação. Os eventos não entram no prefetch: carregam depois, no cliente.

#### 5.2 Direção visual

Propósito da tela: operar. Quem vence é o nome da pessoa, no `h1`. O resto é leitura, com um acento só (o `--primary` dos
links). Segue `docs/DESIGN.md`: sem cartão dentro de cartão, sem animação nova, tokens apenas.

- `Header` com migalhas Início > Usuários e, na página atual, "Ficha do usuário".
- `Container width="narrow"` com `PageHeader`: título = `displayName`, senão e-mail, senão "Ficha do usuário"; à direita,
  o menu de ações da listagem.
- Pilha `gap-6` de `SettingsSection headingLevel={2}`, nesta ordem: Conta, Cobrança, Equipe, Eventos recentes.
- Pares rótulo e valor em `<dl>`: uma coluna no celular, duas a partir de `sm`. Valores longos com
  `[overflow-wrap:anywhere]`.
- Tabelas dentro das seções com `variant="flush"`; rolam na horizontal dentro da seção, nunca a página.

| Bloco | Conteúdo |
|---|---|
| Conta | `RecordAvatar`, e-mail, tipo (`Badge`), situação (`Switch` + texto Ativo/Desativado), formas de entrar, cadastro, último acesso |
| Cobrança | Assinatura (plano, situação em `Badge`, preço, renovação/término/fim do teste), aviso de pagamento em compensação, saldo de créditos, tabela de compras (só se houver), "Abrir na Stripe" (só se houver endereço) |
| Equipe | "Equipe de {nome}", papel, data de entrada |
| Eventos recentes | Quando, ação, autor, nível; link "Ver na auditoria" |

Tela nova: `users/[id]` (o `/develop` passa pela skill `hallmark`, com `docs/DESIGN.md` como sistema travado). O `/test`
audita com `/impeccable audit` a ficha e a listagem.

#### 5.3 Estados

| Bloco | Carregando | Vazio | Erro |
|---|---|---|---|
| Ficha | `loading.tsx` com `PageSkeleton`; no cliente, `loading` do `Container` | N/A | `loadError` do `Container` com "Tentar de novo". Para `USERS_NOT_FOUND`, texto do `apiErrors` |
| Assinatura | com a ficha | "Sem assinatura" | com a ficha |
| Compras | com a ficha | tabela omitida | com a ficha |
| Eventos | esqueleto da `Table` | "Nenhum evento registrado." | `LoadErrorState` só naquele bloco, com nova tentativa |

#### 5.4 Ações

A lógica está hoje dentro das colunas de `UsersListClient.tsx`. Ela vai para `ADM/(pages)/users/(components)/`:
`UserActionsMenu`, `UserStatusSwitch` e `UserLastAccess`. Restrições preservadas: na própria conta o `Switch` fica travado e
não há "Arquivar"; "Ver conta" só aparece para usuário comum.

- **Desativar**: o toggle do `useUserCrud` é otimista sobre a lista e o detalhe. Passa a atualizar e desfazer também a
  query da ficha. Continua sem `invalidateQueries` de usuários. A ficha invalida só os próprios eventos recentes.
- **Arquivar**: depois do sucesso, `router.replace` para a listagem, porque a ficha passa a responder 404. O
  `deleteUserMutation` espera `invalidateQueries(users.all)` (`useUserCrud.tsx:144-147`), que buscaria de novo a ficha
  aberta e receberia 404. Por isso a query da ficha fica desligada enquanto o arquivamento está em andamento ou concluído.
- **Editar**: abre a edição com `?from=overview`; salvar e voltar retornam à ficha. Vindo da lista, nada muda.
- **Ver conta**: `setPanelEnvironment` já navega e registra a personificação.

#### 5.5 Entrada pela listagem

O nome vira `next/link`. Sem nome, o link vai no e-mail; sem os dois, o texto "Não informado" fica visível e é o link. Um
link por linha, alcançável por Tab. A linha inteira não é clicável: ela já contém `Switch` e menu.

#### 5.6 Trilha filtrada pela URL

`/admin/audit?userId=<id do perfil>`. Hoje o filtro mora em `useState` (`AuditListClient.tsx:28`) e no formulário
(`AuditFilters.tsx:50-53`), e o hook já aceita `userId`. A mudança: a `page.tsx` lê e valida o parâmetro, faz o prefetch
com ele e passa `initialUserId`. Aplicar ou limpar atualiza só o `userId` da URL pela History API, o mesmo recurso de
`AccountTabs.tsx:76`. Período e nível seguem fora da URL.

O `Select` mostra o placeholder "Todos os usuários" quando o valor não está nas opções (`select/index.tsx`,
`resolveSelectValue`). Isso aconteceria enquanto a lista carrega e com pessoa arquivada, e a tela diria "todos" filtrando
uma. O formulário acrescenta uma opção com o id nesses casos.

#### 5.7 i18n

Textos novos em `admin/users.ts` (`overview`) e `admin/routes/index.ts`. O resto reaproveita chaves existentes. O
dicionário enviado ao navegador é por app (`packages/internationalization/clientDictionary.ts`) e inclui
`apps.app` inteiro, então a tela do admin pode ler `pages.common.account` e `pages.common.organization`. A publicação
seletiva de idiomas não muda a obrigação: as chaves existem nos 3.

Datas com `useFormatDisplayDateTime()`, que usa o fuso de exibição. Não use `formatPeriodEnd`: ela formata no fuso do
processo e, numa página com prefetch, servidor e navegador podem escrever dias diferentes. Dinheiro com `formatPlanPrice` e
`describePlanPrice`; créditos com `Intl.NumberFormat(locale)`.

### 6. Autorização e segurança

- `requireAdminApi` na rota nova; `requireAdmin` no layout do app já cobre a página.
- O guard de admin deixa leituras abertas sob personificação e recusa escritas. O layout admin redireciona quem está
  personificando, então a ficha não abre nesse estado.
- Resposta montada campo a campo, nunca por espalhamento do documento.
- **Não saem na resposta**: `customClaims`, `tokensValidAfterTime`, `preferences`, `lifecycleEmails`, `onboarding`,
  `entitlements`, `purchaseAccess`, telefone, uid e e-mail de cada provedor, `subscriptionId`, ids de preço e produto da
  assinatura, chave ou modo da Stripe, IP, dispositivo, sessões e segundo fator.
- O id do cliente aparece só dentro do endereço da Stripe.
- `AuditEventDTO` não tem IP nem dispositivo (`apps/api/(shared)/mappers/audit-event.mapper.ts`), então o bloco de
  eventos não vaza nenhum dos dois.
- Link externo com `target="_blank"` e `rel="noopener noreferrer"`.
- `userId` da URL da trilha é validado na página (texto, 1 a 128 caracteres) e de novo na API
  (`apps/api/(shared)/validation/audit.schema.ts:30`).
- Abrir a ficha não gera evento de auditoria, como hoje na listagem e na edição.

### 7. Testes (Vitest)

Todos unitários. Nenhum precisa de emulador: não há consulta, índice ou regra nova.

| Arquivo | Prova |
|---|---|
| `packages/payments/__tests__/stripeDashboard.test.ts` | `sk_test_`, `rk_test_`, `sk_live_`, `rk_live_`; prefixo desconhecido, chave ausente e cliente vazio dão `null`; id codificado |
| `packages/sdk/__tests__/userOverviewAction.test.ts` | método e caminho |
| `apps/api/__tests__/userOverviewRoute.test.ts` | lista exata de chaves em cada nível da resposta, com documento e conta cheios de campos sensíveis; 401 e 403; 404 para inexistente, arquivado e sem conta no Auth; erro diferente do Auth não vira 404; id que é uid responde 404 sem criar perfil; desativado responde 200; cobrança desligada não chama os repositórios de cobrança; admin sem e com histórico de cobrança; membros ligados/desligados; dono, membro, dono arquivado, sem vínculo; compras truncadas |
| `apps/app/__tests__/userOverviewClient.test.tsx` | blocos ausentes com `null`; "Sem assinatura" sem tabela; erro dos eventos não derruba a ficha; própria conta sem arquivar e com `Switch` travado; admin sem "Ver conta"; arquivar navega para a lista; falha ao arquivar mantém a tela; link da trilha com o id |
| `apps/app/__tests__/useUserCrudOverviewCache.test.tsx` | toggle atualiza a ficha em cache, desfaz no erro e mantém em `USERS_SESSIONS_NOT_REVOKED` |
| `apps/app/__tests__/usersListOverviewLink.test.tsx` | link no nome, no e-mail e no texto de ausência; um por linha |
| `apps/app/__tests__/auditUserParam.test.tsx` | parâmetro ausente, repetido, vazio e longo; filtro inicial aplicado; pessoa fora das opções; limpar remove o parâmetro |
| `apps/app/__tests__/editUserReturn.test.tsx` | salvar e voltar com e sem `returnToOverview` |

`panelTitles.test.ts` reprova a tela sem registro. A paridade de i18n cobre as chaves. Os testes atuais que tocam a
listagem, o `useUserCrud`, a edição e a auditoria devem passar sem edição.

### 8. O que o `/test` percorre

Base: emulador, `pt-br` completo e as telas de ficha em `en` e `es`; claro, escuro e celular (390 px).

1. Lista > clique no nome > ficha de pessoa comum sem assinatura. Repetir só com teclado.
2. Ficha com assinatura ativa, créditos e compras. Semeie `subscription`, `stripeCustomerId`, `creditBalance/{id}`,
   `planLabel/{priceId}` e documentos de compra no emulador. Para ligar a cobrança bastam valores fictícios com prefixo
   `sk_test_` e `whsec_` na env da API; a ficha não chama a Stripe. Confira o `href`, sem abrir.
3. Cobrança desligada e modo `simple`: o bloco some.
4. Membros ligados: dono e membro. Membros desligados: o bloco some.
5. Própria conta do admin: sem arquivar, `Switch` travado.
6. Desativar e reativar na ficha, depois voltar à lista e conferir o estado.
7. Arquivar: confirmação, volta à lista, pessoa ausente; abrir o endereço antigo mostra o erro de usuário não encontrado.
8. Eventos: "Ver na auditoria" abre filtrado; recarregar mantém; limpar tira o parâmetro; menu lateral abre sem filtro.
9. Falha dos eventos: interceptar `GET /audit-events` com 503 `PAGINATION_INDEX_MISSING` no navegador.
10. Editar a partir da ficha e da lista: conferir para onde cada uma volta.
11. Pior caso: nome de 100 caracteres sem espaço, pessoa sem nome, e-mail longo.

Peça `/impeccable audit` da ficha e da listagem.

### 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Abrir a ficha pela listagem**
  Clicar no nome de uma pessoa em `/admin/users` abre `/admin/users/{id}`. O link é alcançável por Tab e abre com Enter. Sem
  nome, o link fica no e-mail; sem nome e sem e-mail, fica no texto "Não informado". `Switch` e menu da linha continuam
  funcionando sem abrir a ficha.

- [ ] **Identidade e acesso**
  A ficha mostra nome, e-mail, tipo, situação, formas de entrar, data de cadastro e último acesso. Quando só existe a data
  do provedor, ela aparece em itálico com a indicação de valor aproximado, como na listagem. Quem nunca entrou aparece como
  "Nunca acessou".

- [ ] **Pessoa desativada**
  A ficha de uma conta desativada abre normalmente e mostra "Desativado". O admin consegue reativar dali.

- [ ] **Assinatura**
  Com assinatura, a ficha mostra nome do plano, situação, preço e a data certa: renovação, término quando há cancelamento
  agendado, ou fim do teste. Sem o nome do plano salvo, aparece "Plano contratado". Sem valor na assinatura, a linha de preço
  não aparece.

- [ ] **Pessoa sem nada comprado**
  Com a cobrança ligada, quem não tem assinatura, créditos nem compras vê "Sem assinatura" e saldo 0. A tabela de compras
  não aparece e nenhum bloco fica vazio.

- [ ] **Compras e créditos**
  O saldo segue o idioma e pode ser negativo depois de um estorno. As compras aparecem da mais nova para a mais antiga, com
  valor, data e situação. Acima de 100 compras, a tela avisa que a lista está incompleta.

- [ ] **Atalho da Stripe no ambiente certo**
  Com chave de teste, "Abrir na Stripe" aponta para `/test/customers/{id}`; com chave de produção, para `/customers/{id}`. O
  link abre em outra aba. Pessoa sem cliente na Stripe não tem o atalho.

- [ ] **Cobrança não configurada**
  Sem as chaves da Stripe ou no modo `simple`, o bloco de cobrança não existe na tela. A API devolve `billing: null` e não
  consulta créditos nem compras.

- [ ] **Ficha de um administrador**
  Um admin que nunca pagou não tem bloco de cobrança. Um admin promovido depois de assinar mantém o bloco. "Ver conta" não
  aparece em nenhum dos dois casos.

- [ ] **Equipe e papel**
  Com os membros ligados, a ficha mostra de quem é a equipe, o papel e a data de entrada. Para um membro, o nome do dono leva
  à ficha dele. Se o dono foi arquivado, aparece "Conta indisponível", sem link. Com os membros desligados ou sem vínculo, o
  bloco não aparece, e abrir a ficha não cria vínculo.

- [ ] **Eventos recentes**
  A ficha lista até 10 eventos em que a pessoa foi autora ou alvo, do mais novo ao mais antigo. Sem eventos, aparece "Nenhum
  evento registrado.". A lista não mostra IP nem dispositivo.

- [ ] **Falha isolada dos eventos**
  Se a leitura dos eventos falhar, inclusive com `PAGINATION_INDEX_MISSING`, o erro fica dentro do bloco, com opção de
  tentar de novo. Conta, cobrança e equipe continuam visíveis.

- [ ] **Trilha filtrada pela pessoa**
  "Ver na auditoria" abre a trilha com a pessoa selecionada no filtro e só os eventos dela. Recarregar mantém o filtro. Limpar
  mostra todos e tira o parâmetro da URL. Parâmetro vazio, repetido ou com mais de 128 caracteres é ignorado.

- [ ] **Desativar pela ficha**
  O `Switch` muda na hora e volta ao estado anterior se a API recusar. Com `USERS_SESSIONS_NOT_REVOKED`, a conta continua
  mostrada como desativada, porque o servidor já a desativou. A listagem mostra o mesmo estado ao voltar.

- [ ] **Arquivar pela ficha**
  A confirmação usa o texto da listagem. Com sucesso, a tela volta para a listagem sem mostrar erro de carregamento no
  caminho. Com `USERS_DELETE_ORGANIZATION_HAS_MEMBERS` ou `USERS_DELETE_BILLING_FAILED`, o admin continua na ficha e vê a
  mensagem.

- [ ] **Restrições sobre a própria conta**
  Na própria ficha, o admin não vê "Arquivar" e o `Switch` fica travado, com a explicação. A API mantém a recusa
  `USERS_SELF_LOCKOUT_FORBIDDEN` se a chamada for feita direto.

- [ ] **Editar e voltar**
  Editar a partir da ficha e salvar, ou voltar, retorna à ficha com o dado novo. Pela listagem, a edição continua voltando
  para a listagem.

- [ ] **Usuário inexistente ou arquivado**
  Abrir a ficha de um id inexistente ou arquivado mostra "Usuário não encontrado." no lugar do conteúdo. A API responde 404
  `USERS_NOT_FOUND` e não cria perfil, mesmo que o id seja o uid de uma conta do Auth.

- [ ] **Acesso negado a conta comum**
  Uma conta comum que chama `GET /users/{id}/overview` recebe 403 `ADMIN_FORBIDDEN`. Sem token válido, 401
  `AUTH_INVALID_TOKEN`.

- [ ] **Dados fora da resposta**
  O corpo da resposta não traz nenhum campo da lista da seção 6. A conferência é feita no corpo da requisição, e não só na
  tela.

- [ ] **Idiomas, temas e celular**
  A ficha não tem texto solto nem chave faltando em `pt-br`, `en` e `es`. Em 390 px a página não rola na horizontal; só as
  tabelas rolam, dentro do próprio bloco. Claro e escuro têm contraste legível.

## Etapa 2. Blueprint técnico

### 10.1 SDK

`packages/sdk/src/types/user/userOverview.ts` (novo, exportado em `types/user/index.ts`):

```ts
import type { OrganizationRole } from "../organization";
import type { SubscriptionStateDTO } from "../payments/payments";
import type { PurchaseDTO } from "../payments/purchase";
import type { UserType } from "./user";

export type UserOverviewAccountDTO = {
    id: string;
    uid: string;
    reference_id: string;
    type: UserType;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    disabled: boolean;
    createdAt: string | null;
    lastAccessAt: string | null;
    /** Last token refresh seen by the provider, an approximation for profiles with no stamp. */
    lastTokenRefreshAt: string | null;
    signInProviderIds: string[];
};

export type UserOverviewSubscriptionDTO = Pick<
    SubscriptionStateDTO,
    | "status"
    | "unitAmount"
    | "currency"
    | "interval"
    | "intervalCount"
    | "currentPeriodEnd"
    | "cancelAtPeriodEnd"
> & {
    planName: string | null;
    trialEnd: string | null;
};

export type UserOverviewBillingDTO = {
    subscription: UserOverviewSubscriptionDTO | null;
    paymentPending: boolean;
    creditBalance: number;
    purchases: PurchaseDTO[];
    purchasesTruncated: boolean;
    stripeCustomerUrl: string | null;
};

export type UserOverviewOrganizationDTO = {
    role: OrganizationRole;
    joinedAt: string;
    /** Filled only for a member; `null` when the owner's account is gone or archived. */
    owner: {
        id: string;
        displayName: string | null;
        email: string | null;
    } | null;
};

/** A block is `null` when it does not apply to this person or is switched off in the fork. */
export type UserOverviewDTO = {
    user: UserOverviewAccountDTO;
    billing: UserOverviewBillingDTO | null;
    organization: UserOverviewOrganizationDTO | null;
};
```

`OrganizationRole` está em `packages/sdk/src/types/organization/organization.ts:73`.

`packages/sdk/src/actions/user/user/action.ts`:

```ts
async overview(id: string): Promise<UserOverviewDTO> {
    const { data } = await this.client.request<Response<UserOverviewDTO>>({
        url: `/users/${id}/overview`,
        method: "GET",
    });

    return data.data;
}
```

### 10.2 `packages/payments`

`packages/payments/dashboard.ts` (novo, função pura, sem `server-only`, para o teste importar direto):

```ts
const DASHBOARD_ORIGIN = "https://dashboard.stripe.com";
const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;

/** `null` when the key does not say which mode it belongs to, so no link opens the wrong one. */
export function stripeCustomerUrl(
    secretKey: string | undefined,
    customerId: string | null | undefined
): string | null {
    if (!(secretKey && customerId)) {
        return null;
    }
    const path = `customers/${encodeURIComponent(customerId)}`;
    if (TEST_KEY.test(secretKey)) {
        return `${DASHBOARD_ORIGIN}/test/${path}`;
    }
    return LIVE_KEY.test(secretKey) ? `${DASHBOARD_ORIGIN}/${path}` : null;
}
```

`packages/payments/index.ts`:

```ts
export const getStripeCustomerUrl = (
    customerId: string | null | undefined
): string | null => stripeCustomerUrl(keys().STRIPE_SECRET_KEY, customerId);
```

Testes da API que mockam `@repo/payments` com objeto fechado só quebram se importarem a rota nova.

### 10.3 API

`apps/api/app/(routes)/users/[id]/overview/route.ts` (novo):

```ts
export const GET = requireAdminApi<RouteIdParamsContext>(async (_req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const overview = await buildUserOverview(id);

    if (!overview) {
        return Response.json(
            { error: { code: "USERS_NOT_FOUND" } },
            { status: HTTP_STATUS.NOT_FOUND }
        );
    }

    return Response.json({ data: overview });
});
```

`apps/api/(shared)/lib/user-overview.ts` (novo):

```ts
const OVERVIEW_MAX_PURCHASES = 100;

const isoOrNull = (value: unknown): string | null =>
    readFirestoreInstant(value)?.toISOString() ?? null;

async function findAuthUser(uid: string): Promise<UserRecord | null> {
    try {
        return await getAuthInstance().getUser(uid);
    } catch (error) {
        if (adminErrorCodeOf(error) === "auth/user-not-found") {
            return null;
        }
        throw error;
    }
}

function describeAccount(profile: UserDTO, auth: UserRecord): UserOverviewAccountDTO {
    return {
        id: profile.id,
        uid: auth.uid,
        reference_id: profile.reference_id,
        type: profile.type,
        displayName: auth.displayName ?? null,
        email: auth.email ?? null,
        photoURL: auth.photoURL ?? null,
        disabled: auth.disabled,
        createdAt:
            isoOrNull(profile.createdAt) ?? isoOrNull(auth.metadata.creationTime),
        lastAccessAt: isoOrNull(profile.lastAccessAt),
        lastTokenRefreshAt: isoOrNull(auth.metadata.lastRefreshTime),
        signInProviderIds: auth.providerData.map(({ providerId }) => providerId),
    };
}

async function describeSubscription(
    subscription: UserDTO["subscription"]
): Promise<UserOverviewSubscriptionDTO | null> {
    if (!subscription) {
        return null;
    }
    const label = subscription.priceId
        ? await planLabelRepository.find(subscription.priceId)
        : null;
    return {
        status: subscription.status,
        planName: label?.name ?? null,
        unitAmount: subscription.unitAmount,
        currency: subscription.currency,
        interval: subscription.interval,
        intervalCount: subscription.intervalCount,
        currentPeriodEnd: isoOrNull(subscription.currentPeriodEnd),
        trialEnd: isoOrNull(subscription.trialEnd),
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    };
}

async function describeBilling(profile: UserDTO, now: Date) {
    const neverBilled = !(profile.stripeCustomerId || profile.subscription);
    if (
        !isBillingEnabled() ||
        (profile.type === UserType.ADMIN && neverBilled)
    ) {
        return null;
    }
    const [subscription, creditBalance, purchases] = await Promise.all([
        describeSubscription(profile.subscription),
        creditRepository.getBalance(profile.id),
        purchaseRepository.listByUserId(profile.id, OVERVIEW_MAX_PURCHASES),
    ]);
    return {
        subscription,
        paymentPending: isCheckoutPaymentPending(profile.checkoutPayment, now),
        creditBalance,
        purchases: purchases.items,
        purchasesTruncated: purchases.truncated,
        stripeCustomerUrl: getStripeCustomerUrl(profile.stripeCustomerId),
    };
}

async function describeOwner(organizationId: string) {
    const organization = await organizationRepository.findById(organizationId);
    const owner = organization
        ? await userRepository.findById(organization.ownerUserId)
        : null;
    if (!owner) {
        return null;
    }
    const auth = (await authUsersByUid([owner.reference_id])).get(owner.reference_id);
    return auth ? { id: owner.id, ...auth } : null;
}

async function describeOrganization(profileId: string) {
    if (!isOrganizationMembersEnabled()) {
        return null;
    }
    const membership = await organizationMemberRepository.findByUserId(profileId);
    if (!membership) {
        return null;
    }
    return {
        role: membership.role,
        joinedAt: membership.joinedAt,
        owner:
            membership.role === "member"
                ? await describeOwner(membership.organizationId)
                : null,
    };
}

export async function buildUserOverview(
    id: string,
    now: Date = new Date()
): Promise<UserOverviewDTO | null> {
    const profile = await userRepository.findById(id);
    const auth = profile ? await findAuthUser(profile.reference_id) : null;
    if (!(profile && auth)) {
        return null;
    }
    const [billing, organization] = await Promise.all([
        describeBilling(profile, now),
        describeOrganization(profile.id),
    ]);
    return { user: describeAccount(profile, auth), billing, organization };
}
```

`PurchaseDTO` já é público (é o que a própria pessoa recebe em `/payments/purchases`) e não traz segredo. Anote o tipo de
retorno de cada função com o DTO correspondente.

Exemplo de resposta:

```json
{
  "data": {
    "user": {
      "id": "profile-1",
      "uid": "uid-1",
      "reference_id": "uid-1",
      "type": "common",
      "displayName": "Ana Souza",
      "email": "ana@example.com",
      "photoURL": null,
      "disabled": false,
      "createdAt": "2026-03-01T10:00:00.000Z",
      "lastAccessAt": "2026-12-28T18:20:00.000Z",
      "lastTokenRefreshAt": "2026-12-28T18:19:00.000Z",
      "signInProviderIds": ["password", "google.com"]
    },
    "billing": {
      "subscription": {
        "status": "active",
        "planName": "Pro",
        "unitAmount": 5800,
        "currency": "brl",
        "interval": "month",
        "intervalCount": 1,
        "currentPeriodEnd": "2027-01-12T00:00:00.000Z",
        "trialEnd": null,
        "cancelAtPeriodEnd": false
      },
      "paymentPending": false,
      "creditBalance": 120,
      "purchases": [],
      "purchasesTruncated": false,
      "stripeCustomerUrl": "https://dashboard.stripe.com/test/customers/cus_123"
    },
    "organization": {
      "role": "owner",
      "joinedAt": "2026-03-01T10:00:00.000Z",
      "owner": null
    }
  }
}
```

O modelo de teste é `apps/api/__tests__/mergedUserPayload.test.ts`: mocka `resolve-api-actor`, `@repo/auth/server`, os
repositórios, `@repo/payments` e `@/env`, e importa a rota depois. Compare `Object.keys(...).sort()` com a lista exata em
cada nível.

### 10.4 App: chaves, rotas e auxiliares

```ts
// shared/lib/queryKeys.ts
auditEvents: {
    // ...
    recentByUser: (userId: string) =>
        [...queryKeys.auditEvents.all, "recentByUser", userId] as const,
},
users: {
    // ...
    overview: (id: string) => [...queryKeys.users.all, "overview", id] as const,
},

// shared/lib/pagination.ts
export const USER_RECENT_EVENTS_LIMIT = 10;

// ADM/paths.ts
users: {
    overview: (id: string) => ({
        label: dictionary?.apps.app.pages.admin.routes.platform.users.overview,
        url: buildPath(`/admin/users/${id}`),
    }),
},
audit: {
    byUser: (userId: string) =>
        buildPath(`/admin/audit?userId=${encodeURIComponent(userId)}`),
},

// shared/lib/panelTitles.ts
"/admin/users/[id]": (dictionary: Dictionary) =>
    dictionary.apps.app.pages.admin.routes.platform.users.overview,
```

`recentByUser` não pode reusar `auditEvents.list(...)`: aquela chave guarda páginas de uma infinite query, com outro
formato.

Auxiliares extraídos da conta para `apps/app/shared/lib/`, com os componentes de origem passando a importá-los:

| De | Para |
|---|---|
| `AccountPurchasesSection.tsx:28-36` (`STATUS_BADGE`) | `billingStatus.ts` → `PURCHASE_STATUS_BADGE` |
| `AccountBillingPanel.tsx:48-66` (`PAYMENT_ISSUE_STATUSES`, `badgeVariantFor`) | `billingStatus.ts` → `PAYMENT_ISSUE_STATUSES`, `subscriptionBadgeVariant` |
| `AccountSignInMethodsPanel.tsx:61-69` (`labelOf`) | `signInMethods.ts` → `signInMethodLabel(providerId, labels)` |

### 10.5 App: árvore de arquivos

```
ADM/(pages)/users/
  (components)/
    UserActionsMenu.tsx            novo
    UserStatusSwitch.tsx           novo
    UserLastAccess.tsx             novo
  (hooks)/
    useFindUserOverviewById.tsx    novo
    useListUserRecentEvents.tsx    novo
    useUserCrud.tsx                altera
  (pages)/
    (home)/UsersListClient.tsx     altera
    [id]/
      page.tsx                     novo
      loading.tsx                  novo
      UserOverviewClient.tsx       novo
      (components)/
        UserOverviewField.tsx      novo, par dt/dd
        UserAccountSection.tsx     novo
        UserBillingSection.tsx     novo
        UserOrganizationSection.tsx novo
        UserRecentEventsSection.tsx novo
    edit/[id]/page.tsx             altera
    edit/[id]/EditUserClient.tsx   altera
ADM/(pages)/audit/
  (validations)/auditUserParam.ts  novo
  (components)/AuditFilters.tsx    altera
  (components)/AuditLevelBadge.tsx novo, extraído de AuditListClient.tsx
  (pages)/(home)/page.tsx          altera
  (pages)/(home)/AuditListClient.tsx altera
apps/app/shared/components/ui/PageHeader.tsx   altera: [overflow-wrap:anywhere] no h1
```

### 10.6 App: hooks

```tsx
// useFindUserOverviewById.tsx
export function findUserOverviewById(id?: string) {
    return id ? apiClient.user.overview(id) : undefined;
}

export const useFindUserOverviewById = (
    id?: string,
    { enabled = true }: { enabled?: boolean } = {}
) =>
    useAuthorizedQuery({
        queryKey: queryKeys.users.overview(id ?? ""),
        queryFn: () => apiClient.user.overview(id as string),
        enabled: Boolean(id) && enabled,
    });
```

Copie a forma exata de `useFindUserById.tsx`, incluindo o tratamento do id ausente.

```tsx
// useListUserRecentEvents.tsx
export function fetchUserRecentEvents(userId: string) {
    return apiClient.audit.list({ userId, limit: USER_RECENT_EVENTS_LIMIT });
}

export const useListUserRecentEvents = (userId: string) =>
    useAuthorizedQuery({
        queryKey: queryKeys.auditEvents.recentByUser(userId),
        queryFn: () => fetchUserRecentEvents(userId),
        staleTime: 0,
    });
```

`useUserCrud.tsx`, no `toggleUserStatusMutation`:

```diff
+await queryClient.cancelQueries({ queryKey: queryKeys.users.overview(input.id) });
+const previousOverview = queryClient.getQueryData<UserOverviewDTO>(
+    queryKeys.users.overview(input.id)
+);
+queryClient.setQueryData<UserOverviewDTO>(
+    queryKeys.users.overview(input.id),
+    (old) =>
+        old
+            ? { ...old, user: { ...old.user, disabled: input.disabled } }
+            : old
+);
-return { previousList, previousDetail };
+return { previousList, previousDetail, previousOverview };
```

No `onError`, depois do retorno antecipado de `SESSIONS_NOT_REVOKED`, restaure `previousOverview` como os outros dois.
`updateUserMutation` já invalida `users.all`, que cobre a ficha.

### 10.7 App: componentes compartilhados

```tsx
type UserActionsMenuProps = {
    user: Pick<
        UserWithAuthDTO,
        "id" | "uid" | "type" | "reference_id" | "displayName" | "email"
    >;
    editUrl: string;
    onArchive: () => unknown;
};
```

- `UserActionsMenu` move o JSX de `UsersListClient.tsx:192-228`. Usa `useAuth`, `useAuthRequestPanel` e `useRouter`
  internamente. Mantenha `key: "view-account"` e os `deleteLabels`: os testes `usersListViewAccount` e
  `usersListArchiveLabels` conferem as props do `ActionsMenu`.
- `UserStatusSwitch` move `:144-172`. Props: `user` (`id`, `uid`, `disabled`, `displayName`, `email`), `pending` e
  `onToggle(disabled: boolean)`.
- `UserLastAccess` move `:58-84`. Props: `lastAccessAt` e `lastTokenRefreshAt`, ambos `string | Date | null | undefined`. A
  lista passa `record.metadata?.lastRefreshTime`.

`isOwnAccount` = `user.uid === signedInUser?.uid`.

Coluna do nome na listagem:

```tsx
const nameLinkClassName =
    "rounded-sm underline decoration-muted-foreground/40 underline-offset-4 outline-none hover:decoration-current focus-visible:ring-[3px] focus-visible:ring-ring/40";

<Link className={nameLinkClassName} href={routes.users.overview(record.id).url} prefetch={false}>
    {value}
</Link>
```

O `prefetch={false}` evita uma requisição por linha visível em produção. A regra de onde o link fica:

| Nome | E-mail | Coluna nome | Coluna e-mail |
|---|---|---|---|
| sim | qualquer | link com o nome | texto |
| não | sim | `missingName` em `sr-only`, como hoje | link com o e-mail |
| não | não | link visível com `missingName` | `—`, como hoje |

### 10.8 App: tela

`page.tsx` segue `edit/[id]/page.tsx`, com `queryKeys.users.overview(id)`, `client.user.overview(id)` e
`export const generateMetadata = panelPageMetadata("/admin/users/[id]")`.

```tsx
export function UserOverviewClient() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { dictionary, locale } = getDictionary();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const { deleteUserMutation, toggleUserStatusMutation } = useUserCrud();

    // The archived profile answers 404, and archiving refetches every active user query.
    const archiving = deleteUserMutation.isPending || deleteUserMutation.isSuccess;
    const { data: overview, isLoading, error, refetch, isFetching } =
        useFindUserOverviewById(id, { enabled: !archiving });

    const archive = async () => {
        await deleteUserMutation.mutateAsync(id);
        router.replace(routes.users.list.url);
    };

    const toggleStatus = (disabled: boolean) =>
        toggleUserStatusMutation.mutate(
            { id, disabled },
            {
                onSettled: () =>
                    queryClient.invalidateQueries({
                        queryKey: queryKeys.auditEvents.recentByUser(id),
                    }),
            }
        );
    // ...
}
```

- `ActionsMenu` espera a promessa de `onDelete` e engole a rejeição (`action-menu.tsx`, `confirmDelete`). O `onError` do
  hook já mostra o toast, então `archive` não precisa de `try`.
- `loadError`: `error ? handleClientError(new FormattedError(error, locale)) : null`, como em `AuditListClient.tsx:44-46`.
  Só mostre o erro quando não houver `overview` em cache.
- `editUrl`: `` `${routes.users.update(id).url}?from=overview` ``.
- `UserBillingSection` e `UserOrganizationSection` só são montadas quando o bloco não é `null`.

Cobrança, regra da data (mesma de `AccountBillingPanel.tsx:160-173`): `trialing` com `trialEnd` e sem cancelamento usa
`trialEndsOn`; `cancelAtPeriodEnd` usa `endsOn`; senão `renewsOn`. Para assinatura fora de
`LIVE_SUBSCRIPTION_STATUSES` (cancelada, expirada, incompleta), não mostre data: "Renova em" seria falso.

Saldo negativo em `text-destructive`. Não use `credits.negativeHint` nem `pastDueHint`: falam com o cliente.

Equipe: para `owner`, "Equipe de {name}" com o nome (ou e-mail) da própria pessoa, sem link. Para `member` com `owner`, o
mesmo texto com o nome do dono e link para a ficha dele. Para `member` com `owner: null`, "Conta indisponível".

Eventos: `Table variant="flush"`, `pagination={false}`, sem busca. Colunas `createdAt`, `action`, `actorLabel`, `level`,
com os textos de `admin.auditTrail.list`. O `Badge` de nível repete `AuditListClient.tsx:76-86`; extraia para
`ADM/(pages)/audit/(components)/AuditLevelBadge.tsx` e use nos dois. O link "Ver na auditoria" aparece mesmo quando o bloco
falha.

Link da Stripe: `<Button asChild variant="outline">` com `<a href target="_blank" rel="noopener noreferrer">` e
`<span className="sr-only">` com `dictionary.apps.app.shared.siteLink.opensInNewTab`, como em `AnnouncementBanner.tsx:67-72`.

`loading.tsx`: `<PageSkeleton actions width="narrow">` com três `Skeleton` `w-full rounded-xl` (`h-72`, `h-56`, `h-80`) em
`gap-6`.

### 10.9 App: edição

```diff
 type EditUserPageProps = {
     params: Promise<{ id: string }>;
+    searchParams: Promise<{ from?: string | string[] }>;
 };
-<EditUserClient />
+<EditUserClient returnToOverview={(await searchParams).from === "overview"} />
```

Em `EditUserClient({ returnToOverview = false })`:
`const returnUrl = returnToOverview ? routes.users.overview(id).url : routes.users.list.url`, usado em `:76` e `:122`. O
valor da query só escolhe entre dois caminhos internos; nada dela vira URL.

### 10.10 App: auditoria

```ts
// (validations)/auditUserParam.ts
const USER_ID_MAX = 128;

export function parseAuditUserParam(
    value: string | string[] | undefined
): string | undefined {
    if (typeof value !== "string") {
        return;
    }
    const userId = value.trim();
    return userId && userId.length <= USER_ID_MAX ? userId : undefined;
}
```

`page.tsx`:

```diff
+const initialUserId = parseAuditUserParam((await searchParams).userId);
+const filters = initialUserId ? { userId: initialUserId } : {};
-queryKey: queryKeys.auditEvents.list(),
-queryFn: () => client.audit.list({ limit: AUDIT_EVENTS_PAGE_SIZE }),
+queryKey: queryKeys.auditEvents.list(filters),
+queryFn: () => client.audit.list({ limit: AUDIT_EVENTS_PAGE_SIZE, ...filters }),
-<AuditListClient />
+<AuditListClient initialUserId={initialUserId} key={initialUserId ?? "all"} />
```

A `key` remonta a tela quando alguém clica em "Auditoria" na barra lateral estando na trilha filtrada.

`AuditListClient.tsx`:

```tsx
function syncUserParam(userId: string | undefined) {
    const url = new URL(window.location.href);
    if (userId) {
        url.searchParams.set("userId", userId);
    } else {
        url.searchParams.delete("userId");
    }
    window.history.replaceState(null, "", url);
}

const [filters, setFilters] = useState<AuditEventFilters>(
    initialUserId ? { userId: initialUserId } : {}
);
const applyFilters = (next: AuditEventFilters) => {
    setFilters(next);
    syncUserParam(next.userId);
};
```

`AuditFilters.tsx`: prop opcional `initialUserId`; `defaultValues: { ...auditFiltersDefaults, userId: initialUserId ??
auditUserAll }`; em `userOptions`, se `initialUserId` existe e nenhum usuário tem esse id, acrescente
`{ value: initialUserId, label: initialUserId }`. "Limpar" continua com `form.reset(auditFiltersDefaults)` e `onApply({})`.

### 10.11 i18n

`admin/routes/index.ts`, em `platform.users`: `overview` = "Ficha do usuário" / "User overview" / "Ficha del usuario".

`admin/users.ts`, árvore nova `overview`:

| Chave | pt-br | en | es |
|---|---|---|---|
| `account.title` | Conta | Account | Cuenta |
| `account.status` | Situação | Status | Estado |
| `account.signInMethods` | Formas de entrar | Sign-in methods | Formas de acceso |
| `account.noSignInMethods` | Nenhuma | None | Ninguna |
| `account.createdAt` | Cadastro | Signed up | Registro |
| `billing.title` | Cobrança | Billing | Facturación |
| `billing.subscription` | Assinatura | Subscription | Suscripción |
| `billing.noSubscription` | Sem assinatura | No subscription | Sin suscripción |
| `billing.paymentPending` | Há um pagamento aguardando compensação. | A payment is waiting to clear. | Hay un pago pendiente de acreditación. |
| `billing.purchases` | Compras | Purchases | Compras |
| `billing.purchasesTruncated` | Esta pessoa tem mais de {count} compras. A lista abaixo está incompleta. | This person has more than {count} purchases. The list below is incomplete. | Esta persona tiene más de {count} compras. La lista de abajo está incompleta. |
| `billing.openStripe` | Abrir na Stripe | Open in Stripe | Abrir en Stripe |
| `organization.title` | Equipe | Team | Equipo |
| `organization.teamOf` | Equipe de {name} | {name}'s team | Equipo de {name} |
| `organization.role` | Papel | Role | Rol |
| `organization.joinedAt` | Entrou em | Joined | Se unió el |
| `organization.ownerUnavailable` | Conta indisponível | Account unavailable | Cuenta no disponible |
| `events.title` | Eventos recentes | Recent events | Eventos recientes |
| `events.viewAll` | Ver na auditoria | View in audit trail | Ver en la auditoría |

Se `common/organization.ts` ou `admin/auditTrail.ts` usarem outro termo em `es` para equipe ou auditoria, siga o termo já
publicado.

Reaproveitadas: `admin.users.list` (`columns.email`, `columns.type`, `columns.lastAccess`, `typeLabels`, `statusLabels`,
`lastAccess`, `archive`, `viewAccount`, `missingName`, `statusToggle`, `selfStatusLocked`), `common.account.billing`
(`status`, `unknownPlan`, preços, `renewsOn`, `endsOn`, `trialEndsOn`, `credits.balanceLabel`, `purchases.columns`,
`purchases.status`), `common.account.security.signInMethods.methods`, `common.organization.members.roles` e
`admin.auditTrail.list`.

### 10.12 Documentação

- `docs/AUTH-PANEL.md` §5, item 3: "Ver conta" também parte da ficha.
- `docs/PAYMENTS.md`, visão geral: o admin vê plano, créditos e compras de uma pessoa em `/admin/users/[id]`, com atalho
  para a Stripe no modo da chave configurada.

### 10.13 Ordem de implementação e commits

1. `feat(sdk): add the admin user overview read`
2. `feat(payments): build the Stripe customer dashboard link`
3. `feat(api): add the admin user overview route`
4. `feat(internationalization): add the user overview copy`. Vem antes do app porque o app não compila sem as chaves.
5. `refactor(app): share the user row actions and billing labels`, com os testes atuais passando sem edição
6. `feat(app): open the audit trail filtered by a person`
7. `feat(app): add the admin user overview page`
8. `feat(app): link the user listing to the overview`
9. `docs: mention the admin user overview`

### 10.14 Env e configuração

Nenhuma. Em produção, a ficha usa as variáveis que já ligam cobrança e membros. A env de membros precisa ter o mesmo valor
na API e no app, como hoje.

## Riscos

| Risco | Tratamento |
|---|---|
| Mais dado pessoal numa tela | Resposta campo a campo e teste com a lista exata de chaves |
| Índice da trilha não publicado | Eventos em requisição separada, com erro próprio |
| Falha ao ler créditos, compras ou equipe | Derruba a ficha inteira, com nova tentativa. A spec só pede isolamento para a trilha |
| Conta que entra por link no e-mail aparece como "E-mail e senha" | O Firebase usa o provedor `password` nos dois casos. A tela da conta já tem essa limitação |
| Stripe com sandbox ou várias contas no mesmo login | Não confirmado, por falta de conta. O endereço segue o formato público de teste e produção |
| Extração das ações quebrar a listagem | Commit de refactor separado, sem tocar nos testes existentes |

## Decisões tomadas sem você

Nenhuma pergunta bloqueia o `/develop`.

| # | Decisão | Alternativa descartada | Regra | product |
|---|---|---|---|---|
| 1 | Rota nova `GET /users/:id/overview` | Ampliar `GET /users/:id`, que serve a edição e grava ao receber uid | `least_impact` | não |
| 2 | A API manda `null` no bloco que não se aplica | Repetir as regras de env no app | `repo_pattern` | não |
| 3 | Admin sem histórico de cobrança não tem o bloco | Mostrar "Sem assinatura" para admin | `least_impact` | sim |
| 4 | Até 100 compras, com aviso de lista incompleta | Só as últimas 10, que exige índice composto | `spec` | sim |
| 5 | Equipe identificada pelo dono ("Equipe de Ana") | Mostrar o id da organização, que não tem nome | `least_impact` | sim |
| 6 | Modo da Stripe deduzido do prefixo da chave, no servidor | Env nova com o modo; guardar `livemode` | `spec` | não |
| 7 | Eventos pela rota de auditoria existente, depois da ficha | Incluir os eventos na rota da ficha | `spec` | não |
| 8 | Link no nome da pessoa | Linha inteira clicável, em conflito com `Switch` e menu | `least_impact` | sim |
| 9 | Só `userId` vai para a URL da trilha | Todos os filtros na URL | `spec` | não |
| 10 | Depois de arquivar, volta para a listagem | Ficha de arquivado em modo leitura | `least_impact` | sim |
| 11 | Editar pela ficha volta para a ficha | Voltar sempre para a listagem | `spec` | sim |
| 12 | Nome da tela: "Ficha do usuário" | "Detalhes do usuário" | `spec` | sim |
| 13 | Endereço `/admin/users/[id]` | `/admin/users/view/[id]` | `least_impact` | não |
| 14 | Mesmo menu de ações da listagem no cabeçalho | Botões separados para cada ação | `repo_pattern` | sim |
| 15 | Abrir a ficha não gera evento de auditoria | Registrar cada abertura | `repo_pattern` | sim |

### Pendências de infra

Nenhuma nova. O índice `auditEvent(involvedUserIds, createdAt)` já está declarado e já é exigido pela tela de auditoria.

### Referências não lidas

Nenhum link externo foi aberto. As fontes de mercado da spec foram aceitas como estão. O formato do endereço da Stripe não
foi conferido numa conta real.
