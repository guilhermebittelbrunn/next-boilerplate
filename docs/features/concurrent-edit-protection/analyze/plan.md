# Plano: aviso quando outra pessoa já alterou o registro

Spec de origem: [`concurrent-edit-protection`](../../../../specs/features/concurrent-edit-protection.md), aprovada no
board. O problema, a evidência e o corte de MVP vêm dela e não são rediscutidos aqui. O plano saiu de uma rodada sem
ninguém no teclado: o que era ambíguo está na seção 13, com a alternativa descartada e a regra usada.

As citações `arquivo:linha` valem para `origin/main` em `8b8b0616`, que o `/develop` traz para a branch antes de
começar. Tudo foi conferido por leitura. Nenhum app subiu e nenhum teste rodou nesta etapa.

Caminhos longos aparecem abreviados: `entities/…` no app é
`apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/…`, e na API é `apps/api/app/(routes)/entities/…`.

# Etapa 1: análise

## 1. Contexto

**Em uma frase.** Quem salva um registro que mudou desde que a tela abriu recebe um aviso, não perde o que digitou e
escolhe entre carregar a versão atual e salvar por cima.

**Entregas do corte.**

1. A API recusa com 409 a edição de `entity` feita sobre uma versão antiga.
2. Conferência e gravação na mesma transação.
3. Diálogo na edição com as duas saídas e a opção de voltar ao formulário.
4. A conferência mora no `BaseRepository` e chega aos recursos criados pelo gerador.
5. Quem não informa a versão continua como hoje.

**Fora do escopo.** Comparar campo a campo ou juntar versões, presença em tempo real, conta, preferências, usuários do
admin e o interruptor da listagem. O interruptor e as ações em lote continuam gravando sem versão; o que muda neles é
só o cache (seção 6.3).

| Item | Situação |
|------|----------|
| Apps e pacotes | `packages/sdk`, `apps/api`, `apps/app`, `packages/internationalization`, `turbo/generators` |
| Área do painel | comum (`(common)`); o admin não muda |
| Modo de produto | igual em `subscription` e `simple`, sem dependência de plano |
| Env, índice, regra do Firestore, dependência nova | nenhuma |
| Migração de dados | nenhuma: `updatedAt` já existe em todo registro |

**Linhas da spec que mudaram em `origin/main`.**

| Spec | Agora |
|------|-------|
| `base.repository.ts:277` (`update`) | `:429-455` |
| `base.repository.ts:247` (transação de restauração) | `:341-366` |
| `entities/[id]/route.ts:44` e `:85` | leitura em `:131`, gravação em `:173` (com anexos) ou `:178` |
| `useEntityCrud.tsx:79` | `:111-145`, corpo em `:113-128` |
| `useEntityCrud.tsx:154` (interruptor) | `:149-224`, cache do detalhe em `:191-194` |
| `EditEntityClient.tsx:70` (aviso de saída) | `:78-80` |
| `EditEntityClient.tsx:74` (refaz o formulário) | `:82-96` |
| `packages/sdk/src/types/entity/entity.ts:29` | `:33` |

## 2. O que mudou desde a spec

- O efeito que refaz o formulário já confere `!isDirty` (`EditEntityClient.tsx:82-96`), então uma leitura nova não
  apaga mais o que foi digitado. Sobra um efeito indireto: o `entity` do cache pode ficar mais novo que o formulário.
  Se a tela enviasse `entity.updatedAt`, diria ter visto uma versão que a pessoa não viu, e a perda voltaria calada.
- `updateWithAttachments` (`entity.repository.ts:123-169`) já roda em transação e já trata dois editores mexendo em
  arquivos: aplica a diferença sobre a lista atual. Falta conferir os outros campos.
- O gerador `pnpm crud` tem moldes próprios em `turbo/generators/crud/templates/`, que não derivam do `entity`. Mudar
  só o `entity` deixaria todo recurso gerado com a perda que a spec descreve.

## 3. Dados (Firestore)

A versão é o próprio `updatedAt`. Nenhum campo novo.

### 3.1 Precisão

O mapper devolve `updatedAt` por `normalizeFirestoreInstant` (`entity.mapper.ts:41-42`,
`packages/shared/utils/helpers/normalizeFirestoreInstant.ts:5-20`). A transação passa o valor bruto do documento pela
mesma função e compara as duas strings:

| Valor gravado | Texto devolvido | Compara certo? |
|---------------|-----------------|----------------|
| `Timestamp` com casas abaixo do milissegundo | ISO em milissegundos, arredondado do mesmo jeito nas duas leituras | sim |
| string ISO antiga, com ou sem milissegundos | a própria string | sim |
| campo ausente ou `null` | ISO de 1970 | sim |

### 3.2 Duas gravações no mesmo milissegundo

