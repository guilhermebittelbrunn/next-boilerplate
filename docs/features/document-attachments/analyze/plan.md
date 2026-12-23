# Anexos de documentos com envio direto ao bucket: plano

- **Spec de origem:** [`specs/features/document-attachments.md`](../../../../specs/features/document-attachments.md), aprovada no board
- **Branch:** `feat/document-attachments`
- **Precedente:** [`docs/features/file-upload-storage`](../../file-upload-storage/spec.md)
- **Medições:** 2026-12-23, Apple M3, Node 22.13.0

Convenção deste arquivo: **[medido]** é o que rodei nesta análise, **[lido]** é o que está no código citado e
**[suposto]** é o que ninguém conferiu ainda e precisa de prova no `/develop`, no `/test` ou num bucket real.

## 0. Resumo do desenho

1. O campo pede à API uma autorização para um arquivo (`POST /attachments`). A API devolve uma **POST policy V4** que
   fixa caminho, tipo e tamanho máximo e vale 15 minutos.
2. O navegador envia o arquivo direto ao bucket, no caminho `<uuid>.raw.pending`.
3. O campo pede a conferência (`POST /attachments/<uuid>/confirm`). A API lê os bytes, confere tamanho e tipo real, limpa
   os metadados da imagem e grava `<uuid>.checked.pending`. O que não passa é apagado e recusado.
4. Ao salvar o registro, o app manda só os ids (`attachments: { add, remove }`). A API copia o conferido para o caminho
   definitivo `<uuid>`, grava os dados do anexo no documento numa transação e apaga o que sobrou.
5. O download pede uma URL no clique (`GET /entities/<id>/attachments/<uuid>`), que baixa o arquivo com o nome original.
6. O que termina em `.pending` some por uma regra de lifecycle do bucket.

Nenhuma dependência nova, coleção nova, índice novo ou variável de ambiente nova.

---

## Etapa 1: análise

### 1. Contexto, objetivos e fora de escopo

O core só aceita uma imagem por registro, de até 4 MiB (`apps/api/(shared)/validation/file.schema.ts:12`), e o arquivo
atravessa a API. A Vercel recusa corpo acima de 4,5 MB antes de o código rodar, então subir o teto não resolve para
contrato, laudo ou nota digitalizada.

O corte de MVP, a evidência de mercado e o que fica de fora estão na spec e não mudam aqui. Fora do corte: antivírus,
pré-visualização, reordenação, formatos do Office, cota por plano, troca do envio da foto e do avatar, e apagar anexos na
exclusão lógica do registro.

### 2. Apps impactados

| Área | Impacto |
|---|---|
| `packages/shared` | política de anexos (tipos, tamanho, quantidade) num arquivo só |
| `packages/sdk` | DTOs, `AttachmentActions`, link de download em `EntityActions` |
| `apps/api` | 3 rotas novas, storage, conferência, vínculo em `entities`, rate limit |
| `packages/design-system` | `AttachmentsInput` e `HookFormAttachments` |
| `packages/internationalization` | textos do campo e 6 `apiErrors`, em 3 idiomas |
| `apps/app` | CSP, hook de envio, campo na criação e na edição de `entity` |
| Raiz e `docs/` | `storage.rules` (comentário), `storage.lifecycle.json`, documentação de operação |
| `apps/web`, `apps/email`, `packages/security`, `packages/auth`, `packages/payments` | N/A |

- **Área do painel:** comum. O admin personificando vê e baixa, sem alterar.
- **Modo de produto:** os dois (`subscription` e `simple`). O vínculo herda a exigência de plano que a rota de criação já
  tem (`entityPlanRequirement`); o campo não cria exigência nova.

### 3. Dados (Firestore)

Campo novo em `entity`:

| Campo | Tipo | Default | `null`? | Conteúdo |
|---|---|---|---|---|
| `attachments` | `{ id, name, contentType, size }[]` | `[]` (o mapper cobre documento sem o campo) | não | só metadado; nem URL nem caminho do objeto |

- **Posse:** `organizationId` do registro, como a foto.
- **Soft delete:** excluir o registro não toca nos anexos (`entities/[id]/route.ts:122` só marca `deletedAt`).
- **Consulta:** nenhuma nova. Sem índice, sem mudança em `firestore.rules`, sem backfill.
- **Volume:** 10 itens pequenos por documento, longe do limite de 1 MiB.
- **`BaseRepository.update`** (`base.repository.ts:277-289`) grava só os campos recebidos **sem passar pelo mapper**
  **[lido]**. O delta `{ add, remove }` precisa sair do `patch` antes de qualquer gravação, senão vira o valor do campo.

### 4. Bucket

Tudo fica sob o prefixo que a exclusão da conta já varre (`account-erasure.ts:104-125`):

| Estado | Caminho | Quem escreve | Vida |
|---|---|---|---|
| bruto | `uploads/org-<orgId>/attachments/<uuid>.raw.pending` | navegador, pela policy | até a confirmação, ou o lifecycle |
| conferido | `uploads/org-<orgId>/attachments/<uuid>.checked.pending` | API | até o registro ser salvo, ou o lifecycle |
| definitivo | `uploads/org-<orgId>/attachments/<uuid>` | API | até a remoção ou a exclusão da conta |

Dois estados pendentes existem por um motivo: a policy continua valendo por até 15 minutos depois da confirmação, então o
cliente pode reescrever o bruto. Ele nunca consegue escrever no conferido nem no definitivo.

O definitivo não tem extensão. O tipo vem do metadado do objeto, e o fork pode mudar a lista de tipos sem mexer em regex de
caminho. O caminho também não casa com `STORAGE_OBJECT_PATH_RE` (`storage.ts:26-27`), que aceita um nível só. Um anexo
não pode ser usado como foto, nem o contrário.

### 5. Autorização e segurança

