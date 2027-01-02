# Anexos de documentos: revisão

Revisão por leitura do diff `origin/main...HEAD` (74 arquivos) e gates estáticos. Nenhum app subiu. Além da paridade de
i18n, rodaram só os 7 arquivos de teste que cobrem o código corrigido. **Nenhum achado bloqueante; nada exige voltar ao develop.**

## Branch

`feat/document-attachments`, nomeada pelo board e reutilizada. O nome passa no regex do padrão. `origin/main` já está
contida nela.

## Achados

| # | Sev. | Onde | Problema | Ação |
|---|---|---|---|---|
| 1 | 🟡 | `apps/api/(shared)/lib/attachments.ts:231` | Duas gravações usam o mesmo id. A primeira copia, é recusada pelo plano e apaga a cópia. A segunda recebe 412, procura o objeto, não acha e mesmo assim grava o anexo, que nunca baixa. | corrigido |
| 2 | 🟡 | `entities/(pages)/create/page.tsx:93` | O campo continuava ativo enquanto o registro era criado. Um arquivo acrescentado nesse intervalo se perdia na ida para a lista. A edição já travava o campo. | corrigido |
| 3 | 🟢 | `packages/design-system/components/ui/attachments-input.tsx:95` | `replace` lê `$&` e `$$` como padrão. Um arquivo `a$&.pdf` virava "Remover a{name}.pdf" para o leitor de tela. | corrigido |
| 4 | 🟢 | `docs/ROPA.md:167` | O item 9 passou a listar documentos, mas a finalidade só falava em exibir imagens. | corrigido |
| 5 | 🟡 | `apps/api/(shared)/lib/attachments.ts:192-243` | Dois registros da mesma organização podem apontar para o mesmo objeto. Remover de um quebra o download do outro. | aceito, ver abaixo |
| 6 | 🟢 | `attachments-input.tsx:214` | Arquivo com erro não impede salvar. A pessoa pode salvar sem perceber que ele ficou de fora. | não alterado |
| 7 | 🟢 | `apps/api/(shared)/lib/storage.ts:136` | A exclusão da conta apaga o prefixo num `Promise.all` sem limite. Já era assim com fotos; com até 10 anexos por registro, o número de chamadas simultâneas cresce. | dívida anterior |
| 8 | 🟢 | `specs/BACKLOG.md` | A spec não aparece no backlog. | fica para o fechamento da spec |

O achado 5 pede chamada direta à API com o mesmo id: a confirmação repetida dentro dos 15 minutos da policy, ou duas
gravações simultâneas. Quem consegue fazer isso já pode editar e apagar qualquer registro da organização, então não há
fronteira cruzada. Recusar o objeto existente resolveria, mas impediria salvar de novo depois de uma gravação com
resultado desconhecido. A foto tem a mesma limitação.

## Segurança, conferida no código

- **Autorização de envio:** a policy assinada fixa bucket, chave, `Content-Type` e tamanho de 1 byte ao teto, por 15
  minutos. A biblioteca transforma cada campo em condição. O uuid nasce no servidor, sob o prefixo da organização do guard.
- **Conferência:** leitura e cópia usam a mesma `generation`. O navegador só escreve em `.raw.pending`; o conferido e o
  definitivo só a API escreve, e nunca por cima de um existente. Tipo pelos bytes, igual ao declarado. Imagem que não dá
  para percorrer é recusada em vez de gravada com metadados.
- **Memória:** PDF não passa pela função. Imagem de 20 MiB fica duas vezes em memória, e a tela envia uma por vez.
- **Vínculo:** ids com formato de uuid v4, sem repetição; caminho montado com a organização do guard; teto conferido
  antes da cópia e de novo na transação, que também relê organização e exclusão lógica.
- **Exclusão de objeto:** só depois da gravação, e só do que estava na lista daquele registro. Recusa apaga apenas o que
  a própria requisição criou.
- **Download:** o id tem de estar no registro da organização. `Content-Disposition: attachment`, com nome sem controles
  nem marcas bidirecionais, em ASCII e em RFC 5987.