Com `new Date()`, duas gravações seguidas podem receber o mesmo carimbo, e a segunda versão ficaria igual à que a
pessoa leu. Na escrita conferida, o carimbo novo é `max(agora, anterior + 1 ms)`, calculado dentro da transação.
Assim a versão sempre avança, mesmo com o relógio de uma instância atrasado.

As escritas sem versão (`update`, interruptor, lote) continuam com `new Date()`. Para uma delas repetir a versão de
alguém, a leitura e a gravação teriam de caber no mesmo milissegundo, ou o relógio teria de recuar para aquele
milissegundo exato. O plano aceita esse resto.

### 3.3 Quem mais grava `updatedAt`

| Escrita | Efeito na edição aberta |
|---------|-------------------------|
| Interruptor da listagem (`PUT { enabled }`) e lote de status (`writeBulk`, `entity.repository.ts:301-347`) | muda a versão; o cache do detalhe precisa sair (seção 6.3) |
| Exclusão e restauração, simples ou em lote | muda a versão; o app já invalida o detalhe |
| Importação | só cria |
| `claimUnscopedByUserId` (`entity.repository.ts:469-481`) e scripts de backfill | não tocam `updatedAt`, então não geram conflito |

### 3.4 Custo

Uma leitura a mais por gravação com versão, dentro da transação. A gravação com anexos já fazia essa leitura.

## 4. Contrato e erros

- `UpdateEntityRequest` ganha `expectedUpdatedAt?: string`, com o valor recebido no `GET`.
- A resposta do `PUT` continua `{ data: { id } }`. Devolver o `updatedAt` novo seria perigoso no interruptor: o cache
  ficaria com o nome antigo e a versão nova, e o próximo salvamento apagaria a mudança alheia sem aviso.
- Código novo: `RECORD_CHANGED`, com 409. O nome é genérico, como `VALIDATION_FAILED`, para servir a qualquer recurso.

| `error.code` | Status | Quando |
|--------------|--------|--------|
| `RECORD_CHANGED` | 409 | a versão informada não é a do registro |
| `VALIDATION_FAILED` | 400 | versão que não é texto, vazia ou com mais de 100 caracteres; corpo só com a versão |
| `ENTITY_NOT_FOUND` | 404 | registro excluído, de outra organização ou inexistente, inclusive se sumir entre a leitura e a transação |

A versão é tratada como texto opaco. Exigir `.datetime()` tornaria impossível editar um registro antigo cujo
`updatedAt` foi gravado em outro formato.

## 5. Ordem das conferências e arquivos

Ordem na rota: 404, validações 400 (corpo e foto), 503 do storage, promoção dos anexos, transação. Dentro da transação:
não encontrado, versão, limite de arquivos.

**Conflito não apaga arquivo em uso.** A foto anterior só é apagada depois da gravação (`route.ts:181-195`), e o 409
retorna antes. Nos anexos, a rota promove os arquivos antes da transação (`route.ts:76`) e, na recusa, descarta o que
criou (`:97-102`). Num envio duplicado, o primeiro pedido pode gravar um arquivo que o segundo promoveu. Por isso o
resultado `changed` devolve os ids ligados ao registro, e a rota descarta só os que não estão entre eles. A cópia
conferida (`.checked.pending`) fica, então "salvar por cima" consegue promover de novo.

**A foto anterior vem da transação.** `existing.photo` é lido antes da gravação. Nos caminhos com transação, a rota usa
a foto lida nela.

**Armadilha no "salvar por cima".** Hoje a edição reenvia a foto atual a cada salvamento (`route.ts:155-159`). Suponha
que a primeira pessoa trocou a foto, o que apagou o arquivo antigo, e a segunda só mudou a descrição. Salvar por cima
regravaria a referência ao arquivo apagado e apagaria a foto nova. A tela passa a enviar `photo` só quando ela difere
do valor com que o formulário foi preenchido. A API continua aceitando a foto atual, para quem já a envia.

## 6. Front-end

### 6.1 Versão enviada

A tela guarda a versão que preencheu o formulário, no mesmo passo do `form.reset`. É a ideia que `initialAttachments`
já usa: "What the person saw when editing began, not the newest copy in the cache" (`useEntityCrud.tsx:29`).

### 6.2 Diálogo

Componente novo em `apps/app/shared/components/ui/EditConflictDialog.tsx`, sobre o `AlertDialog` do design system. Fica
fora da pasta `entities` porque os recursos gerados também o usam.

| Botão | Efeito |
|-------|--------|
| Continuar editando (foco inicial, também o Esc) | fecha; formulário e aviso de saída ficam como estavam; salvar de novo traz o diálogo outra vez |
| Carregar a versão atual | busca o registro, preenche o formulário e a versão, descarta o digitado; a pessoa continua na tela |
| Salvar por cima (`destructive`) | grava sem versão e volta para a lista, como um salvamento comum |

