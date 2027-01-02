# Relatório de teste: decidir quem pode criar conta

Branch `feat/signup-access-mode`. Resultado: **reprovado em um critério**, com dois defeitos no caminho da recusa social.
Os três modos fazem o que a spec pede: ninguém sem direito ganhou perfil em nenhum cenário medido.

## Defeitos

### D1. Na web, recusa lenta aparece como sucesso

- Onde: `packages/auth/provider.tsx:573` (corrida com `NEW_ACCOUNT_TIMEOUT_MS`, 3 s) e `:587`. No cadastro,
  `apps/web/app/[locale]/sign-up/components/sign-up-form-client.tsx:134-139`.
- Repro: modo `closed` ou `invite`, atrasar `POST /auth/sign-in/provider` em 4 s, "Continuar com Google" com conta nova na
  web.
- Observado, 3 de 3 (duas no `/sign-in`, uma no `/sign-up`): toast "Login realizado com sucesso!", navegação para
  `/pt-br`, nenhum aviso de recusa. A API respondeu 403 depois e apagou a conta. A app, com o mesmo atraso, mostrou o toast
  de recusa.
- Pela leitura, o `/sign-up` também conta o cadastro na medição (`trackEvent` roda quando o `mutateAsync` resolve). A
  medição estava desligada, então o evento não foi observado.
- Sem atraso artificial, a recusa levou de 40 a 600 ms no emulador. Em produção o tempo depende de partida a frio e das
  idas ao Firebase, que não foram medidas.

### D2. Recusa pode deixar documento em `session`

- Onde: `apps/api/(shared)/lib/refused-signup.ts:76` (`purgeAllByUid`) concorre com a gravação de
  `apps/api/(shared)/lib/session-tracker.ts:83` (`createSeen`), disparada por um `GET /auth/session` paralelo do
  observador do navegador.
- Repro: modo `closed`, login social novo repetido várias vezes; contar em `session` os documentos cujo `uid` não existe
  mais no Auth.
- Observado: 2 em 7 recusas na primeira série e 2 em 12 na segunda, na app e na web. Em outras séries (10 recusas, entre
  elas as de `invite`) não sobrou nenhum.
- O documento guarda `uid`, navegador, sistema, tipo de aparelho e horários, e a coleção não tem TTL. O critério do plano
  pede que não sobre documento.

## Lista "Verificar no `/test`"

| # | Item | Veredito | Medição |
|---|------|----------|---------|
| 1 | Recusa lenta na web | confirmado, é o D1 | 3 de 3 |
| 2 | Conta some do Auth, sem documento em `session` | conta: confirmado; `session`: derrubado (D2) | 0 contas e 0 perfis em todas as recusas |
| 3 | Um toast só na recusa social | confirmado | um por recusa, sem "sessão expirada" |
| 4 | Conta antiga sem perfil sem laço | confirmado | 5 navegações e para no login; observado por 14 s |
| 5 | Web utilizável depois da recusa | confirmado | URL igual, 0 controles desabilitados, segunda tentativa recusada do mesmo jeito |
| 6 | Convite do admin para conta sem perfil | confirmado | 409 com Resend (token inválido de propósito, nada enviado) e 400 sem Resend |
| 7 | Convite de organização libera a conta | confirmado | mesma conta entrou e foi para `/pt-br/onboarding` |
| 8 | API fora do ar | confirmado | lenta (10 s): 3,04 s nos dois fronts; parada: 0,07 s, formulário |
| 9 | Modo no primeiro HTML e build sem congelar | confirmado | `curl` nos modos; build com a API em `open`, runtime em `closed`, página fechada (`ƒ /[locale]/sign-up`) |
| 10 | Telas | confirmado | tabela abaixo |
| 11 | Convidado de organização em `invite` | confirmado | "Você entrou na equipe.", `acceptedAt` gravado |

Na app em `open` e `invite`, o primeiro HTML traz a casca de carregamento e o formulário é montado no navegador, como já
era. Nenhum estado errado aparece antes. Em `closed` o cartão vem no HTML.

## Telas

`/sign-up` em `closed` e `invite`, app e web, claro e escuro, 1440 e 390 px, pt-br, en e es (48 combinações):

- rolagem lateral: 0 px em todas; nenhum texto cortado, inclusive o rótulo em espanhol a 390 px;
- um `h1` por página;
- contraste do texto do cartão: 5,76 a 17,76 no claro e 7,29 a 16,31 no escuro;
- botões do cartão fechado: 44 px de altura. Os links de rodapé do modo `invite` têm 16 px de altura, dentro da exceção de
  link em frase, como o "Entrar" que já existia;
- foco por Tab nos botões do cartão fechado: anel de 3 px;
- nenhuma animação nova.

Elemento que vence: no `closed`, o botão "Entrar na minha conta"; no `invite`, o botão de cadastrar.

### Impeccable

