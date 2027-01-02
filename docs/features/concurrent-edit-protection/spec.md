---
id: concurrent-edit-protection
title: Aviso quando outra pessoa já alterou o registro
status: done
value: alto
effort: M
audience: produto
area: [apps/api, apps/app, packages/sdk, packages/internationalization]
mode: ambos
depends_on: []
contends_on: ["apps/api/(shared)/repositories/base.repository.ts"]
feature: concurrent-edit-protection
updated: 2026-12-30
---

# Aviso quando outra pessoa já alterou o registro

> **Resumo**
> - **O quê:** quem salva um registro que mudou desde que a tela abriu recebe um aviso e decide o que fazer.
> - **Por quê:** numa organização com mais de uma pessoa, a última gravação apaga a anterior em silêncio.
> - **Status:** `done` · valor alto · esforço M · produto
> - **Próximo passo:** nenhum; a entrega está registrada no fim deste arquivo, com o [plano](analyze/plan.md)

## Problema

Duas pessoas da mesma organização abrem o mesmo registro. A primeira corrige o nome e salva. A segunda, com a tela
aberta há dez minutos, muda a descrição e salva. O formulário envia todos os campos, então o nome antigo volta. As duas
viram "salvo com sucesso", e a correção da primeira sumiu. O mesmo acontece com uma pessoa só, em duas abas.

Sem tratamento, cada recurso criado a partir do CRUD de exemplo herda essa perda de dado.

## O que já existe no repo

- `apps/api/(shared)/repositories/base.repository.ts:277`: o `update` grava os campos recebidos e um `updatedAt` novo,
  sem comparar com a versão que a pessoa leu.