| Estado | Comportamento |
|--------|---------------|
| Aberto | título e descrição dizem o que cada saída descarta |
| Uma saída em andamento | spinner nela, os outros dois botões desabilitados, Esc ignorado |
| Falha de rede ou 5xx em qualquer saída | o diálogo fecha, o formulário fica intacto e o toast do hook explica |
| Registro excluído enquanto isso | igual, com o texto de `ENTITY_NOT_FOUND` |
| Fechado | o foco volta ao botão de salvar |
| Personificação | não aparece: salvar já fica desabilitado, e a API recusa a escrita |

O conflito não mostra toast, só o diálogo. "Salvar por cima" não envia versão porque a pessoa já aceitou substituir o
que não viu; um segundo diálogo não traria informação nova.

O recarregamento usa uma mutation própria, e não o `refetch()` da query. Uma falha no `refetch` liga `isError`, e o
`Container` troca o formulário pela tela de erro (`EditEntityClient.tsx:133`), o que esconderia o texto digitado.

Depois de recarregar, os campos precisam ser remontados com `key`. O `ImageUploadInput` prefere a prévia local à
salva (`image-upload-input.tsx:79-82`) e o `AttachmentsInput` guarda linhas recusadas (`attachments-input.tsx:137`).

**Direção visual.** A superfície é de operar, e o título do conflito vence a tela. Nenhuma animação além da que o
`AlertDialog` já tem. Os rótulos passam da largura padrão do diálogo em espanhol, daí `sm:max-w-xl` com quebra de
linha; no celular os botões empilham. `EditConflictDialog` é componente novo, então o `/develop` passa por ele com a
`hallmark` no escopo de componente. O `/test` audita a tela de edição com `/impeccable audit`.

### 6.3 Cache

`QueryProvider.tsx:6-23`: `staleTime` de 60 s, sem nova leitura ao voltar o foco. Um detalhe em cache pode ter até um
minuto de atraso.

- **Interruptor e lote de status.** Mantêm o detalhe com a versão velha (`useEntityCrud.tsx:191-194`,
  `useEntityBulkActions.tsx:114-119`). Depois do sucesso, o detalhe inativo sai do cache com `removeQueries`. A próxima
  edição lê do servidor. Não há `invalidateQueries`, então a regra dos interruptores continua valendo.
- **Salvar.** O hook já espera a invalidação do detalhe antes de navegar (`useEntityCrud.tsx:131-143`). O botão de
  salvar fica desabilitado até a tela sair, para um segundo clique não gerar conflito com a própria pessoa.

**Sobras aceitas.** Abrir a edição enquanto o interruptor ainda está gravando pode dar um aviso falso. O mesmo vale
para voltar pelo botão "avançar" do navegador a uma edição guardada antes do interruptor. Nada se perde nos dois
casos, e "Carregar a versão atual" resolve.

## 7. Autorização e segurança

- A posse é conferida de novo dentro da transação, por um predicado obrigatório em `updateIfUnchanged`.
- Para quem não alcança o registro, a resposta é 404 com ou sem versão. O 409 não revela que o registro existe.
- `expectedUpdatedAt` sai do objeto antes da gravação e nunca vai para o Firestore.
- Personificação: sem mudança. A escrita continua recusada pelo guard.

## 8. Textos

`packages/internationalization/translations/apps/app/shared/editConflict.ts`, registrado em `shared/index.ts` nos três
idiomas:

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `title` | Este registro mudou enquanto você editava | This record changed while you were editing | Este registro cambió mientras lo editabas |
| `description` | Outra pessoa, ou você em outra aba, salvou uma alteração depois que esta tela abriu. Carregar a versão atual descarta o que você digitou. Salvar por cima substitui a alteração que já foi salva. | Someone else, or you in another tab, saved a change after this screen opened. Loading the current version discards what you typed. Saving anyway replaces the change that was already saved. | Otra persona, o tú en otra pestaña, guardó un cambio después de que se abrió esta pantalla. Cargar la versión actual descarta lo que escribiste. Guardar de todos modos reemplaza el cambio que ya se guardó. |
| `stay` | Continuar editando | Keep editing | Seguir editando |
| `reload` | Carregar a versão atual | Load current version | Cargar la versión actual |
| `overwrite` | Salvar por cima | Save anyway | Guardar de todos modos |

`apiErrors.RECORD_CHANGED`, em `translations/packages/shared/utils.ts`, ao lado de `BULK_LIMIT_EXCEEDED` (`:140`,
`:418`, `:698`):

| Idioma | Texto |
|--------|-------|
| pt-br | Este registro foi alterado depois que você o abriu. Atualize a página e tente de novo. |
| en | This record was changed after you opened it. Refresh the page and try again. |
| es | Este registro se modificó después de que lo abriste. Actualiza la página e inténtalo de nuevo. |

