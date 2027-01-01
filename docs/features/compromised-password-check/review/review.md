# Recusar senha comum ou vazada: revisão

Revisão de `git diff origin/main...HEAD` (54 arquivos) contra `docs/review-checklist.md`, em 2026-12-29.

**Veredito: aprovada, sem bloqueante.** Os cinco itens do corte da spec estão no código. As correções desta etapa tocam
dois arquivos de teste e uma tabela de documentação; nenhuma muda o comportamento do produto.

## Branch

`feat/compromised-password-check`, nomeada pelo board e reutilizada. O regex de validação passou
(`branch OK: feat/compromised-password-check`). Sem `project` porque o diff toca vários apps.

## Corte da spec

| Item | Onde está | Situação |
|---|---|---|
| Senha comum recusada nos cinco pontos, sem rede | `apps/api/(shared)/lib/compromised-password.ts:12-14` testa a lista antes da consulta. Chamada em `auth/sign-up/route.ts`, `auth/password/reset/route.ts`, `account/password/route.ts`, `account/password/set/route.ts` e `users/route.ts` | cumprido |
| Senha vazada recusada; falha ou demora deixa passar | `apps/api/(shared)/lib/pwned-passwords.ts:39-64` | cumprido na leitura; o tempo limite no app rodando fica para o `/test` |
| Consulta nasce ligada, com variável para desligar; lista sempre ativa | `pwned-passwords.ts:10-12`, `apps/api/env.ts` | cumprido |
| Motivo no campo, nos 3 idiomas, com código próprio | `AUTH_PASSWORD_COMPROMISED` em `apiErrors` e `packages/shared/utils/helpers/passwordRefusal.ts` nas seis telas | cumprido na leitura; falta ver no navegador |
| Recusa não consome o link de redefinição | `auth/password/reset/route.ts:30-33`, antes de `identityResetPassword` | cumprido |

Um desvio da tabela de impacto da spec: a lista mora em `apps/api`, não em `packages/shared`. O corte não pede o
contrário, e assim nenhuma tela consegue importá-la.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟡 | `users/(hooks)/useUserCrud.tsx:55-61`, `account/(hooks)/useAccountMutations.tsx:52-58`, `account/(hooks)/useSignInMethodMutations.tsx:47-53` | O hook cala a recusa e conta com o `onError` do `mutate`, que o React Query não chama se a tela desmontar. Na criação pelo admin o botão "Voltar" fica ativo durante o envio (`apps/app/shared/components/ui/Footer.tsx:58`), então quem sai antes da resposta não fica sabendo que a conta não foi criada. Antes do diff, saía um toast | mantido (R1) |
| 🟡 | `apps/api/__tests__/pwnedPasswords.test.ts` | Nenhum teste confere o `signal` passado ao `fetch`. Se alguém apagar o limite de 2 s, a suíte continua verde | lacuna para o `/test` |
| 🟢 | `apps/api/__tests__/usersRoute.test.ts:33` | O mock novo entrou entre um comentário e o mock que ele explica, e o comentário passou a descrever a coisa errada | corrigido |
| 🟢 | `apps/app/__tests__/passwordRefusalScreens.test.tsx` | `afterEach(cleanup)` repetido; o `vitest.setup.ts` da `app` já faz isso (§6 do checklist) | corrigido |
| 🟢 | `docs/SUBPROCESSORS.md`, tabela "DPA aceito em" | Faltava o Have I Been Pwned, que nasce ligado em todo fork | corrigido |
| 🟢 | `packages/shared/utils/helpers/passwordRefusal.ts:27` | O texto no campo leva o identificador da requisição, como os toasts. Num erro que a pessoa resolve sozinha isso é ruído, e pode quebrar feio numa coluna estreita | mantido (R2); olhar no `/test` |
| 🟢 | `apps/api/scripts/create-dev-admin.mjs:71`, `:79` | O script grava pelo Admin SDK e aceita senha comum, inclusive num projeto real com `--allow-real-project` | fora do corte; registrado (R3) |

## Segurança

Skill `security-audit` em modo de orientação, só leitura. Nenhum achado.

- **O que sai para fora.** Só os 5 primeiros caracteres do SHA-1, por HTTPS e para um host fixo no código. Nada que a
  pessoa digita chega à URL além desse prefixo hexadecimal.
