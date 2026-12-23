---
id: crud-code-generator
title: Gerador de CRUD por comando
status: done
value: alto
effort: M
audience: dx
area: [turbo/generators, packages/sdk, apps/api, apps/app, packages/internationalization]
mode: ambos
depends_on: []
contends_on: [turbo/generators/config.ts, package.json, .github/workflows/ci.yml]
feature: crud-code-generator
updated: 2026-12-23
---

# Gerador de CRUD por comando

> **Resumo**
> - **O quê:** um comando cria um recurso completo a partir do nome e dos campos.
> - **Por quê:** todo fork começa copiando `entity` em dezenas de arquivos, e esquecer um registro gera defeito.
> - **Status:** `done` · valor alto · esforço M · dx
> - **Próximo passo:** nenhum; entregue, aguardando merge

## Problema

O primeiro trabalho de quase todo fork é trocar o recurso de exemplo pelos do próprio produto. O slice de `entity` ocupa
32 arquivos fora dos testes. Além de copiar, a pessoa precisa registrar o recurso no cliente do SDK, nas rotas do painel,
nos índices e nos fluxos de dados pessoais. Parte desses registros tem teste que reprova o esquecimento; a exportação e a
exclusão de conta não têm, e ali o esquecimento deixa dado para trás.

## O que já existe no repo

- `turbo/generators/config.ts:4`: só o gerador `init`, que cria um pacote vazio. O `@turbo/gen` já está instalado
  (`package.json:37`).
- `.claude/skills/new-crud/SKILL.md`: roteiro completo, executado por um agente.
- `packages/sdk/src/client/index.ts:38`: registro manual de cada recurso.
- `apps/api/(shared)/lib/account-erasure.ts:212` e `account-export.ts:162`: etapas mantidas à mão. O formato da
  exportação também é fixo no contrato (`packages/sdk/src/types/account/account.ts:161`).
- `firestore.indexes.json`: a listagem de `entity` depende de um índice por organização, exclusão e data de criação.
- No painel, o recurso aparece em mais quatro listas: rotas e menu (`paths.ts:19`, `routes.tsx:33`), títulos de aba
  (`apps/app/shared/lib/panelTitles.ts:22`), chaves de cache (`apps/app/shared/lib/queryKeys.ts:50`) e segmentos do modo
  `single` (`packages/next-config/app-layout.ts:44`).
- `apps/app/__tests__/panelTitles.test.ts` e `appZoneContract.test.ts`: reprovam a tela nova sem título ou sem segmento.
- **Lacuna:** uma geração que dê o mesmo resultado sempre, sem agente e sem gastar tokens.

O gerador complementa a skill: cria a base repetida, e o agente trabalha só no que é próprio do recurso.

## Evidência de mercado

- Páginas lidas na descoberta de 2026-12-23, sem nota gravada em `reference/research/`. A escrita desta spec não as
  releu, porque a sessão estava sem acesso à web.
- **O sinal é fraco.** A home do Supastarter não menciona gerador. A do Makerkit diz que o kit não é um gerador de
  código, e o CLI dele cria projetos e instala plugins. A docs do Open SaaS também não cita gerador.
- O valor vem do uso interno: cada fork deste repositório repete o mesmo slice para cada recurso.
- Fontes: <https://supastarter.dev/> · <https://makerkit.dev/> · <https://makerkit.dev/llms.txt> ·
  <https://docs.opensaas.sh/>

## Proposta — corte de MVP

- [x] Um comando pergunta nome, plural e campos, e também aceita as respostas em arquivo.
- [x] Tipos de campo: texto, texto longo, número, data, seleção e liga/desliga.
- [x] Gera contrato, rotas com guard, validação, repositório, telas de lista, criação e edição e testes básicos.
- [x] O recurso nasce ligado à organização, com o mesmo controle de acesso de `entity`.
- [x] Registra o recurso no SDK, nas rotas e listas do painel, nos índices, na exportação e na exclusão de conta.
- [x] Cria as chaves nos três idiomas, com os rótulos informados, incluindo os textos dos erros da API.
- [x] Recusa nome reservado ou já usado, sem alterar arquivo algum.
- [x] O código gerado passa nos gates sem edição.

### Fora do corte

