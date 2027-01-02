---
id: admin-users-pagination
title: Lista de usuários do admin que aguenta crescer
status: done
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/(shared)/repositories/user.repository.ts", firestore.indexes.json, packages/sdk/src/actions/user/user/action.ts, "apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx"]
feature: admin-users-pagination
updated: 2027-01-01
---

# Lista de usuários do admin que aguenta crescer

> **Resumo**
> - **O quê:** a lista de usuários e o seletor de personificação carregam uma página por vez.
> - **Por quê:** o custo do painel do admin cresce com o total de usuários, em leituras do banco e em tempo de espera.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** nenhum; ver [Entrega](#entrega)

## Problema

Abrir a lista de usuários lê todos os perfis do banco e consulta o Firebase Auth uma vez para cada um. Com 50 pessoas
ninguém percebe; com 5.000, são 5.000 leituras e 5.000 consultas para mostrar 10 linhas. O seletor no topo do painel, que
serve para ver o produto como outra pessoa, pede a mesma lista e fica em todas as telas do admin, então o custo aparece
até em quem só abriu a auditoria. O plano gratuito do Firestore dá 50 mil leituras por dia: nesse tamanho, dez
carregamentos sem cache gastam a cota.

## O que já existe no repo

- `apps/api/(shared)/repositories/user.repository.ts:365-377`: `list()` chama `findAll()`, filtra o tipo em memória e,
  para cada perfil, chama `getUser` (`:583`).
- `apps/api/(shared)/repositories/base.repository.ts:83`: o comentário do `findAll` já avisa "Prefer `paginate` for
  anything a user can grow"; `:100` tem o `paginate` por cursor, do mais novo para o mais antigo.
- `apps/api/(shared)/lib/organization-member-profiles.ts:18`: o padrão de buscar várias pessoas com `getUsers` numa
  chamada só, em lotes de 100.
- `apps/api/(shared)/validation/pagination.schema.ts:5-6`: página de 20 itens por padrão e de 100 no máximo, o que cabe
  num lote do `getUsers`. O SDK já tem o formato de página em `packages/sdk/src/types/pagination/pagination.ts:1`.
- `apps/api/app/(routes)/users/route.ts:33-44`: o `GET /users` devolve a lista inteira. Com o admin no painel comum, só
  devolve usuários comuns, qualquer que seja o `?type=` pedido.
- `apps/app/shared/hooks/useListUsers.ts:25` tem três consumidores: a lista, o filtro da auditoria (`AuditFilters.tsx:43`)
  e o seletor do topo (`PanelNavbarControls.tsx:72`). A página da lista ainda faz a mesma busca no servidor
  (`users/(pages)/(home)/page.tsx:26`).
- `UsersListClient.tsx:270-278`: a paginação de 10 em 10 e a busca por nome ou e-mail acontecem no navegador, depois de
  tudo carregado.
- `PanelNavbarControls.tsx:124-184`: o seletor nunca fica vazio. Sem escolha salva, ele usa o primeiro usuário comum da
  lista, e a troca de ambiente fica bloqueada enquanto a lista não chega.
- `firestore.indexes.json:38-61`: três índices de `user`, nenhum com `createdAt`.
- **Lacuna:** paginação no servidor para usuários.

O [registro de auditoria](../../../specs/reference/AUDIT.md) tinha "Migrar a listagem de usuários para o cursor" como lacuna, à espera
de resolver antes a consulta por pessoa. Esta spec junta as duas partes, porque a página limita o tamanho do lote.

## Evidência de mercado

- O Admin SDK do Firebase aceita até 100 identificadores por chamada de `getUsers`; `listUsers` devolve no máximo 1.000
  por página.
- Prevalência entre starters não medida. A justificativa é o custo lido no código.
- Fonte, lida em 2026-12-24: <https://firebase.google.com/docs/auth/admin/manage-users>

## Proposta: corte de MVP

- [x] A lista de usuários carrega por página, da conta mais nova para a mais antiga, com "carregar mais", como a de
      entidades.
- [x] Cada página resolve os dados do Firebase Auth numa chamada só.
- [x] O filtro por tipo (admin ou comum) acontece na consulta ao banco, e não depois de ler todos os perfis.
- [x] O admin encontra qualquer pessoa pelo e-mail completo, mesmo fora das páginas carregadas. No painel comum, a busca
      também só devolve usuário comum.
- [x] O seletor do topo e o filtro da auditoria só buscam usuários quando abertos, por página, com a mesma busca por
      e-mail.
- [x] A personificação salva continua valendo quando a pessoa escolhida não está na primeira página, e a troca para o
      painel comum continua funcionando sem escolha salva.
- [x] Perfil cuja conta sumiu do Firebase Auth continua fora da lista, sem quebrar a paginação.

### Fora do corte

- Busca por parte do nome ou do e-mail no servidor: assunto de `server-side-list-search`, que tem card próprio.
- Ordenar por coluna: [`list-column-sorting`](../../../specs/features/list-column-sorting.md), adiada.
- Ficha detalhada da pessoa: `admin-user-overview`, que tem card próprio.
- Contar o total de resultados.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | a listagem de usuários passa a responder em páginas |
| `apps/api` | consulta por cursor, busca por e-mail e lote no Firebase Auth |
| `apps/app` | lista, filtro da auditoria e seletor do topo |
| `apps/web` | N/A |
| `packages/*` | textos da busca nos três idiomas |
| Infra/env | dois índices compostos novos em `user`, para a lista completa e para a lista filtrada por tipo, a publicar antes do deploy |

## Riscos e trade-offs

- Muda o formato da resposta de `GET /users`. Fork que chama a rota direto precisa se adaptar; vai no `CHANGELOG.md`.
- A busca por parte do nome ou do e-mail, que hoje alcança todos os usuários porque todos estão carregados, passa a
  alcançar só as páginas já trazidas. A tela precisa dizer isso, e a busca por e-mail completo cobre o resto até
  `server-side-list-search`.
- O nome e o e-mail vivem no Firebase Auth, não no Firestore. Por isso a busca do corte é por e-mail exato.
- Hoje o seletor troca a escolha salva pelo primeiro usuário quando não a encontra na lista. Com páginas, "não está na
  lista carregada" deixa de significar "não existe mais". Se a regra ficar como está, o admin passa a ver a conta de
  outra pessoa sem ter pedido.
- Uma página pode vir com menos linhas que o pedido, quando há perfil sem conta; a tela não pode ler isso como fim da
  lista.
- Sem os índices publicados, a lista inteira responde 503, não só o filtro por tipo. É o que já acontece nas outras
  listagens paginadas.
- Perfil sem `createdAt`, importado por fora da API, some da lista, porque a consulta ordena por esse campo.

## Sinais de pronto

- Com 300 usuários no emulador, abrir a lista lê uma página, não 300 perfis.
- Abrir a auditoria sem tocar no seletor não consulta a lista de usuários.
- O admin personifica uma conta antiga digitando o e-mail dela e, ao recarregar a página, continua nela.

## Perguntas em aberto

Nenhuma bloqueia o corte.

- Guardar nome e e-mail também no Firestore para permitir busca parcial? **Recomendação:** não aqui; duplicar dado pessoal
  pede sincronização e amplia o que a exclusão de conta precisa alcançar. Decidir em `server-side-list-search`.

## Entrega

Branch `feat/admin-users-pagination`. PR: pendente de merge.

| item do corte | evidência |
|---------------|-----------|
| Lista por página, da mais nova para a mais antiga, com "carregar mais" | `apps/api/(shared)/repositories/user.repository.ts:386-396`, `apps/app/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/(home)/UsersListClient.tsx:371-379` |
| Uma chamada ao Firebase Auth por página | `apps/api/(shared)/repositories/user.repository.ts:618` |
| Filtro por tipo na consulta | `apps/api/(shared)/repositories/user.repository.ts:394` |
| Busca por e-mail completo, restrita a usuário comum no painel comum | `apps/api/(shared)/repositories/user.repository.ts:401-407`, `apps/api/app/(routes)/users/route.ts:56-76` |
| Seletor e filtro da auditoria só buscam quando abertos | `apps/app/shared/components/ui/UserPicker.tsx:220` |
| Personificação salva fora da primeira página e troca sem escolha salva | `apps/app/shared/components/ui/PanelNavbarControls.tsx:125-164` |
| Perfil sem conta fica fora sem quebrar a paginação | `apps/api/(shared)/repositories/user.repository.ts:618-640`, item 6 do [`test/report.md`](test/report.md) |

O `/test` aprovou 21 critérios e nenhum falhou. Dois ficaram sem medição: o erro de índice ausente na tela e o anúncio
por leitor de tela real. Restaram três defeitos de acabamento no seletor, descritos no relatório.

Deriva: nenhuma que mude o corte.

Pendência de infraestrutura: publicar os dois índices de `user` antes do merge e subir API e app juntos
([`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md) §1.18).
