# Anexos de documentos: handoff do develop

Implementado o blueprint de `analyze/plan.md` por inteiro. Nenhuma dependência, coleção, índice ou
variável de ambiente nova. Nenhum fluxo foi visto num navegador: o que há de comportamento vem de teste.

## Blueprint → arquivos

| § | Arquivos |
|---|---|
| 10.1 política | `packages/shared/utils/helpers/attachmentPolicy.ts` (novo), `helpers/index.ts` |
| 10.2 SDK | `types/attachment/{attachment,index}.ts` e `actions/attachment/action.ts` (novos); `types/index.ts`, `types/entity/entity.ts`, `actions/entity/action.ts`, `client/index.ts` |
| 10.3 rotas | `app/(routes)/attachments/route.ts`, `attachments/[id]/confirm/route.ts`, `entities/[id]/attachments/[attachmentId]/route.ts`; `(shared)/lib/resolve-route-id.ts`; `proxy.ts` |
| 10.4 storage | `(shared)/lib/storage.ts` |
| 10.5 conferência | `(shared)/validation/attachment.schema.ts`, `(shared)/lib/attachment-name.ts`, `(shared)/lib/attachments.ts`; export de `stripImageMetadataOrNull` em `file.schema.ts` |
| 10.6 vínculo | `entity.mapper.ts`, `entity.schema.ts`, `entity.repository.ts` (`updateWithAttachments`), `entities/route.ts`, `entities/[id]/route.ts` |
| 10.7 design system | `ui/attachments-input.tsx` e `form/hookform/hookformAttachments.tsx` (novos), os dois barrels, `ui/progress.tsx` |
| 10.8 app | `proxy.ts` (CSP), `shared/hooks/useAttachments.ts` e `shared/lib/formatFileSize.ts` (novos), `EntityFormFields.tsx`, `entityFormSchema.ts`, `create/page.tsx`, `EditEntityClient.tsx`, `useEntityCrud.tsx` |
| 10.9 raiz e docs | `storage.lifecycle.json` (novo), `storage.rules`, `docs/{SECURITY,PRE-PRODUCTION,ROPA,SETUP,FORKING,ARCHITECTURE}.md`, `README.md` |
| 10.10 textos | `translations/apps/app/pages/common/entities.ts`, `translations/packages/shared/utils.ts` |

## Contrato

- `EntityDTO.attachments: AttachmentDTO[]` é obrigatório. `CreateEntityRequest.attachments` aceita `add`;
  `UpdateEntityRequest.attachments` aceita `add` e `remove`.
- Novos: `apiClient.attachment.upload(file, { contentType, onProgress, signal })` e
  `apiClient.entity.attachmentLink(entityId, attachmentId)`.
- Consumidores: `apps/app` (formulário de `entity`). A exportação da conta leva o campo pelo DTO; isso não tem teste novo.
- Códigos novos, os 6 em `apiErrors` nos 3 idiomas: `ATTACHMENT_TYPE_NOT_ALLOWED`, `ATTACHMENT_TOO_LARGE`,
  `ATTACHMENT_NOT_FOUND`, `ATTACHMENT_INVALID`, `ATTACHMENT_LIMIT_REACHED`, `ATTACHMENT_UPLOAD_FAILED`.

## Decisões tomadas sem perguntar

As D1 a D17 do plano foram seguidas. Somam-se estas:

| # | Decisão | Regra | Produto? |
|---|---|---|---|
| 1 | Arquivo recusado na tela (tipo, tamanho, vazio) não oferece "Tentar de novo" e não conta no teto | least_impact | **sim** |
| 2 | O começo do lote é anunciado ao leitor de tela com o texto "Enviando" | spec | **sim** |
| 3 | Tamanho abaixo de 1 MiB aparece em kB; as unidades são binárias, como o teto | least_impact | **sim** |
| 4 | Na edição, o campo também fica desabilitado enquanto salva | repo_pattern | **sim** |
| 5 | "Tentar de novo" passa o foco para o botão da linha antes de sumir | spec | não |
| 6 | O rótulo do campo é um `span` que nomeia um `group`, para o botão manter o nome "Escolher arquivos" | spec | não |
| 7 | `useAttachments` recebe os textos `blocked`/`refused` por parâmetro | least_impact | não |
| 8 | `Progress` passou a repassar `value` ao Radix. Sem isso, a barra não tinha `aria-valuenow` (vale também para o upload de foto) | policy §3 (corrigir na raiz) | não |

## Desvios do plano

- `entities/route.ts` registra `attachment-link-unknown` também no `POST` quando a gravação lança, não só no `PUT`.
- O log de falha na cópia usa o evento `attachment-promote-failed`, só com a contagem.
- Dois testes de CSP afirmavam que o bucket e o emulador não entravam em `connect-src`. Com o envio direto isso deixou de
  ser verdade, e `securityPolicySources.test.ts` passou a exigir o caminho do bucket (nunca o host inteiro) e a origem do
  emulador.
- Fixtures de `EntityDTO` e de valores de formulário ganharam `attachments: []` (e `initialAttachments: []` onde o teste
  chama a edição).