# Etapa 2: blueprint

## 9. Passos por arquivo

### 9.1 SDK

`packages/sdk/src/types/entity/entity.ts` (`UpdateEntityRequest`, `:48-57`):

```ts
/** `updatedAt` as it was read. When it no longer matches, the API answers `RECORD_CHANGED`. */
expectedUpdatedAt?: string;
```

A action `update` (`actions/entity/action.ts:123-134`) não muda.

### 9.2 `apps/api/(shared)/repositories/base.repository.ts`

```ts
export type GuardedUpdateResult<DTO> =
    | { status: "updated"; previous: DTO }
    | { status: "changed" }
    | { status: "not-found" };

/** Always later than the stamp it replaces, so two writes never share a version. */
const nextStamp = (previous: unknown): Date =>
    new Date(
        Math.max(
            Date.now(),
            (readFirestoreInstant(previous)?.getTime() ?? 0) + 1
        )
    );

// dentro da classe
protected isSameVersion(raw: DocumentData, expectedUpdatedAt: string): boolean {
    return normalizeFirestoreInstant(raw.updatedAt) === expectedUpdatedAt;
}

protected editOver(raw: DocumentData, patch: Record<string, unknown>): DocumentData {
    const touchesSearch = this.searchFields.some(
        (field) => patch[field] !== undefined
    );
    return {
        ...patch,
        ...(touchesSearch ? this.searchPatch({ ...raw, ...patch }) : {}),
        updatedAt: nextStamp(raw.updatedAt),
    };
}

async updateIfUnchanged(
    data: UpdateRequest<DTO>,
    expectedUpdatedAt: string,
    isReachable: (current: DTO) => boolean
): Promise<GuardedUpdateResult<DTO>> {
    const { id, ...patch } = data;
    if (!isUsableDocumentId(id)) {
        return { status: "not-found" };
    }
    const ref = this.db.collection(this.table).doc(id);
    return await this.db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const raw = snap.data();
        if (!raw || raw.deletedAt != null) {
            return { status: "not-found" };
        }
        const previous = this.toDTO(snap.id, raw);
        if (!isReachable(previous)) {
            return { status: "not-found" };
        }
        if (!this.isSameVersion(raw, expectedUpdatedAt)) {
            return { status: "changed" };
        }
        tx.update(ref, this.editOver(raw, patch));
        return { status: "updated", previous };
    });
}
```

`update` fica intocado. Os outros recursos dependem dele e não informam versão.

### 9.3 `apps/api/(shared)/repositories/entity.repository.ts`

```diff
 export type AttachmentUpdate = {
     ...
     maxFiles: number;
+    expectedUpdatedAt?: string;
 };

 export type AttachmentUpdateResult =
-    | { status: "updated"; removed: AttachmentDTO[] }
+    | { status: "updated"; removed: AttachmentDTO[]; previousPhoto: string | null }
+    | { status: "changed"; linkedIds: string[] }
     | { status: "limit-reached" }
     | { status: "not-found" };
```

Em `updateWithAttachments`: guardar o DTO lido; depois da conferência de posse, devolver `changed` com
`linkedIds: current.map((item) => item.id)` se houver versão e ela não bater; trocar o `tx.update` por
`tx.update(ref, this.editOver(raw, { ...fields, attachments: next }))`.

`editOver` também corrige um defeito existente: esse método não regravava `searchTerms` (`:159-163`), então renomear
um registro e mexer nos arquivos no mesmo salvamento o deixava fora da busca pelo nome novo.

### 9.4 `apps/api/(shared)/validation/entity.schema.ts`

`updateEntitySchema` (`:62-83`) ganha `expectedUpdatedAt: z.string().min(1).max(100).optional()`, com o máximo em
constante nomeada. A regra de corpo vazio (`:78-83`) ignora essa chave.

### 9.5 `apps/api/app/(routes)/entities/[id]/route.ts`

```ts
const recordChanged = () =>
    Response.json(
        { error: { code: "RECORD_CHANGED" } },
        { status: HTTP_STATUS.CONFLICT }
    );
```

- `const { attachments: changes, expectedUpdatedAt, ...patch } = omitUndefined(parsed.value);`
- `saveWithAttachments` recebe `expectedUpdatedAt` e passa a devolver
  `{ ok: true; previousPhoto } | { ok: false; response }`. No `changed`, descarta
  `createdIds.filter((id) => !result.linkedIds.includes(id))` e responde `recordChanged()`.
- Sem anexos e com versão, usa `updateIfUnchanged({ id, ...patch }, expectedUpdatedAt, (row) => row.organizationId === organizationId)`.
  `not-found` vira 404, `changed` vira 409, e a foto anterior é `result.previous.photo`.