- **Personificação:** `POST` e `PUT` recusados no guard; download permitido, como as outras leituras. Os papéis da
  organização são só `owner` e `member`, e os dois editam.
- **Limite de requisições:** `/attachments` conta no estrito, e a confirmação no padrão.
- **Exclusão da conta:** o prefixo inclui `attachments/` e os pendentes. Uma policy emitida antes da exclusão ainda
  aceita envio por até 15 minutos; esse resto sai pelo lifecycle.
- **CSP:** `connect-src` ganha o caminho do bucket, e não o host. No arranjo `single` a landing não acrescenta cabeçalho
  às páginas do painel.
- **Sem bucket:** as rotas respondem 503 `STORAGE_NOT_CONFIGURED`, a seção some, e editar um registro com anexos os mantém.

## Raio de impacto

- `EntityDTO.attachments` é obrigatório. Consumidores: formulários, lista e hooks de `entities` no app, exportação da
  conta. O mapper devolve `[]` para documento antigo. O toggle de `enabled` manda só `enabled` e não toca nos anexos.
- `BaseRepository` não mudou. `updateWithAttachments` fica no repositório de `entity`.
- `storage.ts` só ganhou funções. A foto e o avatar seguem iguais, e um caminho de anexo não passa na regex de foto.
- `Progress` repassa `value` ao Radix. Atinge upload de foto, onboarding e playground, todos entre 0 e 100.
- O formulário de edição não recarrega por cima de alteração não salva. Vale para todos os campos.

## Interface

`web-design-guidelines` e `docs/DESIGN.md`: controles são o `Button` do design system, ícones com `aria-hidden`, nomes com
`truncate`, tokens em tudo, sem `transition-all`. O `sloplint` acusa 1 FAIL e 2 REFLEX por não ver foco e `:active` no
arquivo; o `Button` traz os dois, então a dispensa do handoff procede. Nenhum movimento novo.

## Correções aplicadas

- `apps/api/(shared)/lib/attachments.ts`: cópia que sumiu vira `ATTACHMENT_UPLOAD_FAILED` (503), com o que foi criado
  desfeito. O conferido continua, então salvar de novo funciona.
- `apps/app/.../entities/(pages)/create/page.tsx`: campo desabilitado enquanto `createEntityMutation` está pendente.
- `packages/design-system/components/ui/attachments-input.tsx`: substituição por função.
- `docs/ROPA.md`: finalidade do item 9.

## Decisões

| Decisão | Regra | Produto? |
|---|---|---|
| Aceitar o objeto compartilhado do achado 5 | least_impact | não |
| Travar o campo durante a criação, como na edição | repo_pattern | sim |
| Arquivo com erro não bloqueia salvar | least_impact | sim |
| Admin personificando baixa anexo, sem evento de auditoria próprio | repo_pattern | sim |
| Corrigir a finalidade na ROPA | policy (§4) | não |
| Deixar o `BACKLOG.md` para o fechamento da spec | repo_pattern | não |

## Verificar no `/test`

Nada do que o handoff diz sobre navegador foi confirmado. Por ordem de risco:

1. Criar com PDF acima de 4,5 MB, JPEG com GPS e PNG; salvar, reabrir e baixar. Conferir que o JPEG voltou sem GPS.
2. Aba de rede: o `POST` ao bucket sai sem `Authorization` nem `x-*`, e o console não mostra bloqueio de CSP.
3. Formulário sujo, clicar em baixar: não pode aparecer aviso de alterações não salvas, e a aba não pode ser bloqueada.
4. Editar removendo um e acrescentando outro; listar os objetos no emulador e ver que o removido saiu.
5. Alterar o nome, trocar de aba para forçar o refetch e voltar: a alteração continua. Salvar: volta à lista sem aviso.
6. `.exe` renomeado para `.pdf`, arquivo de 21 MB, vazio, `.docx`, 12 de uma vez. Conferir a mensagem nos 3 idiomas.
7. Outra organização: `GET` do anexo e `PUT` com o id, por `curl`; esperado 404 e 400 `ATTACHMENT_INVALID`.
8. Criar com a rede lenta: o campo trava enquanto salva, e Enter repetido cria um registro só.
9. Só com teclado, anexar o décimo arquivo: o botão de escolher desabilita; o foco não pode voltar ao topo da página.
10. Arrastar e soltar dentro e fora da área, sem piscar; cancelar no meio; repetir depois de ficar offline.
11. Personificação: campo travado, download funciona. Sem as variáveis do bucket: seção ausente e formulário salvando.
12. Leitor de tela: conclusão e erro anunciados uma vez.
13. 390 px e 1440 px, claro e escuro, 3 idiomas, nome de 200 caracteres, 10 itens; alvo de toque de 44 px.
14. Tempo de salvar com 10 anexos novos: as cópias são feitas uma a uma.

**Só um bucket real prova:** recusa por tamanho, por policy vencida ou alterada; CORS; 412 na segunda cópia; nome original
no download; expiração do `.pending`; comportamento do Safari e do Firefox; tempo da conferência contra os 60 s.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| `runAccountErasure` com anexo pendente | aberta; a leitura confirma a varredura por prefixo, falta o expurgo inteiro |
| Exportação da conta com anexos | aberta |
| E2E novo | fora de escopo, como no plano |
| Cópia que some entre o 412 e a leitura (achado 1), em `attachmentsLib.test.ts` | aberta |
| `$&` no nome do arquivo (achado 3), em `attachmentsInput.test.tsx` | aberta |
| Campo travado durante a criação (achado 2) | aberta |
| `updateWithAttachments` com registro de outra organização ou excluído, contra o emulador | aberta; a rota só testa com o repositório simulado |
| Crédito insuficiente no `POST /entities` apaga o que foi criado | aberta; só o teto do plano está coberto |

As correções tocam código coberto por `apps/api/__tests__/{attachmentsLib,attachmentRoutes}.test.ts`,
`packages/design-system/__tests__/attachmentsInput.test.tsx` e
`apps/app/__tests__/{entityCreatePlanGate,entityFormUnsavedGuard,entityFormsReadOnly}.test.tsx`. Os números de suíte do
handoff são anteriores a elas.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1543 arquivos, sem erro |
| `typecheck` em app, api, sdk, shared, design-system e internationalization | 6 de 6 |
| `pnpm --filter @repo/internationalization test` | 8 arquivos, 74 testes |
| Vitest dos arquivos que cobrem as correções (api, design-system, app) | 7 arquivos, 66 testes |

Esses 66 testes mostram que as correções não quebraram o que já era coberto. Nenhum deles exercita os casos novos, que
seguem como lacunas abertas.

## Pendências de infra

As sete do handoff continuam abertas, todas em `docs/PRE-PRODUCTION.md` §6: CORS do bucket, `storage.lifecycle.json`,
o mesmo bucket na api e no app, plano Blaze, soft delete, provas em bucket real, ROPA e política de privacidade.

## Plano de commits

1. `fix(api): refuse an attachment whose copy vanished before linking`: `apps/api/(shared)/lib/attachments.ts`
2. `fix(design-system): keep dollar signs in attachment names`: `packages/design-system/components/ui/attachments-input.tsx`
3. `fix(app): lock the attachments field while an entity is being created`:
   `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/create/page.tsx`
4. `docs: state the purpose of stored attachments in the processing record`: `docs/ROPA.md`
5. `docs(features): document-attachments`: `docs/features/document-attachments/{STATE.md,review/review.md}`

## Commits realizados

- `e35db784` fix(api): refuse an attachment whose copy vanished before linking
- `ff0f158e` fix(design-system): keep dollar signs in attachment names
- `129561f2` fix(app): lock the attachments field while an entity is being created
- `692b7cc6` docs: state the purpose of stored attachments in the processing record

Os quatro e o commit deste relatório vão para `origin/feat/document-attachments` no mesmo push.
