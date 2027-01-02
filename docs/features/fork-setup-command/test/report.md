# QA: preparar o fork com um comando

Aprovado, sem defeito encontrado. Só a versão do Node na Vercel ficou sem verificação. O status de cada critério está em
[`criterios-aceite.md`](criterios-aceite.md). Branch: `feat/fork-setup-command`.

## Cobertura

| Comando | Resultado |
|---------|-----------|
| `pnpm install --frozen-lockfile` | passou |
| `pnpm test:scripts`, antes dos testes novos | 94 de 94 |
| `pnpm turbo run lint typecheck test test:emulator`, JDK 21, sem cache | 32 de 32 tasks |
| `pnpm test` na raiz, antes dos testes novos | 16 de 16 tasks |
| `pnpm test:scripts`, depois | 104 de 104 |
| `pnpm test` na raiz, depois | 16 de 16 tasks (14 do cache) |
| `pnpm check` | 1520 arquivos, sem erro |
| `pnpm turbo build --filter=app --filter=web`, no clone com os `.env` gerados | 12 de 12 tasks |
| `pnpm check` e `pnpm test:scripts` num clone já preparado (fork) | sem erro, 103 de 103, com o teste das constantes do core pulado |

A linha do CI é a de `.github/workflows/ci.yml:53` e já inclui `//#test:scripts`. A paridade de i18n roda dentro dela; o
diff não toca no pacote.

### Testes criados

Dez casos `node --test`, nos dois arquivos que já existiam.

- `cli.test.mjs`: `.firebaserc` que não é JSON; cópia sem `.git`; pergunta respondida com não, Enter, texto solto e fim de
  entrada; resposta sim em três formas; `.env` que apareceu depois da lista; falha no meio da gravação.
- `plan.test.mjs`: app sem `.env.example` e modelo de README ausente; nome sem letra latina; nome sugerido para o remoto
  do core; campos vazios e modo de uso não validado.

Os casos da pergunta rodam o comando com `isTTY` forçado por `--import` e a resposta pela entrada padrão. Ctrl+C precisa
de um terminal de verdade e foi medido só com `expect`.

Nenhum teste precisa de emulador ou de app de pé: o comando só lê e grava arquivos, e o objeto da infra é o `git`, que os
testes já usam num diretório temporário.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Painel com o nome do produto no `split` | confirmado | Login com `user@example.com`; barra lateral e menu mobile com `Joe's "Cash$App"`; títulos "Painel do usuário", "User dashboard" e "Panel de usuario" seguidos do nome |
| 2 | `single`: painel em `3001` e cadastro pela API | confirmado | `/pt-br/dashboard` sem sessão responde 307 para o `sign-in`. Cadastro novo em `3001`: `POST /auth/sign-up` 201, onboarding e painel. A landing mostrou o menu da conta com o nome cadastrado |
| 3 | Nome com aspas e `$` inteiro na tela | confirmado | Título, barra lateral, cabeçalho da landing e `og:site_name`. No `.env` o valor sai entre crases com `\$` |
| 4 | Pergunta interativa | confirmado | `expect`: `s` e `SIM` gravam; `n`, Enter, texto solto, Ctrl+C e Ctrl+D saem com 0 e `git status` só mostra `docs/product/`. Também por `pnpm fork:setup` |
| 5 | `.env` criado com a pergunta aberta | confirmado | Saída 1, "Falha em apps/web/.env (EEXIST)", conteúdo intacto. A nova execução disse "Nada a mudar" para os demais e manteve o arquivo |
| 6 | `--clear-core-specs` com as specs reais | confirmado | Cinco removidas do disco, iguais à lista; ficaram `admin-plan-prices.md` (editada no teste) e a criada no teste |
| 7 | Recusa num worktree do core | confirmado | Com e sem `kickoff.json`, código 1 e árvore inalterada. O worktree foi criado dentro de um clone |

Do handoff: a versão do Node na Vercel é **não mensurável** sem um deploy.

## Lacunas de teste herdadas

| Lacuna | Veredito |
|--------|----------|
| Pergunta interativa sem teste automatizado | fechada (Ctrl+C só manual) |
| Falha no meio da gravação e `wx` contra `.env` novo | fechada |
| Teste das constantes do core pulado quando o `origin` não é o core | fora de escopo; é o que mantém verde o CI do fork |
| Falha do `git` ao ler os remotos | fechada na revisão |

## O que foi observado no app

Clones em `mktemp -d`, fora do repositório, com `kickoff.json` gerado do esquema.

- `split` (`Joe's "Cash$App"`): painel com 4 entidades e 3 ativas do seed, 13 notificações não lidas. Tema claro e escuro
  conferidos pela classe do documento. Em 390 px, `scrollWidth` igual a 390, e o nome no menu lateral ocupa 115 px sem
  corte.
- `single` (`Agendaí`): landing e painel em `localhost:3001`, com o nome no cabeçalho dos dois. Painel em 390 px sem
  rolagem horizontal e menu mobile completo. Títulos corretos em pt-br, en e es.
- O formulário de contato responde "Canal de contato indisponível", como a lista do comando avisa para quem não configurou
  o e-mail de suporte.
- A landing do `single` mantém o texto do core ("Monorepo Next.js para quem lança MVPs em série"). O comando só troca o
  nome; texto de landing está fora do corte.

No log do `single` apareceu um `Failed to proxy .../pt-br/dashboard` com `ECONNRESET`, uma vez, durante recargas seguidas
do browser. As requisições seguintes responderam 200. O diff não altera nenhum app.

Os prints ficam em `test/e2e/`, que o `.gitignore` descarta. Oito foram enviados ao board: painel `split` claro e escuro,
menu mobile claro e escuro, landing `single` claro e escuro, painel `single` claro e escuro.

## Impeccable

Não rodei. O diff não altera componente, rota nem estilo; as telas foram abertas só para conferir o nome gravado nos
`.env`.

## Decisões de custo de teste

| Módulo | Faixa cara | Motivo |
|--------|------------|--------|
| `scripts/fork-setup/` | não | Funções puras e o comando num repositório temporário cobrem o comportamento |
| `apps/*`, `packages/*` | não | O diff muda só os `.env.example`; as suítes existentes passaram |

## Ambiente do e2e

As portas 3000 a 3003, 8080, 9099, 9199 e 4001 estavam livres. Subi emuladores, seed e `pnpm dev` duas vezes, uma por
clone, encerrei pelos grupos de processo que guardei e conferi que as portas voltaram a ficar livres, sem processo dos
clones sobrando. Nada do usuário foi reutilizado ou derrubado.

O comando nunca rodou neste repositório nem no checkout original.

## Estado de dev alterado

Nenhum fora dos emuladores. A conta `qa-fork-setup@example.com` existiu só no emulador e sumiu com ele. Nada foi criado
em projeto Firebase real.