- `apps/api/app/(routes)/entities/[id]/route.ts:44` e `:85`: a rota lê o registro para conferir a organização e grava
  em seguida, em duas operações separadas.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud.tsx:79`: a edição monta o corpo
  com todos os campos do formulário.
- `packages/sdk/src/types/entity/entity.ts:29`: `updatedAt` já chega ao cliente.
- `apps/api/(shared)/repositories/base.repository.ts:247`: o repositório já usa transação para conferir e gravar no
  mesmo passo (restauração dentro do limite do plano). A técnica é conhecida no projeto.
- `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx:70`: a edição
  já avisa quem tenta sair com mudança não salva. Esse aviso não cobre a mudança feita por outra pessoa.
- **Lacuna:** a escrita não sabe qual versão a pessoa editou, e a tela não tem o caso de conflito.

## Evidência de mercado

- A RFC 9110, seção 13, descreve requisições condicionais como meio de evitar o problema da "atualização perdida", e o
  `If-Match` é o cabeçalho para isso. Consultada em 2026-12-23.
- A documentação do Firestore diz que uma transação roda de novo quando há edição concorrente no documento lido.
  Consultada em 2026-12-23.
- Prevalência entre starters: não medida. A justificativa é integridade de dado, e as organizações com vários membros
  já existem no core.
- Fontes: <https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1> ·
  <https://firebase.google.com/docs/firestore/manage-data/transactions>

## Proposta: corte de MVP

- [x] Ao salvar a edição de `entity`, a API recusa com conflito quando o registro mudou depois da leitura da pessoa.
- [x] A conferência e a gravação acontecem no mesmo passo: duas gravações simultâneas nunca passam as duas.
- [x] A tela mostra um diálogo com duas saídas: carregar a versão atual (descarta o que foi digitado) ou salvar por
  cima. As duas existem para todo mundo que pode editar o registro.
- [x] Enquanto a pessoa decide, nada do que ela digitou se perde.
- [x] A capacidade mora no repositório base, para que um recurso novo a use sem escrever a regra de novo.
- [x] Quem chama a API sem informar a versão continua funcionando como hoje.

### Fora do corte

- Mostrar campo a campo o que mudou, ou juntar as duas versões: exige uma tela própria por recurso.
- Presença em tempo real ("fulano está editando"): pede conexão aberta. O registro de auditoria já lista a presença
  em tempo real como fora do corte de `user-activity-tracking`.
- Conta, preferências e usuários do admin: raramente têm duas pessoas editando; entram se um fork pedir.
- O interruptor de ativar e desativar da listagem, que envia um campo só.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | versão opcional no pedido de atualização de `entity` |
| `apps/api` | conferência no repositório base e na rota de atualização; um código de erro novo |
| `apps/app` | diálogo de conflito na edição de `entity` |
| `apps/web` | N/A |
| `packages/*` | textos nos 3 idiomas e o código em `apiErrors` |
| Infra/env | nenhuma |

## Riscos e trade-offs

- A precisão do `updatedAt` precisa sobreviver à ida e volta em texto. A API grava e devolve milissegundos, mas um
  documento escrito por fora dela pode ter mais casas. Se a comparação não usar a mesma forma dos dois lados, aparece
  conflito falso.
- Uma leitura a mais por gravação, dentro da transação. O custo cresce com o número de edições, não de registros.
- Depois de salvar, a tela precisa passar a usar a versão nova; do contrário, o próximo salvamento acusa conflito com a
  própria pessoa. O interruptor da listagem traz o mesmo risco: ele muda o `updatedAt` no servidor, mas atualiza só o
  `enabled` no cache da tela (`useEntityCrud.tsx:154`).
- A edição refaz o formulário sempre que chega uma leitura nova do registro (`EditEntityClient.tsx:74`). Buscar a
  versão atual antes da escolha apagaria o que a pessoa digitou.
- "Salvar por cima" apaga a mudança da outra pessoa, agora com aviso. O diálogo precisa dizer isso com clareza.
- A troca de foto apaga o arquivo antigo depois da gravação. Um conflito não pode apagar arquivo nenhum.

## Sinais de pronto

- Com o mesmo registro aberto em duas abas, salvar nas duas mostra o aviso na segunda.
- "Carregar a versão atual" traz os valores da primeira; "salvar por cima" grava os da segunda.
- Salvar, reabrir o mesmo registro e salvar de novo não mostra aviso.
- Ligar ou desligar o registro na listagem e, em seguida, editar e salvar não mostra aviso.
- Um teste com duas gravações simultâneas prova que só uma passa.

## Perguntas em aberto

Nenhuma. A proposta perguntava se "salvar por cima" deve existir para todos. Vale a recomendação dela: sim, porque sem
essa saída a pessoa perde o que digitou.

## Entrega

Conferido em 2026-12-30 na branch `feat/concurrent-edit-protection`. PR: pendente de merge.

| Item do corte | Evidência |
|---------------|-----------|
| A API recusa com conflito quando o registro mudou | `apps/api/app/(routes)/entities/[id]/route.ts:46`, `route.ts:147` |
| Conferência e gravação no mesmo passo | `apps/api/(shared)/repositories/base.repository.ts:513`, `base.repository.ts:524` |
| Diálogo com as duas saídas, para quem pode editar | `apps/app/shared/components/ui/EditConflictDialog.tsx:79` |
| O que foi digitado se mantém enquanto a pessoa decide | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/edit/[id]/EditEntityClient.tsx:134` |
| A capacidade mora no repositório base | `apps/api/(shared)/repositories/base.repository.ts:502` |
| Quem não informa a versão continua como antes | `apps/api/app/(routes)/entities/[id]/route.ts:142` |

`/test`: 16 critérios aprovados, nenhum reprovado, nenhum sem verificação. Detalhes em [`test/report.md`](test/report.md).

Deriva: o diálogo ganhou um terceiro botão, "Continuar editando"; o gerador de CRUD passou a criar a mesma proteção; o
campo de foto fica travado durante o salvamento. O corte não perdeu item.

Pendências de infra: nenhuma.
