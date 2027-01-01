# Handoff: aviso quando outra pessoa já alterou o registro

Implementado sobre `feat/concurrent-edit-protection` com `origin/main` já mergeada (`c108d560`). Nada foi commitado.
Nenhum app subiu e nenhuma tela foi aberta em navegador: o que há de tela foi medido em jsdom.

## Blueprint → arquivos

`entities/…` no app é `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/…`.

| Plano | Arquivos |
|-------|----------|
| 9.1 SDK | `packages/sdk/src/types/entity/entity.ts` |
| 9.2 base | `apps/api/(shared)/repositories/base.repository.ts`: `GuardedUpdateResult`, `updateIfUnchanged`, `isSameVersion`, `editOver`, `nextStamp` |
| 9.3 entity | `apps/api/(shared)/repositories/entity.repository.ts` |
| 9.4 Zod | `apps/api/(shared)/validation/entity.schema.ts` |
| 9.5 rota | `apps/api/app/(routes)/entities/[id]/route.ts` |
| 9.6, 9.7 hooks | `entities/(hooks)/useEntityCrud.tsx`, `useEntityBulkActions.tsx` |
| 9.8 diálogo | `apps/app/shared/components/ui/EditConflictDialog.tsx` (novo) |
| 9.9 tela | `entities/(pages)/edit/[id]/EditEntityClient.tsx` |
| 9.10 i18n | `translations/apps/app/shared/editConflict.ts` (novo), `shared/index.ts`, `translations/packages/shared/utils.ts` |
| 9.11 gerador | `turbo/generators/crud/templates/{sdk,api,app,appPages,tests}.ts`, `.claude/skills/new-crud/SKILL.md` |
| 9.12 docs | `CLAUDE.md`, `AGENTS.md`, `apps/api/CLAUDE.md`, `apps/app/CLAUDE.md`, `docs/{GLOSSARY,feature-analysis-guide,review-checklist}.md` |

## Contrato

`UpdateEntityRequest` ganhou `expectedUpdatedAt?: string`. A action `update` não mudou e a resposta continua
`{ data: { id } }`. Quem consome: o `PUT /entities/[id]` e a edição no painel. Interruptor, lote e cliente antigo não
enviam o campo.

Código novo: `RECORD_CHANGED` (409), com entrada em `apiErrors` em pt-br, en e es.

## Desvios do plano

| Desvio | Motivo |
|--------|--------|
| `reloadEntityMutation` chama `apiClient.entity.findById`, não `findEntityById` | `findEntityById` devolve `EntityDTO \| undefined`, e aqui o id sempre existe |
| Largura do diálogo em `data-[size=default]:sm:max-w-xl`, com `sm:flex-wrap` no rodapé | o `sm:max-w-xl` simples perde em especificidade para a classe do `AlertDialogContent` |
| O molde gerado não remonta os campos com `key` | os campos que o gerador produz são os `HookForm*` de texto, data, select e switch; não há prévia de imagem nem lista de anexos |
| "Carregar a versão atual" usa `variant="secondary"` | o plano não fixava a variante |
| `apps/api/…/[id]/route.ts` ganhou `saveRecord` ao lado de `saveWithAttachments` | os dois caminhos devolvem o mesmo `SaveOutcome`, e o apagamento da foto anterior fica num lugar só |

Decisão tomada aqui, pela regra de menor impacto: o `key={fieldsRevision}` ficou só na tela de `entity`.

## Atalhos deliberados

- "Salvar por cima" não confere se há upload de foto em andamento. O botão de salvar fica desabilitado durante upload,
  mas o campo de foto continua ativo enquanto o `PUT` está no ar. Se a pessoa trocar a foto nesse intervalo e vier um
  conflito, "Salvar por cima" grava o valor que o formulário tiver naquele momento. Rever se o campo de foto passar a
  travar junto com o envio.
- Escritas sem versão continuam com `new Date()`, como o plano aceitou (seção 3.2).

## Componente novo (`hallmark`)

Escopo de componente, com `docs/DESIGN.md` como sistema travado, sem scaffold, carimbo, log ou preview.

- Forma: `AlertDialog` do design system, centrado, sem animação nova.
- Hierarquia: o título vence; a única cor de alerta é o botão destrutivo.
- Estados: aberto; uma saída em andamento (spinner nela, as outras desabilitadas, Esc ignorado); fechado com foco no
  botão de salvar.

`sloplint`:

| Arquivo | Resultado |
|---------|-----------|
| `EditEntityClient.tsx` (`--scope app`) | 0 FAIL, 0 REFLEX |
| `EditConflictDialog.tsx` (`--scope component`) | 1 FAIL (`26a`), 2 REFLEX (`26b`), dispensados |

Os três apontam falta de `:focus-visible`, `:active` e `:disabled` no arquivo. Os estados vêm do `Button` do design
system (`button.tsx:8`: `pressable`, `focus-visible:ring-[3px]`, `disabled:opacity-50`), que o `sloplint` não lê. Não
acrescentei classe só para calar o lint, nem comentário de dispensa no código.

