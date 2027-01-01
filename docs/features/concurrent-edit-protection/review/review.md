# Revisão: aviso quando outra pessoa já alterou o registro

Revisão de `git diff origin/main...HEAD` (40 arquivos) contra `docs/review-checklist.md`, em 2026-12-30. Li o diff
inteiro e os arquivos ao redor. Nenhum app subiu e nenhuma suíte rodou, exceto a do pacote de i18n.

Veredito: aprovada para o `/test`. Nenhum achado bloqueante. Uma correção aplicada.

## Branch

| Item | Valor |
|------|-------|
| Nome | `feat/concurrent-edit-protection`, dado pelo board e reutilizado |
| Validação do nome | passou no regex do `/review` |
| Base | `main`; `origin/main` já está mergeada em `dc0bae9c` |

## Achados

`entities/…` no app é `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/…`.

| Severidade | Onde | Problema | Ação |
|------------|------|----------|------|
| 🟡 | `entities/(pages)/edit/[id]/EditEntityClient.tsx:211` com `image-upload-input.tsx:106-108` | O campo de foto continuava ativo durante o `PUT`. Um upload iniciado ali e um conflito em seguida davam dois problemas: "Salvar por cima" gravava a foto anterior e perdia o upload; "Carregar a versão atual" remontava o campo, e o upload antigo, ao terminar, punha a foto nova no formulário recarregado sem mostrar a prévia | corrigido |
| 🟢 | `apps/app/__tests__/entityEditConflict.test.tsx:128` | `cleanup()` repetido; o `vitest.setup.ts` já faz isso (checklist §6). Outros testes de `entity` têm a mesma repetição | sem edição: eu não poderia rodar o teste depois |
| 🟢 | `EditConflictDialog.tsx:60` | Em espanhol, os três rótulos somam 61 caracteres. Pela minha estimativa, isso fica perto dos 528 px úteis do diálogo, e o terceiro botão pode cair para a segunda linha no desktop | medir no `/test` |

### Conferido por leitura

- A posse é decidida antes da versão dentro da transação (`base.repository.ts:521` e `:524`;
  `entity.repository.ts:143-149`). Quem é de outra organização recebe 404 com qualquer versão, e o 409 não revela que o
  registro existe.
- O `organizationId` vazio não passa: a rota só chega à escrita depois de `findInOrganization`, que o recusa.
- A versão sai do corpo antes da gravação (`route.ts`, desestruturação no `PUT`) e não chega ao documento. O schema
  recusa um corpo que só tenha a versão.
- Os dois lados comparam o `updatedAt` pela mesma função, `normalizeFirestoreInstant`. O `Timestamp` com casas abaixo do
  milissegundo é arredondado do mesmo jeito na leitura e na transação.
- Um 409 não apaga a foto: `deleteObjectQuietly` só roda depois de `saved.ok`. Nos anexos, a rota descarta apenas as
  cópias que o próprio pedido criou e que o registro não lista (`route.ts:113-116`). A cópia conferida fica, então
  "Salvar por cima" consegue promover o arquivo de novo.
- A foto apagada é a que a transação leu. No `PUT` sem versão e sem anexos continua sendo a lida antes, como era.
- `form.reset` atualiza `formState.defaultValues` no `react-hook-form` 7.65 (li o código da biblioteca), então
  `initialPhoto` e `initialAttachments` acompanham a versão recarregada.
- Desmontar o `AttachmentsInput` aborta o upload e avisa `onUploadingChange(false)`, então recarregar não prende o botão
  de salvar.
- O SDK e as mutations não repetem um `PUT` sozinhos.

### Segurança

Usei a `security-audit` em modo de orientação sobre o `PUT`, o escopo de organização na transação e o descarte de
arquivos. Nenhum achado com principal, recurso e efeito concretos.

### Interface

`web-design-guidelines` e `docs/DESIGN.md` no diálogo e na edição: tokens, foco, `pressable` e textos vêm do design
system; não há animação nova. O foco inicial fica em "Continuar editando", a saída que não descarta nada. Faltar
`overscroll-behavior` é do `AlertDialog` compartilhado, fora deste diff.

O `sloplint` repetiu o resultado do handoff: a edição sai limpa e o diálogo tem 1 FAIL (`26a`) e 2 REFLEX (`26b`). A
dispensa procede, porque os estados estão em `button.tsx`. O handoff lista as skills de design e o motivo das puladas.

Não rodei a skill `/code-review`; a busca por defeitos foi a leitura acima.

## Correções aplicadas

| Arquivo | Mudança |
|---------|---------|
| `entities/(components)/EntityFormFields.tsx` | prop opcional `photoDisabled`, repassada ao `HookFormImageUpload` |
| `entities/(pages)/edit/[id]/EditEntityClient.tsx` | passa `updateEntityMutation.isPending` nessa prop, como o campo de anexos já fazia |

Isso fecha o primeiro atalho deliberado do handoff. Na edição, a pessoa deixa de poder trocar a foto enquanto o
salvamento está no ar.

## Raio de impacto

- `UpdateEntityRequest.expectedUpdatedAt` é opcional. Só o `PUT /entities/[id]` lê o campo, e só a edição o envia.
- `updateEntityMutation` exige `initialPhoto`. A edição é o único consumidor de produção; o `typecheck` passa.
- `updateWithAttachments` passou a regravar `searchTerms`. Antes, renomear e anexar no mesmo salvamento deixava o
  registro com os termos antigos.