- Sem anexos e sem versão, `entityRepository.update` como hoje, com `existing.photo`.
- Ajustar o comentário de `:155-159`: a foto atual continua aceita porque um cliente pode devolvê-la sem ter mexido.

Exemplo:

```http
PUT /entities/abc
{ "name": "Ana", "description": "nova", "expectedUpdatedAt": "2026-12-28T10:00:00.123Z" }

200 { "data": { "id": "abc" } }
409 { "error": { "code": "RECORD_CHANGED" } }
```

### 9.6 `entities/(hooks)/useEntityCrud.tsx`

- `UpdateEntityMutationInput` ganha `initialPhoto: string` e `expectedUpdatedAt?: string`.
- No corpo, `photo` vira `undefined` quando `input.photo.trim() === input.initialPhoto.trim()`; `expectedUpdatedAt` é
  repassado.
- `onError` do update sai sem toast quando `apiErrorCodeOf(error) === "RECORD_CHANGED"`
  (`apps/app/shared/lib/apiErrorCode.ts`, mesmo uso de `useAnnouncementCrud.tsx:30`).
- `reloadEntityMutation`: `mutationFn: (id) => findEntityById(id)`, `onSuccess` com `setQueryData` no detalhe e
  `onError` com toast.
- `toggleEntityStatusMutation` ganha `onSuccess`:

```ts
// The cached copy still carries the version from before this write.
onSuccess: (_data, input) =>
    queryClient.removeQueries({
        queryKey: queryKeys.entities.detail(input.id),
        type: "inactive",
    }),
```

A escrita otimista e o desfazer em caso de erro continuam.

### 9.7 `entities/(hooks)/useEntityBulkActions.tsx`

Em `writeStatusToCache`, o laço de `:114-119` troca `setQueryData` por `removeQueries` com `type: "inactive"`.

### 9.8 `apps/app/shared/components/ui/EditConflictDialog.tsx` (novo)

```ts
type EditConflictDialogProps = {
    open: boolean;
    onClose: () => void;
    /** Both reject on failure; whoever runs the request reports it. */
    onReload: () => Promise<void>;
    onOverwrite: () => Promise<void>;
    formRef: RefObject<HTMLFormElement | null>;
};
```

Estado próprio `pending: "reload" | "overwrite" | null`. As saídas são `Button` comuns com `loading`, e não
`AlertDialogAction`, que fecharia o diálogo no clique. O molde é `EntitySelectionBar.tsx:80-87` e `:179-227`. No
`onCloseAutoFocus`, `preventDefault` e foco em `formRef.current?.querySelector('button[type="submit"]')`: um diálogo
sem gatilho devolve o foco ao `<body>`.

### 9.9 `entities/(pages)/edit/[id]/EditEntityClient.tsx`

```tsx
const formRef = useRef<HTMLFormElement>(null);
const loadedVersion = useRef<string | undefined>(undefined);
const [isConflictOpen, setIsConflictOpen] = useState(false);
const [fieldsRevision, setFieldsRevision] = useState(0);

const fillForm = useCallback(
    (record: EntityDTO) => {
        form.reset({ /* os oito campos de hoje */ });
        loadedVersion.current = record.updatedAt;
    },
    [form]
);

useEffect(() => {
    // A refetch must not throw away unsaved changes, uploaded files included.
    if (entity && !isDirty) {
        fillForm(entity);
    }
}, [entity, fillForm, isDirty]);

const onSubmit = (values: EntityFormValues) => {
    if (entity && !isAttaching) {
        updateEntityMutation.mutate(
            { ...toUpdateInput(values), expectedUpdatedAt: loadedVersion.current },
            {
                onSuccess: goToList,
                onError: (error) => {
                    if (apiErrorCodeOf(error) === "RECORD_CHANGED") {
                        setIsConflictOpen(true);
                    }
                },
            }
        );
    }
};

const reloadCurrent = async () => {
    fillForm(await reloadEntityMutation.mutateAsync(entity.id));
    setFieldsRevision((revision) => revision + 1);
};

const overwrite = () =>
    form.handleSubmit(async (values) => {
        await updateEntityMutation.mutateAsync(toUpdateInput(values));
        goToList();
    })();
```

- `toUpdateInput` junta `id`, `initialAttachments` e `initialPhoto`, os dois últimos de `form.formState.defaultValues`.
- `key={fieldsRevision}` em `EntityFormFields`.
- `disabled` do `Footer` soma `updateEntityMutation.isSuccess`.
- O diálogo fica fora do `<form>`.
- Não chamar `useQueryClient` na página. Três testes (`entityAttachmentsForm`, `entityFormUnsavedGuard`,
  `entityFormsReadOnly`) montam a tela sem o provider e com um `useEntityCrud` simulado que só tem `mutate` e
  `isPending`.

