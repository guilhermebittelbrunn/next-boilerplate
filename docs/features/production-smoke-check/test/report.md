# QA: conferência do produto no ar por comando

Branch `feat/production-smoke-check`, 2026-12-24. Nenhum defeito encontrado no código de produção, e a tarefa não
precisa voltar para o `/develop`. O que ficou sem medir depende de serviço externo.

## Gates

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1526 arquivos, sem erro |
| `pnpm turbo run lint typecheck test test:emulator` (JDK 21, sem `--force`) | 32 de 32 tarefas, sem cache |
| `pnpm turbo run test --filter=production-smoke`, depois dos testes novos | 72 de 72 (eram 62) |
| `gitleaks git --redact --log-opts="origin/main..HEAD"` | sem achado |
| O mesmo, só com as regras padrão, sem o `.gitleaks.toml` do repo | 1 achado, o que confirma que a liberação é necessária |
| `gitleaks dir` no arquivo de teste novo | sem achado |

Testes por workspace na linha do turbo: app 2004, api 2836, api no emulador 413, web 502, design-system 311, auth 282,
email 260, shared 128, next-config 78, internationalization 74 (inclui a paridade), security 65, analytics 58, sdk 41,
e2e 41, payments 19 e production-smoke 62. O `java` padrão da máquina é o 17; o JDK 21 foi apontado por `JAVA_HOME`.

`pnpm check` foi repetido depois do arquivo de teste novo. O workspace é `.mjs` e não tem `typecheck`.

## Testes criados

`scripts/production-smoke/__tests__/limits.test.mjs`, 10 casos na faixa barata (servidor local do próprio teste):

- tempo limite com duas tentativas, segunda tentativa aproveitada e resposta HTTP nunca repetida;
- sitemap em lotes de cinco, 500 URLs aprovadas, 501 e `<sitemapindex>` não verificados;
- 401, 429 e porta 80 muda no item de HTTPS.

Nenhum teste de faixa cara. A leitura aberta do Firestore foi medida no emulador à mão; um teste permanente exigiria
Java para provar o que a resposta 200 simulada já prova.

## Lacunas herdadas

| Lacuna do review e do handoff | Veredito |
|-------------------------------|----------|
| Tempo limite de 15 s e repetição única | fechada |
| Lotes de 5, limite de 500 e `<sitemapindex>` | fechada |
| 401, 429 e porta 80 sem resposta | fechada |
| Firewall na API, `vercel.app`, symlink, Markdown hostil | já fechada no review |
| `noindex` esquecido na landing | fora do corte, continua como sugestão |

## Verificar no `/test`

| # | Afirmação | Veredito | O que foi medido |
|---|-----------|----------|------------------|
| 1 | 21 itens contra os apps reais | confirmado | `split` e `single`: 15 ✅, 4 ❌ (3.6 nome 🔴, 5.1 🔴, 3.11 🟡, 5.2 🟡), 2 🔒 (2.4 e 2.19 HTTP), código 1 |
| 2 | Extração dos scripts e `.map` | confirmado | Três scripts da home e três do sign-in com 200, `.map` 404. No `single`, os do painel saem de `/app-static/_next/static/chunks/` |
| 3 | `og:image` nos três idiomas | confirmado | O comando do 3.6 do roteiro mostra URL, título e descrição; a imagem responde 200 `image/png`, 1200 × 630 |
| 4 | Login na mesma origem no `single` | confirmado | `307`, `location: /pt-br/sign-in?redirect=%2Fpt-br%2Faccount%2Fx` |
| 5 | `--silent` esconde a chave | confirmado | 0 ocorrências com `--silent`, 1 sem ele |
| 6 | Arcjet libera `production-smoke/1.0` (H1) | 🔒 | Pede chave real e chamada externa |
| 7 | Respostas do Firestore de produção (H2 a H6) | 🔒 | Pede projeto Firebase real e autorizado |
| 8 | `production-smoke#test` na lista do turbo | confirmado | Aparece na linha do CI, com `cache miss` e 62 testes; o `hit` não foi remedido |

Do handoff, também confirmados: cinco cabeçalhos no `health` e no sign-in, e o 307 do painel atrás do rewrite.

## Critérios de aceite

Checklist com status por item e roteiro manual em [`criterios-aceite.md`](criterios-aceite.md): 13 ✅, 0 ❌, 4 🔒
(HTTPS publicado, banco fechado em produção, Arcjet e produto publicado 100% aprovado).

## Validação executável

Não há mudança de interface, então não houve `agent-browser`, screenshot, `impeccable` nem passada de tema, mobile ou
idioma em tela. A superfície de runtime é o comando.

| Cenário | Resultado |
|---------|-----------|
| `split` e `single` | tabela acima |
| Regras do repo no emulador | 2.4 🔒 "403", porque o emulador usa outra mensagem de recusa |
| Regras abertas no emulador, coleção vazia e com documento | 2.4 ❌ 🔴, código 1, marca do documento e chave fora da saída |
| 403 de robô em landing e painel | 5 ✅, 0 ❌, 16 🔒, código 0, corpo do 403 fora da saída |
| Três hosts mudos | 21 🔒 `ECONNREFUSED`, código 2 |
| Só a API muda | 9 ✅, 4 ❌, 8 🔒, código 1 |
| Sete formas de argumento inválido | código 2, chave fora da mensagem |

## Ambiente

Build de produção (`next build` e `next start`) de API (porta 3312), landing (3311) e painel (3310), refeito para o
`single`, com o projeto `demo-next-boilerplate`, valores falsos e uma chave privada gerada na hora e apagada depois.
Emuladores de Auth, Firestore e Storage nas portas padrão, que estavam livres, e um segundo Firestore na 8181 para as
regras abertas. Nada foi reutilizado. Tudo foi derrubado e as portas conferidas. Apaguei os `.next`, os
`next-env.d.ts` e os logs do Firebase gerados; o diretório `/tmp/qa-psc` guarda só logs e scripts temporários.

Um pedido saiu da máquina, contra a regra de usar só alvos locais. Na primeira execução em `split`, o comando recebeu
`--firebase-project demo-next-boilerplate` com uma chave inventada e fez um GET em `firestore.googleapis.com`, que
respondeu 403 `ACCESS_DENIED` (item 🔒). Nenhum dado real nem credencial foi envolvido. As execuções seguintes
desviaram esse endereço para o emulador ou não passaram o projeto.

## O que falta

Depois de publicar um produto de verdade: rodar o comando com o projeto e a chave pública dele, com a Arcjet ligada, e
conferir 2.4 e 2.19. Isso responde H1 a H6.