| Rota | Guard | Impersonação | Limite de requisições |
|---|---|---|---|
| `POST /attachments` | `requireOrganizationApi` | 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY` | estrito, 20/min por endereço |
| `POST /attachments/[id]/confirm` | `requireOrganizationApi` | 403 | padrão, 60/min por IP + sujeito |
| `GET /entities/[id]/attachments/[attachmentId]` | `requireOrganizationApi` | permitido | nenhum, como todo `GET` fora da lista |
| `POST /entities`, `PUT /entities/[id]` | os atuais | 403 | os atuais |

- `requireOrganizationApi` (`apps/api/app/(guards)/organization.ts:44`) compõe o `requireCommonPanelApi` e entrega
  `ctx.organization.organizationId`. `impersonation-read-only.ts:19-31` recusa método que altera dado.
- **Papéis:** qualquer membro da organização anexa, baixa e remove, como já faz com o resto do registro.
- **Outra organização:** o cliente manda só o uuid, e a API monta o caminho com a organização do guard. Quem tem o uuid de
  outra organização cai no próprio prefixo e recebe `ATTACHMENT_NOT_FOUND` ou `ATTACHMENT_INVALID`.
- **Nenhum link antes da conferência:** só o `GET` do registro emite URL, e ele exige que o id esteja em
  `entity.attachments`.
- **Baixar em vez de abrir:** `response-content-disposition: attachment` na assinatura impede que um PDF ou imagem abra no
  domínio do Google como página.
- **Troca do arquivo durante a conferência:** a API lê a `generation` do bruto uma vez e usa a mesma em todas as leituras e
  na cópia. Se o objeto mudar no meio, a leitura falha.
- `POST /attachments` está na lista estrita porque cada chamada autoriza até 20 MB de gravação, como `/files`
  (`apps/api/proxy.ts:88-119`). Dá para preencher dois registros de 10 arquivos por minuto no mesmo endereço.
- **Auditoria:** as rotas de `entities` não registram evento hoje, e anexo segue o mesmo padrão.

### 6. Conferência: memória, tempo e bytes lidos

| Medição | Resultado |
|---|---|
| Assinar a POST policy com chave RSA local | 2,8 ms, sem rede |
| `stripImageMetadata` em JPEG de 20 MiB | 28 a 42 ms |
| idem PNG / WebP de 20 MiB | 1 a 3 ms |
| idem PNG hostil (milhões de blocos) | 132 a 139 ms, pico de 215 MiB no processo |
| idem WebP hostil | 193 a 206 ms, pico de 267 MiB no processo |
| JPEG de 20 MiB no emulador: baixar / limpar / gravar | 19-30 ms / 28-40 ms / 283-301 ms |
| Três conferências de 20 MiB em paralelo | pico de 354 MiB (225 MiB antes de começar) |

Todos **[medido]**, com imagens sintéticas. A função da Vercel tem 2 GB por padrão e 300 s de duração com Fluid Compute
([limites](https://vercel.com/docs/functions/limitations), lido em 2026-12-23), então cabe com folga.

- **PDF:** a API baixa 12 bytes, confere `%PDF-` no início e copia de objeto para objeto. O conteúdo não passa pela
  função.
- **Imagem:** baixa inteira, porque a limpeza de metadados precisa do arquivo.
- `export const maxDuration = 60` na rota de confirmação. É o valor da única rota que o define hoje
  (`cron/reengagement/route.ts`). O tempo de rede entre a Vercel e o bucket é **[suposto]**.
- Fork que subir o teto deve medir de novo. O arquivo original e o limpo ficam na memória ao mesmo tempo.

### 7. Falhas parciais

| Situação | O que acontece |
|---|---|
| Formulário fechado durante o envio | o bruto fica e expira pelo lifecycle; o navegador avisa sobre alterações não salvas |
| Confirmar duas vezes | sem bruto e com conferido, a API devolve os mesmos dados (200) |
| Resposta da confirmação perdida | "Tentar de novo" no campo refaz o envio com id novo; o anterior expira |
| Salvar falha depois de confirmar | o conferido continua no bucket e o formulário mantém os itens; salvar de novo funciona |
| Conferido já expirou quando a pessoa salva | `ATTACHMENT_INVALID` 400, nada gravado; ela remove o item e envia de novo |
| Gravação recusada (teto de anexos, plano, crédito) | a API apaga os definitivos que esta requisição criou e mantém os conferidos |
| Gravação com resultado desconhecido (exceção) | a API **não** apaga nada e registra em log; o definitivo órfão sai na exclusão da conta |
| Remover e salvar | o objeto sai do bucket depois de a gravação dar certo; se a exclusão falhar, log `delete-failed` e o save vale |
| `PUT` repetido | id que já está no registro é ignorado em `add`; id ausente é ignorado em `remove` |
| Dois `PUT` ao mesmo tempo | a transação relê o documento e aplica o delta; um não apaga o anexo do outro, e o teto vale para a soma |
| Enviar o formulário com envio em andamento | botão desabilitado, e o `onSubmit` também sai cedo (Enter no teclado) |

Dois resíduos aceitos:

- Dois registros da mesma organização podem apontar para o mesmo objeto, se alguém chamar a API à mão com o mesmo id dentro
  da janela pendente. Remover de um quebra o download do outro. A foto tem a mesma limitação.
- Duas criações simultâneas com o mesmo anexo, em que uma é recusada pelo teto do plano, podem apagar o objeto da outra. A
  tela não chega lá, porque o botão fica desabilitado durante o envio.

### 8. Exclusão da conta, exportação e documentos

- **Exclusão:** `deleteObjectsByPrefix` (`storage.ts:131-139`) lista sem delimitador e alcança `attachments/`, incluindo os
  pendentes. Nenhuma linha de produção muda. Entra um teste.
- **Exportação:** `account-export.ts:162,184-187` devolve o DTO da entidade, então nome, tipo e tamanho dos anexos entram
  sozinhos. `storageObjects` (`:126-141`) lista só o prefixo pessoal e continua assim, como nas fotos da organização.
- **Documentos a corrigir** estão na §10.9.

### 9. Interface

**Propósito:** operar. O elemento que vence a tela continua sendo o formulário; o campo de anexos é mais um bloco dele.

**Lugar:** seção nova "Documentos" entre "Dados pessoais" e "Situação", em largura total. Sem bucket, a seção inteira some.

```
Documentos
Anexos
┌ - - - - - - - - - - - - - - - - - - - - - - - ┐
  [Escolher arquivos]  ou arraste para cá
  PDF, JPG, PNG ou WebP. Até 20 MB cada, no máximo 10.
└ - - - - - - - - - - - - - - - - - - - - - - - ┘
[pdf] contrato-social.pdf        8,2 MB   [baixar] [x]
[img] fachada.jpg                3,1 MB   Enviando 42%  [x]
      ▓▓▓▓▓▓▓▓░░░░░░░░░░
[ ! ] planilha.pdf               O arquivo não é ...  [Tentar de novo] [x]
```

**Estados por arquivo:** na fila, enviando (barra e percentual), conferindo (barra cheia e texto), pronto, erro.
**Estados do campo:** vazio, com itens, limite atingido, desabilitado (personificação ou salvando), inválido.

**Regras do componente:**

- O gatilho é um `Button` real, que abre um `<input type="file" multiple>`. O arraste é um atalho, e o texto dele some em
  tela de toque (`pointer-coarse:hidden`).
- `dragleave` olha `relatedTarget` para não piscar ao passar por cima dos filhos. Enquanto o campo está montado, soltar um
  arquivo fora da área não pode navegar para fora da página (`preventDefault` em `dragover` e `drop` na janela).
- Lista em `<ul>` com `divide-y`, ícone lucide (`FileText`, `Image`, `CircleAlert`), nome em uma linha com `truncate` e
  `title`, tamanho com `tabular-nums`. Abaixo de `sm`, tamanho e status descem para a segunda linha.
- Botões de ícone com `size="icon-sm"`, `aria-label` com o nome do arquivo e área de toque de 44 px no celular.
- Remover não abre confirmação: nada é apagado antes de salvar. O foco vai para o próximo "remover" ou, na falta dele, para
  o botão de escolher.
- Uma região `aria-live="polite"` anuncia o começo do lote, a conclusão e o erro de cada arquivo. O percentual fica no
  `aria-valuenow` da barra, sem anúncio a cada passo.
- Envio em fila, um por vez. Três fotos de 20 MB em paralelo dividem a banda da pessoa e triplicam a memória na função.
- Excedente é recusado com texto: entram os que cabem e a mensagem diz quantos ficaram de fora.
- Tipo vazio do navegador é resolvido pela extensão. Arquivo vazio é recusado.
- Movimento: só a barra de progresso, que já existe. Item da lista não anima. Realce de arraste troca `border-color` e
  `background-color` com `transition-colors`, usando `border-primary` e `bg-accent`.
- Baixar aparece só em anexo já salvo, e continua ativo durante a personificação.

**Skills:** li `docs/DESIGN.md`, `humanizer` e `pick-ui-library` (conclusão: nenhuma biblioteca; o que existe para
arraste serve para reordenar). `brainstorming`, `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` e
`find-animation-opportunities` não foram executadas, e não há chave do ThinkUI. O componente novo é
`AttachmentsInput`: o `/develop` passa por ele com a `hallmark` em escopo de componente. O `/test` audita com
`/impeccable audit` as telas de criação e edição de `entity`.

---

## Etapa 2: blueprint técnico

### 10.1 `packages/shared`: política única

Novo `packages/shared/utils/helpers/attachmentPolicy.ts`, no molde de `passwordPolicy.ts`:

```ts
const BYTES_PER_MIB = 1024 * 1024;

export const ATTACHMENT_FORMATS = {
    "application/pdf": { label: "PDF", extensions: ["pdf"] },
    "image/jpeg": { label: "JPG", extensions: ["jpg", "jpeg"] },
    "image/png": { label: "PNG", extensions: ["png"] },
    "image/webp": { label: "WebP", extensions: ["webp"] },
} as const;

export type AttachmentContentType = keyof typeof ATTACHMENT_FORMATS;

type AttachmentPolicy = {
    types: readonly AttachmentContentType[];
    maxSizeMiB: number;
    maxFiles: number;
};

export const attachmentPolicy: AttachmentPolicy = {
    types: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    maxSizeMiB: 20,
    maxFiles: 10,
};

export const attachmentMaxBytes = (): number =>
    attachmentPolicy.maxSizeMiB * BYTES_PER_MIB;

export const isAttachmentType = (v: string): v is AttachmentContentType =>
    (attachmentPolicy.types as readonly string[]).includes(v);
