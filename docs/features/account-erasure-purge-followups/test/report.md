# Relatório de QA: pendências de expurgo na exclusão e na confirmação do e-mail

Branch: `fix/cycle-backlog-2026-12-02` (não protegida). Data: 2026-12-02.

O diff toca só duas rotas da `apps/api`, seis arquivos de teste e `docs/ROPA.md`. Não há superfície de UI, então
não subi `app`, `web` nem `api` e não abri browser. A medição em runtime foi feita contra o emulador do Firestore,
chamando os handlers das rotas com os repositórios reais.

## Cobertura

| comando | resultado |
|---------|-----------|
| `pnpm --filter api test` | 167 arquivos, 2595 testes, todos passaram |
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm test` (raiz, sem `--force`, JDK 21 no `PATH`) | 15 tasks, 15 com sucesso, 13 do cache. `api:test` 2595/2595 (cache miss), `api:test:emulator` 16 arquivos e 348 testes, `app:test` 1726, `web:test` 365, `@repo/internationalization:test` 67, demais pacotes todos verdes |
| sonda no emulador (descartada, ver abaixo) | 2 testes, os 2 passaram |

Não rodei `pnpm check` de novo: só criei e apaguei um arquivo temporário de teste, e o `/review` já mediu 1342
arquivos sem correção sobre o mesmo diff de produção. A paridade de i18n entrou no `pnpm test` da raiz (67 testes),
embora o diff não tenha chave nova.

Não criei teste permanente. Os oito casos novos de rota que o `/develop` escreveu cobrem chamada, uid, falha
tolerada, as duas falhas juntas, recusas sem purge e conta sem perfil.

## Critérios de aceite

| critério | status | meio |
|----------|--------|------|
| O arquivamento pelo admin apaga o documento do segundo fator | ✅ aprovado | rota (`usersAdminArchiveAccess.test.ts`) e sonda no emulador |
| Falha ao apagar o segundo fator não derruba o arquivamento | ✅ aprovado | rota |
| As recusas do `DELETE` não apagam nada | ✅ aprovado | rota |
| A confirmação pelo link apaga o documento do código de confirmação | ✅ aprovado | rota (`authEmailVerification.test.ts`) e sonda no emulador |
| A confirmação pelo link apaga o código mesmo sem perfil | ✅ aprovado | rota e sonda (o caso da sonda não tinha perfil e o log `[audit] subject-not-found` apareceu) |
| Falha ao apagar o código não derruba a confirmação pelo link | ✅ aprovado | rota |
| Código recusado ou de outro tipo não apaga nada | ✅ aprovado | rota |
| A ROPA descreve o que o código faz | ✅ aprovado | leitura conferida contra o código (abaixo) |
| Nenhum contrato muda para quem consome a API | ✅ aprovado | leitura do diff e suíte inteira verde |

## Decisões de custo de teste

- `DELETE /users/[id]` e `POST /auth/email-verification/confirm`: o teste de rota com `vi.mock` prova o
  comportamento da rota. O que ele não prova é que `purgeByUid` apaga o documento certo no Firestore, porque o
  repositório do segundo fator chaveia o documento por `encodeURIComponent(uid)` e o mock nunca passa por ali.
- Para medir isso uma vez, escrevi uma sonda temporária (`apps/api/__tests__/zzQaPurgeProbe.emulator.test.ts`) que
  chamou os dois handlers contra o emulador, com os repositórios reais e só o guard, a revogação no Auth, a trilha e
  o Identity Toolkit simulados. Rodei só esse arquivo e apaguei em seguida. Não deixei teste permanente da faixa
  cara: o `delete()` não tem lógica própria e um teste no CI repetiria, a cada PR, o que a medição já respondeu.

## Verificar no `/test`

1. `userSecondFactor/<uid>` some quando o admin arquiva a conta: **confirmado**. Na sonda, criei um perfil comum,
   iniciei a configuração do segundo fator com `startSetup` (status `started`, documento presente) e gravei um
   documento de código. O `DELETE` respondeu `204`; depois disso `userSecondFactor/<uid codificado>` e
   `emailVerificationCode/<uid>` não existiam mais e `hasArchivedProfile(uid)` voltou `true`. Usei o documento da
   configuração pendente, não o fator ligado; o purge apaga o documento inteiro, então o estado do fator não muda o
   resultado.
2. `emailVerificationCode/<uid>` some depois da confirmação pelo link: **confirmado**. Na sonda, gravei o documento
   para dois uids e simulei o Identity Toolkit devolvendo `localId` do primeiro. A rota respondeu
   `200 {"data":{"confirmed":true}}`, o documento do primeiro sumiu e o do segundo continuou lá. Não usei um `oobCode`
   real porque o emulador do Auth não estava na conta; o que a sonda prova é o trecho depois do provedor.
3. A suíte da `api` passa inteira: **confirmado**. 2595/2595 em `pnpm --filter api test` e no `pnpm test` da raiz,
   mais 348/348 no `test:emulator`.

A ROPA também foi conferida contra o código: `account-erasure.ts:245-246` apaga os dois documentos na exclusão pela
pessoa; `user-second-factor.repository.ts` apaga o documento no `disable` (transação, `tx.delete`); a confirmação pelo
código apaga em `code/confirm/route.ts:97`; e `docs/SECURITY.md:14` tem o item "Verificação em duas etapas" com
AES-256-GCM, uid como dado autenticado e HMAC-SHA256 nos 10 códigos.

## Evidência

Não há screenshot: a entrega não tem tela. A saída da sonda foi `Test Files 1 passed (1)`, `Tests 2 passed (2)`,
com o `firebase emulators:exec` subindo Firestore e Storage e saindo com `Script exited successfully (code 0)`.

## Ambiente

- Subi os emuladores de Firestore e Storage duas vezes, sempre por `firebase emulators:exec` (a sonda e o
  `test:emulator` do `pnpm test`), que derruba o que sobe ao terminar. Antes, as portas 8080, 9199, 4001, 4400 e
  4500 estavam livres; depois de cada execução, continuavam livres.
- Não reutilizei nada do usuário e não subi `app`, `web`, `api` nem o emulador do Auth.
- O JDK 21 veio de `JAVA_HOME=/opt/homebrew/opt/openjdk@21`; o `java` do `PATH` é o 17.

## Lacunas

| lacuna herdada | veredito |
|----------------|----------|
| Sem teste contra o emulador para os dois purges | fechada como medição única (sonda descartada); continua sem teste permanente, por decisão de custo |
| Configuração pendente do segundo fator nunca concluída fica sem expurgo próprio | fora de escopo; a ROPA descreve o comportamento |
| Texto da ROPA conferido só por leitura no `/develop` | fechada; conferi de novo contra o código, e a sonda mostrou o documento pendente sumindo no arquivamento, como o registro 1 diz |

O que fica sem medir: a confirmação pelo link com um `oobCode` emitido de verdade pelo Firebase Auth. O trecho do
provedor não mudou nesta entrega.

## Estado de dev alterado

Nenhum. Não criei conta de QA nem toquei no projeto Firebase de dev. Os documentos da sonda viveram só no emulador
(projeto `demo-next-boilerplate`), foram limpos no `afterAll` e o emulador foi encerrado em seguida.