- Relação entre recursos, foto, créditos e limite por plano. `entity` tem os três últimos; o recurso gerado não herda.
- Resumo e gráfico na home do painel, que em `entity` são próprios do exemplo.
- Regerar sobre um recurso já editado: o gerador roda uma vez.
- Remover o recurso `entity` do fork.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| `packages/sdk` | nenhum no core; recebe os arquivos gerados no fork |
| `apps/api` | idem |
| `apps/app` | idem |
| `apps/web` | N/A |
| `packages/*` | nenhuma chave nova no core; no fork, traduções e o segmento do modo `single` |
| Infra/env | nenhuma; o CI passa a gerar e conferir um recurso temporário |

## Riscos e trade-offs

- Modelos envelhecem quando `entity` muda. O CI precisa gerar um recurso, rodar os gates e descartar o resultado, o que
  aumenta o tempo do job.
- Alterar arquivos existentes é a parte frágil. Se o ponto de inserção não for achado, o comando deve parar com uma
  mensagem clara, sem deixar metade do recurso criada.
- `entity` carrega foto, créditos, limite por plano e a adoção de registros anteriores às organizações. Os modelos não
  podem ser uma cópia direta dele, senão o recurso novo nasce com código que não usa.
- O gerador e a skill podem divergir. A skill passa a chamar o gerador como primeiro passo.
- O índice novo do Firestore continua exigindo publicação pelo fork. Até lá, a listagem responde
  `PAGINATION_INDEX_MISSING`, e o comando precisa avisar disso ao terminar.

## Sinais de pronto

- Num clone limpo, um comando cria `product` e a linha de gates do CI passa sem ajuste.
- A pessoa lista, cria, edita e exclui um `product` no painel, nos três idiomas.
- Excluir a conta de quem é dono da organização remove os registros do recurso gerado. O que a pessoa criou na
  organização de outro dono continua lá, como em `entity`.
- A exportação da conta traz os registros do recurso gerado que a pessoa criou.
- Rodar o comando de novo com o mesmo nome não muda nenhum arquivo.

## Perguntas em aberto

Nenhuma impede o `/analyze`: sem resposta sua, vale a recomendação.

- Estender o `turbo gen` ou criar um script? — **recomendação:** estender o `turbo gen`, que já está instalado.
- De onde vêm as traduções? — **recomendação:** a pessoa informa os três rótulos; sem resposta, o comando avisa o que
  falta.
- O recurso pode pertencer à pessoa? — **recomendação:** só organização no corte.
- A exclusão oferece "Desfazer", como em `entity`? — **recomendação:** sim, porque o repositório base já traz a
  restauração e o CRUD gerado se comporta como o de exemplo.

## Conferência da entrega

Conferida em 2026-12-23 na branch `feat/crud-code-generator`. PR: pendente de merge.

| Item do corte | Evidência |
|---|---|
| Comando que pergunta ou lê arquivo | `turbo/generators/config.ts:55`, `package.json:29` |
| Seis tipos de campo | `turbo/generators/crud/answers.ts:14` |
| Contrato, rotas com guard, validação, repositório, telas e testes | `turbo/generators/crud/templates/sdk.ts:18`, `api.ts:275`, `api.ts:390`, `appPages.ts:3`, `tests.ts:302` |
| Recurso da organização | `turbo/generators/crud/templates/api.ts:141` e `api.ts:275` (`requireOrganizationApi`) |
| Registro no SDK, painel, índices, exportação e exclusão | `turbo/generators/crud/registrations.ts:18` |
| Chaves nos três idiomas e textos de erro | `turbo/generators/crud/templates/i18n.ts:146`, `registrations.ts:330` |
| Recusa de nome reservado ou usado | `turbo/generators/crud/usedNames.ts:243`, `runCrud.ts:40` |
| Código gerado passa nos gates | `scripts/crud-check.mjs`, `.github/workflows/ci.yml:246`; `crud:check` medido no `/review` |

`/test`: gates 32/32, `test:emulator` 413/413 e telas, exportação e exclusão de conta percorridas numa cópia. Não
verificados: admin personificando, modo `simple`, `pnpm build` com recurso gerado e tempo do job `generator` no
GitHub Actions. Nenhuma deriva de escopo encontrada.

Pendência de infra: cada recurso gerado no fork acrescenta um índice do Firestore a publicar
([`docs/PRE-PRODUCTION.md`](../../PRE-PRODUCTION.md)).

