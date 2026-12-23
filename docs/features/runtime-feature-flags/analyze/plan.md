# Plano: chaves de recurso ligadas pelo admin, sem deploy

- **Spec:** [`specs/features/runtime-feature-flags.md`](../../../../specs/features/runtime-feature-flags.md)
- **Branch:** `feat/runtime-feature-flags` (criada pelo board)
- **Planejado em:** 2026-12-23
- **Apps:** `apps/api`, `apps/app`. Pacotes: `sdk`, `internationalization`, `shared` (uma linha). `apps/web`: nada.
- **Dependência nova, variável de ambiente, índice ou regra do Firestore:** nenhuma.

Neste plano, "conta" quer dizer organização, como na spec. "Pessoa" quer dizer perfil de usuário.

---

# Etapa 1: produto

## 1. Contexto da tarefa

**Problema.** Os recursos opcionais do core são ligados por variável de ambiente. Liberar uma tela a três clientes ou
desligar algo que quebrou à noite exige mudar a variável e esperar o deploy.

**Objetivo.** O admin decide pelo painel se um recurso está desligado, ligado para todos ou ligado para contas
escolhidas. A API e o app obedecem à mesma decisão em até um minuto.

**Quem usa.** O admin do fork, na tela nova. O desenvolvedor do fork, que declara a chave, protege a rota e esconde a
entrada.

**Modo de produto.** `subscription` e `simple`. Chave não substitui plano: o gate de plano continua valendo antes dela.

### Corte de MVP e onde cada item é cumprido

| Item da spec | Onde |
|---|---|
| Chaves no código, com descrição, padrão e data de revisão | registro no SDK (§10.1) e textos no dicionário (§10.6) |
| Admin vê todas e escolhe entre três modos | `/admin/feature-flags` (§5) |
| Vale em até um minuto, sem deploy | TTL de 15 s na API e consulta a cada 40 s no app (§4.5) |
| API recusa com `error.code`; app esconde a entrada | `whenFeatureEnabled` e `useFeatureFlag` |
| App recebe só as decisões da conta atual | `GET /feature-flags/decisions` devolve só booleanos |
| Falha de leitura usa o padrão do código | `readStoredFlags` na API e `useFeatureFlag` no app |
| Toda mudança na trilha de auditoria | `AuditAction.FEATURE_FLAG_UPDATE` |
| Exemplo no `playground`, nas duas pontas | seção condicional e `GET /feature-flags/example` |

### Fora do escopo

- Porcentagem, teste A/B, chaves na landing e migração das variáveis `_ENABLED` (fora do corte na spec).
- Criar ou apagar chave pelo painel. A chave nasce e morre no código.
- Mostrar na auditoria quais contas entraram ou saíram. A trilha guarda nomes de campo, nunca valores
  (`apps/api/app/(routes)/users/[id]/route.ts`, `changedFieldsOf`).
- Tela de busca de organizações. O admin não tem uma hoje, e o corte não pede.

### 1.1 Fontes e referências não lidas

Lidas: a spec, `docs/feature-analysis-guide.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`,
`docs/FORKING.md` e o código citado abaixo. As URLs de mercado da spec não foram reabertas, porque a evidência já é
decisão tomada. Não há card, wiki nem Figma.

### 1.2 Onde o plano diverge da spec

| A spec diz | O plano faz | Por quê |
|---|---|---|
| "guard novo" na API | wrapper de handler, `whenFeatureEnabled`, dentro do `requireOrganizationApi` | Um `require*Api` que delega ao `requireOrganizationApi` reprova em `apps/api/__tests__/impersonationReadOnly.test.ts:63-68`, que só aceita delegação ao guard comum ou ao de admin. Pôr a checagem em `organization.ts` faria o guard importar o banco, e os testes que usam o guard real com repositórios simulados quebrariam. O wrapper dá a mesma recusa. |
| descrição declarada junto da chave | padrão e data no SDK; nome e descrição no dicionário | Texto visível não fica fora do dicionário (regra de ouro 2). O tipo `Record<FeatureFlagKey, …>` obriga a escrever a descrição para o typecheck passar. |
| `packages/*`: só textos e `apiErrors` | também `packages/shared/utils/helpers/log.ts` | `LogScope` (`log.ts:5-16`) é uma união fechada, e a falha de leitura precisa de log. |

## 2. Dados (Firestore)

### 2.1 Coleção e documento

Coleção nova `featureFlag`, com um documento por chave. O id do documento é a própria chave.

| Campo | Tipo | Observação |
|---|---|---|
| `mode` | `"off" \| "on" \| "selected"` | valor desconhecido vira `null` no mapper e conta como "nunca salvo" |
| `organizationIds` | `string[]` | mantido quando o modo passa a `off` ou `on`, para o admin não remontar a lista |
| `createdAt`, `updatedAt` | `Timestamp` | normalizados para ISO no mapper |
| `deletedAt` | `null` | exigido pelo filtro de `BaseRepository.findAll` (`base.repository.ts:87`) |

O documento não tem `userId`: é configuração da plataforma. Guarda ids de organização e nenhum dado pessoal, então a
exportação da conta não muda. O `firestore.rules` já nega acesso direto a qualquer coleção.

### 2.2 Consultas

- `findAll()`, com um filtro de campo único e sem índice composto. O volume é o número de chaves do código (unidades).
- Leitura e escrita de um documento por id, em transação, no `save`.

### 2.3 Dados existentes e casos de borda