- `BaseRepository` ganhou métodos novos; `update` não mudou, então os outros repositórios seguem iguais.
- O interruptor e o lote tiram o detalhe inativo do cache, e a próxima edição lê do servidor.
- O gerador muda só os recursos criados daqui em diante.

## Corte de MVP

Os seis itens da spec têm código correspondente. O diálogo tem três botões e a spec pedia duas saídas: "Continuar
editando" foi acrescentado no plano (D6) para a pessoa poder copiar o que digitou.

## Verificar no `/test`

1. Maior risco, conflito em duas abas: abrir o mesmo registro em A e B, salvar em A, salvar em B. Medir o 409 na rede,
   o diálogo sem toast e o texto intacto em B. Percorrer as três saídas.
2. Sem conflito com a própria pessoa: salvar, reabrir pela lista e salvar; ligar ou desligar na lista, abrir e salvar;
   repetir com o lote de status. Nenhum aviso. Depende da ordem entre o cache e os dados do servidor.
3. Foto trocada por outra pessoa: A troca a foto; B muda só a descrição e salva por cima. A foto de A continua e abre.
   Exige o emulador de Storage.
4. Anexo com conflito: A muda o nome; B anexa um arquivo, recebe o conflito e salva por cima. O arquivo abre e os anexos
   de A continuam.
5. Foto não salva: B troca a foto, recebe o conflito e carrega a versão atual. A prévia mostra a foto salva.
6. Campo de foto travado durante o salvamento, com a rede lenta, e ativo de novo depois do conflito.
7. Clique duplo rápido em salvar: um `PUT` só. A validação do formulário é assíncrona, e o botão só trava depois dela.
8. Renomear e anexar no mesmo salvamento: a busca encontra pelo nome novo.
9. Rede cortada e registro excluído em cada saída do diálogo: toast, diálogo fechado, formulário intacto.
10. Diálogo em 320, 390 e 1440 px, claro e escuro, nos três idiomas. Em espanhol, ver onde quebra a linha dos botões.
    Conferir o foco no botão de salvar ao fechar.
11. Teste de disputa no emulador: o handoff relata 568 testes passando em portas próprias. Não rodei. Conferir também
    se a disputa falha quando a comparação de versão é retirada, o que o handoff diz não ter verificado.
12. Tela de edição de um CRUD gerado: ninguém abriu.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Diálogo no CRUD gerado (handoff) | continua aberta |
| `onSuccess` do interruptor no molde gerado (handoff) | continua aberta |
| Edição de registro que já tem foto: `entityEditConflict.test.tsx` usa `photo: null`, então `body.photo` sai `undefined` mesmo que a tela mande sempre `initialPhoto: ""` | nova, aberta; é a que mais vale fechar |
| `searchTerms` em `updateWithAttachments`: só `updateIfUnchanged` tem teste de termos | nova, aberta |
| Campo de foto travado durante o salvamento | nova, aberta; vem da correção desta revisão |

## Decisões em aberto

Nenhuma.

Decisão técnica tomada aqui: travar o campo de foto com uma prop própria, sem reaproveitar `attachments.disabled`. Essa
também trava na personificação, e a mudança iria além do conflito.

## Fora do escopo

- `entities/(hooks)/useEntityBulkActions.tsx:101-113`: o lote de status atualiza só a lista sem busca. Com busca ativa,
  as linhas na tela ficam com o estado antigo.
- `EditEntityClient.tsx:176`: se uma releitura em segundo plano falha, a tela de erro substitui o formulário preenchido.
  A edição de usuários e a de avisos têm um `loadError` parecido; não conferi se perdem o digitado do mesmo jeito.
- `AGENTS.md:61` manda usar `window.location.reload()` na personificação; `apps/app/CLAUDE.md:85` proíbe.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm --filter api typecheck` | sem erro |
| `pnpm --filter app typecheck` | sem erro, repetido depois da correção |
| `pnpm --filter @repo/sdk typecheck` | sem erro |
| `pnpm --filter @repo/internationalization typecheck` | sem erro |
| `pnpm check` | 1972 arquivos, sem erro, repetido depois da correção |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, inclui a paridade |

`pnpm crud:check` não precisa rodar de novo por causa desta revisão: `turbo/generators` não mudou aqui. O resultado
citado no handoff não foi repetido.

## Plano de commits

1. `fix(app): lock the photo field while an entity is being saved`
   - `entities/(components)/EntityFormFields.tsx`
   - `entities/(pages)/edit/[id]/EditEntityClient.tsx`
2. `docs(features): concurrent-edit-protection`
   - `docs/features/concurrent-edit-protection/review/review.md`
   - `docs/features/concurrent-edit-protection/STATE.md`

Varri os artefatos da feature por senha, token e e-mail: nada encontrado.

Título de PR sugerido: `feat: protect entity edits from overwriting newer changes`.

## Commits realizados

- `9fdde9d0` `fix(app): lock the photo field while an entity is being saved`
- `docs(features): concurrent-edit-protection`, que leva este arquivo e o `STATE.md`

Os dois vão para `origin/feat/concurrent-edit-protection` no fim desta etapa. Não há PR aberta.

Antes do primeiro commit, o orquestrador rodou `entityEditConflict.test.tsx` e `entityAttachmentChanges.test.tsx` com a
correção aplicada: 11 testes passam. Nenhum deles cobre o campo de foto travado.