```

`ATTACHMENT_FORMATS` é o que o código sabe conferir; `attachmentPolicy` é o que o fork muda. Aceitar um formato fora de
`ATTACHMENT_FORMATS` exige escrever a conferência dele, e o tipo impede configurar sem isso.

### 10.2 `packages/sdk`: contrato

`packages/sdk/src/types/attachment/{attachment.ts,index.ts}`, exportado em `types/index.ts`:

```ts
export type AttachmentDTO = {
    id: string;
    name: string;
    contentType: string;
    size: number;
};

export type AttachmentUploadRequest = { contentType: string; size: number };

export type AttachmentUploadTicketDTO = {
    id: string;
    url: string;
    /** Every field goes into the form before the file, exactly as received. */
    fields: Record<string, string>;
    expiresAt: string;
};

export type AttachmentLinkDTO = { url: string; expiresAt: string };

/** Ids only, as a delta, so two people editing the same record do not undo each other. */
export type AttachmentChanges = { add?: string[]; remove?: string[] };
```

`packages/sdk/src/types/entity/entity.ts`:

```diff
 export type EntityDTO = {
+    attachments: AttachmentDTO[];
 export type CreateEntityRequest = {
+    attachments?: Pick<AttachmentChanges, "add">;
 export type UpdateEntityRequest = {
+    attachments?: AttachmentChanges;
```

`attachments` é obrigatório no DTO. Quebram na compilação, e precisam de `attachments: []`, as fixtures que montam
`EntityDTO` ou `CreateRequest<EntityDTO>`: `organizationScope.emulator.test.ts`, `entityPlanLimit.emulator.test.ts`,
`baseRepository.test.ts` e as do app. Rode `pnpm turbo run typecheck` para achar todas.

`packages/sdk/src/actions/attachment/action.ts`, registrado em `client/index.ts` como `attachment`:

```ts
export type AttachmentUploadFailure = "network" | "refused";

export class AttachmentUploadError extends Error {
    readonly reason: AttachmentUploadFailure;
}

// Kept apart from the API client: its headers carry the session token, which must never
// reach another host.
const bucketClient = axios.create();

export default class AttachmentActions {
    async upload(file: File, options: {
        contentType: string;
        onProgress?: (percent: number) => void;
        signal?: AbortSignal;
    }): Promise<AttachmentDTO> {
        const ticket = await this.authorize({ contentType: options.contentType, size: file.size }, options.signal);
        await this.sendToBucket(ticket, file, options);
        return await this.confirm(ticket.id, file.name, options.signal);
    }
}
```

Regras do `sendToBucket`:

- `FormData` com todos os `ticket.fields` e `file` **por último**. Nada de `Content-Type` manual.
- Usa `bucketClient`, nunca `this.client.request` nem o `axios` com os defaults do `restClient` (`client/base.ts` põe
  `Authorization` e `x-*` em `defaults.headers.common`). Vazar esses headers mandaria o token ao Google, quebraria o
  preflight e acionaria o interceptor de 401.
- Cancelamento (`axios.isCancel`) propaga como está. Sem `error.response` vira `AttachmentUploadError("network")`; com
  resposta, `AttachmentUploadError("refused")`. Erro da API em `authorize` e `confirm` sobe cru, como no resto do SDK.

`EntityActions.attachmentLink(entityId, attachmentId): Promise<AttachmentLinkDTO>` faz o `GET`.

### 10.3 `apps/api`: rotas e contratos

#### `POST /attachments`

```jsonc
// pedido
{ "contentType": "application/pdf", "size": 8601234 }
// 201
{ "data": {
    "id": "0b1f…",
    "url": "https://storage.googleapis.com/<bucket>/",
    "fields": { "key": "uploads/org-…/attachments/0b1f….raw.pending", "Content-Type": "application/pdf",
                "success_action_status": "204", "policy": "…", "x-goog-signature": "…", "…": "…" },
    "expiresAt": "2026-12-23T08:00:00.000Z" } }
```

Ordem: 503 `STORAGE_NOT_CONFIGURED` (como em `files/route.ts`), JSON, Zod (`VALIDATION_FAILED`), tipo fora da política
(415), tamanho acima do teto (413), assinar (falha: 503 `ATTACHMENT_UPLOAD_FAILED` e log). O `size` declarado só adianta a
recusa; quem garante o teto é a condição `content-length-range` da policy, com o máximo da política e não o declarado.

#### `POST /attachments/[id]/confirm`

```jsonc
// pedido                                  // 200
{ "name": "contrato.pdf" }                 { "data": { "id": "0b1f…", "name": "contrato.pdf",
                                                       "contentType": "application/pdf", "size": 8601234 } }
```

#### `GET /entities/[id]/attachments/[attachmentId]`

200 `{ "data": { "url", "expiresAt" } }`. 404 `ENTITY_NOT_FOUND` quando o registro não é da organização ou está excluído;
404 `ATTACHMENT_NOT_FOUND` quando o id não está no registro; 503 `STORAGE_NOT_CONFIGURED` sem bucket.

#### Códigos

| `error.code` | Status | Quando |
|---|---|---|
| `ATTACHMENT_TYPE_NOT_ALLOWED` | 415 | tipo fora da política, bytes diferentes do declarado, imagem com estrutura ilegível |
| `ATTACHMENT_TOO_LARGE` | 413 | tamanho declarado ou real acima do teto |
| `ATTACHMENT_NOT_FOUND` | 404 | confirmação sem objeto, id malformado, download de id que não está no registro |
| `ATTACHMENT_INVALID` | 400 | salvar com id que não foi conferido, já expirou ou é de outra organização |
| `ATTACHMENT_LIMIT_REACHED` | 400 | o registro passaria de `maxFiles` |
| `ATTACHMENT_UPLOAD_FAILED` | 503 | o bucket falhou ao assinar, ler, copiar ou gravar |
| `STORAGE_NOT_CONFIGURED`, `VALIDATION_FAILED`, `ENTITY_NOT_FOUND` | 503, 400, 404 | já existem |

Os `UPLOAD_FILE_*` não servem: o texto deles diz 4 MB e JPG, PNG ou WebP.

### 10.4 `apps/api`: storage

`apps/api/(shared)/lib/storage.ts` ganha primitivas. O resto do arquivo não muda.

```ts
export const ATTACHMENT_PENDING_SUFFIX = ".pending";

type ObjectInfo = { generation: string; size: number; contentType: string; metadata: Record<string, string> };

signUploadPolicy(path, { contentType, maxBytes }): Promise<{ url; fields; expiresAt }>
findObject(path): Promise<ObjectInfo | null>                     // null em 404
readObject(path, { generation, end? }): Promise<Buffer>
createObject(path, body, { contentType, metadata }): Promise<boolean>   // false em 412
copyObject(from, to, { generation, contentType, metadata }): Promise<boolean> // false em 412
signDownloadUrl(path, { contentType, disposition }): Promise<{ url; expiresAt }>
```

```ts
const [policy] = await bucket().file(path).generateSignedPostPolicyV4({
    expires,
    conditions: [["content-length-range", 1, maxBytes]],
    fields: { "Content-Type": contentType, success_action_status: "204" },
});
```

Pontos conferidos **[medido]** e que o código precisa respeitar:

- A policy gerada traz `content-length-range`, `Content-Type`, `key` e `expiration`, e a `url` é
  `https://storage.googleapis.com/<bucket>/`, a mesma forma que a CSP libera.
- **Emulador:** devolva `{ url: "http://<host>/<bucket>/", fields: { key, "Content-Type": …, success_action_status: "204" } }`
  sem assinar, como `signReadUrl` faz em `:94-101`. O emulador aceita esse `POST` e responde 204 com CORS.
- `getMetadata()` devolve `size` como string: converta com `Number`. Objeto ausente lança erro com `code === 404`; condição
  não atendida, `code === 412`.
- Cópia: `bucket().file(from, { generation }).copy(bucket().file(to), { contentType, cacheControl, metadata,
  preconditionOpts: { ifGenerationMatch: 0 } })`. Passe `contentType`, `cacheControl` e `metadata` sempre.
- `cacheControl` é o mesmo de `putObject` (`private, max-age=0, no-store`).
- `getSignedUrl` com `responseDisposition` e `responseType` mantém acento, aspas e parênteses. **Não use `promptSaveAs`**: a
  biblioteca não escapa aspas.
- No emulador, a URL de download é o caminho cru: ele ignora `response-content-disposition` e baixa com um nome próprio.

### 10.5 `apps/api`: conferência

Novo `apps/api/(shared)/validation/attachment.schema.ts`:

```ts
export const parseAttachmentUpload(body)   // { contentType: string, size: int > 0 }
export const parseAttachmentConfirm(body)  // { name: string.min(1).max(1024) }
export const attachmentIdsSchema = z.array(z.string().regex(ATTACHMENT_ID_RE)).max(100);
```

`ATTACHMENT_ID_RE` é o uuid v4 em minúsculas. O máximo de 100 ids só limita o corpo; o teto do produto é conferido na rota,
para responder `ATTACHMENT_LIMIT_REACHED` e não `VALIDATION_FAILED`.

Novo `apps/api/(shared)/lib/attachment-name.ts`, funções puras:

- `sanitizeAttachmentName(raw, contentType): string | null`: NFC; troca `/` e `\` por `_`; tira controles
  (`\p{Cc}`, inclui CR e LF) e marcas de direção (`U+200E`, `U+200F`, `U+202A` a `U+202E`, `U+2066` a `U+2069`); `trim`;
  vazio devolve `null` (`VALIDATION_FAILED`). Se a extensão não for uma das do tipo real, acrescenta a primeira
  (`contrato.exe` vira `contrato.exe.pdf`). Corta em 255 caracteres preservando a extensão, sem partir par substituto.
- `attachmentDisposition(name): string`: `attachment; filename="<ascii>"; filename*=UTF-8''<percent>`. No `filename`, troca
  o que não é ASCII imprimível, `"`, `\` e `%` por `_`. No `filename*`, `encodeURIComponent` mais `'`, `(`, `)`, `*`
  codificados (RFC 5987).

Novo `apps/api/(shared)/lib/attachments.ts`, com o domínio. `sniffImageType` e `stripImageMetadata` são reaproveitados;
exporte `stripImageMetadataOrNull` de `file.schema.ts`.

```ts
confirmAttachment(organizationId, id, rawName): Promise<ConfirmResult>

  raw = findObject(rawPath)
  if (!raw)
    checked = findObject(checkedPath)
    return checked ? ok(describe(id, checked)) : refuse(ATTACHMENT_NOT_FOUND)

  if (raw.size > attachmentMaxBytes())
    delete raw; refuse(ATTACHMENT_TOO_LARGE)
  if (raw.size === 0)
    delete raw; refuse(ATTACHMENT_TYPE_NOT_ALLOWED)

  declared = raw.contentType
  head = readObject(rawPath, { generation: raw.generation, end: 11 })
  real = head começa com "%PDF-" ? "application/pdf" : sniffImageType(head)
  if (!real || real !== declared || !isAttachmentType(real))
    delete raw; refuse(ATTACHMENT_TYPE_NOT_ALLOWED)

  name = sanitizeAttachmentName(rawName, real)          // null: VALIDATION_FAILED, bruto fica
  metadata = { name: encodeURIComponent(name) }

  if (real === "application/pdf")
    copyObject(rawPath, checkedPath, { generation, contentType: real, metadata })
  else
    body = readObject(rawPath, { generation })
    clean = stripImageMetadataOrNull(body, real)
    if (!clean) delete raw; refuse(ATTACHMENT_TYPE_NOT_ALLOWED)
    createObject(checkedPath, clean, { contentType: real, metadata })

  delete raw
  return ok(describe(id, findObject(checkedPath)))
```

`describe` lê nome, tipo e tamanho **do objeto conferido**, nunca do pedido. Assim o resultado é o mesmo quando a cópia
responde 412 porque outra confirmação chegou antes. Falha do bucket fora desses casos vira 503 `ATTACHMENT_UPLOAD_FAILED`
com `logEvent("storage", "attachment-confirm-failed", { id })`, sem nome de arquivo no log.

O nome vai codificado no metadado para o objeto não depender de header com caractere fora do ASCII. O PDF é aceito só com
`%PDF-` no primeiro byte; há leitores que toleram lixo antes, e esses arquivos são recusados.

Rotas:

- `apps/api/app/(routes)/attachments/route.ts`
- `apps/api/app/(routes)/attachments/[id]/confirm/route.ts` (`export const maxDuration = 60`)
- `apps/api/app/(routes)/entities/[id]/attachments/[attachmentId]/route.ts`

`resolve-route-id.ts` só conhece `{ id }`. Acrescente ali o tipo `EntityAttachmentParamsContext` e
`resolveAttachmentParamsFromContext`, no mesmo formato, para `{ id, attachmentId }`.

Em `apps/api/proxy.ts:88-119`, acrescente `"/attachments"` depois de `"/files"`.

### 10.6 `apps/api`: vínculo com `entity`

`entity.mapper.ts`: `attachments: toAttachments(record.attachments)` no `toDTO` (não é array vira `[]`; item sem `id` ou
`name` em string é descartado) e `"attachments"` na lista de `toPersistence`.

`entity.schema.ts`:

```diff
 createEntitySchema
+    attachments: z.object({ add: attachmentIdsSchema.optional() }).optional(),
 updateEntitySchema
+    attachments: z.object({ add: attachmentIdsSchema.optional(), remove: attachmentIdsSchema.optional() }).optional(),
```

Em `attachments.ts`:

```ts
promoteAttachments(organizationId, ids): Promise<
    | { ok: true; value: { attachments: AttachmentDTO[]; createdIds: string[] } }
    | { ok: false; response: Response }>
discardAttachments(organizationId, ids): Promise<void>        // definitivos, com deleteObjectQuietly
discardCheckedAttachments(organizationId, ids): Promise<void> // conferidos, idem
```

`promoteAttachments` lê primeiro **todos** os conferidos. Falta um: `ATTACHMENT_INVALID`, sem copiar nada. Depois copia
cada um para o definitivo; 412 significa que ele já existe, e o dado do anexo passa a vir do definitivo. `createdIds` traz
só o que esta chamada criou. Se uma cópia falhar, descarta `createdIds` e responde 503.

**`POST /entities`** (`entities/route.ts:66-134`), depois da checagem da foto e **antes** de `chargeCredits`:

```ts
const addIds = [...new Set(input.attachments?.add ?? [])];
if (addIds.length > 0 && !isStorageConfigured()) return storageNotConfigured();
if (addIds.length > attachmentPolicy.maxFiles) return attachmentLimitReached();
const promoted = await promoteAttachments(organizationId, addIds);
if (!promoted.ok) return promoted.response;

const record = { …, attachments: promoted.value.attachments };
```

Quando `!charged.ok` ou `!created`, chame `discardAttachments(promoted.value.createdIds)` antes de responder. Em sucesso,
`discardCheckedAttachments(addIds)`. Promover antes de cobrar deixa a falha do bucket fora do estorno de créditos.

**`PUT /entities/[id]`** (`:41-108`):

```ts
const { attachments: changes, ...fields } = omitUndefined(parsed.value);
// … foto como hoje, usando `fields`
if (!hasAttachmentChanges(changes)) {
    await entityRepository.update({ id, ...fields });
} else {
    // 503 sem bucket; ids já presentes em existing.attachments saem de add
    // checagem antecipada de limite com `existing`, promoteAttachments, depois:
    const result = await entityRepository.updateWithAttachments({
        id, organizationId, fields, add: promoted.attachments, removeIds, maxFiles });
}
```

Corpo com `attachments` sem ids e sem outro campo é `VALIDATION_FAILED`: o `refine` de não vazio precisa contar só mudança
de verdade.

`EntityRepository.updateWithAttachments` numa transação:

```ts
snap = await tx.get(ref)
if (!snap.exists || deletedAt != null || organizationId !== scope) return { status: "not-found" }
current = toDTO(snap).attachments
kept    = current.filter(a => !removeIds.includes(a.id))
next    = [...kept, ...add.filter(a => !kept.some(k => k.id === a.id))]
if (next.length > maxFiles && next.length > current.length) return { status: "limit-reached" }
tx.update(ref, { ...fields, attachments: next, updatedAt: new Date() })
return { status: "updated", removed: current.filter(a => removeIds.includes(a.id)) }
```

A segunda metade da condição deixa salvar um registro que já passa do teto depois de o fork diminuir o número. Depois:
`updated` descarta os conferidos e os definitivos de `removed`; `limit-reached` e `not-found` descartam `createdIds`;
exceção registra `logEvent("storage", "attachment-link-unknown", { id })` e relança. A troca da foto continua como está.

Quando um id aparece em `add` e em `remove`, `remove` vence: tire-o de `add` antes de promover.

### 10.7 `packages/design-system`

`components/ui/attachments-input.tsx` (2 espaços de recuo, fora do Biome) e
`components/form/hookform/hookformAttachments.tsx`, no molde de `image-upload-input.tsx` e `hookformImageUpload.tsx`.
Exporte nos dois barrels; o app importa do arquivo concreto.

```ts
export type AttachmentItem = { id: string; name: string; contentType: string; size: number };

export type AttachmentsInputProps = {
    id?: string; "aria-describedby"?: string; label?: string; error?: string; disabled?: boolean;
    value?: AttachmentItem[];                     // só os conferidos
    onChange?: (value: AttachmentItem[]) => void;
    onBlur?: () => void;
    accept: Record<string, readonly string[]>;    // mime -> extensões
    maxSizeBytes: number;
    maxFiles: number;
    upload: (file: File, options: { contentType: string; signal: AbortSignal;
             onProgress: (percent: number) => void }) => Promise<AttachmentItem>;
    onUploadingChange?: (uploading: boolean) => void;
    /** Ids the server can already hand back; only these get a download button. */
    downloadableIds?: readonly string[];
    onDownload?: (item: AttachmentItem) => void;
    formatSize: (bytes: number) => string;
    texts: AttachmentsInputTexts;
};
```

- O design system não conhece SDK, política nem idioma. Tudo chega por prop.
- Os envios em andamento são estado local (`{ key, file, status, percent, message }`). O valor do formulário só recebe
  item conferido.
- Guarde o valor mais recente numa ref: dois envios que terminam em sequência não podem escrever sobre a mesma lista antiga.
- `onUploadingChange(true)` enquanto houver item na fila, enviando ou conferindo. Não use um booleano por arquivo, que
  pisca entre um e outro.
- Um `AbortController` por item, abortado ao remover e ao desmontar. Cancelamento não vira erro na tela.
- "Conferindo" é o percentual em 100 com a promessa ainda aberta.
- `disabled` bloqueia escolher, arrastar e remover, nunca baixar.

### 10.8 `apps/app`

**CSP** (`apps/app/proxy.ts:64-70`):

```diff
     connectSrc: [
+        ...(storageUploadSource ? [storageUploadSource] : []),
+        ...(storageEmulatorOrigin ? [storageEmulatorOrigin] : []),
```

`storageUploadSource` é `https://storage.googleapis.com/<bucket>/`, com barra no fim. Liberar o caminho em vez da origem
impede que um script injetado mande dados para outro bucket do Google. Conferi em Chromium que o envio com progresso passa
com esse caminho e é bloqueado com outro **[medido]**. Safari e Firefox são **[suposto]**.

**Hook** `apps/app/shared/hooks/useAttachments.ts`, ao lado de `useFileUpload.ts`:

- `uploadAttachment(file, options)`: chama `apiClient.attachment.upload`; `AttachmentUploadError` vira texto do dicionário
  (`errors.blocked` para `network`, `errors.refused` para `refused`); o resto passa por `FormattedError` e
  `handleClientError`. Cancelamento é relançado sem tradução.
- Em `network`, `console.error("[attachments] bucket unreachable: check the bucket CORS configuration for this origin")`. O
  navegador não diferencia CORS ausente de internet caída, então a mensagem da tela cobre os dois.
- `downloadAttachment(entityId, item)`: pede o link e clica num `<a target="_blank" rel="noopener">` criado na hora.
  `location.assign` e `<a download>` disparam o aviso de alterações não salvas quando o formulário está sujo; esse link, não
  **[medido em Chromium]**. Erro vira `errorAlert`.

**Formulário:**

- `entityFormSchema.ts`: `attachments: AttachmentDTO[]` em `EntityFormValues` e `z.array(z.object({ id, name, contentType,
  size }))`, sem `max`. Um registro que ficou acima do teto depois de o fork diminuir o número precisa continuar salvável: o
  campo bloqueia itens novos e a API confere.
- `EntityFormFields.tsx`: seção "Documentos" depois de `:179`, renderizada quando `isStorageEnabled()`. Textos calculados a
  partir da política: `Intl.ListFormat(locale, { type: "disjunction" })` para os formatos e `Intl.NumberFormat` para o
  tamanho.
- `create/page.tsx` e `EditEntityClient.tsx`: `attachments: []` nos defaults; estado `isAttaching`; `Footer` com
  `disabled={… || isAttaching}`; `useUnsavedChangesGuard(isDirty || isAttaching)`; `onSubmit` sai cedo se `isAttaching`.
- `EditEntityClient.tsx:74-86`: o efeito de `form.reset` só roda com o formulário limpo (`entity && !isDirty`). Hoje uma
  nova busca, como a da reconexão de rede, descartaria anexos já enviados e não salvos.
- Personificando, `disabled` no campo, com download ativo.

**Mutação** (`useEntityCrud.tsx`):

```ts
// criação: add = ids do formulário; omita `attachments` se vazio
// edição:  baseline = form.formState.defaultValues.attachments
add    = values.filter(id não está no baseline)
remove = baseline.filter(id não está em values)
```

A comparação é com o que a pessoa **viu ao abrir** (`initialAttachments` no input da mutação), não com o registro mais
recente do cache. Se outro membro anexou algo no meio, comparar com o cache mandaria apagar o arquivo dele. Delta vazio não
vai no corpo. O toggle de `enabled` não muda.

### 10.9 Raiz e documentação

| Arquivo | Mudança |
|---|---|
| `storage.lifecycle.json` (novo, raiz) | regra do §11 |
| `storage.rules:6-11` | o navegador envia anexo ao bucket por POST policy assinada; as regras continuam negando tudo pela API do Firebase |
| `docs/SECURITY.md` "Cloud Storage" (`:106-142`) | os dois caminhos de envio, os três estados do anexo, conferência, sem antivírus |
| `docs/SECURITY.md:215` | acrescentar `/attachments`. O texto diz 27 e a lista do código já tem 30: faltam `/waitlist`, `/waitlist/leave` e `/email-preferences/unsubscribe`. Passa a 31 |
| `docs/PRE-PRODUCTION.md` §6 (`:488-566`) | CORS deixa de ser dispensável (`:554-556`), passo do lifecycle, conferências do §11, checklist |
| `docs/PRE-PRODUCTION.md:1476` | a varredura inclui anexos e pendentes |
| `docs/ROPA.md` item 9 | dados: documentos anexados, que podem trazer dado sensível; retenção; `[FORK]` confirmar hipótese legal |
| `docs/SETUP.md`, `docs/FORKING.md` §7.5, `README.md:104,145,152`, `docs/ARCHITECTURE.md:74` | citar anexos, CORS e lifecycle; onde mudar os três limites |

### 10.10 Textos

Nó `form.attachments` em `packages/internationalization/translations/apps/app/pages/common/entities.ts`, mais
`form.sections.documents`:

| Chave | pt-br | en | es |
|---|---|---|---|
| `sections.documents` | Documentos | Documents | Documentos |
| `label` | Anexos | Attachments | Adjuntos |
| `choose` | Escolher arquivos | Choose files | Elegir archivos |
| `drop` | ou arraste para cá | or drag them here | o arrástralos aquí |
| `dropActive` | Solte para anexar | Drop to attach | Suelta para adjuntar |
| `hint` | {formats}. Até {size} cada, no máximo {count}. | {formats}. Up to {size} each, {count} at most. | {formats}. Hasta {size} cada uno, {count} como máximo. |
| `queued` | Na fila | Queued | En cola |
| `uploading` | Enviando | Uploading | Enviando |
| `checking` | Conferindo | Checking | Comprobando |
| `retry` | Tentar de novo | Try again | Reintentar |
| `retryFile` | Tentar enviar {name} de novo | Try uploading {name} again | Reintentar el envío de {name} |
| `download` | Baixar {name} | Download {name} | Descargar {name} |
| `remove` | Remover {name} | Remove {name} | Quitar {name} |
| `cancel` | Cancelar envio de {name} | Cancel upload of {name} | Cancelar el envío de {name} |
| `progress` | Envio de {name} | Upload of {name} | Envío de {name} |
| `attached` | {name} anexado. | {name} attached. | {name} adjuntado. |
| `limitReached` | Limite de {count} arquivos atingido. | Limit of {count} files reached. | Límite de {count} archivos alcanzado. |
| `errors.tooLarge` | O arquivo passa de {size}. | The file is over {size}. | El archivo supera {size}. |
| `errors.typeNotAllowed` | Formato não aceito. Envie {formats}. | Format not accepted. Send {formats}. | Formato no admitido. Envía {formats}. |
| `errors.empty` | O arquivo está vazio. | The file is empty. | El archivo está vacío. |
| `errors.overflow` | {count} arquivos ficaram de fora por causa do limite. | {count} files were left out because of the limit. | {count} archivos quedaron fuera por el límite. |
| `errors.blocked` | O envio não chegou ao armazenamento. Confira sua conexão e tente de novo. Se continuar, fale com o suporte e informe o código ATTACHMENT_UPLOAD_BLOCKED. | The upload did not reach storage. Check your connection and try again. If it keeps failing, contact support with the code ATTACHMENT_UPLOAD_BLOCKED. | El envío no llegó al almacenamiento. Revisa tu conexión e inténtalo de nuevo. Si continúa, contacta con soporte e indica el código ATTACHMENT_UPLOAD_BLOCKED. |
| `errors.refused` | O armazenamento recusou o arquivo. Tente de novo. | Storage refused the file. Try again. | El almacenamiento rechazó el archivo. Inténtalo de nuevo. |
| `errors.failed` | Não foi possível enviar o arquivo. Tente de novo. | The file could not be uploaded. Try again. | No se pudo enviar el archivo. Inténtalo de nuevo. |

`errors.overflow` com `{count}` igual a 1 precisa de forma singular (`errors.overflowOne`: "1 arquivo ficou de fora por
causa do limite." / "1 file was left out because of the limit." / "1 archivo quedó fuera por el límite.").

`apiErrors` em `packages/internationalization/translations/packages/shared/utils.ts`, sem número no texto, para o fork mudar
o limite num lugar só:

| Código | pt-br | en | es |
|---|---|---|---|
| `ATTACHMENT_TYPE_NOT_ALLOWED` | O conteúdo do arquivo não corresponde a um formato aceito. | The file content does not match an accepted format. | El contenido del archivo no corresponde a un formato admitido. |
| `ATTACHMENT_TOO_LARGE` | O arquivo passa do tamanho máximo. | The file is over the maximum size. | El archivo supera el tamaño máximo. |
| `ATTACHMENT_NOT_FOUND` | Este anexo não está mais disponível. | This attachment is no longer available. | Este adjunto ya no está disponible. |
| `ATTACHMENT_INVALID` | Um dos anexos expirou. Remova-o e envie de novo. | One of the attachments expired. Remove it and upload it again. | Uno de los adjuntos caducó. Quítalo y envíalo de nuevo. |
| `ATTACHMENT_LIMIT_REACHED` | O registro atingiu o limite de anexos. | The record reached its attachment limit. | El registro alcanzó el límite de adjuntos. |
| `ATTACHMENT_UPLOAD_FAILED` | Não foi possível guardar o arquivo agora. Tente de novo em instantes. | The file could not be stored right now. Try again shortly. | No se pudo guardar el archivo ahora. Inténtalo de nuevo en unos instantes. |

---

## 11. Infraestrutura (manual, por fork)

Nada disso foi provisionado nem deve ser pelo `/develop`.

**CORS**, em `cors.json` com a origem real do app:

```json
[{ "origin": ["https://app.example.com"], "method": ["POST"], "responseHeader": ["Content-Type"], "maxAgeSeconds": 3600 }]
```

```bash
gcloud storage buckets update gs://<bucket> --cors-file=cors.json
curl -i -X OPTIONS "https://storage.googleapis.com/<bucket>/" \
  -H "Origin: https://app.example.com" -H "Access-Control-Request-Method: POST"
```

A resposta tem de trazer `access-control-allow-origin`. O escutador de progresso do navegador força preflight, então sem o
CORS o envio falha sempre.

**Lifecycle**, versionado em `storage.lifecycle.json`:

```json
{ "rule": [{ "action": { "type": "Delete" }, "condition": { "age": 1, "matchesSuffix": [".pending"] } }] }
```

```bash
gcloud storage buckets update gs://<bucket> --lifecycle-file=storage.lifecycle.json
```

`--lifecycle-file` **substitui** a configuração inteira; bucket que já tem regra precisa juntar as duas. As flags existem no
`gcloud` instalado **[medido]**; o efeito num bucket real é **[suposto]**.

Pendências para o relatório da etapa:

1. CORS do bucket com `POST` liberado para a origem do app, em cada ambiente.
2. Regra de lifecycle para `.pending`; sem ela, envio abandonado fica até a exclusão da conta.
3. `FIREBASE_STORAGE_BUCKET` (api) e `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (app) com o mesmo valor: a CSP usa o segundo.
4. Plano Blaze com cartão.
5. Conferir a retenção por soft delete do bucket (`--soft-delete-duration`): enquanto ela dura, o objeto apagado ainda pode
   ser restaurado, e a exclusão da conta não é imediata.
6. Provar em bucket real o que o §13 lista.
7. Revisar o item 9 da ROPA e a política de privacidade antes de aceitar documento de cliente.

## 12. Ordem de implementação e commits

Cada commit compila sozinho. O `attachments` obrigatório no `EntityDTO` quebra o mapper e as fixtures, então ele entra no
commit 4, junto deles, e não no do SDK.

1. `feat(shared): add the attachment policy`
2. `feat(sdk): add attachment upload, confirmation and download contracts` (tudo, menos `EntityDTO.attachments`)
3. `feat(api): authorize and verify direct attachment uploads` (storage, schema, nome, conferência, 2 rotas, proxy, testes)
4. `feat(api): link attachments to entities and sign their downloads` (com `EntityDTO.attachments`, mapper, transação, rota
   de download, fixtures da API e do app, e testes, incluindo os de emulador)
5. `feat(design-system): add the attachments field`
6. `feat(internationalization): add attachment copy and error messages`
7. `feat(app): allow uploads to the storage bucket in the CSP`
8. `feat(app): attach documents to entities` (hook, formulário, mutação, testes)
9. `chore: add the storage lifecycle rule for pending uploads` (arquivo e teste do sufixo)
10. `docs: describe direct uploads, bucket CORS and attachment retention`
11. `docs(features): document-attachments`

O commit 4 mistura `packages/sdk` e `apps/api` de propósito, pelo motivo acima. O 6 vem antes do 8 porque o app não compila
sem as chaves, embora `git-commits.md` ponha i18n por último.

## 13. Testes

**Unitários (nível preferido)**

| Alvo | O que prova |
|---|---|
| `attachment-name` | `../`, CR/LF, aspas, acento, emoji, marca de direção, 255 caracteres, extensão divergente, vazio; disposition decodifica de volta ao nome |
| `storage` com chave RSA gerada no teste | a policy tem `content-length-range [1, max]`, tipo, chave e validade; a URL de leitura tem disposition e tipo. É a biblioteca real, sem rede |
| `attachments` com storage mockado | bruto ausente, repetição, tamanho 0, acima do teto, `.exe` com nome de PDF, PNG declarado como JPEG, imagem ilegível, 412, falha do bucket; em toda recusa o bruto é apagado e a `generation` é repassada |
| rotas com guard e lib mockados | códigos e status da §10.3; o caminho usa a organização do guard; personificação recusada em POST e aceita em GET; sem bucket 503 |
| `entities` POST e PUT | delta fora do `update`; limite; `createdIds` descartados em recusa e mantidos em exceção; conferidos apagados em sucesso; `remove` vence `add` |
| `entity.mapper`, `entity.schema` | documento sem o campo vira `[]`; `toPersistence` leva o campo; id malformado recusado |
| proxy da API | `/attachments` estrito; `/attachments/x/confirm` padrão |
| lifecycle | o sufixo do JSON é `ATTACHMENT_PENDING_SUFFIX` (molde: `firestoreIndexes.test.ts`) |
| SDK | o `POST` ao bucket não leva `Authorization` nem `x-*`; `file` é o último campo; sem resposta vira `network` |
| `useAttachments`, `useEntityCrud` | tradução dos erros; delta contra o que foi carregado; delta vazio omitido |
| `AttachmentsInput` (jsdom) | escolher, soltar, recusar, cancelar, repetir, foco após remover, limite, dois envios seguidos preservam os dois, download com `disabled` |
| formulários | campo some sem bucket; botão bloqueado durante envio; nova busca não descarta anexo pendente |
| CSP | caminho do bucket em `connect-src` só com bucket; emulador liberado |
| i18n | teste de paridade existente e `apiErrorCopy.test.ts` |

**Emulador (`test:emulator`, JDK 21)**, porque o objeto do teste é a infra:

- `POST` multipart, confirmação, vínculo, remoção e expurgo da conta com pendentes. Prova a cadeia de chamadas reais ao
  Storage, que o mock não prova.
- PDF acima de 4,5 MB e JPEG com GPS gravado de volta sem o GPS.
- Dois `updateWithAttachments` concorrentes: um remove e outro acrescenta; e o teto de 10 com dois acréscimos. Prova a
  transação.

**Só em bucket real.** O emulador não confere assinatura, tamanho, validade nem `ifGenerationMatch`, e ignora o nome no
download **[medido]**. Falta provar: arquivo acima do teto recusado pelo bucket, policy vencida recusada, assinatura
alterada recusada, CORS, 412 na segunda cópia, nome original no download, expiração do `.pending`, e Safari e Firefox.

Não há E2E novo no corte: `apps/e2e/support/stackEnv.ts:56` zera o bucket. A suíte existente prova que o formulário salva
sem o campo.

## 14. O que o `/test` percorre

Ambiente: emuladores de Auth, Firestore e Storage. Sem bucket real, os itens da lista acima ficam "não verificados", nunca
aprovados.

1. Criar `entity` com um PDF acima de 4,5 MB, um JPEG e um PNG; salvar; reabrir; baixar os três.
2. Editar: remover um, acrescentar outro, salvar; conferir no emulador que o removido saiu.
3. Recusas: `.exe` renomeado para `.pdf`, arquivo acima de 20 MB, arquivo vazio, `.docx`, 12 arquivos de uma vez.
4. Cancelar no meio, sair da página com envio aberto, repetir depois de derrubar a rede (`offline`).
5. Outra organização: `GET` do anexo e `PUT` com o id, por chamada direta à API.
6. Admin personificando: campo travado, download funciona.
7. App e API sem as variáveis do bucket: a seção não aparece e o formulário salva.
8. Só teclado, e o mesmo fluxo em 390 px.
9. Pior caso: nome de 200 caracteres sem espaço, nome com emoji e acento, 10 itens.

Temas claro e escuro, 1440 px e 390 px, pt-br, en e es. `/impeccable audit` em criação e edição. Percorra com
`agent-browser`.

## 15. Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Vários arquivos por clique ou arraste**
  Na criação e na edição de `entity`, a pessoa escolhe ou solta vários arquivos de uma vez e cada um aparece com nome,
  tamanho e progresso próprios. Os envios acontecem um por vez, e o término de um não apaga nem substitui os outros. Soltar
  um arquivo fora da área não tira a pessoa da página.

- [ ] **Teclado, celular e leitor de tela**
  Escolher, cancelar, repetir, baixar e remover funcionam só com teclado, com foco visível. Depois de remover, o foco vai
  para o próximo item ou para o botão de escolher, nunca para o corpo da página. Em 390 px nada transborda e o texto de
  arraste não aparece em tela de toque. Conclusão e erro são anunciados uma vez cada.

- [ ] **Tipos, tamanho e quantidade num lugar só**
  O campo aceita PDF, JPEG, PNG e WebP, até 20 MB por arquivo e 10 por registro. Mudar os valores em
  `attachmentPolicy.ts` muda a API, o campo e os textos, sem outra edição. Um registro que já passa do teto depois de o
  fork diminuir o número continua podendo ser salvo, sem receber anexo novo.

- [ ] **Envio direto ao bucket**
  Um PDF maior que 4,5 MB é enviado, salvo, reaberto e baixado. O arquivo não passa pela API: a aba de rede mostra o `POST`
  para o endereço do bucket, sem `Authorization` nem cabeçalho `x-*`.

- [ ] **A autorização fixa destino e tamanho**
  A resposta de `POST /attachments` traz uma policy com caminho único, tipo exato, faixa de 1 byte até o teto e validade de
  15 minutos. Pedido com tipo fora da lista devolve 415 `ATTACHMENT_TYPE_NOT_ALLOWED`; com tamanho acima do teto, 413
  `ATTACHMENT_TOO_LARGE`. Mudar o caminho ou o tipo depois da assinatura é recusado pelo bucket, o que só se confirma em
  bucket real.

- [ ] **Arquivo acima do teto recusado sem o navegador**
  Quem chama a API e o bucket à mão, mentindo o tamanho, não consegue ligar um arquivo acima do teto a um registro. O bucket
  recusa pela policy e, se o objeto existir mesmo assim, a confirmação responde 413 e o apaga. A segunda barreira é a que o
  teste local consegue provar.

- [ ] **Executável com nome de PDF**
  Um executável renomeado para `.pdf` é recusado na confirmação com 415 `ATTACHMENT_TYPE_NOT_ALLOWED` e a mensagem aparece
  no idioma da tela, ao lado do arquivo. O objeto não fica no bucket. O mesmo vale para PNG declarado como JPEG e para
  imagem com estrutura ilegível.

- [ ] **Imagem sem localização**
  Uma foto de celular com GPS, anexada e baixada de volta, não traz a localização nem o modelo da câmera. O tamanho mostrado
  é o do arquivo já limpo. A orientação do JPEG é preservada, como na foto do registro.

- [ ] **Confirmação repetida**
  Confirmar o mesmo id duas vezes devolve os mesmos dados com 200. Confirmar um id que nunca foi enviado, ou malformado,
  devolve 404 `ATTACHMENT_NOT_FOUND`. Reenviar outro conteúdo com a mesma autorização depois da confirmação não muda o
  arquivo conferido.

- [ ] **Nenhum link antes da conferência**
  Um arquivo enviado e não salvo não tem botão de baixar nem URL em resposta nenhuma da API. O link só existe para id que
  está em `attachments` do registro.

- [ ] **Download com o nome original**
  Baixar salva o arquivo em vez de abri-lo, com o nome original, incluindo acentos, aspas e emoji. Quebra de linha e
  separador de pasta no nome são neutralizados, e extensão que não corresponde ao conteúdo ganha a certa. A URL vale 15
  minutos, e baixar com o formulário sujo não dispara o aviso de alterações não salvas. O emulador ignora o nome, então a
  prova final é em bucket real.

- [ ] **Outra organização não baixa nem liga**
  O `GET` do anexo por membro de outra organização devolve 404 `ENTITY_NOT_FOUND`. Mandar o id de um arquivo de outra
  organização em `attachments.add` devolve 400 `ATTACHMENT_INVALID` e nada é gravado. Um caminho de foto não é aceito como
  anexo, nem o contrário.

- [ ] **Remover e salvar apaga do bucket**
  Tirar um anexo e salvar remove o objeto depois de a gravação dar certo. Tirar e sair sem salvar não apaga nada. Se a
  gravação falhar, o arquivo continua no lugar e o registro também.

- [ ] **Falha ao salvar não perde o envio**
  Quando o salvamento falha depois da conferência, os itens continuam no formulário e salvar de novo funciona sem reenviar.
  Se o arquivo conferido já expirou, a resposta é 400 `ATTACHMENT_INVALID` com texto que diz para remover e enviar de novo.

- [ ] **Duas edições ao mesmo tempo**
  Se duas pessoas editam o mesmo registro e cada uma acrescenta um arquivo, os dois ficam. Se uma remove e outra acrescenta,
  as duas mudanças valem. A soma nunca passa de 10: a que estourar recebe 400 `ATTACHMENT_LIMIT_REACHED` e o arquivo dela
  não vira órfão definitivo.

- [ ] **Envio em andamento bloqueia o salvar**
  Com arquivo na fila, enviando ou conferindo, o botão Salvar fica desabilitado e Enter não envia o formulário. Sair da
  página nesse momento pede confirmação. Cancelar o envio libera o botão.

- [ ] **Envio abandonado expira**
  O que não foi ligado a um registro termina em `.pending` e é coberto por `storage.lifecycle.json`. O teste garante que o
  sufixo do arquivo é o mesmo do código. A exclusão de fato, depois de um dia, só se confirma em bucket com a regra
  aplicada.

- [ ] **Falha de rede ou CORS com mensagem útil**
  Quando o bucket não responde ou bloqueia a origem, o item mostra o texto com o código `ATTACHMENT_UPLOAD_BLOCKED` e o botão
  de tentar de novo. O console aponta o CORS do bucket para quem mantém o fork. A mensagem genérica de erro inesperado não
  aparece.

- [ ] **Exclusão da conta**
  Excluir a conta apaga os anexos definitivos e os pendentes das organizações de que a pessoa é dona. Anexos de organização
  em que ela é só membro continuam. A exportação da conta traz nome, tipo e tamanho dos anexos dos registros que ela criou.

- [ ] **Exclusão do registro mantém os anexos**
  Excluir uma `entity` não apaga arquivo do bucket, e desfazer devolve o registro com os anexos baixáveis. Enquanto o
  registro está excluído, o download devolve 404 `ENTITY_NOT_FOUND`.

- [ ] **Personificação só lê**
  O admin personificando vê a lista e baixa os arquivos. Escolher, arrastar e remover ficam desabilitados, e chamada direta
  devolve 403 `AUTH_REQUEST_IMPERSONATION_READ_ONLY`.

- [ ] **Sem bucket configurado**
  Sem as variáveis, o app sobe, o build passa, a seção "Documentos" não aparece e o formulário salva. As rotas de anexo
  devolvem 503 `STORAGE_NOT_CONFIGURED`. Um registro que já tinha anexos os mantém ao ser editado nesse estado.

- [ ] **A foto não muda**
  O campo de foto da `entity` e o avatar continuam pela rota `/files`, com o limite de 4 MB. Trocar a foto e mexer nos
  anexos no mesmo salvamento funciona, e cada um segue a própria regra de exclusão.

- [ ] **Textos nos três idiomas**
  Rótulos, estados, erros do campo e os 6 códigos novos existem em pt-br, en e es. Formatos, tamanho e quantidade são
  calculados da política e formatados no idioma da tela.

- [ ] **Documentação sem afirmação antiga**
  `storage.rules`, `docs/SECURITY.md` e `docs/PRE-PRODUCTION.md` não dizem mais que o navegador nunca fala com o bucket. O
  CORS e o lifecycle têm comando e conferência, a ROPA cita documentos anexados e a ausência de antivírus está escrita.

## 16. Riscos

| Risco | Mitigação |
|---|---|
| Fork liga o bucket e esquece o CORS | mensagem própria, dica no console, item no checklist |
| Fork esquece o lifecycle | pendentes acumulam custo, mas ninguém recebe link e a exclusão da conta os alcança |
| PDF com conteúdo malicioso | sem antivírus no corte; baixa em vez de abrir; documentado |
| Comportamento do bucket real diferente do emulador | lista do §13 e pendência de infra 6 |
| Imagem de 20 MB baixada do bucket a cada conferência | conta como tráfego de saída; PDF lê só 12 bytes |
| Recusa do bucket sem cabeçalho CORS aparece como falha de rede | **[suposto]**; o campo já recusa pelo tamanho antes, então só atinge quem contorna a tela |
| Bloqueador de pop-up no download em Safari | **[suposto]**; conferir em bucket real |

## 17. Decisões tomadas

| # | Decisão | Alternativa descartada | Regra | Produto? |
|---|---|---|---|---|
| D1 | POST policy V4 com `content-length-range` | `PUT` assinado com o cabeçalho `x-goog-content-length-range`: deve funcionar, mas pede cabeçalho extra no cliente e no CORS, e não conferi; upload retomável traz sessão e mais estado para 20 MB | spec | não |
| D2 | Três estados do objeto, com cópia servidor a servidor | dois estados deixariam o cliente reescrever o arquivo já conferido | least_impact | não |
| D3 | Expiração por lifecycle de sufixo | cron: há um só, exige `CRON_SECRET` e listaria o bucket inteiro | least_impact | não |
| D4 | URL de download no clique | URL no DTO: a lista assinaria até 10 links por registro e eles venceriam com a tela aberta | least_impact | não |
| D5 | Delta de ids no `PUT` | lista completa: duas abas apagariam o anexo uma da outra | least_impact | não |
| D6 | Um limite estrito por autorização; confirmação no padrão | as duas no estrito dariam 10 arquivos por minuto | repo_pattern | não |
| D7 | Códigos `ATTACHMENT_*` próprios | reusar `UPLOAD_FILE_*`, cujo texto diz 4 MB e só imagem | repo_pattern | não |
| D8 | Política em `packages/shared` | variável de ambiente, que teria de ser igual em dois apps | repo_pattern | não |
| D9 | Seção "Documentos" com campo "Anexos", entre dados pessoais e situação | junto da foto, em "Identificação" | least_impact | **sim** |
| D10 | Qualquer membro anexa, baixa e remove | só dono ou autor; o registro inteiro já é editável por todos | repo_pattern | **sim** |
| D11 | Remover sem confirmação | diálogo; nada é apagado antes de salvar | least_impact | **sim** |
| D12 | Envio em fila, um por vez | paralelo, que divide a banda e multiplica a memória | least_impact | **sim** |
| D13 | Acrescentar a extensão certa quando o nome diverge do conteúdo | recusar, ou baixar `contrato.exe` com conteúdo de PDF | least_impact | **sim** |
| D14 | PDF exige `%PDF-` no primeiro byte | procurar nos primeiros 1024 bytes, como alguns leitores fazem; aceitaria arquivo híbrido | spec | não |
| D15 | Formulário de edição não recarrega por cima de alteração não salva | manter o reset, que perderia anexos já enviados; vale também para os outros campos | least_impact | **sim** |
| D16 | Sem evento de auditoria | registrar anexos; `entities` não registra nada hoje | repo_pattern | não |
| D17 | CSP com o caminho do bucket | liberar `storage.googleapis.com` inteiro | least_impact | não |

`status: proposed` no arquivo da spec foi tratado como `approved`, conforme o board.

## 18. Divergências entre a spec e o código

- As citações `arquivo:linha` da spec conferem.
- "Envio que nunca foi ligado a um registro expira sozinho" depende de cada fork aplicar a regra de lifecycle. O código
  entrega o arquivo e o teste, não a aplicação.
- A spec cita `docs/PRE-PRODUCTION.md:554`; a afirmação errada vai de `:554` a `:556`.
- `docs/SECURITY.md:215` já estava desatualizado antes desta tarefa (27 caminhos no texto, 30 no código).
- O plano de `file-upload-storage` avisa que `BaseRepository.update` regrava o documento inteiro. Isso mudou: hoje grava só
  o que recebe.
- A exportação da conta não lista os objetos da organização, só os pessoais. Já era assim com as fotos.

## 19. Referências não lidas

- `docs.cloud.google.com` (assinaturas, POST policy, CORS, lifecycle, soft delete) e a changelog da Vercel sobre corpo de
  20 MB: sem permissão de acesso nesta sessão. O que este plano diz sobre o comportamento do bucket real vem da leitura da
  biblioteca `@google-cloud/storage` 7.22.0, do `gcloud --help` e de conhecimento prévio, e está marcado **[suposto]** ou
  listado no §13.
- `supastarter.dev` e `docs.opensaas.sh`: citados pela spec, não reabertos.
- Lida: <https://vercel.com/docs/functions/limitations>.
