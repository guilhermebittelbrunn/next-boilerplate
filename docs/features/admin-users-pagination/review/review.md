# Revisão: lista de usuários do admin em páginas

Veredito: pronto para o `/test`, sem bloqueante. Uma correção de acessibilidade no `UserPicker` e duas na documentação.

**Branch:** `feat/admin-users-pagination`, reutilizada, nomeada pelo board a partir de `main`. O nome passa no regex do
padrão. O merge de `origin/main` (`46fa14d3`) já está nela.

**Corte da spec:** o diff entrega os sete itens do MVP. O campo de contas das feature flags também trocou de seletor, fora
da lista da spec. O plano registra isso como D2: sem a troca, só as 20 contas mais novas seriam escolhíveis ali.

## Achados

| severidade | onde | problema | ação |
|------------|------|----------|------|
| 🟡 | `apps/app/shared/components/ui/UserPicker.tsx:293` | a pessoa escolhida só era marcada por um ícone com `aria-hidden`. No `cmdk`, `aria-selected` é o item destacado, e não o escolhido. O `Select` anterior expunha a escolha ao leitor de tela | corrigido com `aria-checked` |
| 🟡 | `apps/app/shared/components/ui/UserPicker.tsx:314` | "Carregar mais" é um item da lista. Quando a última página chega, ou quando a carga falha, ele sai da tela ainda destacado. O `cmdk` 1.1.1 então destaca o primeiro item e rola até ele, e a lista deve saltar para o topo | não alterado: vem da leitura da biblioteca, falta medir. Item 1 do `/test` |
| 🟡 | `docs/PRE-PRODUCTION.md:529` | o job `firebase-deploy`, que entrou com o merge, publica os índices no mesmo push que dispara o deploy. Quem confiasse nele veria `503` na lista até os índices ficarem prontos | corrigido: a §1.18 pede a publicação à mão antes do merge |
| 🟢 | `apps/app/shared/components/ui/UserPicker.tsx:229` | `choose` aplica a escolha com o seletor ainda aberto. No seletor do topo, `resetQueries` refaz as consultas ativas, então cada troca de pessoa gera um `GET /users` a mais (uma página) | não alterado. Item 2 do `/test` |
| 🟢 | `docs/AUTH-PANEL.md:266` | dizia que nenhuma tela busca a lista antes de o seletor ser aberto, mas `/admin/users` busca | corrigido |
| 🟢 | `develop/handoff.md` | citava a §1.17 do `PRE-PRODUCTION.md`, que virou §1.18 no merge | corrigido |
| 🟢 | `packages/internationalization/translations/apps/app/shared/userPicker.ts:4` | "o e-mail completo encontra qualquer pessoa", mas no topo e nas feature flags só encontra usuário comum | não alterado, ver "Decisões" |
| 🟢 | `apps/app/shared/hooks/useListUsers.ts:31` | `findFirstCommonUser` não tem teto de páginas. Só passa da primeira quando nenhum dos 20 perfis tem conta no Auth | aceito, como no handoff |

`sloplint` sem `--render`: os mesmos `FAIL` do handoff, 1 no `UserPicker` e 4 nos outros quatro arquivos. O 26a procura
foco no próprio arquivo, e o estilo vem de `Button` e `CommandItem`. O 19 é o travessão de célula vazia, que já existia.

O handoff lista as skills de design e o motivo das puladas. `anti-ui-slop`, `emil-design-eng` e `thinkui-anti-slop`
não rodaram, embora a seção 1 do `docs/DESIGN.md` as peça em toda mudança de UI. O gate da seção 5 foi respondido.

## Riscos da spec