- A `hallmark` pede um arquivo de preview dos 8 estados. Não foi criado: seria um arquivo sem consumidor no repositório.
- No texto da `SECURITY.md`, a lista estrita passou de 27 para 31 caminhos (os 30 do código mais `/attachments`).

## Atalhos deliberados

- O percentual é montado como `42%`, sem `Intl`, porque o design system não conhece o idioma. Se um fork precisar do
  formato local, passar um `formatPercent` junto do `formatSize`.
- `downloadAttachment` abre o link depois do `await`. Um bloqueador de pop-up pode barrar (Safari, a verificar); se
  barrar, abrir a aba antes do pedido.
- A fila de envio vive no estado do componente. Desmontar aborta o envio.
- Ficam os dois resíduos aceitos no §7 do plano.

## Componente novo (`hallmark`)

- Escopo: componente, dentro de tela de app. `docs/DESIGN.md` como sistema travado, sem tema, scaffold, carimbo nem log.
- Picks: zona tracejada com `border-input`; gatilho `Button outline`; lista `divide-y` sem cartão; ícones lucide
  `FileText`, `Image`, `CircleAlert`, `Download`, `X`; único movimento é a barra de progresso que já existia.
- `sloplint --scope component` em `attachments-input.tsx` e `hookformAttachments.tsx`: **1 FAIL, 2 REFLEX**, os três
  dispensados. 26a (sem `:focus-visible`) e 26b (sem `:active` e `:disabled`) apontam ausência no arquivo, mas todo
  interativo é o `Button` do design system, que já traz `focus-visible:ring`, `pressable` e `disabled:`.
- `sloplint --scope app` em `EntityFormFields.tsx`, `create/page.tsx` e `EditEntityClient.tsx`: limpo.

## Skills de design

| Skill | O que mudou |
|---|---|
| `web-design-guidelines` | foco ao repetir o envio e `dir="auto"` no nome do arquivo |
| `break-ui` (só a leitura do roteiro, sem renderizar) | `break-words` na mensagem de erro, porque `ATTACHMENT_UPLOAD_BLOCKED` não quebra em coluna estreita. Sem o toggle de dados |
| `hallmark` | ver acima |
| `emil-design-eng` (trechos de press e hover) | nada: o `Button` já cobre |
| `anti-ui-slop` (só a abertura) | nada: o contrato veio do §9 do plano. Sem Uizze |
| `mobile-native` (só o índice) | nada além do plano: alvo de 44 px e texto de arraste oculto em toque, não medidos |

Puladas: `frontend-design`, `ui-ux-pro-max` e `design-taste-frontend-v1` (direção já fixada no plano e no `DESIGN.md`);
`animate`, `choreograph`, `find-animation-opportunities`, `review-animations`, `remove-animations`,
`animation-vocabulary` e `animation-performance` (nenhuma animação nova); `ask-sonner` (o erro de download usa o
`useAlert` existente); `pick-ui-library` (nenhuma biblioteca).

Gate do `thinkui-anti-slop`:

1. Específico: não. É um campo genérico do core, e é o que se quer.
2. Evidência: passo pulado, sem chave.
3. Estados: vazio, itens, erro e limite cobertos em jsdom; nenhum visto na tela.
4. Conteúdo: sem nome ou número de exemplo no markup.
5. Hierarquia: a verificar no `/test`.
6. Limites: nada foi renderizado num navegador.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` | 30/30 tarefas; api 2900, app 2018, design-system 321, web 502, sdk 45, i18n 74 |
| `pnpm check` | 1543 arquivos, sem erro |
| suíte de emulador da api | 20 arquivos, 418 testes |

A suíte de emulador **não** rodou por `pnpm test:emulator`: havia um emulador de Firestore de outro worktree na porta 8080
(sem Storage), e o script recusa esse estado. Rodou com `firebase emulators:exec` em portas alternativas (8985 e 9985),
JDK 21, com configuração temporária já apagada. O `/test` vai esbarrar na mesma porta.

No teste de emulador novo, `toEqual` em buffer de 5 MB travava o laço de eventos por segundos e o `delete` seguinte
falhava. A comparação usa `equals`.

Nenhum smoke local: o worktree não tem `.env.local`.

## A verificar no `/test`

Em todos, o instrumento que falta é o `agent-browser` com os emuladores de Auth, Firestore e Storage.

- Criar com PDF acima de 4,5 MB, JPEG e PNG; salvar, reabrir, baixar os três.
- Aba de rede: o `POST` vai ao bucket sem `Authorization` nem `x-*`, e a CSP não o bloqueia (o teste só lê o cabeçalho).
- Editar removendo um e acrescentando outro; conferir no emulador que o removido saiu.
- Recusas: `.exe` renomeado para `.pdf`, mais de 20 MB, vazio, `.docx`, 12 de uma vez.
- Arraste real, inclusive soltar fora da área; sem piscar ao passar pelos filhos.
- Cancelar no meio; sair com envio aberto pede confirmação; repetir depois de `offline`.
- Baixar com o formulário sujo não dispara o aviso de alterações não salvas. O emulador ignora o nome do arquivo.
- Outra organização: `GET` do anexo e `PUT` com o id, por chamada direta.
- Personificação: campo travado, download funciona.
- Sem as variáveis do bucket: seção ausente e formulário salvando.
- Só teclado; leitor de tela anuncia conclusão e erro uma vez.
- 390 px e 1440 px, claro e escuro, pt-br, en e es; nome de 200 caracteres sem espaço, 10 itens.
- `/impeccable audit` em criação e edição.

**Não verificável sem bucket real:** recusa por tamanho, policy vencida ou alterada, CORS, 412 na segunda cópia, nome
original no download, expiração do `.pending`, Safari e Firefox, tempo da conferência contra os 60 s da função.

## Lacunas de teste

- `runAccountErasure` com anexo pendente: o teste novo prova a varredura por prefixo, não o expurgo inteiro (o teste de
  expurgo existente não mudou).
- Exportação da conta com anexos: sem teste.
- Sem E2E novo, como o plano previu.

## Pendências de infra

1. CORS do bucket com `POST` para a origem do app, em cada ambiente.
2. Aplicar `storage.lifecycle.json` (atenção: substitui as regras que já houver).
3. `FIREBASE_STORAGE_BUCKET` (api) e `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (app) com o mesmo valor.
4. Plano Blaze com cartão.
5. Conferir a retenção por soft delete do bucket.
6. Fazer as provas em bucket real listadas em `docs/PRE-PRODUCTION.md` §6.
7. Revisar o item 9 da ROPA e a política de privacidade antes de aceitar documento de cliente.