| Caso | Comportamento |
|---|---|
| Chave no código, sem documento | vale `defaultEnabled`; a tela mostra o modo derivado do padrão e o selo "Padrão do código" |
| Documento de chave que saiu do código | ignorado na avaliação e fora da lista. Se a chave voltar com o mesmo nome, o valor antigo volta junto (§12) |
| Organização apagada depois de liberada | o id órfão não libera ninguém. O `GET` do admin o omite e o próximo salvamento o descarta |
| Dono da organização arquivado | a conta continua na lista, com `ownerLabel: null` e o texto "Conta arquivada" |
| Dois admins salvando ao mesmo tempo | vale o último; os dois eventos entram na trilha |

Não há migração, nem mudança em `scripts/seed-emulator.mjs`.

## 3. Contrato: `@repo/sdk`

O contrato completo está em §10.1. Resumo: registro das chaves, DTOs, actions em `apiClient.featureFlag`, uma
`AuditAction` e um `AuditTargetType`.

**Quem quebra com a `AuditAction` nova.** São listas exaustivas, e o typecheck ou o teste acusa cada uma:

- `apps/api/(shared)/lib/audit-level.ts:12`, um `Record<AuditAction, AuditLevel>`;
- `apps/api/__tests__/auditLevel.test.ts:21`, em que `SENSITIVE_ACTION_COUNT` passa de 23 para 24 (ajuste também o texto
  ao redor que cita o número);
- `translations/apps/app/pages/admin/auditTrail.ts:19`, `:91` e `:160` (`actionLabels`);
- `translations/apps/app/pages/common/account.ts:171`, `:659` e `:1145` (`security.activity.actions`). O evento não
  aparece na atividade de uma conta comum, mas o tipo exige o texto.

## 4. API (`apps/api`)

### 4.1 Rotas e guards

| Rota | Guard | Resposta |
|---|---|---|
| `GET /feature-flags` | `requireAdminApi` | `{ data: FeatureFlagDTO[] }`, uma por chave do código |
| `PUT /feature-flags/[id]` | `requireAdminApi` | `{ data: FeatureFlagDTO }`; `[id]` é a chave |
| `GET /feature-flags/decisions` | `requireOrganizationApi` | `{ data: Record<FeatureFlagKey, boolean> }` |
| `GET /feature-flags/example` | `requireOrganizationApi(whenFeatureEnabled("playgroundExample", …))` | `{ data: { available: true } }` |

- A leitura das decisões não fica em `/organization/*`: aquelas rotas respondem 404 quando membros estão desligados
  (`apps/api/(shared)/lib/organization-members.ts:21`), e as chaves valem também no fork B2C.
- No Next, segmento estático vence `[id]`. Uma chave chamada `decisions` ou `example` não aceitaria `PUT`. Um teste
  proíbe esses dois nomes (§7).
- O `GET` do admin lê o Firestore direto, sem o cache. Erro de leitura propaga e responde 500: a tela mostra a falha,
  nunca o padrão como se fosse o valor salvo.
- `proxy.ts` e CORS não mudam. `PUT` já é aceito e entra no limite padrão de escrita.

### 4.2 Validação na borda

União discriminada por `mode`, com objetos `strict`:

- `off` e `on` não aceitam outros campos;
- `selected` exige `organizationIds` e `addUserIds`, com ids de 1 a 128 caracteres. A soma das duas listas vai de 1 a
  `FEATURE_FLAG_ACCOUNTS_MAX` (100).

### 4.3 Persistência e auditoria

Ordem do `PUT`: confere a chave, valida o corpo, resolve as contas, grava, limpa o cache da instância, registra a
auditoria e devolve o DTO.

- `save` roda numa transação: lê o documento, calcula `changedFields` (`mode`, `organizationIds`) e só grava se algo
  mudou. Salvar igual não grava nem gera evento.
- A auditoria vem depois da gravação, fora da transação, como no resto do repositório. `recordAuditEvent`
  (`audit-recorder.ts:124`) não lança: se a escrita do evento falhar, ele cai no log estruturado com o `requestId`.
- Evento: `targetType: FEATURE_FLAG`, `targetUserId: null`, `targetLabel: <chave>`, `changedFields` só com nomes. A
  anonimização de conta apagada não toca nesse rótulo, porque ela procura pelo id do ator ou do alvo.

### 4.4 Erros

| `error.code` | Status | Quando |
|---|---|---|
| `FEATURE_DISABLED` | 403 | recurso desligado para a conta de quem chama |
| `FEATURE_FLAG_NOT_FOUND` | 404 | `PUT` numa chave que não está no código |
| `FEATURE_FLAG_ACCOUNT_INVALID` | 400 | organização inexistente, ou pessoa inexistente, arquivada ou que não é usuário comum |
| `VALIDATION_FAILED` (já existe) | 400 | corpo fora do schema |

Os três novos entram em `apiErrors`, em `translations/packages/shared/utils.ts`, nos três idiomas.

### 4.5 Cache e prazo de um minuto

O cache da API é por processo, segue o formato de `(shared)/lib/plan-catalog-cache.ts` e dura 15 s contados do início
da leitura. O app consulta as decisões a cada 40 s com a aba visível.

| Ponta | Pior caso depois de salvar |
|---|---|
| Chamada direta à API, na instância que recebeu o `PUT` | imediato (o cache é limpo) |
| Chamada direta à API, noutra instância | 15 s |
| Entrada no app, aba visível | 15 + 40 = 55 s, mais a latência |
| Entrada no app, aba que volta ao foco | nova consulta no foco; até 15 s de atraso da instância |

O padrão do `QueryProvider` (`staleTime` de 60 s e sem refetch no foco, `QueryProvider.tsx:6` e `:23`) não cumpriria o
prazo. Por isso o hook declara os próprios tempos.

**Falha de leitura.** `readStoredFlags` registra `feature-flag read-failed` com o nome do erro e devolve um mapa vazio,
guardado pelos mesmos 15 s. Todas as chaves passam a valer o padrão, mesmo que a instância tivesse um valor bom antes.
É o que a spec pede.

