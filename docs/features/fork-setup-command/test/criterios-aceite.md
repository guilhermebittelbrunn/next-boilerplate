# Critérios de Aceite (Checklist)

✅ passou · ❌ falhou · 🔒 não verificado. O meio de cada verificação está entre parênteses: `unit` e `cli` são os testes
`node --test`, `clone` é a execução em clone temporário e `e2e` é o app rodando com emuladores.

- [x] ✅ **Lista antes de gravar, com confirmação** (cli, clone)
  O comando imprime "Mudanças", "Mantidos" e "Falta fazer" antes de gravar e pergunta `Aplicar? [s/N]`. `s`, `sim`, `SIM`
  e `y` gravam. `n`, Enter, outro texto, Ctrl+C e Ctrl+D imprimem "Nada foi gravado.", saem com 0 e não alteram arquivo.

- [x] ✅ **Sem terminal interativo, só grava com `--yes`** (cli, clone)
  A lista sai, o comando mostra a linha a repetir com `--yes`, termina com código 1 e nenhum arquivo muda.

- [x] ✅ **Nome do pacote trocado, `version` intocado** (unit, cli, clone)
  `Joe's "Cash$App"` vira `joe-s-cash-app` e `Agendaí` vira `agendai`; `version` segue `1.0.0`. Um nome sem letra latina
  nem dígito não troca o `name` e entra em "Falta fazer".

- [x] ✅ **Projeto Firebase do produto no `.firebaserc`** (unit, cli, clone)
  Com `--firebase-project <id>`, o `default` passa a ser o id informado e o do core sai do arquivo. Sem a opção, o resto é
  aplicado e a lista avisa que o `.firebaserc` ainda aponta para o core. Id `demo-`, id do core, formato inválido e
  `.firebaserc` que não é JSON recusam com código 1 sem gravar nada.

- [x] ✅ **README no modelo da casa** (unit, cli, clone)
  Nome, frase, modo de uso e URL local do painel entram preenchidos: `http://localhost:3000` no `split` e
  `http://localhost:3001/pt-br/dashboard` no `single`. Os marcadores que sobram aparecem na lista (32 no clone). README
  que o fork já trocou não é tocado, e README do core com edição não commitada é mantido com aviso.

- [x] ✅ **Três `.env` de desenvolvimento apontados para os emuladores** (unit, cli, clone, e2e)
  `apps/api`, `apps/app` e `apps/web` recebem nome, modo de cobrança, arranjo, idioma e as variáveis das funcionalidades.
  O projeto continua `demo-next-boilerplate` e nenhuma credencial é preenchida. No `single`, `NEXT_PUBLIC_APP_URL` de
  `api` e `app` é `localhost:3001` e `APP_ZONE_URL` da `web` é `localhost:3000`.

- [x] ✅ **Nome com aspas e `$` chega inteiro à tela** (unit, e2e)
  `Joe's "Cash$App"` aparece igual no título da aba, na barra lateral, no menu mobile, no cabeçalho da landing e em
  `og:site_name`, nos títulos em pt-br, en e es.

- [x] ✅ **Recursos que pedem credencial ou console são listados** (unit, clone)
  Com organizações, pagamentos e e-mails ligados, a lista cita cada um com a seção de `docs/FORKING.md`, sem inventar
  valor. `NEXT_PUBLIC_APP_SUPPORT_EMAIL` aparece sempre. Campos vazios do kickoff e modo de uso não validado também.

- [x] ✅ **`.env` existente nunca é sobrescrito** (cli, clone)
  `apps/app/.env` com CRLF e sem quebra final e `apps/api/.env.development.local` saíram com o mesmo hash, listados como
  "já existe". Um `.env` criado enquanto a pergunta estava aberta também ficou intacto: o comando saiu com 1 e
  "Falha em apps/web/.env (EEXIST)".

- [x] ✅ **Remoto do core** (unit, clone)
  Sem remoto para o core, a lista mostra `git remote add upstream <url>`, ou `core` quando `upstream` já existe. O comando
  só mostra a linha; não cria o remoto.

- [x] ✅ **Segunda execução sem mudança** (cli, clone)
  Repetir o comando nos dois arranjos imprime "Nada a mudar.", sai com 0 e não altera arquivo, mesmo sem terminal.

