# Avisos de segurança da conta por e-mail: handoff do desenvolvimento

Plano: `analyze/plan.md`. Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é
`apps/api/app/(routes)/`.

## Blueprint e arquivos

| Item do plano | Arquivos |
|---|---|
| §13 textos | `packages/internationalization/translations/packages/email/index.ts`, ramo `securityAlert` em pt-br, en e es |
| §14 template | `packages/email/templates/security-alert.tsx`, `templates/previews/security-alert.{en,es}.tsx`, `preview-data.ts`; testes `emailCopy`, `previews`, `templates` |
| §15 envio | `(shared)/lib/security-alerts.ts`; teste `securityAlerts.test.ts` |
| §16 vínculo sem repetição | `(shared)/lib/sign-in-method-link-alert.ts`; teste `signInMethodLinkAlert.test.ts` |
| §17 sessão e dispositivo | `(shared)/mappers/session.mapper.ts`, `repositories/session.repository.ts`, `lib/new-device-alert.ts`, `lib/session-tracker.ts`, `lib/resolve-api-actor.ts`; testes `newDeviceAlert`, `sessionTrackerNewDevice`, `newDeviceClaim.emulator` |
| §18 rotas | `routes/account/password`, `password/set`, `auth/password/reset`, `account/sign-in-methods/linked`, `sign-in-methods/[id]`, `second-factor/enable`, `second-factor/disable`, `auth/second-factor/verify` |
| §19 documentação | `docs/SECURITY.md`, `ROPA.md`, `SUBPROCESSORS.md`, `PRE-PRODUCTION.md`, `FORKING.md` |

## Contrato e raio de impacto

- `packages/sdk`, `apps/app` e `apps/web` não mudaram. Nenhuma rota nova, guard, payload, resposta ou `error.code`,
  então não há entrada nova em `apiErrors`.
- `SessionRecord` ganhou `newDeviceCheckRequired` e `newDeviceCheckedAt` (interno da API).
- `SessionTrackInput` ganhou `requestId` opcional.
- `trackSession` passou a importar `new-device-alert`. Teste que importa o tracker sem mockar esse módulo pode cair
  na validação de env: foi o que aconteceu com `accountSessionsRoute.test.ts`, já ajustado.

## Desvios do plano

- `SessionSeenInput.newDeviceCheckRequired` é opcional no tipo, como `secondFactorRequired`. O documento continua sem o
  campo quando o valor é falso.
- Se a leitura do perfil **lançar** durante a verificação de dispositivo, o aviso não sai e fica o log
  `new-device-check-failed`. É o que a §5 chama de falha depois do claim. A regra de "idioma padrão quando o perfil
  falha" vale nos outros eventos.
- O teste de emulador ficou em arquivo próprio, `newDeviceClaim.emulator.test.ts`.

## Decisões tomadas

As 14 da §9 do plano foram seguidas sem mudança. Decisões desta etapa:

| Decisão | Regra | Visível |
|---|---|---|
| Textos en e es escritos aqui, no tom de `emailChangeNotice`; o segundo fator tem o nome que a tela de conta usa ("verificação em duas etapas", "Two-step verification", "verificación en dos pasos") | repo_pattern | sim |
| Sem passada de `hallmark`: o plano (§8) define o e-mail como variação de `email-change-notice.tsx` | spec | não |
| Perfil que lança na verificação de dispositivo não envia | least_impact | não |

## Atalhos deliberados

- `deliverSecurityAlert` não repete envio que falhou. Se os avisos precisarem de entrega garantida, o caminho é uma fila.
- `claimNewDeviceCheck` é seguido de `listByUid` sem limite, uma leitura por sessão da conta. Reavaliar se a coleção
  `session` ganhar expiração ou se o histórico por conta crescer.
- A repetição de vínculo olha só os 50 eventos mais recentes. Com mais que isso entre os dois vínculos, sai um e-mail a
  mais.

## Design

Superfície única: o e-mail. `sloplint` com `--scope component` nos três `.tsx` novos: 0 `FAIL`, 0 `REFLEX`, 0 `WARN`.
Sem tela ou componente de app, então não há bloco de escolhas da `hallmark`.

| Skill | Resultado |
|---|---|
| `break-ui` | renderização temporária em texto puro com endereço longo no lugar do nome e sistema nulo, em pt-br e es: frase sem lacuna e `overflow-wrap` no HTML. O alternador de dados da skill não se aplica a e-mail |
| `web-design-guidelines` | leitura de `security-alert.tsx` contra as regras: data por `Intl`, link sublinhado, texto longo quebra. Nada a mudar |
| `thinkui-anti-slop` | gate abaixo; etapa de evidência pulada (sem chave) |
| `anti-ui-slop` | propósito e hierarquia do plano mantidos; nada a mudar |
| `emil-design-eng` | pulada: cliente de e-mail não tem press, hover nem foco que o template controle |
| `frontend-design`, `ui-ux-pro-max`, `design-taste-frontend-v1` | puladas: o desenho segue o template vizinho |
| skills de movimento, `ask-sonner`, `pick-ui-library`, `mobile-native` | puladas: não há animação, toast, biblioteca nova nem tela |

Gate:

1. Específico: os textos falam dos eventos de conta deste produto; o layout é o dos demais e-mails.
2. Evidência: pulada, sem chave.
3. Estados: com e sem links e com e sem sistema, por teste. Carregando e vazio não se aplicam.
4. Conteúdo: nomes de exemplo só em `preview-data.ts`.
5. Hierarquia: o título com o nome é o maior; o conselho é o segundo destaque. O plano pedia "o que mudou" como
   elemento principal, e isso está no assunto e na primeira frase. A verificar no preview.