**Custo.** Cada consulta do app faz cerca de quatro leituras no Firestore (perfil, organização e chaves). São 90
consultas por hora e por aba visível, ou cerca de 360 leituras. Só paga quem está numa tela que usa `useFeatureFlag`.

### 4.6 Escolha de contas

A organização não tem nome (`organization.repository.ts`, só `ownerUserId`), e o admin não lista organizações. Ele
escolhe **pessoas** pelo e-mail, no mesmo seletor com busca que `AuditFilters.tsx` já usa, e a API converte cada uma na
organização dela com `resolveOrganizationMembership`.

O que fica gravado é o id da organização. Guardar a pessoa e reconverter a cada salvamento trocaria a conta liberada
quando alguém muda de organização. Por isso o `PUT` recebe duas listas: `organizationIds`, com as contas já salvas que
continuam, e `addUserIds`, com as pessoas acrescentadas agora. Duas pessoas da mesma organização viram uma conta só.

## 5. Front-end (`apps/app`)

### 5.1 Rotas e renderização

- `/admin/feature-flags`, com prefetch no servidor igual ao de `audit/(pages)/(home)/page.tsx`, inclusive o
  `isImpersonating()`.
- Entrada no menu do admin depois de "Auditoria" (`(admin)/admin/routes.tsx` e `paths.ts`), ícone `ToggleRightIcon`.
- Título em `shared/lib/panelTitles.ts` e `generateMetadata = panelPageMetadata("/admin/feature-flags")`.
  `panelTitles.test.ts` reprova a página sem os dois.

### 5.2 Dados

| Hook | Arquivo | Observação |
|---|---|---|
| `useFeatureFlag(key): boolean` | `shared/hooks/useFeatureFlag.ts` | carregando, erro ou chave ausente: vale o padrão do código |
| `useListFeatureFlags` | `(admin)/…/feature-flags/(hooks)/` | `staleTime: 0`, para o admin sempre reler ao entrar |
| `useUpdateFeatureFlag` | idem | `setQueryData` na lista com o DTO devolvido |

Chaves de cache: `queryKeys.featureFlags.all`, `.list()` e `.decisions()`.

Com erro, `useFeatureFlag` volta ao padrão mesmo que o React Query ainda guarde o último valor bom. É a mesma regra da
API. Quando o admin troca a pessoa personificada, `AuthRequestPanelContext.tsx:194` já descarta o cache inteiro.

### 5.3 Tela do admin

Uma `SettingsSection` por chave: nome, descrição, data de revisão e um formulário próprio com botão "Salvar". Salvar uma
chave não toca nas outras.

- **Modo:** `HookFormRadioGroup` com "Desligada", "Ligada para todos" e "Ligada para contas escolhidas".
- **Contas** (só no terceiro modo): `Select` com busca, alimentado por `useListUsers({ type: UserType.COMMON })`, botão
  "Adicionar" e lista com "Remover" em cada linha. Depois de adicionar, remonte o `Select` trocando a `key`: com
  `value=""` o componente fica não controlado e segura a última escolha.
- **Foco:** ao remover, o foco vai ao "Remover" da próxima linha, ou ao seletor quando a lista acaba.
- **Nome acessível:** "Remover <e-mail>", nunca só "Remover".
- **Dica de equipe:** "A liberação vale para toda a organização da pessoa", só com `isOrganizationMembersEnabled()`.
- **Selos:** "Padrão do código" com `updatedAt` nulo; "Revisão vencida" com `reviewBy` anterior a hoje, em UTC.
- **Alterações pendentes:** `useUnsavedChangesGuard`. O `form.reset` de um refetch só roda com o formulário limpo, para
  não apagar o que o admin está digitando.

| Estado | O que aparece |
|---|---|
| Carregando | `loading.tsx` com `PageSkeleton` ou `FormSkeleton` |
| Erro sem dado | `Container` com `loadError` e `onRetry`; nenhum formulário na tela |
| Sem chave no código | `Empty`, explicando onde declarar a primeira |
| Lista de pessoas falhou | aviso no campo; modo e contas já salvas continuam editáveis |
| Salvando | botão desabilitado e com indicador |

### 5.4 Playground

`playground/page.tsx` está no menu comum sem condição de ambiente (`(common)/routes.tsx:28`), então aparece em produção.
O exemplo nasce desligado: a seção e o item do índice só existem quando `playgroundExample` está ligada para a conta. O
botão da seção chama `apiClient.featureFlag.example()` e mostra a resposta.

### 5.5 Direção visual

Superfície de **operação**, com os mostradores do painel (`docs/DESIGN.md` §2): variação 3, movimento 3, densidade 6.
`design-taste-frontend-v1` traz outros valores por padrão, e o contrato do repositório vence.

- **Quem vence a tela:** o modo atual de cada chave. O nome da chave é título de seção e o resto recua.
- **Largura:** `Container` com `width="narrow"`, como as telas de configuração.
- **Movimento:** nenhum além do que os componentes já trazem. O campo de contas aparece sem animação, porque é troca de
  estado num formulário operado por teclado (`find-animation-opportunities` reprova o candidato na frequência e na
  função).
- **Toast:** `useAlert()`, sucesso ao salvar e erro pelo `handleClientError`.
- **Biblioteca nova:** nenhuma. O `Combobox` de múltipla escolha do design system ficou de fora: nenhum app o usa, e o
  botão de remover dele não tem nome acessível.
- **Telas e componentes novos (passam pela `hallmark`):** `FeatureFlagsClient`, `FeatureFlagForm`,
  `FeatureFlagAccountsField` e `FeatureFlagSection`.
- **`/impeccable audit` no `/test`:** `/admin/feature-flags` e a seção nova do playground.

## 6. Autorização e segurança