### 9.10 i18n

`shared/editConflict.ts` novo, registro em `shared/index.ts` (importações em `:1-6`, entradas em `:36`, `:68`, `:100`)
e `RECORD_CHANGED` em `utils.ts`.

### 9.11 Gerador e skill

| Arquivo | Mudança |
|---------|---------|
| `turbo/generators/crud/templates/sdk.ts:54-56` | `expectedUpdatedAt?` no pedido de atualização |
| `templates/api.ts:223-233` | schema de atualização aceita a versão e a ignora na regra de corpo vazio |
| `templates/api.ts:345-360` | `PUT` usa `updateIfUnchanged` com versão e `update` sem ela; responde `RECORD_CHANGED` |
| `templates/app.ts:238-356` | conflito sem toast, mutation de recarregar, detalhe removido depois do interruptor |
| `templates/appPages.ts:205-313` | versão guardada com o formulário, `EditConflictDialog` e o `!isDirty` que falta no efeito (`:255-259`), sem o qual uma leitura nova apaga o digitado |
| `templates/tests.ts` | casos de 409 na rota e de versão no hook |
| `.claude/skills/new-crud/SKILL.md` | contrato, rota, hook, tela e checklist (`:41`, `:85`) |

O gerador não cria arquivo a mais, porque o diálogo é compartilhado. A contagem em `runCrud.test.ts:59` deve continuar
"Created 28 files and updated 14".

### 9.12 Documentação

| Arquivo | O que registrar |
|---------|-----------------|
| `CLAUDE.md:83`, `AGENTS.md:56`, `apps/app/CLAUDE.md:21`, `docs/feature-analysis-guide.md:197` | o interruptor não invalida, mas remove o detalhe inativo depois do sucesso |
| `AGENTS.md:50` | versão opcional no `PUT` e resposta 409 |
| `apps/api/CLAUDE.md` (repositórios) | quando usar `updateIfUnchanged` e quando usar `update` |
| `docs/review-checklist.md:78-88` e `:110` | formulário de edição que envia todos os campos precisa da versão que o preencheu |
| `docs/GLOSSARY.md:89` | "conflito de edição" |

O `CHANGELOG.md` é do `/spec --close`.

## 10. Ordem e commits

O typecheck só fecha com o conjunto. Os testes acompanham o commit do código que cobrem.

1. `feat(sdk): accept the expected version when updating an entity`
2. `feat(api): add a guarded update to the base repository`
3. `feat(api): refuse an entity edit made over an older version`
4. `feat(internationalization): add edit conflict texts`
5. `feat(app): drop the cached entity after a status change`
6. `feat(app): let the person resolve an edit conflict`
7. `feat(generators): generate edit conflict protection`
8. `docs(claude): cover the guarded update in the new-crud skill`
9. `docs: describe the guarded update`
10. `docs(features): concurrent-edit-protection`

Os textos vêm antes do app porque o diálogo lê as chaves novas.

## 11. Testes

| Nível | Arquivo | Casos |
|-------|---------|-------|
| Unidade, Firestore simulado | `apps/api/__tests__/baseRepository.test.ts` | versão certa; errada; `updatedAt` ausente; string antiga sem milissegundos; `Timestamp` com casas extras; excluído; fora do alcance; id inválido; carimbo maior que o anterior com relógio parado e atrasado; `searchTerms` atualizado; `update` inalterado |
| Schema | `apps/api/__tests__/entitySchema.test.ts` (novo) | versão válida, vazia, longa demais, número; corpo só com versão |
| Rota, repositório simulado | `entityPhotoReference.test.ts`, `attachmentRoutes.test.ts` | 409 sem apagar foto nem anexo; `linkedIds` preservados; versão fora do que é gravado; sem versão usa `update`; foto anterior vem da transação; sumiço na transação dá 404 |
| Emulador | `apps/api/__tests__/entityConcurrentEdit.emulator.test.ts` (novo) | N rodadas de duas gravações simultâneas com a mesma versão: sempre um `updated` e um `changed`; o mesmo com anexos; ida e volta do `updatedAt` |
| Hook | `useEntityCrud.test.tsx`, `useEntityBulkActions.test.tsx` | versão no corpo; foto omitida sem mudança e enviada com mudança ou remoção; conflito sem toast; outros erros com toast; detalhe removido sem `invalidateQueries`; desfazer do interruptor |
| Componente | `apps/app/__tests__/entityEditConflict.test.tsx` (novo) | conflito abre o diálogo; continuar preserva valores; recarregar troca valores e versão; falha ao recarregar preserva valores; salvar por cima vai sem versão; botões e Esc durante a espera; versão do formulário, e não a do cache |
| Paridade de idiomas | existente | chaves novas |
| Gerador | `turbo/generators/__tests__/runCrud.test.ts`, `pnpm crud:check` | código gerado passa em lint, typecheck e testes |

