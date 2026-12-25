# Handoff do develop: chaves de recurso ligadas pelo admin

Implementado em 2026-12-23 na branch `feat/runtime-feature-flags`, sem commit. O blueprint da §10 do plano entrou
inteiro. Não houve dependência, variável de ambiente, índice nem regra nova.

## Blueprint e arquivos

| Item | Arquivos |
|---|---|
| 10.1 SDK | `packages/sdk/src/types/feature-flag/{registry,feature-flag,index}.ts`, `types/index.ts`, `types/audit/audit.ts` (`FEATURE_FLAG_UPDATE`, `FEATURE_FLAG`), `actions/feature-flag/action.ts`, `client/index.ts` |
| 10.2 shared | `packages/shared/utils/helpers/log.ts` (escopo `feature-flag`) |
| 10.3 API | `(shared)/mappers/feature-flag.mapper.ts`, `repositories/feature-flag.repository.ts`, `validation/feature-flag.schema.ts`, `lib/feature-flags.ts`, `lib/feature-flag-accounts.ts`, `lib/audit-level.ts`, `app/(routes)/feature-flags/{route.ts,[id],decisions,example}` |
| 10.4 app, dados | `shared/hooks/useFeatureFlag.ts`, `shared/lib/{queryKeys,panelTitles}.ts`, `(admin)/admin/{paths.ts,routes.tsx}` |
| 10.4 app, tela | `(admin)/admin/(pages)/feature-flags/`: `page.tsx`, `loading.tsx`, `FeatureFlagsClient.tsx`, `FeatureFlagForm.tsx`, `FeatureFlagAccountsField.tsx`, `featureFlagCopy.ts`, dois hooks e o schema |
| 10.4 playground | `page.tsx`, `(components)/FeatureFlagSection.tsx`, `(components)/PlaygroundSection.tsx` (extraído da página, sem mudança) |
| 10.6 i18n | `admin/featureFlags.ts` (nova), `admin/index.ts`, `admin/routes/index.ts`, `admin/auditTrail.ts`, `common/account.ts`, `common/playground.ts`, `packages/shared/utils.ts` |
| 10.7 docs | `ARCHITECTURE.md`, `FORKING.md` (§10 e §12), `SECURITY.md`, `ROPA.md` (§11), `README.md` |

## Contrato

`apiClient.featureFlag.{list,update,decisions,example}`. Quem consome: a tela do admin (`list`, `update`),
`useFeatureFlag` (`decisions`) e a seção do playground (`example`). A `AuditAction` nova exigiu texto em
`actionLabels` e em `security.activity.actions`, e o nível `SENSITIVE` em `audit-level.ts`. O
`auditLevel.test.ts` passou de 23 para 24.

## Códigos de erro

`FEATURE_DISABLED` (403), `FEATURE_FLAG_NOT_FOUND` (404) e `FEATURE_FLAG_ACCOUNT_INVALID` (400), os três em
`apiErrors` nos três idiomas.

## Desvios em relação ao plano

- O rótulo de conta arquivada leva o id (`Conta arquivada (org_x)`). Sem ele, duas contas arquivadas teriam o mesmo
  texto e o mesmo nome no botão de remover.
- A tela ganhou uma chave de tradução que a §10.6 não listava: `accounts.removeLabel`, o nome acessível do botão.
- O `PUT` limpa o cache da instância mesmo quando nada mudou, para quem salvou não continuar lendo um valor velho.
- Os campos ficam desabilitados enquanto a chave salva, para o `form.reset` da resposta não apagar uma edição feita
  no meio do caminho.
- `SECURITY.md`: a contagem foi refeita (82 rotas, 57 com guard, 25 sem). A tabela de rotas públicas continua
  detalhando 21; faltam `/waitlist`, `/waitlist/leave`, `/cron/reengagement` e `/email-preferences/unsubscribe`,
  que já faltavam antes desta tarefa.

## Atalhos deliberados

- O seletor de pessoas carrega todos os usuários comuns de uma vez, como o filtro da auditoria. Trocar por busca no
  servidor quando a listagem de usuários ganhar paginação.
- A lista de contas não pagina nem virtualiza: rola dentro de 18 rem, com o teto de 100.
- O `describeFeatureFlag` lê uma organização e um perfil por conta (até 200 leituras por chave cheia). Passar a
  leitura em lote se a tela do admin ficar lenta.

## Tela nova (`hallmark`)

`docs/DESIGN.md` como sistema travado, sem tema, `scaffold`, carimbo ou log.