`detect` rodou só por regex em 10 arquivos e não apontou nada. As notas abaixo são da auditoria feita com as medições
acima, sem os sub-agentes da `critique`.

| Dimensão | app | web |
|----------|-----|-----|
| Acessibilidade | 3 | 3 |
| Performance | 4 | 3 |
| Tema | 4 | 4 |
| Responsivo | 4 | 3 |
| Anti-padrões | 4 | 4 |

P0 e P1: nenhum. Crítica do cartão fechado: título, uma frase e a ação principal em destaque; a lista de espera fica em
segundo plano. Não vi o que mudar.

Sugestões de design (P3): os botões do formulário da web têm 36 px de altura, contra 44 px na app e no cartão fechado (já
era assim); a `/sign-up` da web passou a consultar a API a cada visita.

`sloplint`: `sign-up-closed.tsx` limpo; `SignUpClosed.tsx` com o `FAIL 26a` já conhecido, falso positivo porque o anel de
foco foi medido. O modo renderizado não rodou (sem `puppeteer-core`).

## Testes automatizados

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
pnpm test:changed
pnpm --filter api typecheck && pnpm --filter app typecheck && pnpm --filter web typecheck && pnpm --filter @repo/sdk typecheck
pnpm check
```

Tudo passou. Números do `test:changed`: api 2635 testes em 172 arquivos; app 113 em 15; web 61 em 12; sdk 29 em 5;
internationalization 39 em 7; emulador 94 em 14; `scripts/` 48, 72 e 50. `typecheck` sem erro e Biome com 2228 arquivos
sem correção.

Ficou para o CI: consumidores dos pacotes alterados (`@repo/analytics`, `@repo/design-system`, `@repo/email` e os demais
que o comando lista), a suíte completa, o `e2e` e o `visual`. Não usei `--consumers` porque o comportamento novo do
`packages/auth` só existe com a prop `onNewAccount`, e os testes de app e web que a alcançam já entraram.

### Testes criados

Todos na faixa barata, com mock. Nenhum teste novo de emulador.

| Arquivo | Prova |
|---------|-------|
| `apps/api/__tests__/signUpAccessRoute.test.ts` | convidado em `invite` chega a 201 com perfil |
| `apps/api/__tests__/signupInvitationLookup.test.ts` | `listOpenByEmail` devolve só convites abertos |
| `apps/api/__tests__/refusedSignup.test.ts` | falha ao purgar sessões não muda a resposta |
| `packages/sdk/__tests__/authSignUpAccess.test.ts` | caminho, método e timeout de 3 s de `signUpAccess()` |

Não escrevi teste para D1 e D2: ele fixaria o comportamento errado. O teste entra junto com a correção.

### Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| `listOpenByEmail` só por mock | fechada: teste novo e aceite real no emulador |
| Consulta por `email` sem emulador | fechada pela passada no emulador |
| E2E dos modos restritos | fora de escopo (decisão 19 do plano) |
| `POST /auth/sign-up` em `invite` até 201 | fechada |
| `signUpAccess()` do SDK | fechada |
| Recusa depois dos 3 s | aberta: é o D1 |
| Falha do `purgeAllByUid` | fechada |

## Ambiente

- Nenhum `.env` local existe. A pilha foi montada a partir dos `.env.example`, só com emuladores e o projeto de
  demonstração. Nenhum e-mail foi enviado.
- Subi: emuladores, `api` (3002), `app` (3000), `web` (3001, em `dev` e uma vez em build de produção) e um proxy em 3012
  para atrasar e registrar as chamadas à API. Não reutilizei nada.
- No meio da passada, o `test:emulator` de outro worktree reaproveitou meus emuladores em 8080, 9099 e 9199, e os de Auth e
  Storage caíram. Esperei os clientes dele desconectarem, encerrei o Firestore que sobrou, que era meu, e subi os meus em
  portas próprias (9299, 8280, 9399). A execução do outro card nessa hora pode ter falhado por isso.
- Ao final derrubei só o que subi. Portas 3000 a 3003, 3012, 8280, 9299 e 9399 conferidas livres.
- O popup do Google não concluiu pelo `agent-browser`. Os fluxos sociais e os de formulário com várias etapas rodaram com o
  Playwright que já é dependência de `apps/e2e`; a matriz de telas rodou no `agent-browser`.
- Contas e convites de teste (`qa-sam-*@example.com`) morreram com os emuladores.
- Doze prints enviados ao board: `/sign-up` fechado e por convite, e a recusa no `/sign-in`, app e web, claro e escuro.

## O que falta

- Link de e-mail e `/invite/account` em modo restrito: exigem Resend.
- Botão de plano até a cobrança: exige Stripe.
- App em `split` sem `NEXT_PUBLIC_WEB_URL`: coberto só por teste unitário.
- Conta social antiga (mais de 5 minutos) recusada e mantida: coberta só por teste unitário.
- Tempo real da recusa em produção, que define a frequência do D1.