- **Log e observabilidade.** A falha registra `requestId` e `http-<status>` ou `error.name`. Mensagem de erro, URL,
  prefixo, hash e senha ficam de fora. O `catch` impede que a exceção chegue ao `onRequestError`, que alimenta o coletor
  de erros.
- **Falha aberta.** Rede, status fora de 2xx e tempo esgotado devolvem `false`. A leitura do corpo está dentro do `try`
  e sob o mesmo `AbortSignal`. Medi o comportamento do `fetch` do Node 22.13 com um servidor local que manda o cabeçalho
  e trava o corpo: `text()` rejeitou com `TimeoutError` em 309 ms para um limite de 300 ms. Um 503 com corpo pendente
  não gerou rejeição sem tratamento. O `fetch` do Next 16.4.6 repassa o `signal` (`patch-fetch.js:675-679`).
- **Ordem.** O limite por endereço roda no proxy, antes da rota: orçamento estrito nas quatro rotas de pessoa, padrão
  em `POST /users`. Os guards rodam antes nas rotas autenticadas. A recusa sai antes de qualquer chamada ao Firebase,
  então não revela se o e-mail existe nem se a senha atual estava certa.
- **Normalização.** A comparação com a lista usa minúsculas. O hash e a senha gravada usam o que a pessoa digitou, sem
  aparar espaço.
- **Limite conhecido.** Quem chama o Firebase direto com a chave pública não passa pela checagem. `PRE-PRODUCTION.md`
  declara isso.

## Lista de senhas

Conferida por script contra o arquivo de origem. Baixei `Pwdb_top-10000.txt` da tag 2026.2 do SecLists e o sha256
bateu com o do cabeçalho. A lista tem 3.921 entradas, todas únicas, em minúsculas e com 8 caracteres ou mais, sem barra
invertida, crase ou `${` que quebrasse a template string. A única diferença para a origem é `@gmail.com.mx`, retirada de
propósito. A senha das contas de exemplo do E2E não está nela.

## Interface

`web-design-guidelines` nas seis telas: erro junto do campo, foco no primeiro erro, `autocomplete="new-password"` e
nenhum campo desabilitado durante o envio. Nada a mudar. O `sloplint` repetiu o resultado do handoff, 4 `FAIL` da regra
26a, dispensados: os estados de foco vêm do `Button` e do `Input` do design system, e o diff não toca em classe. O
handoff lista as skills de design e o motivo das que pulou.

## Correções aplicadas

- `apps/api/__tests__/usersRoute.test.ts`: o mock de `pwned-passwords` foi para cima do comentário sobre organização.
- `apps/app/__tests__/passwordRefusalScreens.test.tsx`: saiu o `afterEach(cleanup)` e os imports dele.
- `docs/SUBPROCESSORS.md`: linha do Have I Been Pwned na tabela de DPA aceito, com `[FORK]`.

## Raio de impacto

- As cinco rotas ganham uma resposta `400 AUTH_PASSWORD_COMPROMISED`. `packages/sdk` não muda e deixa o erro passar cru.
  Os consumidores são as seis telas, todas atualizadas.
- Nenhum outro caminho da API grava senha: as demais chamadas a `updateUser` mexem em nome, e-mail, foto ou bloqueio.
- Todo fork que atualizar passa a fazer uma chamada externa por senha nova, sem configurar nada. `SUBPROCESSORS.md`,
  `ROPA.md`, `SETUP.md` e `FORKING.md` dizem isso.
- Todos os testes que importam as cinco rotas mockam a consulta ou o `fetch`. Os `*.emulator.test.ts` não as importam.

As docs do diff batem com o código: número de entradas, limite de 2 s, prefixo de 5, `Add-Padding`, nome do log,
variável e contagem de 14 serviços em 10 empresas.

## Decisões tomadas

| # | Decisão | Regra | De produto? |
|---|---|---|---|
| R1 | Aceitar que a recusa se perde se a tela desmontar durante o envio. Corrigir pediria mudar o contrato dos três hooks | menor impacto | não |
| R2 | Manter o identificador da requisição no texto do campo, porque `handleClientError` é o formatador único do repo | padrão do repo | sim |
| R3 | Deixar `create-dev-admin.mjs` sem a checagem | spec (o corte lista cinco pontos) | não |

