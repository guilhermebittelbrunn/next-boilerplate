# Revisão: importar e exportar listagens em CSV

Revisado: `git diff origin/main...HEAD`, 64 arquivos. A revisão leu código e rodou gates estáticos. Não subiu app nem
browser e não rodou as suítes de `api` e `app`.

**Veredito: pode seguir.** Nenhum achado bloqueante. As correções abaixo já estão commitadas.

## Branch

`feat/list-csv-import-export`, nomeada pelo board e reutilizada, a partir de `main`. O nome passa no regex de validação
(forma sem projeto, porque a feature cruza vários apps).

## Achados

Caminhos de `entities/` relativos a `apps/app/app/[locale]/(authenticated)/(common)/(pages)/`. Linhas do código já
corrigido.

| Sev. | Onde | Problema | Ação |
|------|------|----------|------|
| 🟡 | `entities/(pages)/import/page.tsx:156`, `entities/(hooks)/useEntityImport.tsx:82` | Quando a resposta de um pedaço se perde, a API pode já ter gravado as linhas. Quem escolhia "Encerrar" recebia essas linhas no arquivo de erros com "A linha não foi enviada". Reenviar o arquivo gera outro `importId` e duplica os registros e a cobrança | corrigido |
| 🟡 | `entities/(hooks)/useEntityImport.tsx:143` | `onSettled` esperava os refetches. A mutation ficava pendente e a tela mostrava "Importando…" depois da falha ou do fim. Com a rede lenta, a espera se somava à do próprio pedaço | corrigido |
| 🟡 | `packages/design-system/components/form/hookform/hookformSelect.tsx:91` | O `Select` usa o placeholder como `aria-label` quando não recebe outro. Com `placeholder` diferente do rótulo, os seis selects de coluna se chamavam "Escolha uma coluna" no leitor de tela. O filtro de usuário da auditoria tinha o mesmo defeito | corrigido na raiz |
| 🟢 | `entities/(pages)/import/page.tsx:115` | Trocar um arquivo bom por um inválido mostrava o erro do novo embaixo do nome do antigo | corrigido |
| 🟢 | `entities/(components)/import/EntityImportMappingStep.tsx:73` | O exemplo da coluna entrava em `replace` como texto. `$&` ou `$$` no arquivo saíam trocados | corrigido |
| 🟢 | `docs/SECURITY.md:244` | "26 handlers" com `parseRequestJson`; são 38. "Maior corpo legítimo" ignorava a importação | corrigido |
| 🟢 | `packages/design-system/components/form/hookform/hookformSelect.tsx` | O `Select` não recebe a `ref` do campo, então o foco não vai ao primeiro inválido no envio. Vale para todo formulário com select e já existia | aberto, fora do escopo |
| 🟢 | `packages/design-system/components/ui/progress.tsx:12` | `value` não chega ao `Progress.Root`, e a barra é anunciada como indeterminada. Já existia, e o onboarding também usa. O texto "200 de 480" cobre a informação aqui | aberto, fora do escopo |
| 🟢 | `entities/(components)/import/EntityImportResultStep.tsx:68` | Depois de "Encerrar" com resposta perdida, a tela ainda diz que as linhas "ficaram de fora". Só o arquivo avisa que elas podem ter entrado | aberto |
| 🟢 | `apps/api/CLAUDE.md:18` | A nota do `parseRequestJson` não cita o teto por rota | aberto; mudar `CLAUDE.md` depende do usuário |

## Correções aplicadas

- `useEntityImport.tsx`: `EntityImportRun` ganhou `unconfirmed`. Falha sem resposta ou 5xx marca as linhas do pedaço;
  só um 200 desmarca. Uma recusa 4xx mantém a marca, porque não diz nada sobre a tentativa anterior. A lista também é
  invalidada quando nada foi confirmado mas há linhas em dúvida. Os refetches deixaram de ser aguardados.
- `import/page.tsx`: linha em dúvida sai no arquivo com `rowErrors.unconfirmed`. Arquivo inválido limpa o anterior.
- `EntityImportMappingStep.tsx`: `replace` com função.
- `hookformSelect.tsx`: `aria-label={label}`.
- `translations/apps/app/pages/common/entities.ts`: `rowErrors.unconfirmed` nos três idiomas.
- `docs/SECURITY.md`: contagem de handlers e frase do maior corpo.

