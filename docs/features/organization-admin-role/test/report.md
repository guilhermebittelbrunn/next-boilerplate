# Relatório de QA: papel de administrador dentro da organização

Executado em 2026-12-30 sobre `feat/organization-admin-role`, só com emuladores e contas fictícias, em duas execuções.
A primeira percorreu o app. A segunda fechou os gates que faltavam, sem abrir o browser.

Não achamos defeito no código de produção nos caminhos percorridos.

## Testes

Números da segunda execução, com load average entre 30 e 300 em 8 núcleos (outros worktrees rodando testes).

| Comando | Resultado |
|---|---|
| `pnpm --filter api test` | 1ª: 249 arquivos e 3574 testes passaram, saída 1 por 3 erros "Timeout starting forks runner". 2ª: 249 arquivos, 3574 testes, sem erro |
| `pnpm --filter app test` | 2267 de 2274. 7 falhas em 5 arquivos, 6 delas com duração entre 25 e 203 s |
| os 5 arquivos que falharam, isolados (`--maxWorkers=3`) | 5 arquivos, 94 testes passaram |
| `pnpm --filter @repo/sdk test` | 15 arquivos, 67 testes |
| `pnpm --filter @repo/internationalization test` | 13 arquivos, 108 testes |
| `typecheck` de `api`, `app` e `sdk` | passaram |
| `pnpm check` | 1967 arquivos, sem erro |
| `node --test scripts/production-smoke/__tests__/limits.test.mjs` | 10 de 10, inclui "gives up after the time limit" |
| `turbo run lint typecheck test //#test:scripts --concurrency=2` | não completou: interrompido por falta de prazo |
| emulador da `api`, filtro `__tests__/organization` (1ª execução) | 4 arquivos, 28 testes |
| emulador completo da `api` (`test:emulator`) | não fechou na 1ª execução (limite de 10 min) e não rodou na 2ª |

As falhas do `app` estão em arquivos que o diff não altera (`accountSecurityForm`, `confirmEmailClient`,
`accountSignInMethodsPanel`, `accountPrivacyPanel`, `entitiesListSearch`) e não se repetiram isoladas. Tratamos como
efeito da carga. O diff também não toca `scripts/production-smoke`, onde um teste de tempo tinha falhado na 1ª execução.

Na 1ª execução, a passada do turbo também aprovou payments (21), security (65), next-config (100), generators (23) e
scripts (205). O `pnpm test` do root não rodou inteiro em nenhuma das duas; o CI precisa confirmar. Não criamos teste
novo.

Lacunas herdadas do review:

- `clearInviterEmail` com mais de 500 convites: aberta.
- `PUT` de papel com corpo grande demais: fora de escopo.
- Papel desconhecido em `removeAsManager` e `changeRole`: aberta.
- Tela real depois do 403: fechada pela passada no app (sem teste automatizado).

Uma segunda passada de `pnpm turbo run lint typecheck test --continue` rodou por cerca de 9 minutos, com load average
acima de 50, e foi interrompida sem resultado. Esses três gates seguem sem confirmação.

## Verificar no `/test`

| # | Item | Veredito |
|---|---|---|
| 1 | Rebaixado perde as ações na hora | Confirmado. `DELETE` 403, toast "Só o dono da equipe ou um administrador da organização pode fazer isso." com código de erro, menus e convites somem, nenhum `GET /organization/invitations` |
| 2 | Recusas por chamada direta | Confirmado, com os códigos esperados (lista nos critérios) |
| 3 | Falha ao atualizar | Confirmado: a página inteira vira "Um erro inesperado aconteceu" com "Tentar de novo", que recupera; o e-mail digitado se perde. Rede lenta: não medido |
| 4 | Promover e rebaixar pela tela | Confirmado, inclusive por teclado; o foco volta ao botão da linha e o toast traz o nome |
| 5 | Transferir para um administrador | Confirmado: um dono só; o antigo dono vira membro e vê "Sair da equipe" |
| 6 | 390 px em es | Confirmado com ressalva: a página não rola (390/390), o selo mede 205 px e a coluna de nome 85 px; a tabela rola por dentro (582 em 358). Contraste do selo não medido |
| 7 | Sino, trilha, atividade, `/admin`, personificação | Parcial. API confirma aviso, atividade, trilha e `403 ADMIN_FORBIDDEN`. Sino aberto em es. Telas de trilha e atividade, `/admin` e personificação não vistas |
| 8 | Convite de administrador com conta excluída | Impossível concluir nesta passada: a exclusão não foi executada (`DELETE /account` responde 405 e não seguimos o fluxo da tela). O teste unitário passou na suíte da `api` |
| 9 | Suíte completa | Parcial. `api`, `app` (com a reexecução isolada), `sdk`, i18n, `typecheck` e lint passaram. Turbo inteiro e emulador completo não fecharam |

Convidar e reenviar de ponta a ponta exigem provedor de e-mail: sem ele a rota responde `503 EMAIL_NOT_CONFIGURED`.

## Visual

- Dono em claro e escuro (pt-br), administrador em claro, rebaixado em escuro, 390 px em es (claro e escuro), en no
  desktop.
- O elemento que vence a tela é a tabela de membros; o botão "Enviar convite" é o único preenchido com o acento.
- `/impeccable audit` e `critique` não rodaram. Sem notas.
- Sugestão de design (P2): no celular, deixar o selo "Administrador de la organización" quebrar linha devolve largura à
  coluna de nome. E-mails de convite quebram a cada poucos caracteres em 390 px.

Capturas em `test/e2e/` (ignoradas pelo git). Foram ao board seis: dono claro e escuro, administrador claro, escuro do
rebaixado (rotulado "membro comum") e 390 px es em dois envios rotulados claro e escuro.

## Ambiente

- Subido: emuladores Auth 9640, Firestore 8640, Storage 9740, hub 4640, logging 4650; API 3642; app 3640.
- Reutilizado: nada. Os processos nas portas 3002 e 8080 não foram tocados.
- Derrubado: os processos acima, por PID. Os arquivos temporários do worktree foram apagados.
- Dados criados só no emulador (`qa-orgadmin-*@example.com`), que se perdem com o processo.
- Segunda execução: nenhum emulador, API ou app subido. Os processos de teste próprios foram encerrados.

Uma última tentativa do turbo inteiro, depois desses gates, foi interrompida com load average acima de 200 e não deu resultado.