## Verificar no `/test`

1. **Corpo que trava.** Subir a API sem host de emulador de Auth e com um serviço falso que manda o cabeçalho e não
   termina o corpo. O cadastro deve concluir em cerca de 2 s a mais e registrar `reason=TimeoutError`. Um teste de
   unidade com `ReadableStream` que nunca fecha também serve.
2. **Redefinição no emulador.** Enviar "12345678" duas vezes, depois uma senha aceita com o mesmo link, e entrar com
   ela.
3. **As seis telas** em claro, escuro e 390 px, nos 3 idiomas: texto com o identificador da requisição nas colunas da
   troca, da primeira senha e da criação pelo admin; foco visível no campo; nenhum toast.
4. **Primeira senha em conta só Google.** O foco volta ao campo depois que a janela do provedor fecha, e a segunda
   tentativa reabre a janela.
5. **Troca recusada** não encerra a sessão.
6. **"Voltar" durante o envio** na criação pelo admin com senha recusada: confirmar que nada avisa (R1).
7. **Login com conta antiga** de senha comum, criada pelo Admin SDK no emulador.
8. **Log da API** depois dos fluxos: procurar as senhas digitadas.
9. **Lista fora do navegador.** Depois de `pnpm build`, procurar uma entrada incomum da lista em
   `apps/app/.next/static` e `apps/web/.next/static`.
10. **`PWNED_PASSWORDS_ENABLED="false"`** com a API no ar e sem emulador: nenhum pedido sai, e "12345678" segue
    recusada.
11. **Consulta real** com uma senha vazada fora da lista. O handoff mediu num teste já removido.
12. **`pnpm e2e` e `test:emulator`** com as portas livres. O handoff não rodou nenhum dos dois.

## Lacunas de teste

O handoff não listava lacunas. As que encontrei, todas abertas:

- `pwnedPasswords.test.ts` não confere o `signal` nem o corpo que trava. É a mais importante, porque o limite de 2 s é
  o que segura o cadastro.
- Nenhum teste prova que uma senha comum é recusada sem chamar a consulta. Uma asserção
  `expect(isPwnedMock).not.toHaveBeenCalled()` nos casos de "12345678" resolve.
- Nenhum teste de rota junta `PWNED_PASSWORDS_ENABLED="false"` com a recusa pela lista local.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | 1.972 arquivos, sem erro (rodado de novo depois das correções) |
| `typecheck` de `api`, `app`, `web`, `@repo/shared` e `@repo/internationalization` | sem erro nos cinco |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes, todos passam |

A suíte inteira não foi rodada aqui. Os dois arquivos de teste alterados nesta etapa rodaram antes do commit, junto com
`pwnedPasswords.test.ts`: 28 testes na `api` e 6 na `app`, todos passam.

## Infraestrutura

Nada obrigatório. A API precisa de saída HTTPS para `api.pwnedpasswords.com`; sem ela, só a lista local vale. Cada fork
cita o serviço na política de privacidade e preenche país e contrato em `SUBPROCESSORS.md`, ou desliga a consulta.

## Plano de commits

O código da feature já está commitado. Faltam as correções:

1. `test(api): keep the organization mock next to its comment`: `apps/api/__tests__/usersRoute.test.ts`
2. `test(app): drop the redundant cleanup from the password refusal test`:
   `apps/app/__tests__/passwordRefusalScreens.test.tsx`
3. `docs: add Have I Been Pwned to the signed DPA table`: `docs/SUBPROCESSORS.md`
4. `docs(features): compromised-password-check`: `docs/features/compromised-password-check/review/review.md` e
   `docs/features/compromised-password-check/STATE.md`

Título da PR: `feat: refuse common and leaked passwords`

## Commits realizados

- `da6c9765` test(api): keep the organization mock next to its comment
- `3ef2d3b0` test(app): drop the redundant cleanup from the password refusal test
- `3f5b4efe` docs: add Have I Been Pwned to the signed DPA table

O commit `docs(features): compromised-password-check` leva este arquivo e o `STATE.md`. Os quatro vão para
`origin/feat/compromised-password-check` no fim da etapa.