- Só admin lista e altera. Conta comum recebe a recusa que o `requireAdminApi` já dá.
- `decisions` devolve booleanos. A lista de contas liberadas só sai nas rotas do admin.
- **Nome e descrição da chave são públicos.** `packages/internationalization/client.ts` envia o dicionário inteiro ao
  navegador, com os textos do admin. O fork não deve pôr nome de cliente nem segredo ali, e o `FORKING.md` vai dizer
  isso.
- **Personificação.** As decisões e a recusa seguem a organização da pessoa personificada. O `PUT` do admin é recusado
  com `AUTH_REQUEST_IMPERSONATION_READ_ONLY` pelo guard (`apps/api/app/(guards)/admin.ts:65`).
- **Ordem na rota protegida:** autenticação, somente leitura, plano, organização, papel e, por último, a chave.
- O log de falha leva só o nome do erro.

## 7. Testes (Vitest)

Todos unitários. Nenhum pede emulador: não há índice novo nem regra nova, e a conversão de `Timestamp` já é coberta pelo
padrão dos mappers.

| Arquivo | O que prova |
|---|---|
| `packages/sdk/__tests__/featureFlagAction.test.ts` | URL, método e corpo das quatro actions; chave codificada na URL |
| `packages/sdk/__tests__/featureFlagRegistry.test.ts` | `reviewBy` é data válida; `isFeatureFlagKey` recusa `toString` e `__proto__` |
| `apps/api/__tests__/featureFlagMapper.test.ts` | modo inválido vira `null`; ids que não são texto caem; datas em ISO |
| `apps/api/__tests__/featureFlagSchema.test.ts` | três modos; campo extra, 0 e 101 contas recusados; 100 aceitas |
| `apps/api/__tests__/featureFlagRepository.test.ts` | `save` cria, altera, não grava quando nada muda e mantém a lista em `off`/`on` (banco falso, como `planLabelRepository.test.ts`) |
| `apps/api/__tests__/featureFlags.test.ts` | três modos, sem documento, documento órfão, falha usa o padrão, TTL com relógio falso, leitura em voo compartilhada, `reset` |
| `apps/api/__tests__/featureFlagAccounts.test.ts` | pessoa vira organização, duplicatas caem, inválidos recusados, órfã omitida, dono arquivado com rótulo nulo |
| `apps/api/__tests__/featureFlagsRoute.test.ts` | lista só chaves do código; erro de leitura não vira padrão; `PUT` em cada erro da §4.4; auditoria só quando muda; `decisions` só com booleanos; exemplo 403 e 200; escrita sob personificação recusada; nenhuma chave se chama `decisions` ou `example` |
| `apps/api/__tests__/auditLevel.test.ts` (editar) | contagem 24 |
| `apps/app/__tests__/useFeatureFlag.test.tsx` | padrão em carregando, erro e chave ausente; valor da API quando chega |
| `apps/app/__tests__/featureFlagFormSchema.test.ts` | contas escolhidas exigem ao menos uma e no máximo 100 |
| `apps/app/__tests__/featureFlagsClient.test.tsx` | erro de carga não desenha formulário; adicionar, remover e foco; corpo enviado; selos |
| `apps/app/__tests__/featureFlagCopy.test.ts` | toda chave tem nome e descrição nos três idiomas |

`auditListFiltersSurvive`, `accountActivityCopy`, `panelTitles`, `playgroundCopy` e a paridade de i18n já existem e
passam a cobrir os textos e a página nova. Se a pasta de testes de algum workspace seguir outro nome, siga o vizinho.

## 8. O que o `/test` percorre

Contas do seed do emulador: `admin@example.com`, `user@example.com` e `user2@example.com`.

| # | Fluxo | Como produzir |
|---|---|---|
| F1 | Liberar para uma conta | admin escolhe `user@example.com` em `playgroundExample`; `user2@example.com` não vê a seção e recebe 403 na chamada direta |
| F2 | Prazo | cronometrar do salvamento ao efeito, na API e na aba já aberta do usuário. Teto: 60 s |
| F3 | Desligar com a aba aberta | o botão do exemplo passa a responder `FEATURE_DISABLED`, e a seção some na consulta seguinte |
| F4 | API fora do ar | derrubar a `api` com o painel aberto: a tela segue de pé e a seção segue o padrão (some) |
| F5 | Tela do admin sem API | erro com "tentar de novo", nenhum formulário com valor padrão |
| F6 | Limites | 0 contas (bloqueado no formulário), 101 por chamada direta (400), a mesma pessoa duas vezes, duas pessoas da mesma organização |
| F7 | Auditoria | uma linha por mudança, com rótulo nos três idiomas; salvar sem mudar não cria linha |
| F8 | Personificação | admin personifica `user@example.com` e vê a seção; o `PUT` nesse estado é recusado |
| F9 | Teclado | percorrer rádio, seletor, adicionar e remover sem mouse, conferindo para onde vai o foco |

Cobertura: claro e escuro, 390 px e 1440 px, três idiomas, e um e-mail longo na lista de contas. A falha só da leitura
das chaves, com o resto da API de pé, não se produz pela tela; `featureFlags.test.ts` cobre.

## 9. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Chaves declaradas no código**
  A tela do admin lista toda chave do registro, com nome, descrição, modo atual e data de revisão. Uma chave sem
  descrição em algum idioma reprova o typecheck ou o teste de textos.
- [ ] **Três modos de liberação**
  O admin salva uma chave como desligada, ligada para todos ou ligada para contas escolhidas, e a escolha continua lá
  depois de recarregar. O modo de contas escolhidas não salva com a lista vazia.
- [ ] **Liberação para uma conta só**
  Com o exemplo liberado só para `user@example.com`, essa conta vê a seção no playground e recebe 200 na rota. A conta
  `user2@example.com` não vê a seção nem o item no índice, e recebe 403 com `FEATURE_DISABLED` na chamada direta.
