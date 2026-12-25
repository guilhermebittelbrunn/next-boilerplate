# Avisos de segurança da conta por e-mail: revisão

Segunda passagem, depois do retrabalho que o `/test` pediu. Diff lido: `origin/main...HEAD`, com prioridade para
`f624599d..HEAD`. Nos caminhos abaixo, `(shared)/` é `apps/api/(shared)/` e `routes/` é `apps/api/app/(routes)/`.

**Resultado:** nada bloqueante e nenhuma correção de código nesta passagem. A largura do título continua sem medição
em navegador e abre a lista para o `/test`.

A revisão leu o código e rodou os gates estáticos. Nenhum app subiu e as suítes de `api` e `@repo/email` não rodaram.
A única execução além dos gates foi a renderização isolada de um `<Text>` com a classe nova, para ver o HTML que a
biblioteca gera.

## Branch

`feat/security-alert-emails`, reutilizada, a partir de `main`. O board deu o nome, que passa no regex de validação.

## O retrabalho

| Pergunta | Resposta | Base |
|---|---|---|
| A troca ataca a causa medida? | Sim. `overflow-wrap: break-word` não entra no cálculo da largura mínima, então a tabela cresce com o endereço. `word-break: break-word` tem o efeito de `overflow-wrap: anywhere`, que entra | especificação do CSS e a medição do `/test` sobre o HTML com essa mesma regra (375 px com 26 e 137 caracteres). O template corrigido não foi medido |
| A classe arbitrária vira estilo inline? | Sim. O `<p>` sai com `word-break:break-word` no `style` | renderização isolada com `@react-email/components` 0.5.7 (Tailwind 3.4.10) |
| Quebra nome comum no meio da palavra? | Não deveria: a regra só parte a palavra que não cabe na linha | especificação; a medir |
| O teste prova isso? | Prova que o estilo está no parágrafo do título com o endereço. Não prova largura, que só se mede em navegador | leitura de `templates.test.tsx`; o handoff registra que ele falha com `break-words` |
| O teste é frágil? | Pouco. Depende de `style` ser o último atributo do `<p>`, o que vem de `@react-email/text`. Se a biblioteca mudar a ordem, o teste falha sem defeito real | leitura |
| Outro texto do template pode estourar? | Não com dado do usuário. Navegador e sistema vêm de listas fixas, a URL repetida abaixo do botão usa `break-all`, e marca e e-mail de suporte vêm da configuração do fork | leitura de `user-agent.ts`, `action-button.tsx` e `layout.tsx` |

Os três testes novos da API (`c18eac5f`) cobrem as duas correções da primeira passagem: conta sem perfil e sessão do
mesmo par verificada antes ou depois. Estão no nível certo, com mocks nas bordas.

## Achados

| Severidade | Onde | Problema | Ação |
|---|---|---|---|
| 🟢 | `(shared)/lib/new-device-alert.ts:58-84` | O claim é gravado antes de ler sessões, conta e perfil. Se uma dessas leituras falhar, a sessão fica marcada como verificada, o aviso se perde e o par passa a contar como conhecido. Sobra a linha `new-device-check-failed` no log | aceito: é a decisão 9 do plano, e a spec diz que o e-mail não garante a detecção |
| 🟢 | `routes/auth/second-factor/verify/route.ts:85-91` | O aviso de código de recuperação não confere se o endereço foi confirmado. Quem ligou o segundo fator e depois trocou o endereço pelo SDK do cliente, se o projeto Firebase permitir, manda até 10 avisos (um por código) a um endereço alheio, com o próprio nome de exibição na saudação | aceito: o e-mail de código de confirmação já leva o nome de exibição a endereço não confirmado, por desenho. O caminho não acrescenta capacidade |
| 🟢 | `security-alert.tsx:83-88` | O título é a saudação, e o que mudou vem em texto de 14 px. O plano queria o contrário | mantido; ver decisões |

A skill `/code-review` (nível baixo) trouxe só o primeiro, como importante. Baixei a severidade porque a perda exige
uma falha de leitura logo depois de uma transação bem-sucedida, e porque a falha do provedor já tem o mesmo efeito.

### O resto do diff, relido

- **Claim de dispositivo:** uma sessão só é ignorada na comparação se foi verificada no mesmo instante ou depois desta.
  Entre verificações simultâneas do mesmo par, a de instante mais antigo nunca encontra outra anterior, então ao menos
  uma avisa. Dois avisos são possíveis, e o `/test` viu isso em 2 de 8 rodadas.
- **`after()`:** as oito rotas agendam depois de a mudança acontecer. Leitura, renderização e envio ficam dentro de
  `try/catch`, e `sendEmail` devolve o resultado em vez de lançar.
- **Autorização:** nenhum guard mudou. `requireOwnAccountApi` e `requireCommonPanelApi` recusam escrita personificada e
  conta com e-mail não confirmado antes de chegar ao envio. O tracker recebe o uid de quem age.
- **Destinatário:** vem do Firebase Auth ou da resposta do Identity Toolkit ao código de redefinição, nunca do corpo.
- **Log:** só `requestId` e o tipo do evento. A mensagem do provedor é descartada.
- **Conteúdo do e-mail:** sem token nem código. O React escapa o nome de exibição, e o assunto só leva a marca.
- **i18n:** ramo `securityAlert` com a mesma estrutura nos três idiomas. Nenhum `error.code` novo.
- **Corte de MVP da spec:** os sete itens correspondem ao código. Sem divergência a registrar.
- **`web-design-guidelines` no template:** data por `Intl`, link como `<a>`, texto longo tratado. O título é `<p>`, como
  nos outros e-mails do pacote.