Nenhum teste existente foi alterado.

## O que a leitura confirmou

**Reenvio.** O id do documento sai do hash de organização e `importId`, mais o `index`. Um `importId` forjado só alcança a
própria organização. Conteúdo diferente com o mesmo id não sobrescreve: volta em `existing`. Registro excluído conta como
existente e não reaparece. Limite e débito consideram só o que falta gravar, então o reenvio completo não conta nem
debita. Duas abas geram ids diferentes e duplicam, como no cadastro manual.

**Transação.** Todas as leituras (até 100 documentos, a contagem e o saldo) vêm antes das escritas. São no máximo 102
escritas por pedaço, e o corpo é limitado a 1 MiB.

**Autorização.** `organizationId` e `userId` vêm do contexto. `requireOrganizationApi` recusa escrita personificando, e a
exportação recusa por conta própria com `ENTITY_EXPORT_IMPERSONATION_FORBIDDEN`. As rotas estáticas vencem `[id]`.

**Exportação.** O cursor usa `createdAt` e id. Registro novo não desloca páginas, e o excluído no meio continua servindo de
âncora. Com exatamente 5.000 registros não há aviso; com mais, há.

**CSV.** Gerador e leitor são inversos para apóstrofo antes de gatilho de fórmula. Um arquivo de terceiros com `'=x`
perde um apóstrofo, como o plano registrou. BOM, windows-1252, quebra dentro de aspas, linha em branco contada e UTF-16
recusado conferem.

**Corpo.** O teto é medido em bytes, pelo `content-length` declarado e durante a leitura. Os pedaços do cliente reservam 1
KiB para o envelope, que usa menos de 100 bytes.

**Validação.** Cliente e API têm os mesmos limites para nome, descrição, tipo, gênero e formato de data. Só o cliente
recusa data impossível, como no cadastro manual.

A segurança foi vista com a skill `security-audit` em modo de orientação, só nas rotas novas, no id derivado, no débito
e na fórmula de CSV: nenhum achado. `web-design-guidelines` rendeu os itens de nome e foco dos selects. O `sloplint` em 10
arquivos repetiu os 2 `FAIL` do handoff (26a); são falso positivo, porque o foco visível vem do `Button`.

## Raio de impacto

- `HookFormSelect` é usado em auditoria, usuários, preferências da conta, onboarding, entidade e importação. O nome
  acessível só muda onde placeholder e rótulo diferem: importação e filtro de usuário da auditoria. Nenhum teste ou E2E
  busca pelo nome antigo.
- `buildCsv` na lista de espera: valor com `;` ganha aspas, e apóstrofo antes de gatilho ganha outro. O separador
  continua `,`.
- `parseRequestJson`: os outros 37 usos seguem em 100 KiB.
- `creditRepository.debit` mantém contrato e transação; `reverseDebit` não mudou.
- `EntityUsageDTO` só acrescenta `creditCost`.

## Corte de MVP

Os sete itens da spec estão implementados. O reenvio sem duplicar vale dentro da mesma tela. Fechar a aba e subir o
arquivo de novo duplica, como o plano declara.

## Decisões

| Decisão | Regra | Produto |
|---------|-------|---------|
| Avisar no arquivo de erros que a linha pode ter entrado, com texto novo nos três idiomas | `spec` (reenvio por falha de rede não duplica) | sim |
| Corrigir o nome acessível no `HookFormSelect`, e não na tela | `policy` (corrigir na raiz) | não |
| Tabulação como separador continua fora | `least_impact`; o plano já excluía, e a recusa aparece no mapeamento | sim |
| `ref` do select e `Progress` sem valor ficam para outra tarefa | `policy` (dívida adjacente vira achado) | não |

## Verificar no `/test`

1. Resposta perdida: importar mais de 100 linhas e cortar a rede depois que a API gravou um pedaço, antes de a resposta
   chegar. Com "Continuar", contar os registros e os débitos. Com "Encerrar", conferir o texto novo no arquivo de erros e
   a lista atualizada.