O teste no emulador existe porque a garantia depende do bloqueio e da repetição da transação do Firestore. O Firestore
simulado roda transações em sequência e passaria mesmo sem a proteção.

Testes atuais que devem mudar: os que esperam `photo` no corpo sem ter havido troca e os que esperam o detalhe no
cache depois do interruptor ou do lote.

## 12. Verificar no `/test`

Uma conta em duas abas basta para o conflito. O seed não tem foto; os casos de arquivo precisam do emulador de Storage.

| # | Roteiro | O que medir |
|---|---------|-------------|
| 1 | Abrir o registro em A e B, salvar em A, salvar em B | diálogo em B, texto digitado intacto, nenhum toast |
| 2 | Continuar editando, também com Esc; salvar de novo | valores preservados, diálogo outra vez, foco no botão de salvar |
| 3 | Carregar a versão atual; editar e salvar | valores de A, depois salvamento sem aviso |
| 4 | Salvar por cima | valores de B gravados, volta à lista |
| 5 | Salvar, reabrir, salvar | sem aviso |
| 6 | Interruptor, depois editar e salvar; repetir com lote de status | sem aviso |
| 7 | Interruptor, depois "avançar" do navegador até a edição | registrar se há aviso falso (sobra aceita) |
| 8 | A troca a foto; B muda a descrição e salva por cima | foto nova continua e abre |
| 9 | A muda o nome; B anexa arquivo e recebe conflito; salvar por cima | arquivo salvo e abrindo |
| 10 | Excluir em A; salvar em B; repetir excluindo com o diálogo aberto | mensagem de registro não encontrado, formulário intacto |
| 11 | Cortar a rede em cada saída do diálogo | toast, diálogo fechado, formulário intacto |
| 12 | Clique duplo em salvar | um pedido só, sem aviso |
| 13 | Trocar a foto em B sem salvar e carregar a versão atual | a prévia mostra a foto salva |
| 14 | Renomear e anexar no mesmo salvamento | a busca encontra pelo nome novo |
| 15 | Personificação | salvar desabilitado |
| 16 | 3 idiomas, claro e escuro, 390 px e 1440 px | os três botões cabem, sem corte |

Também: `/impeccable audit` na edição e `pnpm crud:check`.

### Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Edição sobre versão antiga é recusada**
  Com a versão informada diferente da gravada, o `PUT` responde 409 `RECORD_CHANGED` e não altera campo nenhum. A regra
  vale com e sem mudança de anexos.

- [ ] **Duas gravações simultâneas nunca passam as duas**
  Com a mesma versão nas duas, uma grava e a outra recebe o conflito. O teste no emulador repete a disputa em várias
  rodadas, com e sem anexos.

- [ ] **Quem não informa a versão continua como hoje**
  Sem `expectedUpdatedAt`, o `PUT` grava e responde `{ data: { id } }`. O interruptor da listagem segue nesse caminho.

- [ ] **Versão malformada é recusada na borda**
  Número, texto vazio ou com mais de 100 caracteres devolve 400 `VALIDATION_FAILED`. Um corpo só com a versão também,
  porque não há o que alterar.

- [ ] **Registro inalcançável responde 404**
  Registro excluído, inexistente ou de outra organização devolve `ENTITY_NOT_FOUND`, qualquer que seja a versão. Isso
  inclui o registro que some entre a leitura e a transação.

- [ ] **Conflito não apaga arquivo em uso**
  Depois de um 409, a foto e os anexos do registro continuam abrindo. Só são descartadas as cópias que aquele pedido
  criou e que não estão ligadas ao registro.

- [ ] **O diálogo explica e preserva o que foi digitado**
  No conflito, a tela mostra o diálogo e nenhum toast. "Continuar editando" e Esc devolvem o formulário com os mesmos
  valores, e salvar de novo mostra o diálogo outra vez.

- [ ] **Carregar a versão atual**
  O formulário recebe os valores salvos, inclusive foto e anexos, e o texto digitado é descartado. Salvar em seguida
  não mostra aviso, desde que ninguém tenha mudado o registro de novo.

- [ ] **Salvar por cima**
  Os campos do formulário substituem os salvos e a tela volta para a lista. A foto que a pessoa não trocou não é
  enviada, e os arquivos anexados pela outra pessoa continuam.

- [ ] **Falha em uma das saídas**
  Se a rede cai ou o registro foi excluído, o diálogo fecha, um toast explica e o formulário continua preenchido. Durante
  a espera, os botões ficam desabilitados e um segundo clique não envia outro pedido.

- [ ] **Sem conflito com a própria pessoa**
  Salvar, reabrir e salvar de novo não mostra aviso. O mesmo vale depois de usar o interruptor ou o lote de status e
  abrir a edição quando a gravação terminou.