| risco | resultado da leitura |
|-------|----------------------|
| escolha salva fora da página carregada | confirmado: nenhum efeito troca a pessoa. O nome vem do localStorage, depois da conta, depois do começo do uid (`PanelNavbarControls.tsx:125`) |
| página com menos linhas que o pedido | confirmado: o cursor sai do Firestore antes do filtro do Auth (`user.repository.ts:396`), e a tela usa `hasNextPage` |
| ida ao painel comum sem escolha salva | confirmado: a busca sai no clique, com erro e lista vazia avisados por toast |
| consulta antes de abrir o seletor | confirmado: `enabled: open` (`UserPicker.tsx:220`). A auditoria aberta com `?userId=` faz só `GET /users/:id` |
| índice ausente | confirmado: `503 PAGINATION_INDEX_MISSING`, com texto nos 3 idiomas |
| teclado e leitor de tela | em parte: a estrutura está certa, o comportamento fica para o `/test` |

## Segurança

Leitura focada no diff, com a skill `security-audit` em modo de orientação. Nenhuma fronteira quebrada.

- O escopo comum vem de `ctx.authRequest` e vale para a página e para a busca (`users/route.ts:60-80`). Com o admin no
  painel comum, `?type=admin` é ignorado, e o e-mail de outro admin responde a mesma lista vazia de um endereço que não
  existe.
- O cursor leva só o id do documento. Um id forjado muda o ponto de partida, mas não o filtro, então não traz perfil de
  outro tipo. Id inválido ou inexistente responde `400`.
- A rota continua em `requireAdminApi`, que recusa o alvo arquivado antes de chegar à busca.
- `findByEmail` não cria perfil e só trata `auth/user-not-found` como ausência. Os outros erros do Auth sobem.
- O limite máximo de 100 por página é o mesmo do `getUsers`.
- O e-mail procurado vai na URL e pode ficar no log de acesso da plataforma. O `docs/ROPA.md` registra isso.

## Correções aplicadas

- `apps/app/shared/components/ui/UserPicker.tsx`: `aria-checked` na pessoa escolhida.
- `docs/AUTH-PANEL.md`: `/admin/users` aparece como exceção.
- `docs/PRE-PRODUCTION.md` §1.18: o job do CI não garante a ordem entre índices e deploy.
- `docs/features/admin-users-pagination/develop/handoff.md`: número da seção.

## Raio de impacto

- `user.list` tem dois consumidores, `fetchUsersList` e o prefetch de `/admin/users`, e os dois leem a página. Não sobrou
  uso do array em `apps/*`, `apps/e2e`, `scripts/`, `turbo/generators` ou testes. `list()` e `mergeWithAuthUser` também
  não têm mais referência.
- Lista e prefetch usam a mesma chave, `queryKeys.users.list()`, e o mesmo tamanho de página.
- Os caches de lista viraram `InfiniteData`. Só `useUserCrud` escreve neles, e já no formato novo.
- `PanelNavbarControls` está em todas as telas do admin. Ele passa a ler `useMyAccount`, que o menu de perfil já
  consultava, então não há requisição nova.
- Os seeds e o script de admin local gravam `createdAt`, então as contas deles aparecem na lista.
- Fork que chama `GET /users` ou usa `useListUsers` em tela própria precisa se adaptar. O aviso vai no `CHANGELOG.md`, no
  fechamento da spec.

## Verificar no `/test`

1. **Salto da lista no seletor.** Com 25 contas comuns, abra o seletor do topo, role até o fim e clique em "Carregar
   mais". Anote o `scrollTop` de `[data-slot=command-list]` antes e depois. Repita com Enter e com a API parada. Se
   voltar a 0, controle o `value` do `Command` e destaque a última pessoa carregada ao pedir a página seguinte.
2. **Requisição a mais na troca de pessoa.** No painel comum, escolha outra pessoa e conte os `GET /users` depois do
   clique. A leitura prevê um. Confirme que o nome e os dados na tela são da pessoa nova.
3. **Personificação salva.** Escolha uma conta antiga pelo e-mail completo, recarregue e confira pessoa, nome e cookie.
   Apague o localStorage e recarregue: o topo mostra o começo do uid e depois o nome, nunca outra pessoa.