- [ ] **Efeito em até um minuto, sem deploy**
  Depois de salvar, a API passa a obedecer em até 15 segundos e uma aba já aberta do usuário muda em até um minuto.
  Nenhum processo é reiniciado nesse intervalo.
- [ ] **Só as decisões da própria conta**
  A resposta de `GET /feature-flags/decisions` traz apenas um booleano por chave. Nenhum id de organização, e-mail ou
  quantidade de contas aparece na resposta nem no HTML do painel comum.
- [ ] **Falha de leitura usa o padrão do código**
  Com a leitura das chaves indisponível, a API avalia cada chave pelo padrão e o painel comum abre normalmente. O exemplo
  tem padrão desligado, então a seção some.
- [ ] **O admin nunca vê o padrão como se fosse o valor salvo**
  Se a listagem falhar, a tela mostra o erro com a opção de tentar de novo e nenhum formulário. Uma chave nunca salva
  aparece com o selo "Padrão do código".
- [ ] **Mudança registrada na auditoria**
  Cada alteração cria um evento sensível com o admin, a chave e os campos que mudaram. Salvar sem mudar nada não cria
  evento.
- [ ] **Somente admin altera**
  Uma conta comum que chama as rotas de gestão é recusada pela API. Um admin personificando alguém recebe
  `AUTH_REQUEST_IMPERSONATION_READ_ONLY` ao tentar salvar.
- [ ] **Contas inválidas recusadas**
  O `PUT` com pessoa ou organização inexistente responde 400 com `FEATURE_FLAG_ACCOUNT_INVALID` e não grava nada. Mais
  de 100 contas ou campo desconhecido responde 400 com `VALIDATION_FAILED`.
- [ ] **Personificação segue a conta personificada**
  Um admin que personifica uma conta liberada vê a seção do exemplo. Ao trocar para uma conta não liberada, a seção
  some sem recarregar a página.
- [ ] **Idiomas, temas e telas pequenas**
  A tela do admin e a seção do playground têm todos os textos em pt-br, en e es. As duas ficam legíveis em claro e
  escuro, em 390 px e 1440 px, sem rolagem horizontal com um e-mail longo na lista.
- [ ] **Uso por teclado e leitor de tela**
  Dá para escolher o modo, adicionar e remover contas só com o teclado, e o foco nunca volta ao começo da página ao
  remover. Cada botão de remover diz qual conta será removida.

---

# Etapa 2: blueprint técnico

## 10. Blueprint

### 10.1 `packages/sdk`

`src/types/feature-flag/registry.ts` (novo). É o único arquivo que o fork edita para declarar uma chave.

```ts
export type FeatureFlagDefinition = {
    defaultEnabled: boolean;
    /** YYYY-MM-DD */
    reviewBy: string;
};

export const FEATURE_FLAGS = {
    playgroundExample: { defaultEnabled: false, reviewBy: "2027-06-30" },
} as const satisfies Record<string, FeatureFlagDefinition>;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export const FEATURE_FLAG_KEYS = Object.keys(FEATURE_FLAGS) as FeatureFlagKey[];

export const isFeatureFlagKey = (value: string): value is FeatureFlagKey =>
    Object.hasOwn(FEATURE_FLAGS, value);

export const defaultFeatureDecision = (key: FeatureFlagKey): boolean =>
    FEATURE_FLAGS[key].defaultEnabled;
```

`src/types/feature-flag/feature-flag.ts` (novo):

```ts
import type { FeatureFlagKey } from "./registry";

export const FEATURE_FLAG_MODES = ["off", "on", "selected"] as const;
export type FeatureFlagMode = (typeof FEATURE_FLAG_MODES)[number];

export const FEATURE_FLAG_ACCOUNTS_MAX = 100;

export type FeatureFlagDecisionsDTO = Record<FeatureFlagKey, boolean>;

export type FeatureFlagOrganizationDTO = {
    id: string;
    /** `null` when the owner's profile is archived. */
    ownerLabel: string | null;
};

export type FeatureFlagDTO = {
    key: FeatureFlagKey;
    mode: FeatureFlagMode;
    organizations: FeatureFlagOrganizationDTO[];
    defaultEnabled: boolean;
    reviewBy: string;
    /** `null` when never saved: `mode` then comes from the default in the code. */
    updatedAt: string | null;
};

export type UpdateFeatureFlagRequest =
    | { mode: "off" | "on" }
    | { mode: "selected"; organizationIds: string[]; addUserIds: string[] };

export type FeatureFlagExampleDTO = { available: true };
```

`src/types/feature-flag/index.ts` exporta os dois arquivos. `src/types/index.ts` ganha `export * from "./feature-flag";`.

`src/types/audit/audit.ts`: `FEATURE_FLAG_UPDATE = "featureFlag.update"` em `AuditAction` e
`FEATURE_FLAG = "featureFlag"` em `AuditTargetType`.

`src/actions/feature-flag/action.ts` (novo), no molde de `actions/organization/action.ts`:

| Método | Chamada |
|---|---|
| `list(): Promise<FeatureFlagDTO[]>` | `GET /feature-flags` |
| `update(key, body): Promise<FeatureFlagDTO>` | `PUT /feature-flags/${encodeURIComponent(key)}` |
| `decisions(): Promise<FeatureFlagDecisionsDTO>` | `GET /feature-flags/decisions` |
| `example(): Promise<FeatureFlagExampleDTO>` | `GET /feature-flags/example` |

`src/client/index.ts`: importe `FeatureFlagActions`, declare `featureFlag!: FeatureFlagActions` e instancie no
construtor. A spec marca este arquivo como ponto de conflito com outras tarefas: mantenha a mudança em três linhas.

