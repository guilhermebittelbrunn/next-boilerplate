# Relatório de QA: chaves de recurso ligadas pelo admin

Passada de 2026-12-23 na branch `feat/runtime-feature-flags`, com `api`, `app` e emuladores próprios.

**Veredito:** o corte de MVP da spec funciona no sistema rodando. Há um defeito P2, já aceito como decisão na revisão, e nenhum P0 ou P1. A auditoria de design do `impeccable` não rodou.

A etapa volta para implementação por causa do P2. A revisão o manteve para não mudar o fluxo de "Adicionar", mas na tela rodando o admin recebe a confirmação de um acesso que não foi dado. Correção sugerida: recusar o envio enquanto houver pessoa escolhida e não adicionada, ou incluí-la no envio. Na próxima passada, rodar também o `impeccable`.

## Defeitos

| Severidade | Onde | Problema e reprodução |
|---|---|---|
| P2 | `apps/app/.../feature-flags/(components)/FeatureFlagAccountsField.tsx` (seletor e botão "Adicionar") | Com uma conta salva, escolher outra no seletor e clicar em "Salvar" sem "Adicionar". A tela diz "Chave salva.", o nome segue no seletor, o documento não muda e a pessoa não ganha acesso |
| P3 | console do navegador em `/admin/feature-flags` | Aviso "Select is changing from uncontrolled to controlled" |

Fora do diff: com a `api` parada, abrir `/pt-br/admin/feature-flags` ou `/pt-br/admin/users` termina em `ERR_TOO_MANY_REDIRECTS`.

## Itens de "Verificar no /test"

| # | Item | Veredito e medição |
|---|---|---|
| 1 | Prazo de um minuto | **confirmado**. Chamada direta: 200 em 1,4 s depois do salvamento. App, aba aberta: 10,4 s (liberar uma conta), 8 s e 33 s (ligar para todos), 39,6 s (desligar logo após uma consulta). Uma só instância da API; o atraso entre instâncias (TTL de 15 s) não foi medido |
| 2 | Liberação por organização | **confirmado**. `user2` sem seção, sem item no índice e com 403 `FEATURE_DISABLED` |
| 3 | Transação do `save` | **confirmado**. Documento `featureFlag/playgroundExample` com `mode`, `organizationIds`, `createdAt` estável e `updatedAt`. Salvar sem mudar não alterou `updatedAt` nem criou evento; seis mudanças geraram seis eventos |
| 4 | Seletor real | **confirmado**. Busca por e-mail, escolha com Enter e com clique, "Adicionar" habilita, foco volta ao seletor. O foco depois de "Remover" não foi medido no browser; o teste de componente cobre |
| 5 | Correção do erro | **confirmado**. A mensagem e o `aria-invalid` sumiram ao adicionar |
| 6 | Correção do cache | **confirmado**. Resposta antiga ("ligada para todos") entregue 10 s depois, com o salvamento de "Desligada" no meio: o formulário continuou em "Desligada" |
| 7 | Pessoa escolhida e não adicionada | **confirmado o risco** (defeito P2 acima) |
| 8 | API fora do ar | **confirmado** no painel comum: tela de pé, seção e item do índice somem. Na tela do admin, **não verificável** pela UI (ver acima); o teste de componente cobre o erro sem formulário |
| 9 | Personificação | **confirmado**. Trocar de `user` para `user2` removeu a seção sem recarregar |
| 10 | Tela | **parcial**. Ver abaixo |

## Observações da tela