4. **Ida ao painel comum sem escolha**, com rede normal, com a API parada e sem nenhum usuário comum. Repita em
   `NEXT_PUBLIC_APP_LAYOUT=single`.
5. **Pessoa arquivada durante a personificação.** Arquive em outra sessão, abra o seletor, leia a mensagem e volte para
   Administração.
6. **Página curta.** Apague, só no Auth do emulador, as 20 contas comuns mais novas. A lista e o seletor devem oferecer "Carregar mais"
   com o texto de página vazia.
7. **Sem `GET /users` ao abrir** `/admin`, `/admin/audit`, `/admin/feature-flags` e a área comum personificada. Em
   `/admin/users`, nenhum segundo `GET /users` depois do prefetch.
8. **Teclado e leitor de tela.** Setas, Enter, Escape e volta do foco, no topo e dentro do popover do celular, em que
   Escape fecha só o de dentro. Confira `aria-checked="true"` na pessoa atual e rode o axe com o seletor aberto.
9. **Ativar e desativar conta da segunda página**, com uma recusa da API no meio, e durante um "Carregar mais": a troca
   cancela a página em curso, e o botão precisa voltar a funcionar.
10. **Erro e "Tentar de novo"** na lista, no seletor e em "Carregar mais".
11. **Visual:** claro e escuro, 390 e 1440 px, 3 idiomas, teclado virtual sobre a lista em 390 px e alinhamento do
    gatilho com o `Select` de ambiente.
12. **`pnpm e2e`**, com atenção a `panelSwitch`: a troca agora espera uma busca antes de navegar.

O emulador não exige índice. A publicação fica como não verificada.

## Lacunas de teste

| lacuna | veredito |
|--------|----------|
| `page.tsx` com o prefetch, listada no handoff | aberta |
| `UsersListClient`: busca por e-mail, aviso de alcance e página vazia, listada no handoff | aberta, é a que mais importa. Nenhum teste prova que a tela manda o e-mail completo ao servidor e filtra o resto |
| `UserPicker` real na auditoria, nas feature flags e no topo, listada no handoff | aberta |
| `aria-checked` na pessoa escolhida | nova e aberta |
| `GET /users` com cursor de documento inexistente (`PaginationCursorError` vira `400`) | nova e aberta. O teste atual cobre só o cursor ilegível |

## Decisões

| decisão | regra | produto |
|---------|-------|---------|
| manter o texto de alcance igual em todos os seletores, mesmo onde a busca só acha usuário comum | menor impacto | sim |
| não mexer no destaque do `cmdk` antes de medir o salto | política (medir antes de afirmar) | não |
| deixar a requisição a mais na troca de pessoa, que custa uma página | menor impacto | não |
| corrigir a documentação do índice por causa do job que entrou no merge | política (documento errado se corrige ao passar por ele) | não |

## Gates

| comando | resultado |
|---------|-----------|
| `pnpm check` | 2182 arquivos, sem erro (repetido depois da correção) |
| `typecheck` de `app`, `api`, `web`, `e2e`, `@repo/sdk`, `@repo/internationalization` e `@repo/design-system` | sem erro; o de `app` foi repetido depois da correção |
| `pnpm --filter @repo/internationalization test` | 108 testes, 13 arquivos |

Os testes não rodaram nesta etapa. Nenhum segredo ou e-mail real apareceu no diff.

## Pendências de infra

Publicar os dois índices de `user` antes do merge e subir API e app juntos (`PRE-PRODUCTION.md` §1.18).

## Commits realizados

- `46fa14d3` merge de `origin/main`, com a seção dos índices renumerada para §1.18
- `b502ba21` fix(app): expose the chosen person in the user picker to screen readers
- `9bbde260` docs: require publishing the user indexes before the merge
- `4e25e637` docs: note that the admin user list loads on page open
- este arquivo, o `STATE.md` e o `handoff.md` entram em `docs(features): admin-users-pagination review`

Todos vão para `origin/feat/admin-users-pagination` no fim da etapa.