- [ ] **Capacidade reaproveitável**
  Um recurso novo usa `updateIfUnchanged` do repositório base sem escrever a regra de novo. O CRUD gerado já vem com a
  proteção na API e na tela, e `pnpm crud:check` passa.

- [ ] **Três idiomas, temas e larguras**
  Os textos existem em pt-br, en e es, e `RECORD_CHANGED` tem tradução em `apiErrors`. Os três botões cabem em 390 px e
  1440 px, nos temas claro e escuro, e o foco volta ao botão de salvar.

## 13. Decisões tomadas sem confirmação

A regra `policy` de D12 é "Defeito encontrado no caminho, corrija" (`.claude/cycle-policy.md:57`).

| # | Decisão | Alternativa descartada | Motivo | Regra | Tipo |
|---|---------|------------------------|--------|-------|------|
| D1 | Versão no corpo, em `expectedUpdatedAt` | cabeçalho `If-Match`; campo `updatedAt` | o cabeçalho pede mudança de CORS e no cliente do SDK; `updatedAt` se confunde com o campo gravado | `repo_pattern` | técnica |
| D2 | `updatedAt` é a versão, comparado como texto normalizado | contador inteiro; `lastUpdateTime` do Firestore | o contador exige mudar toda escrita; `lastUpdateTime` não está no DTO e muda com backfill | `spec` | técnica |
| D3 | Carimbo da escrita conferida sempre maior que o anterior | `new Date()` | duas gravações no mesmo milissegundo teriam a mesma versão | `least_impact` | técnica |
| D4 | `RECORD_CHANGED`, 409 | `ENTITY_CHANGED`; 412 | código genérico serve a todo recurso; 409 já é o padrão do repo para estado incompatível | `repo_pattern` | técnica |
| D5 | Resposta do `PUT` continua `{ id }` | devolver o `updatedAt` novo | o cache teria dado velho com versão nova e esconderia a mudança alheia | `least_impact` | técnica |
| D6 | Terceiro botão, "Continuar editando" | só as duas saídas da spec | sem ele, a pessoa não consegue copiar o que digitou antes de decidir | `least_impact` | produto |
| D7 | "Salvar por cima" grava sem versão | reenviar com a versão mais nova e avisar de novo | a pessoa já aceitou substituir o que não viu | `spec` | produto |
| D8 | "Salvar por cima" não mexe na foto que a pessoa não trocou e preserva os arquivos alheios | regravar tudo que estava na tela | regravar apontaria para uma foto já apagada | `least_impact` | produto |
| D9 | Falha em uma saída fecha o diálogo e mostra toast | erro dentro do diálogo | é o que `EntitySelectionBar` faz | `repo_pattern` | produto |
| D10 | Remover o detalhe inativo do cache depois do interruptor e do lote | invalidar; atualizar o `updatedAt` no cache | a regra do repo proíbe invalidar, e atualizar cai no problema de D5 | `repo_pattern` | técnica |
| D11 | Gerador e `/new-crud` entram na entrega | só o `entity` | a spec aponta a perda em cada recurso criado a partir do CRUD | `spec` | técnica |
| D12 | Corrigir `searchTerms` em `updateWithAttachments` | tarefa separada | o método já muda aqui, e a correção vem do trecho compartilhado | `policy` | técnica |
| D13 | Textos da seção 8 | "Conflito de versão", com termos técnicos | dizem o que aconteceu e o que cada saída descarta | `least_impact` | produto |

## 14. Perguntas em aberto

Nenhuma impede o `/develop`.

## 15. Riscos

- **Clientes sem versão.** A proteção só vale para quem a informa. É o que a spec pede, e um fork com app próprio
  precisa enviar o campo.
- **Aviso falso.** Resta nos dois casos da seção 6.3, sem perda de dado.
- **Gerador.** Os moldes são texto. `pnpm crud:check` é a única prova de que o código gerado compila.
- **Largura do diálogo.** Três rótulos longos em espanhol; só o navegador confirma que cabem.

## 16. Pós-entrega

Nenhuma variável, índice, regra ou migração. API e app podem subir em qualquer ordem: a API antiga descarta o campo
desconhecido, e o app antigo não o envia.

## 17. Achados fora do escopo

- `useEntityBulkActions.tsx:101-113`: o lote de status atualiza só a lista sem busca. Com uma busca ativa, as linhas
  na tela continuam com o estado antigo. O interruptor simples atualiza por prefixo e não tem o problema.
- `EditEntityClient.tsx:133`: se uma leitura em segundo plano falha, o `Container` troca o formulário preenchido pela
  tela de erro.
- `AGENTS.md:60` diz que a personificação usa `window.location.reload()`; `apps/app/CLAUDE.md:84` diz o contrário.