## Skills de design

| Skill | O que mudou, ou por que foi pulada |
|-------|------------------------------------|
| `hallmark` | rodou; nenhuma mudança além do que o plano já fixava |
| `break-ui` | leitura estática: o diálogo não renderiza dado de registro, só texto fixo. Sem alternador de pior caso. O risco é a largura dos rótulos em es a 320 e 390 px, porque o `Button` usa `whitespace-nowrap` |
| `web-design-guidelines` | consultei as regras de diálogo, botão e carregamento; nada a mudar no diff. O `overscroll-behavior` é do `AlertDialog` compartilhado |
| `anti-ui-slop` | li o `SKILL.md`, sem abrir os playbooks; superfície de operar, sistema existente preservado |
| `emil-design-eng` | conferi press e foco: vêm do `Button`; diálogo continua centrado |
| `thinkui-anti-slop` | gate abaixo |
| `design-taste-frontend-v1` | li o trecho final; nada ali se aplica a um diálogo de três botões |
| `frontend-design`, `ui-ux-pro-max` | puladas: a direção já estava fechada no plano e no `DESIGN.md` |
| `thinkui` | pulada: serviço pago, sem chave |
| `mobile-native` | pulada: os botões são os do design system; toque a 390 px fica para o `/test` |
| `find-animation-opportunities`, `animate`, `choreograph`, `animation-vocabulary`, `animation-performance`, `review-animations`, `remove-animations` | puladas: não há animação no diff |
| `ask-sonner`, `pick-ui-library` | puladas: o toast continua no `useAlert()` e não entrou biblioteca |

Gate:

1. Específico: o texto fala do que se perde em cada saída deste registro. Instrumento: `editConflict.ts`.
2. Evidência: passo pulado, sem chave do ThinkUI.
3. Estados: conflito, espera e falha ao recarregar medidos em `entityEditConflict.test.tsx`; nenhum visto renderizado.
4. Conteúdo: sem nome de exemplo ou número falso no componente.
5. Hierarquia: título. Não conferido por outra pessoa.
6. Limites: nada renderizado em navegador; largura, tema e toque sem medição.

## Validação

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run lint typecheck test` | 35/35 tarefas (16 do cache). `api` 3516 testes, `app` 2281, `web` 592, i18n 108, sdk 66, generators 45 |
| `pnpm check` | 1966 arquivos, sem erro |
| `pnpm --filter @repo/internationalization test` | 108/108 |
| `pnpm crud:check` | passou: 35/35, `api` 3546 testes e `app` 2298 com o CRUD gerado |
| suíte de emulador | 30 arquivos, 568 testes, incluindo `entityConcurrentEdit.emulator.test.ts` (2 testes de 4 rodadas, com e sem anexos) |

A suíte de emulador não rodou por `pnpm turbo run test:emulator`: a porta 8080 tinha o emulador de outro worktree e a
9199 estava livre, então o script recusa. Rodei o mesmo `vitest.emulator.config.mts` contra emuladores próprios nas
portas 8185 e 9295, com JDK 21 e um config temporário que apaguei depois. O processo alheio não foi tocado.

Depois do merge faltava `@next/mdx` no `node_modules`; `pnpm install --frozen-lockfile` resolveu.

Não fiz smoke com app de pé. Não verifiquei se os testes de corrida falham sem a proteção.

## A verificar no `/test`

Os 16 roteiros da seção 12 do plano continuam todos abertos em navegador. O que já tem cobertura em jsdom:

| Comportamento | Instrumento |
|---------------|-------------|
| conflito abre o diálogo sem toast; Esc e "Continuar editando" preservam o texto e devolvem o foco | `entityEditConflict.test.tsx` |
| recarregar troca valores e versão; falha ao recarregar preserva; salvar por cima vai sem versão e sem foto | idem |
| botões e Esc travados durante a espera | idem |
| versão enviada é a do formulário, não a do cache | idem |

Sem nenhuma medição:

- três botões em 390 px e 1440 px, claro e escuro, nos três idiomas;
- prévia da foto depois de "Carregar a versão atual" com foto trocada e não salva;
- anexar e receber conflito, depois salvar por cima, com o emulador de Storage (roteiro 9);
- clique duplo em salvar (roteiro 12);
- tela de edição de um CRUD gerado: o `crud:check` prova lint, tipos e os testes gerados, que não abrem o diálogo;
- `/impeccable audit` na edição.

## Lacunas de teste

- Nenhum teste cobre o diálogo no CRUD gerado.
- O `onSuccess` do interruptor no molde gerado (remoção do detalhe) não tem teste próprio.

## Pendências

Nenhuma variável, índice, regra ou migração. O `CHANGELOG.md` fica para o `/spec --close`.