### 10.2 `packages/shared`

`utils/helpers/log.ts:5-16`: `| "feature-flag"` em `LogScope`, na ordem alfabética.

### 10.3 `apps/api`: arquivos

```
(shared)/mappers/feature-flag.mapper.ts          novo
(shared)/repositories/feature-flag.repository.ts novo
(shared)/validation/feature-flag.schema.ts       novo
(shared)/lib/feature-flags.ts                    novo  avaliação, cache e wrapper
(shared)/lib/feature-flag-accounts.ts            novo  pessoa → organização e rótulos
(shared)/lib/audit-level.ts                      editar FEATURE_FLAG_UPDATE: SENSITIVE
app/(routes)/feature-flags/route.ts              novo  GET (admin)
app/(routes)/feature-flags/[id]/route.ts         novo  PUT (admin)
app/(routes)/feature-flags/decisions/route.ts    novo  GET (conta)
app/(routes)/feature-flags/example/route.ts      novo  GET (conta, protegida pela chave)
```

**Repositório.** O registro interno não sai da API:

```ts
export type FeatureFlagRecord = {
    id: string;
    mode: FeatureFlagMode | null;
    organizationIds: string[];
    updatedAt: string | null;
};

export type SaveFeatureFlagInput = {
    mode: FeatureFlagMode;
    /** Absent keeps the stored list. */
    organizationIds?: string[];
};

save(key: FeatureFlagKey, input: SaveFeatureFlagInput): Promise<{
    record: FeatureFlagRecord;
    changedFields: ("mode" | "organizationIds")[];
}>
```

`save` compara as listas como conjuntos, porque a ordem não importa. Numa chave nunca salva, qualquer modo conta como
mudança em `mode`, e o documento nasce com `createdAt`, `updatedAt` e `deletedAt: null`.

**Avaliação e wrapper** (`(shared)/lib/feature-flags.ts`):

```ts
const MS_PER_SECOND = 1000;
const CACHE_TTL_SECONDS = 15;
export const FEATURE_FLAG_CACHE_TTL_MS = CACHE_TTL_SECONDS * MS_PER_SECOND;

type StoredFlags = Map<string, FeatureFlagRecord>;
type CachedFlags = { stored: Promise<StoredFlags>; expiresAt: number };

let cachedFlags: CachedFlags | null = null;

async function readStoredFlags(): Promise<StoredFlags> {
    try {
        const records = await featureFlagRepository.findAll();
        return new Map(records.map((record) => [record.id, record]));
    } catch (error) {
        logEvent("feature-flag", "read-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
        return new Map();
    }
}

function storedFlagsCached(): Promise<StoredFlags> {
    const now = Date.now();
    if (!cachedFlags || cachedFlags.expiresAt <= now) {
        cachedFlags = {
            stored: readStoredFlags(),
            expiresAt: now + FEATURE_FLAG_CACHE_TTL_MS,
        };
    }
    return cachedFlags.stored;
}

function decide(
    key: FeatureFlagKey,
    record: FeatureFlagRecord | undefined,
    organizationId: string
): boolean {
    if (!record?.mode) {
        return defaultFeatureDecision(key);
    }
    if (record.mode === "selected") {
        return record.organizationIds.includes(organizationId);
    }
    return record.mode === "on";
}

export function whenFeatureEnabled<
    TContext extends { organization: { organizationId: string } },
>(
    key: FeatureFlagKey,
    handler: (req: NextRequest, ctx: TContext) => Promise<Response>
): (req: NextRequest, ctx: TContext) => Promise<Response> {
    return async (req, ctx) =>
        (await isFeatureEnabled(key, ctx.organization.organizationId))
            ? handler(req, ctx)
            : Response.json(
                  { error: { code: "FEATURE_DISABLED" } },
                  { status: HTTP_STATUS.FORBIDDEN }
              );
}
```

O arquivo também exporta `isFeatureEnabled(key, organizationId)`, `featureDecisionsFor(organizationId)` e
`resetFeatureFlagCache()`. A inferência de `TContext` dentro do `requireOrganizationApi` não foi provada com o
compilador. Se falhar, anote o parâmetro: `(_req, _ctx: OrganizationAuthContext) => …`.

**Uso numa rota:**

```ts
export const GET = requireOrganizationApi(
    whenFeatureEnabled("playgroundExample", () =>
        Promise.resolve(Response.json({ data: { available: true } }))
    )
);
```

**Contas** (`(shared)/lib/feature-flag-accounts.ts`):

- `resolveFeatureFlagAccounts({ organizationIds, addUserIds }): Promise<string[] | null>`. Confere todas as organizações
  (`organizationRepository.findById`) e todas as pessoas (`userRepository.findById`, com `type === UserType.COMMON`)
  **antes** de chamar `resolveOrganizationMembership`, que pode gravar. Devolve ids sem repetição, ou `null` se algum for
  inválido.
- `describeFeatureFlagOrganizations(ids): Promise<FeatureFlagOrganizationDTO[]>`. Omite organização inexistente, busca o
  perfil do dono e usa `authUsersByUid` (`organization-member-profiles.ts:9`) para o e-mail. Dono arquivado resulta em
  `ownerLabel: null`.

**`PUT /feature-flags/playgroundExample`:**

```json
{ "mode": "selected", "organizationIds": ["org_a"], "addUserIds": ["profile_b"] }
```

```json
{
  "data": {
    "key": "playgroundExample",
    "mode": "selected",
    "organizations": [
      { "id": "org_a", "ownerLabel": "user@example.com" },
      { "id": "org_b", "ownerLabel": "user2@example.com" }
    ],
    "defaultEnabled": false,
    "reviewBy": "2027-06-30",
    "updatedAt": "2026-12-23T15:30:00.000Z"
  }
}
```