- [x] ✅ **Recusa no repositório do core** (cli, clone)
  Com o `origin` no core, o comando sai com 1 e não altera nada, com ou sem `kickoff.json`, com todas as opções e também
  num `git worktree`. A URL com token não aparece na mensagem. Remotos ilegíveis com `.git` presente também recusam.

- [x] ✅ **`--clear-core-specs` remove só as specs herdadas sem edição** (cli, clone)
  Desligada por padrão. No clone com as specs reais, cinco specs idênticas às do core sumiram, e ficaram a editada e a do
  produto, que são as duas que a lista mostrava como mantidas. Sem referências do remoto do core, nada é removido e a
  lista diz o que fazer. `specs/BACKLOG.md` não muda.

- [x] ✅ **Kickoff ausente ou inválido não grava nada** (cli)
  Arquivo ausente, JSON quebrado, versão errada, valor fora da lista e `product.name` vazio saem com código 1 e mensagem
  própria. Opção desconhecida mostra o uso.

- [x] ✅ **Falha no meio da gravação nomeia o arquivo** (unit)
  A gravação para no primeiro arquivo que falha, a mensagem traz o caminho e o código, e rodar de novo aplica o resto. O
  que já foi gravado não é desfeito.

- [x] ✅ **Painel abre com o nome do produto nos dois arranjos** (e2e)
  Depois do comando, `pnpm install`, `pnpm emulators`, `pnpm seed` e `pnpm dev`: no `split`, login com o usuário comum do
  seed em `localhost:3000`; no `single`, landing e painel em `localhost:3001`, com cadastro novo. Claro, escuro e 390 px
  sem rolagem horizontal no painel.

- [x] ✅ **Resíduos genéricos fora do core** (clone, gates)
  `tsup.config.ts`, `tsup`, `@clack/prompts` e `commander` não são mais citados fora de specs e registros. `engines.node`
  é `>=22.12.0`. `pnpm install --frozen-lockfile` passa e o build da `app` e da `web` passa (12 de 12).

- [x] ✅ **Testes de `scripts/` no gate, sem afetar o build de deploy** (gates)
  A linha do CI inclui `//#test:scripts`; `turbo build --filter=api` não inclui. Num fork já preparado, `pnpm check` e
  `pnpm test:scripts` passam.

- [ ] 🔒 **Versão do Node no deploy da Vercel**
  A mudança de `engines.node` não deve alterar a versão usada na Vercel, mas isso só se confere num deploy.

## Roteiro de teste manual

Rode num clone, nunca neste repositório. Precisa de JDK 21 e das portas 3000 a 3003, 8080, 9099, 9199 e 4001 livres.

| # | Passo | Resultado esperado |
|---|-------|--------------------|
| 1 | Clonar o repositório numa pasta temporária, com o `origin` no core, e rodar `pnpm fork:setup --yes` | Erro "Este repositório é o core", código 1, `git status` limpo |
| 2 | `git remote rename origin upstream` e `git remote add origin https://github.com/example/produto.git` | Clone preparado |
| 3 | `pnpm kickoff`, preencher nome `Joe's "Cash$App"` e uma frase, salvar | `docs/product/kickoff.json` criado |
| 4 | `pnpm fork:setup` e responder `n` | Lista exibida, "Nada foi gravado." |
| 5 | `pnpm fork:setup --firebase-project acme-teste-123` e responder `s` | "Pronto. Mudanças aplicadas: 6." |
| 6 | Repetir o passo 5 | "Nada a mudar." |
| 7 | `pnpm install`, `pnpm emulators`, `pnpm seed`, `pnpm dev` | Os quatro apps sobem |
| 8 | Entrar em `localhost:3000/pt-br/sign-in` com `user@example.com` e a senha que o seed imprime | Barra lateral com `Joe's "Cash$App"` e título "Painel do usuário \| Joe's "Cash$App"" |
| 9 | Em outro clone, escolher o domínio único no kickoff e repetir os passos 5 e 7 | `localhost:3001` serve a landing e `localhost:3001/pt-br/dashboard` o painel, depois do login |
| 10 | No clone do passo 5, editar uma spec de `specs/features/`, criar outra e rodar com `--clear-core-specs` (o `upstream` precisa apontar para o core e ter sido buscado) | Só as specs sem edição aparecem como "remover" |