- Tela · chaves de recurso: uma `SettingsSection` por chave, com rádio de três modos e, no terceiro, seletor e lista
  de contas. Estados: carregando, vazio, erro e cheio.
- O modo atual de cada chave é o que vence a tela. Nenhuma animação nova.

`sloplint --scope app` nos `.tsx` novos: 2 `FAIL`, 4 `REFLEX`, 0 `WARN`. Os dois `FAIL` (26a, sem `focus-visible`) e
os quatro `REFLEX` (26b, sem `:active` e `:disabled`) caem em `FeatureFlagForm.tsx` e `FeatureFlagSection.tsx` e
foram dispensados: os controles vêm do `@repo/design-system`, cujo `button.tsx` tem `focus-visible:ring-[3px]`,
`pressable` e `disabled:`, e o `globals.css` tem o anel global. O lint lê um arquivo por vez e não enxerga isso.

## Skills de design

Só `ponytail`, `i18n-sync` e `humanizer` foram carregadas pela Skill tool. As de design foram lidas do `SKILL.md`,
várias só em parte.

| Skill | O que mudou ou o que foi lido |
|---|---|
| `hallmark` (SKILL e a seção de telas de app) | quatro estados por região, alvo de toque no botão "Remover" (`hit-area`), lint acima |
| `web-design-guidelines` (com `command.md`) | o envio recusado passou a levar o foco ao seletor de contas |
| `break-ui` (só o `SKILL.md`, sem catálogo nem alternador de dados) | `min-w-0` e `overflow-wrap:anywhere` no e-mail, `shrink-0` no botão, lista com rolagem |
| `anti-ui-slop` (SKILL e `operate`), `thinkui-anti-slop` | gate abaixo |
| `emil-design-eng` (decisão de animar e botões) | nada; o `pressable` já vem do `Button` |
| `find-animation-opportunities` (o filtro) | recusou animar o campo de contas e as linhas da lista |
| `design-taste-frontend-v1` (mostradores, proibições, pré-voo) | nada; os mostradores do contrato vencem |
| `frontend-design` (princípios) | nada |
| `ui-ux-pro-max` (uma consulta) | nada novo além de rótulo e retorno do envio, já previstos |
| `mobile-native` (tabela de sintomas e proibições) | nada além do `hit-area` |

Puladas: `thinkui` (sem chave); `animate`, `choreograph`, `animation-vocabulary`, `animation-performance`,
`review-animations` e `remove-animations` (não há animação no diff); `ask-sonner` (o toast usa o `useAlert()` que já
existe); `pick-ui-library` (nenhuma biblioteca nova). `vercel-react-best-practices` não foi carregada.

### Gate

1. Específico: parcial. A tela é configuração genérica do core; o que é do repositório é a escolha por pessoa que vira
   organização e os selos de padrão e revisão.