Para `off` e `on`, chame `save` sem `organizationIds`. A montagem do DTO é a mesma no `GET` e no `PUT`: ponha a função
em `feature-flag-accounts.ts` em vez de repetir.

### 10.4 `apps/app`: arquivos

```
shared/hooks/useFeatureFlag.ts                                          novo
shared/lib/queryKeys.ts                                                 editar
shared/lib/panelTitles.ts                                               editar
app/[locale]/(authenticated)/(admin)/admin/paths.ts                     editar
app/[locale]/(authenticated)/(admin)/admin/routes.tsx                   editar
app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/
  (pages)/(home)/page.tsx · loading.tsx · FeatureFlagsClient.tsx        novo
  (components)/FeatureFlagForm.tsx · FeatureFlagAccountsField.tsx       novo
  (components)/featureFlagCopy.ts                                       novo
  (hooks)/useListFeatureFlags.tsx · useUpdateFeatureFlag.tsx            novo
  (validations)/featureFlagFormSchema.ts                                novo
app/[locale]/(authenticated)/(common)/(pages)/playground/
  page.tsx                                                              editar
  (components)/FeatureFlagSection.tsx                                   novo
```

```ts
const MS_PER_SECOND = 1000;
const DECISIONS_POLL_SECONDS = 40;
export const FEATURE_DECISIONS_POLL_MS = DECISIONS_POLL_SECONDS * MS_PER_SECOND;

export function fetchFeatureFlagDecisions(): Promise<FeatureFlagDecisionsDTO> {
    return apiClient.featureFlag.decisions();
}

export function useFeatureFlag(key: FeatureFlagKey): boolean {
    const { data, isError } = useAuthorizedQuery({
        queryKey: queryKeys.featureFlags.decisions(),
        queryFn: fetchFeatureFlagDecisions,
        staleTime: FEATURE_DECISIONS_POLL_MS,
        refetchInterval: FEATURE_DECISIONS_POLL_MS,
        refetchIntervalInBackground: false,
        refetchOnWindowFocus: true,
    });

    if (isError) {
        return defaultFeatureDecision(key);
    }
    return data?.[key] ?? defaultFeatureDecision(key);
}
```

`refetchOnWindowFocus: true` só consulta quando o dado passou de `staleTime`. Voltar à aba antes de 40 s espera o próximo
intervalo, e o teto de 55 s se mantém.

**Formulário.** Valores: `{ mode, organizations: { id, label }[], addedUsers: { id, label }[] }`. O envio converte para
`UpdateFeatureFlagRequest`. Depois do sucesso, `form.reset` com o DTO devolvido: as pessoas acrescentadas já voltam como
contas, sem repetição.

**`featureFlagCopy.ts`.** Tipa os textos com `Record<FeatureFlagKey, { name: string; description: string }>`. O tipo mora
no app porque o pacote de i18n não pode importar o SDK: `sdk` depende de `shared`, que depende de
`internationalization`. `accountActivityCopy.ts` já resolve o mesmo problema assim.

**`playground/page.tsx`.** `buildSectionGroups` (`:122`) e `PlaygroundNav` (`:419`) recebem o booleano, e a seção nova
entra no fim do grupo do design system. `PlaygroundSection` (`:359`) é local ao arquivo: extraia para
`(components)/PlaygroundSection.tsx` em vez de copiar, sem mexer no resto da página.

### 10.5 Ordem de implementação

1. `packages/sdk`: tipos, registro, actions, `client`, enums de auditoria e testes.
2. `packages/shared`: `LogScope`.
3. `apps/api`: mapper, schema, repositório, `feature-flags.ts`, `feature-flag-accounts.ts`, rotas, `audit-level` e testes.
4. `packages/internationalization`: textos (o app não passa no typecheck sem eles).
5. `apps/app`: `useFeatureFlag`, tela do admin, playground e testes.
6. Documentação (§10.7).
7. `pnpm check` e `pnpm turbo run lint typecheck test`.

Os **commits** seguem `git-commits.md`: `sdk`, `shared`, `api`, `app`, `internationalization`, `docs`. Entre o commit do
SDK e o de i18n o typecheck fica vermelho, por causa da `AuditAction` nova. Isso se resolve dentro da mesma PR.

### 10.6 i18n

Folha nova `translations/apps/app/pages/admin/featureFlags.ts`, registrada em `pages/admin/index.ts` nos três idiomas:

```
apps.app.pages.admin.featureFlags
  title · description
  flags.playgroundExample.{name, description}
  mode.{label, off, on, selected}
  accounts.{label, placeholder, add, remove, archived, teamHint, listLabel, loadError}
  badges.{codeDefault, reviewOverdue}
  reviewBy                       (com a data interpolada)
  empty.{title, description}
  actions.save · success
  validations.{accountsRequired, accountsMax}
```

| Outro arquivo | Chaves |
|---|---|
| `pages/admin/routes/index.ts` | `platform.featureFlags.list` |
| `pages/admin/auditTrail.ts` | `actionLabels["featureFlag.update"]` |
| `pages/common/account.ts` | `security.activity.actions["featureFlag.update"]` |
| `pages/common/playground.ts` | `featureFlag.{title, description, action, success}` |
| `packages/shared/utils.ts` | os três códigos da §4.4 em `apiErrors` |