- 1440 px claro e 390 px escuro, admin e playground. Sem rolagem horizontal em 390 px (`scrollWidth` 390).
- pt-br, en e es no admin e na seção do playground. Em es a data aparece como "Revisar antes del 30 jun 2027", que exclui o dia (achado já registrado na revisão).
- E-mail de 100 caracteres sem espaço: seletor com 318 px, linha da lista quebra para 112 px de altura sem estourar.
- 100 contas: lista com 286 px visíveis, 5283 px de conteúdo, rolagem própria, "Adicionar" desabilitado. Uma organização apagada sai da lista; uma sem e-mail de dono aparece como "Conta arquivada (id)".
- Envio recusado leva o foco ao seletor.
- "Remover": 64 a 83 px por 32 px. O `hit-area` soma 6 px por lado só em `pointer: coarse`, que o navegador da medição não emula.
- O que vence a tela: o modo marcado de cada chave.
- Não medidos: contraste, `loading.tsx` com rede lenta, percurso só por teclado nos rádios, claro em 390 px.
- `impeccable` `audit` e `critique`, `sloplint` renderizado e as demais lentes de design: **não rodaram** por falta de tempo.

## Testes

| Comando | Resultado |
|---|---|
| `vitest run --config <cópia com as portas do QA>` (suíte de emulador da `api`) | 19 arquivos, 429 testes, passou |
| `pnpm turbo run lint typecheck test` | 27 de 30: `web` falhou em 2 casos de `headerSession.test.tsx` e o turbo interrompeu `app` e `api` |
| `pnpm turbo run test typecheck --filter=web` | 55 arquivos, 502 testes, passou na repetição |
| `pnpm turbo run test typecheck --filter=app --filter=api --continue` | `api`: 190 arquivos, 2883 testes, passou. `app`: 227 arquivos, 2021 testes, passou |
| `vitest run __tests__/useUpdateFeatureFlag.test.tsx` | 1 teste, passou |
| `pnpm --filter app typecheck` | sem erro, com o teste novo |
| `pnpm check` | 1555 arquivos, sem erro |

Pacotes na primeira rodada, todos verdes: `internationalization` 74, `sdk` 45, `shared` 128, `auth` 282, `design-system` 311, `security` 65, `next-config` 78, `analytics` 58.

A falha de `headerSession.test.tsx` é da `apps/web`, que o diff não toca. Aconteceu com dois servidores de desenvolvimento e os emuladores de pé, e não se repetiu.

`pnpm test` na raiz não rodou como um comando só: a parte `test:emulator` recusa quando a porta 8080 está ocupada e a 9199 livre, que era o caso (8080 de outra sessão). A suíte de emulador rodou à parte, nas portas 8180 e 9299.

### Teste novo

`apps/app/__tests__/useUpdateFeatureFlag.test.tsx` prova que uma leitura antiga da lista não sobrescreve o valor salvo. É da faixa barata. Nenhum teste de faixa cara foi criado: a transação do `save` foi conferida contra o emulador nesta passada, e as rotas já têm teste com mock.

### Lacunas herdadas

| Lacuna | Veredito |
|---|---|
| Hook `useUpdateFeatureFlag` sem teste | fechada |
| Hook `useListFeatureFlags` sem teste | aberta, prioridade baixa |
| `FeatureFlagSection` sem teste | aberta; sucesso e `FEATURE_DISABLED` vistos no browser |
| `page.tsx` do admin sem teste | aberta, prioridade baixa |
| Repositório sem teste com emulador | fora de escopo como teste automatizado; item 3 coberto à mão |
| Mensagem de erro some ao adicionar | aberta como teste; comportamento confirmado no browser |

## Ambiente

Subidos por esta passada: emuladores `auth` (9199), `firestore` (8180) e `storage` (9299) no projeto demo, `api` (3112) e `app` (3110), com configuração temporária fora do repositório. Todos derrubados, portas conferidas como livres. A 8080, de outra sessão, não foi tocada. O arquivo temporário `apps/api/zz-qa-emulator.config.mts` foi apagado.

Nenhum projeto Firebase real e nenhuma conta nova: só as do seed, que morreram com o emulador.

Os prints ficam em `test/e2e/`, fora do git. Foram enviados ao board: admin (claro, erro, escuro, 390 px escuro) e playground (claro, 390 px escuro).

Pendências de infraestrutura: nenhuma.