2. Evidência: passo pulado, sem chave do ThinkUI nem do Uizze.
3. Estados: carregando não foi visto; vazio, erro e excesso só em jsdom ou pelo código. Fica para o `/test`.
4. Conteúdo: nenhum dado de exemplo no markup novo (os e-mails existem só nos testes).
5. Hierarquia: o modo selecionado de cada chave. Não conferido em tela.
6. Limites: nada foi renderizado em browser.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` | 30 de 30 tarefas, sem cache; `app` com 226 arquivos e 2020 testes |
| `pnpm check` (depois do último ajuste) | 1554 arquivos, sem erro |
| `pnpm --filter app typecheck` e `vitest run featureFlag` (depois do último ajuste) | sem erro; 15 testes |
| `pnpm --filter @repo/internationalization test` | 74 testes, paridade incluída |
| `pnpm --filter @repo/sdk test` | 45 testes |

`test:emulator` não rodou: não há regra nem índice novo. Também não houve smoke com servidor.

## A verificar no `/test`

Nada abaixo foi medido no sistema rodando. O que os testes com mocks cobrem está indicado.

- A transação do `save` contra o Firestore de verdade (o teste usa um banco falso): salvar, recarregar e ver o modo.
- F1 a F9 da §8 do plano. F1, F6 e F8 têm cobertura de rota ou de schema com mocks.
- Prazo de um minuto: cronometrar. Só o TTL de 15 s e os tempos do hook têm teste.
- Prefetch no servidor de `/admin/feature-flags` e `loading.tsx`: abrir a tela com rede lenta.
- Foco: depois de "Adicionar" e "Remover" com o `Select` real (o teste troca por um `select` nativo).
- E-mail longo no seletor e na lista, em 390 px: conferir que o gatilho não estoura.
- Alvo de toque do "Remover" (32 px mais `hit-area`) e rolagem com 100 contas.
- Claro, escuro, três idiomas, e a seção nova do playground aparecendo e sumindo.
- `/impeccable audit` em `/admin/feature-flags` e no playground.

## Lacunas de teste

- Sem teste para a `page.tsx` do admin, para os hooks `useListFeatureFlags` e `useUpdateFeatureFlag` e para a
  `FeatureFlagSection`.
- Sem teste com emulador para o repositório.

## Decisões em aberto e pendências

Nenhuma bloqueia. As cinco decisões de produto da §11 do plano (6, 7, 9, 10 e 12) seguem adotadas. Pendências de
infraestrutura: nenhuma. `CHANGELOG.md` e `specs/**` ficam para o fechamento da spec.

## Retrabalho

Feito em 2026-12-23 sobre os dois defeitos de `test/report.md`, sem commit. Não mudou contrato, rota nem código de
erro.

### P2: pessoa escolhida e não adicionada

Causa: a escolha ficava em um `useState` do campo de contas. O schema não a via, o envio passava e o pedido ia sem a
pessoa.

Correção: a escolha virou o valor `pickedUserId` do formulário. No modo de contas escolhidas, o schema recusa o envio
enquanto ele estiver preenchido, com `validations.pickPending`, e o foco vai para o seletor. `toFeatureFlagRequest`
nunca envia esse valor. Um botão novo, "Limpar escolha" (`accounts.clear`), aparece enquanto há escolha pendente. Ele
é a saída quando "Adicionar" está desabilitado (100 contas) ou quando a pessoa sumiu da listagem. As duas chaves estão
nos três idiomas.

Efeito colateral aceito: a escolha pendente agora marca o formulário como alterado, então sair da tela pede a
confirmação de alterações não salvas. Trocar de modo e voltar mantém a escolha visível no seletor. Salvar em outro
modo a descarta.

### P3: aviso de console do `Select`

Causa: o `Select` do design-system transforma valor vazio em `undefined`, e o Radix passa de não controlado para
controlado na primeira escolha.

Correção: `value={null}` agora significa "controlado e sem escolha". `undefined`, `""` e valor fora das opções se
comportam como antes, e nenhum outro consumidor passa `null`. Com isso saiu o remonte do seletor por `key`.

### Medições

| Afirmação | Instrumento |
|---|---|
| Recusa com foco no seletor e sem chamar a API; "Limpar escolha" e "Adicionar" tiram a mensagem; o envio seguinte leva a pessoa | `featureFlagsClient.test.tsx` (com o `Select` trocado por um `select` nativo) |
| Outro modo salva com uma pessoa ainda escolhida | mesmo arquivo |
| Sem aviso do Radix com `null`, escolha e `null` de novo | `packages/design-system/__tests__/selectControlledEmpty.test.tsx`, com o `Select` real; falha com os dois avisos se `null` voltar a virar `undefined` |
| Tipos | `pnpm --filter app typecheck` e `pnpm --filter @repo/design-system typecheck`, sem erro |
| Lint | `pnpm check`: 1556 arquivos, sem erro |
| Testes | `app`: 227 arquivos, 2023 testes; `design-system`: 24 arquivos, 312; `internationalization`: 74, paridade incluída |

`sloplint --scope component` em `FeatureFlagAccountsField.tsx`: 1 `FAIL` (26a) e 2 `REFLEX` (26b), dispensados pelo
mesmo motivo de antes (os controles vêm do `Button` e do `Select` do design-system).

Skills: `ponytail` e `humanizer`. As de design não foram carregadas, porque a mudança de tela é um botão `ghost` do
design-system e uma mensagem no `FormMessage` que já existia. Não há animação no diff.

### A verificar no `/test`

- Com o `Select` real: escolher, clicar em "Salvar" sem "Adicionar" e ver a mensagem e o foco; limpar e ver o
  marcador de posição de volta; adicionar e salvar.
- Escolher, mudar para "Desligada", voltar a "contas escolhidas" sem salvar: o nome deve continuar no seletor.
- Console de `/admin/feature-flags` sem o aviso de controlado e não controlado.
- Linha do seletor com "Adicionar" e "Limpar escolha" em 1440 px e 390 px, claro e escuro, em es (o rótulo mais
  longo).
- Com 100 contas: "Adicionar" desabilitado e "Limpar escolha" liberando o envio.
- `/impeccable audit` e `critique` em `/admin/feature-flags` e no playground, que ficaram pendentes na passada
  anterior.