## Plano de commits sugerido

Cada commit compila sozinho. O i18n vem antes do app, e não por último, porque o app não compila sem as chaves.
`types/entity/entity.ts` vai inteiro no commit 4, junto do mapper e das fixtures que o campo obrigatório quebra.

Abreviações: `api/` = `apps/api/`, `app/` = `apps/app/`, `ds/` = `packages/design-system/`, `sdk/` = `packages/sdk/`.
`E/` = `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/`.

1. `feat(shared): add the attachment policy`
   `packages/shared/utils/helpers/{attachmentPolicy,index}.ts`
2. `feat(sdk): add attachment upload, confirmation and download contracts`
   `sdk/src/types/attachment/*`, `sdk/src/types/index.ts`, `sdk/src/actions/attachment/action.ts`,
   `sdk/src/actions/entity/action.ts`, `sdk/src/client/index.ts`, `sdk/__tests__/attachmentAction.test.ts`
3. `feat(api): authorize and verify direct attachment uploads`
   `api/(shared)/lib/{storage,attachments,attachment-name}.ts`, `api/(shared)/validation/{attachment,file}.schema.ts`,
   `api/app/(routes)/attachments/**`, `api/proxy.ts`,
   `api/__tests__/{attachmentName,attachmentSigning,attachmentsLib,proxyAttachmentBudget}.test.ts`
4. `feat(api): link attachments to entities and sign their downloads`
   `sdk/src/types/entity/entity.ts`, `api/(shared)/mappers/entity.mapper.ts`,
   `api/(shared)/validation/entity.schema.ts`, `api/(shared)/repositories/entity.repository.ts`,
   `api/(shared)/lib/resolve-route-id.ts`, `api/app/(routes)/entities/**`,
   `api/__tests__/{attachmentRoutes,entityAttachmentsMapper,attachments.emulator,baseRepository,entityPlanLimit.emulator,organizationScope.emulator}.test.ts`
5. `feat(design-system): add the attachments field`
   `ds/components/ui/{attachments-input,progress,index}.ts*`, `ds/components/form/hookform/{hookformAttachments.tsx,index.ts}`,
   `ds/__tests__/attachmentsInput.test.tsx`
6. `feat(internationalization): add attachment copy and error messages`
   os dois arquivos de `translations/`
7. `feat(app): allow uploads to the storage bucket in the CSP`
   `app/proxy.ts`, `app/__tests__/securityPolicySources.test.ts`
8. `feat(app): attach documents to entities`
   `app/shared/hooks/useAttachments.ts`, `app/shared/lib/formatFileSize.ts`, `E/(components)/EntityFormFields.tsx`,
   `E/(validations)/entityFormSchema.ts`, `E/(hooks)/useEntityCrud.tsx`, `E/(pages)/create/page.tsx`,
   `E/(pages)/edit/[id]/EditEntityClient.tsx`,
   `app/__tests__/{useAttachments,entityAttachmentChanges,entityAttachmentsForm,entityFormSchema,entityFormUnsavedGuard,entityFormsReadOnly,panelErrorRequestId,useEntityUsage}.test.ts*`
9. `chore: add the storage lifecycle rule for pending uploads`
   `storage.lifecycle.json`, `api/__tests__/attachmentStorageLifecycle.test.ts`
10. `docs: describe direct uploads, bucket CORS and attachment retention`
    `storage.rules`, `README.md`, `docs/{SECURITY,PRE-PRODUCTION,ROPA,SETUP,FORKING,ARCHITECTURE}.md`
11. `docs(features): document-attachments`