| | pt-br | en | es |
|---|---|---|---|
| Nome da tela e do menu | Chaves de recurso | Feature flags | Control de funciones |
| Evento na auditoria | Chave de recurso alterada | Feature flag changed | Control de función modificado |
| `FEATURE_DISABLED` | Este recurso não está disponível para a sua conta. | This feature is not available for your account. | Esta función no está disponible para tu cuenta. |
| `FEATURE_FLAG_NOT_FOUND` | Esta chave de recurso não existe mais. | This feature flag no longer exists. | Este control de función ya no existe. |
| `FEATURE_FLAG_ACCOUNT_INVALID` | Uma das contas escolhidas não existe mais. Atualize a página e tente de novo. | One of the chosen accounts no longer exists. Refresh the page and try again. | Una de las cuentas elegidas ya no existe. Actualiza la página e inténtalo de nuevo. |

### 10.7 Documentação

| Arquivo | Mudança |
|---|---|
| `docs/ARCHITECTURE.md` | seção curta: declarar, proteger a rota, esconder a entrada, prazo, falha e remoção |
| `docs/FORKING.md` §10 e §12 | como declarar a primeira chave, aviso de que nome e descrição são públicos, linha no mapa de arquivos |
| `docs/SECURITY.md:20-24` e `:34` | recontagem de rotas e guards (veja abaixo) e as quatro rotas novas |
| `README.md` | item na lista de funcionalidades e linhas na tabela de rotas |
| `docs/ROPA.md` §11 | uma frase: o id de uma organização apagada pode ficar na lista de uma chave até o próximo salvamento, sem dado pessoal |

O `docs/SECURITY.md` diz 69 rotas, 48 com guard e 21 sem (medição de 2026-12-01). Com os mesmos comandos, em 2026-12-23,
o resultado foi **78 rotas, 25 sem guard e 53 com**. Depois desta tarefa o esperado é 82, 25 e 57. Rode os comandos de
novo antes de escrever. As quatro rotas sem guard que faltam na tabela dele são anteriores a esta tarefa: acerte a
contagem e deixe o detalhamento delas como achado.

`CHANGELOG.md` e `specs/**` ficam para o fechamento da spec.

## 11. Decisões tomadas

| # | Decisão | Regra | Tipo | Descartado |
|---|---|---|---|---|
| 1 | Registro das chaves no SDK | `repo_pattern` | técnica | só na `apps/api` (o app não teria o padrão quando a API cai); duplicado nos dois apps; variável de ambiente |
| 2 | Wrapper de handler em vez de guard novo | `least_impact` | técnica | `requireFeatureFlagApi`; opção `feature` no `requireOrganizationApi` |
| 3 | Rotas em `/feature-flags/*` | `repo_pattern` | técnica | `/organization/features`, que some com membros desligados; decisões dentro de `/auth/me` |
| 4 | Cache de 15 s na API e consulta de 40 s no app | `spec` | técnica | 60 s nas duas pontas (até 2 min); sem cache; escuta em tempo real do Firestore |
| 5 | Falha usa o padrão mesmo havendo último valor bom | `spec` | técnica | manter o último valor conhecido |
| 6 | Escolher contas pela pessoa e gravar a organização | `repo_pattern` | **produto** | digitar id de organização; tela de busca de organizações; gravar a pessoa |
| 7 | Até 100 contas por chave | `least_impact` | **produto** | sem limite; subcoleção de contas |
| 8 | Auditoria depois da gravação, com uma ação só | `repo_pattern` | técnica | evento na mesma transação; uma ação por modo |
| 9 | Nomes "Chaves de recurso", "Feature flags" e "Control de funciones" | `spec` | **produto** | "Funcionalidades"; "Recursos" |
| 10 | Exemplo nasce desligado e some quando desligado | `spec` | **produto** | ligado por padrão; seção visível com aviso de desligado |
| 11 | Tolerar id de organização apagada | `least_impact` | técnica | passo novo na exclusão de conta |
| 12 | Manter a lista ao trocar para desligada ou ligada para todos | `least_impact` | **produto** | apagar a lista a cada troca |

`.claude/cycle-policy.md` cobre dependência nova (nenhuma) e respeito ao corte. Nenhuma das doze caiu nela.

### Perguntas em aberto

Nenhuma bloqueia o `/develop`. As cinco decisões marcadas como produto (6, 7, 9, 10 e 12) seguem com a opção adotada e
podem ser revistas depois.

## 12. Riscos

- **Chave removida e recriada com o mesmo nome.** O documento antigo volta a valer. O `FORKING.md` orienta a não
  reaproveitar nome.
- **Chave esquecida.** O selo de revisão vencida avisa, mas nenhum teste reprova: um build que quebra por causa da data
  pararia o fork num dia qualquer.
- **Falha transitória desliga recurso ligado.** Com padrão desligado, um erro de leitura esconde o recurso por até 15 s
  na API e até a próxima consulta no app. É consequência da regra da spec. Um recurso já lançado deve passar a ter
  `defaultEnabled: true`, ou perder a chave.
- **Firestore lento em vez de fora do ar.** Não há tempo limite na leitura das chaves. O guard lê o banco antes dela,
  então a requisição já estaria presa; o app mostra o padrão enquanto espera.
- **Conflito com tarefas paralelas** em `packages/sdk/src/client/index.ts` e no menu do admin, previsto na spec.

## 13. Pendências de infraestrutura

Nenhuma identificada: sem variável, índice, regra, bucket ou serviço externo.

## 14. Achados fora do escopo

- `docs/SECURITY.md:20`: contagem de rotas desatualizada antes desta tarefa (§10.7).
- `packages/internationalization/translations/apps/app/pages/admin/routes/index.ts`: "Platforma" em pt-br e es.
- `packages/design-system/components/ui/combobox.tsx`: o botão de remover do chip não tem nome acessível.

## 15. O que não foi confirmado

- Nenhum teste, typecheck ou lint rodou no planejamento. Os trechos de código são proposta e não foram compilados.
- A inferência de `TContext` em `whenFeatureEnabled` (§10.3 traz a saída).
- O custo de quatro leituras por consulta foi contado lendo o código, não medido.
