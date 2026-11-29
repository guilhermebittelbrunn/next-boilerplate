---
topic: fork-upgrades-and-data-operations
question: Como os starters de referência deixam um projeto derivado receber as atualizações do core, como tratam migração de dados, e qual é o caminho recomendado para publicar regras e índices do Firebase a partir do CI?
lens: dx
panel: [next-forge, makerkit, supastarter, fireway, firebase-cli, google-github-actions-auth]
collected: 2026-11-29
revalidate_after: 2027-05-29
confidence: média
---

# Atualizar o fork, migrar dados e publicar regras do Firebase

## Resposta curta

Os três starters lidos documentam como o projeto derivado puxa as mudanças do core, e dois deles têm um comando para
isso (next-forge e Supastarter). Os três publicam changelog. Para migração, o Makerkit trata como parte do fluxo de
atualização ("aceite as suas migrações e as do upstream"); no Firestore não há ferramenta mantida: a referência
conhecida, o fireway, foi arquivada em 2024-09-13. Para regras e índices, a CLI do Firebase marcou `login:ci` e
`FIREBASE_TOKEN` como obsoletos e manda usar conta de serviço; a action oficial do Google recomenda Workload Identity
Federation em vez de chave JSON.

## Prevalência

### Caminho de atualização do projeto derivado

| referência | mecanismo | changelog | fonte |
|------------|-----------|-----------|-------|
| next-forge | `npx next-forge@latest update`: escolhe a versão, clona a nova numa pasta temporária e copia os arquivos; o merge das personalizações é manual | sim | página "Updates" |
| Makerkit | remoto `upstream`, `git pull upstream main` com merge, depois `pnpm i`; recomenda ler o changelog antes e atualizar com frequência | sim | páginas "Updating the codebase" |
| Supastarter | `npx supastarter update` ou rebase manual sobre o `upstream`; avisa que cada personalização encarece a atualização | sim (não lido nesta rodada) | página de atualização da documentação |

3 de 3 documentam o caminho; 2 de 3 têm comando próprio.

Este repositório herdou o `CHANGELOG.md` do next-forge (última entrada v5.2.3, de 2025-11-25, escrita pela Vercel) e o
`version: 5.2.3` do `package.json`. Nenhuma das 46 entregas do core está registrada nele, e o repositório não tem tag.

### Migração de dados

| referência | como trata | fonte |
|------------|-----------|-------|
| Makerkit (Supabase) | esquema declarativo, `supabase db diff` gera a migração, `supabase db push` publica; transformação de dados vai em migração separada | página de migrações |
| Makerkit (atualização) | "aceite as suas migrações e as do upstream", conferir nomes e ordem | páginas "Updating the codebase" |
| fireway (Firestore) | scripts versionados, registro do que rodou numa coleção `fireway` com checksum, `--dryrun`; **arquivado em 2024-09-13** | repositório no GitHub |

Starters com SQL resolvem migração com a ferramenta do banco. No Firestore não existe equivalente mantido.

## O que o mercado trata como o mínimo

- Changelog do core com o que muda para quem já derivou, e uma versão para o fork saber de onde partiu.
- Um roteiro escrito de atualização: remoto `upstream`, branch própria, merge, reinstalar, rodar os gates.
- Migração versionada, registrada em algum lugar, com execução em modo de simulação antes da real.

## O que é opcional ou avançado

- Comando próprio de atualização que compara versões (next-forge, Supastarter).
- Gerar migração por diff de esquema (só faz sentido com SQL).
- Publicar regras e índices automaticamente a cada merge na `main`.

## Obrigações e requisitos externos

- Firebase CLI: `login:ci` está obsoleto; a documentação manda usar Application Default Credentials com conta de serviço
  (`GOOGLE_APPLICATION_CREDENTIALS`) e diz que `FIREBASE_TOKEN` é menos seguro e não é mais recomendado.
- `google-github-actions/auth`: "Workload Identity Federation is recommended over Service Account Keys", porque evita
  guardar uma credencial de longa duração.
- Há relatos de 401 da CLI com `GOOGLE_APPLICATION_CREDENTIALS` em CI fora do GitHub (issue #5650 do firebase-tools).
  Se a CLI aceita direto as credenciais de Workload Identity Federation no GitHub Actions: **não confirmado** nesta
  rodada.

## Armadilhas conhecidas

- Atualizar tarde acumula conflito; os três starters recomendam atualizar com frequência.
- Migração que falha no meio deixa dados metade convertidos; o fireway para tudo até alguém remover o registro da
  falha. Migração precisa ser idempotente.
- Publicar regras pelo CI com uma conta de serviço ampla demais dá ao CI poder sobre o projeto inteiro.
- Índices removidos do arquivo não somem do projeto sozinhos; a CLI pergunta antes de apagar.

## Custo herdado por todo fork

Changelog e roteiro: zero. Migração: zero de serviço, roda com as credenciais do Admin SDK que a API já usa. Publicação
pelo CI: opt-in, exige configurar uma identidade no Google Cloud e segredo no GitHub; fork que não configura não ganha
job vermelho se o job pular sem o segredo.

## Fontes

- <https://www.next-forge.com/docs/updates>: comando `update` do next-forge (lido em 2026-11-29)
- <https://makerkit.dev/docs/nextjs-drizzle/installation/updating-codebase>: `git pull upstream main`, merge, `pnpm i`
- <https://makerkit.dev/docs/nextjs-prisma/installation/updating-codebase>: conflitos de lockfile e migrações
- <https://makerkit.dev/docs/next-supabase-turbo/development/migrations>: migrações do Supabase
- <https://docs.supastarter.dev/nuxt/update>: `npx supastarter update` e rebase manual (página da variante Nuxt; a de
  Next.js deu 404 em <https://supastarter.dev/docs/nextjs/update>)
- <https://github.com/kevlened/fireway>: migrações para Firestore, arquivado em 2024-09-13
- <https://firebase.google.com/docs/cli>: `login:ci` obsoleto, conta de serviço recomendada
- <https://github.com/firebase/firebase-tools>: `FIREBASE_TOKEN` a ser removido numa versão futura
- <https://github.com/firebase/firebase-tools/issues/5650>: 401 com `GOOGLE_APPLICATION_CREDENTIALS` em CI
- <https://github.com/google-github-actions/auth>: Workload Identity Federation recomendado