6. Limites: nenhum cliente de e-mail nem o preview da porta 3003 foi aberto.

## Validação

| Comando | Resultado |
|---|---|
| `pnpm turbo run lint typecheck test` | 30 de 30 tarefas, sem cache; `api` 188 arquivos de teste, `app` 222, `web` 55 |
| `pnpm --filter api test` | 188 arquivos, 2883 testes |
| `pnpm --filter @repo/email test` | 8 arquivos, 311 testes |
| `pnpm --filter @repo/internationalization test` | 74 testes (paridade) |
| `pnpm check` | exit 0 |
| `newDeviceClaim` e `secondFactorTransactions` contra um Firestore emulator próprio na porta 8187 (JDK 21) | 3 testes passaram |

`pnpm test:emulator` completo **não rodou**: a porta 8080 está com o emulador de outro worktree, só Firestore, e o
script recusa meio conjunto. O processo alheio não foi derrubado. O emulador próprio e a config temporária foram
removidos depois.

Comportamento medido, sempre com mocks: cada rota agenda o evento no sucesso e nada nas recusas (`account*Route`,
`authPasswordReset`, `authSecondFactorVerifyRoute`); senha trocada ou redefinida agenda com a revogação falhando;
links de comum e admin e log sem dado pessoal (`securityAlerts`); regras de dispositivo (`newDeviceAlert`,
`sessionTrackerNewDevice`). Contra o emulador: duas chamadas simultâneas do claim têm um vencedor, e um `createSeen`
atrasado não reabre a verificação.

## A verificar no `/test`

Não houve smoke com app de pé. Nada abaixo foi medido em execução real. O ambiente é o da §12 do plano (emuladores e
servidor local no lugar da Resend, por `RESEND_BASE_URL`).

1. Um e-mail por evento de credencial, com destinatário, assunto e idioma. Repro: os oito eventos em sequência.
2. `after()` entrega depois da resposta no servidor real, inclusive quando agendado de dentro de `trackSession`
   (chamado pelos guards). Repro: login em user agent novo e conferir a captura.
3. Cadastro e primeiro login sem aviso; segundo login no mesmo par sem aviso; par novo com um aviso.
4. Segundo fator: nada antes do código, um aviso depois.
5. Dez `POST /account/sign-in-methods/linked`: um e-mail. Depende do índice de `auditEvent`.
6. Provedor em 401 ou lento: mesma resposta e mesmo tempo.
7. Sem `RESEND_*`: nenhum envio, nenhum log, sessão sem campo novo.
8. Personificação sem aviso ao titular.
9. Links abertos logado e deslogado, como comum e admin, em especial `?tab=security` depois do redirecionamento de
   login.
10. Preview em 3003, pt-br, en e es, em 1280 e 375 px.

## Lacunas de teste

- Nenhum teste liga rota, `after()` real e provedor.
- `sign-in-method-link-alert` com a trilha real não foi coberto.
- O teste do par paralelo é sobre a lista de eventos, não sobre duas requisições.

## Pendências

- Infra: nada novo. Para os avisos saírem em produção valem os itens já existentes: Resend com domínio verificado,
  `NEXT_PUBLIC_APP_URL` na `api` e índice composto de `auditEvent` publicado.
- Achados fora do escopo seguem os da §22 do plano.
- `specs/reference/AUDIT.md` e `CHANGELOG.md` ficam para o `/spec --close`.

## Retrabalho: título em 375 px

O QA mediu o título do aviso estourando a largura quando `name` é o próprio endereço de e-mail. Em
`packages/email/templates/security-alert.tsx`, troquei `break-words` por `[word-break:break-word]`. Isso substitui o que
a linha de `break-ui`, na seção de design, diz sobre `overflow-wrap`: ele não reduz a largura mínima de uma tabela.

Medido aqui:

- O HTML renderizado traz `word-break:break-word` no `style` inline do `<p>` do título (render com os dados de preview
  num teste temporário, já apagado).
- O teste novo em `packages/email/__tests__/templates.test.tsx` renderiza com um endereço no lugar do nome e exige o
  estilo no título. Ele falha com `break-words` (1 falha, 311 passam) e passa com a classe nova.
- `pnpm --filter @repo/email test`: 8 arquivos, 312 testes. `pnpm --filter @repo/email typecheck`: exit 0.
  `pnpm check`: 1527 arquivos, sem correções.

A verificar no `/test`:

- Largura em 375 px e no desktop, com endereços de 26, 29 e 137 caracteres no lugar do nome. `scrollWidth` deve ficar na
  largura da janela.
- Um nome comum e longo, com espaços, continua quebrando entre palavras.
- Cliente de e-mail real (Gmail, Outlook). `word-break: break-word` é um valor fora do padrão, e o suporte nesses
  clientes não foi medido.

Sobre os outros textos do mesmo template, por leitura do código: o corpo recebe `browser` e `os`, que saem das listas
fixas de `apps/api/(shared)/lib/user-agent.ts`, e o método de login, que é um nome do dicionário ou um identificador
curto de provedor. O rodapé usa a marca e o e-mail de suporte, que vêm da configuração. Não vi outro texto com dado
livre do usuário. Os títulos de `verification-code`, `welcome` e `email-change-notice` ficaram como estavam.