2. API derrubada no meio: medir quanto a tela leva para sair de "Importando…" e mostrar "A importação parou".
3. Navegador offline ao clicar em "Continuar": pela leitura, o React Query segura o envio e ele segue quando a rede
   volta. Confirmar que a tela não fica presa.
4. `ENTITY_FREE_LIMIT=3` com cobrança ligada: o pedaço que estoura não grava nada.
5. `ENTITY_CREDIT_COST` com saldo baixo, e o motivo do lançamento traduzido no extrato.
6. Admin personificando: `POST /entities/import` e `GET /entities/export` diretos respondem 403.
7. Fluxo só com teclado e leitor de tela: nome de cada select, foco no `h2`, foco depois de "Continuar" (o botão some).
   O foco não vai ao select inválido; isso já está confirmado por leitura.
8. Arquivo em Windows-1252 de ponta a ponta. Repetir com um UTF-8 que tenha um byte inválido: a leitura cai para
   Windows-1252, e a prévia deve mostrar os acentos trocados.
9. Ida e volta: exportar em pt-br, importar em en e comparar, com nomes `=1`, `'=1`, `+55` e descrição com quebra de
   linha.
10. Exportar 5.001 registros: aviso de corte e tempo total.
11. Corpo de até 1 MiB passando pelo `proxy.ts` em `next start`.
12. Trocar um arquivo bom por um inválido na etapa 1: some o nome antigo.
13. Claro e escuro, 390 e 1440 px, três idiomas; três botões no cabeçalho da lista em 390 px; cabeçalho de coluna, nome
    de arquivo e nome de registro longos.
14. Aviso de alterações não salvas ao sair pelo menu durante o envio.
15. Sem ambiente para medir aqui: Excel de verdade, limite de 4,5 MB da Vercel e rate limit do Arcjet.

## Lacunas de teste

| Lacuna | Veredito |
|--------|----------|
| Erros de mapeamento pela UI (coluna repetida, obrigatória) | aberta |
| Download do arquivo de erros a partir da página | aberta, com prioridade: precisa cobrir `unconfirmed` e `notSent` |
| Tela de resultado interrompido | aberta |
| `FilePicker` isolado | aberta, baixa |
| E2E novo | fora de escopo, por decisão do plano |
| `unconfirmed`: rede e 5xx marcam, 4xx mantém, 200 zera | nova |
| Invalidação do cache quando o primeiro pedaço falha sem resposta | nova |
| Fim do envio não espera os refetches | nova |
| Nome acessível do `HookFormSelect` com placeholder próprio | nova |
| Arquivo inválido depois de um válido; exemplo de coluna com `$&` | nova |

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm turbo run lint typecheck` | 16 de 16 tarefas, sem erro |
| `pnpm check` | 1547 arquivos, sem correção a fazer |
| `pnpm --filter @repo/internationalization test` | 74 de 74 |

## Plano de commits

1. `fix(design-system): name selects by their label`
   - `packages/design-system/components/form/hookform/hookformSelect.tsx`
2. `feat(internationalization): add copy for rows with no import answer`
   - `packages/internationalization/translations/apps/app/pages/common/entities.ts`
3. `fix(app): flag import rows whose answer was lost`
   - `entities/(hooks)/useEntityImport.tsx`
   - `entities/(pages)/import/page.tsx`
   - `entities/(components)/import/EntityImportMappingStep.tsx`
4. `docs: update the request body handler count`
   - `docs/SECURITY.md`
5. `docs(features): review list-csv-import-export`
   - `docs/features/list-csv-import-export/review/review.md`
   - `docs/features/list-csv-import-export/STATE.md`

O texto vem antes da `app` porque ela não compila sem a chave nova. Os três arquivos do commit 3 vão juntos porque
`page.tsx` mistura duas correções. Título de PR: `feat: import and export entities as CSV`.

Nenhum artefato em `docs/features/list-csv-import-export/` tem senha, token, chave ou e-mail.

## Commits realizados

- `44e4088f` fix(design-system): name selects by their label
- `c1507df2` feat(internationalization): add copy for rows with no import answer
- `4b79bbd6` fix(app): flag import rows whose answer was lost
- `e659de77` docs: update the request body handler count

O commit `docs(features)` com este arquivo fecha a lista. Todos vão para `origin/feat/list-csv-import-export` no mesmo
push.