A revisão de segurança usou a `security-audit` em modo de orientação, só sobre o diff.

## Correções aplicadas

Nenhuma nesta passagem.

## Raio de impacto

O retrabalho muda uma classe em `packages/email/templates/security-alert.tsx`, usada só por
`(shared)/lib/security-alerts.ts`. O código da API que o `/test` mediu não mudou desde então; a pasta `apps/api` só
ganhou testes. `packages/sdk`, `apps/app` e `apps/web` seguem fora do diff.

## Verificar no `/test`

1. Largura do título. Repro: renderizar o e-mail com endereços de 26, 29 e 137 caracteres no lugar do nome e abrir em
   375 px e em 1280 px. `scrollWidth` deve ser igual à largura da janela.
2. Nome comum longo, com espaços e uma palavra de umas 20 letras: a quebra deve cair entre palavras. Conferir também
   nome curto em 1280 px, com o cartão na largura de antes.
3. Suíte de `@repo/email` com o teste novo.
4. Gmail e Outlook reais: `word-break: break-word` é um valor obsoleto, mantido por compatibilidade, e o suporte nesses
   clientes não foi medido. Sem caixa real, fica 🔒.

Os doze itens da primeira passagem já têm veredito em `test/report.md`. O código que eles medem não mudou.

## Lacunas de teste

| Lacuna | Veredito |
|---|---|
| Conta sem perfil não recebe aviso | fechada em `c18eac5f` |
| Duas sessões do mesmo par verificadas juntas | fechada em `c18eac5f` |
| Rota, `after()` real e provedor juntos | sem teste automatizado; o `/test` mediu em execução. Aceita, porque exigiria app de pé |
| `sign-in-method-link-alert` com a trilha real | sem teste automatizado; o `/test` mediu em execução. Aceita |
| Par paralelo de vínculo como duas requisições | sem teste automatizado; o `/test` mediu em execução. Aceita |
| Largura do título | aberta; só navegador mede (item 1 acima) |

## Decisões

| Decisão | Regra | Produto |
|---|---|---|
| Manter o claim antes das leituras, com o aviso perdido se uma delas falhar | spec: o e-mail complementa a lista de sessões e não garante a detecção | não |
| Não exigir endereço confirmado no aviso de código de recuperação | least_impact: não abre caminho novo, e o filtro faria o aviso depender da leitura do perfil | não |
| Não estender a quebra aos outros e-mails | policy: mudança mínima; dívida vizinha vira achado | não |
| Manter a saudação como título | least_impact: o texto é o do plano, e um título por evento pediria copy nova em três idiomas | sim |
| Manter o conselho "troque sua senha" para conta sem senha (primeira passagem) | least_impact | sim |

Nenhuma decisão ficou em aberto.

## Achado fora do escopo

Os títulos de `verification-code.tsx:37`, `welcome.tsx:34`, `reengagement.tsx:38` e `email-change-notice.tsx:36` também
recebem o endereço quando a conta não tem nome, sem regra de quebra. O `/test` mediu 450 px no de código de confirmação;
os outros três só foram lidos. `word-break` é herdado, então uma regra na `Section` de `packages/email/components/layout.tsx` resolveria todos
os templates e dispensaria a classe do título deste. Vai para o backlog.

## Pendências de infraestrutura

Nada novo. Valem os itens já listados em `docs/PRE-PRODUCTION.md`: Resend com domínio verificado,
`NEXT_PUBLIC_APP_URL` na `api` e o índice composto de `auditEvent` publicado.

## Gates

| Comando | Resultado |
|---|---|
| `pnpm check` | exit 0, 1527 arquivos |
| `pnpm --filter api typecheck` | exit 0 |
| `pnpm --filter @repo/email typecheck` | exit 0 |
| `pnpm --filter @repo/internationalization test` | exit 0, 8 arquivos, 74 testes, paridade incluída |
| `sloplint --scope component` em `security-alert.tsx` | 0 `FAIL`, 0 `REFLEX`, 0 `WARN` |

## Plano de commits

| # | Mensagem | Arquivos | Commit |
|---|---|---|---|
| 1 | `docs(features): security-alert-emails` | `docs/features/security-alert-emails/review/review.md`, `docs/features/security-alert-emails/STATE.md` | o commit que contém este arquivo, enviado a `origin` |

Título sugerido para a PR: `feat: email account security alerts`.

## Primeira passagem (histórico)

Dois defeitos 🟡 em `(shared)/lib/new-device-alert.ts`, corrigidos na época:

- Conta do Firebase sem perfil escapava do filtro de e-mail não confirmado, então dava para mandar um aviso a endereço
  alheio com texto escolhido na saudação. Conta sem perfil deixou de receber.
- Dois logins simultâneos no mesmo par novo se anulavam, e ninguém recebia aviso. A comparação passou a seguir o
  instante do claim.

Quatro achados 🟢 aceitos:

- a repetição de vínculo olha só a trilha, então um método removido por fora da API e vinculado de novo não avisa;
- duas confirmações paralelas de vínculo podem gerar dois e-mails (o `/test` viu um em sete rodadas de dez);
- com e-mail ligado, cada confirmação lê até 50 eventos da trilha;
- o conselho de trocar a senha também chega a quem não tem senha.

Decisões daquela passagem: conta sem perfil não recebe aviso (`repo_pattern`); em verificações simultâneas vale o
instante do claim (`least_impact`); manter o conselho de senha (`least_impact`, produto).

Commits: `6fa32fbf` `fix(api): tighten who gets the new device alert`, `adebc9a4`
`docs: note that accounts without a profile get no device alert` e `f624599d` `docs(features): security-alert-emails`.
