# QA: importar e exportar listagens em CSV

**Veredito: aprovado, com três achados P2 para uma próxima passada.** Nenhum teste falhou e nenhum critério reprovou.
Dos 19 critérios, 18 passaram e 1 (interface) ficou sem verificação completa. O item a item está em
[`criterios-aceite.md`](criterios-aceite.md).

Branch `feat/list-csv-import-export`. Nada foi commitado e nenhum código de produção mudou.

## Testes

| Comando | Resultado |
|---------|-----------|
| `pnpm turbo run test typecheck lint --continue` | 30 de 30 tarefas; `api` 2858, `internationalization` 74 |
| `vitest run` em `apps/app` (depois do último ajuste) | 229 arquivos, 2075 testes |
| `pnpm --filter app typecheck` | sem erro |
| `pnpm check` | 1547 arquivos, sem correção |
| Suíte de emulador da `api`, JDK 21, portas próprias | 20 arquivos, 418 testes; depois, `entityImport.emulator` com os 2 novos, 7 de 7 |
| `pnpm test` (raiz) | **saiu com erro só nesta máquina**: `test:emulator` recusa porque outra sessão ocupa a 8080 e a 9199 está livre |

A suíte de emulador foi rodada à parte, com config temporária já removida.

Testes criados:

- `apps/app/__tests__/useEntityImport.test.tsx`: resposta perdida marca as linhas, recusa 4xx mantém, 200 zera, e a
  lista é invalidada mesmo sem nada confirmado.
- `apps/app/__tests__/entityImportPage.test.tsx`: colunas obrigatórias sem sugestão; execução interrompida, "Encerrar" e
  conteúdo do arquivo de erros; 500 linhas aceitas.
- `apps/api/__tests__/entityImport.emulator.test.ts`: cursor de outra organização; registros de outro membro entram e
  excluídos saem.

Os dois testes novos de emulador provam a consulta real do Firestore (ordenação, âncora e filtro por organização), que o
repositório mockado não prova. Para as rotas, os testes com mock já cobriam guard, validação e códigos de erro.

## Verificar no `/test`

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Resposta perdida | confirmado | Com "Continuar", 250 de 250, sem duplicata. Com "Encerrar", o arquivo tem 150 linhas: 100 "O envio caiu antes da resposta" (linhas 102 a 201) e 50 "A linha não foi enviada". A lista atualizou. O Chromium ainda reenvia sozinho o POST cuja conexão fechou sem resposta, e o `importId` segurou a duplicata |
| 2 | API derrubada no meio | confirmado | 1,7 s até "A importação parou" |
| 3 | Offline ao clicar em "Continuar" | confirmado | A tela fica em "Importando… 100 de 250" e conclui quando a rede volta |
| 4 | `ENTITY_FREE_LIMIT=3` | confirmado | 403 `PLAN_LIMIT_REACHED`, contagem inalterada; botão desabilitado e "Cabe 1 das 2 linhas" |
| 5 | Créditos | confirmado | 402 com saldo 7 e custo 10; débito de 5 por registro; reenvio sem débito; extrato "Uso: Importação de registros" |
| 6 | Admin personificando | confirmado | 403 nas duas rotas; botões desabilitados |
| 7 | Teclado e leitor de tela | confirmado em parte | Cada select tem o nome do campo; o foco vai ao `h2`; depois de "Continuar" vai ao `body`; o select inválido não recebe foco. Leitor de tela real: não verificado |
| 8 | Windows-1252 e UTF-8 com byte inválido | confirmado | Acentos certos no Windows-1252; no UTF-8 quebrado a prévia mostra "AÃ§Ã£o boa" |
| 9 | Ida e volta pt-br para en | confirmado | 9 de 9 iguais. Um `'=1` vindo de arquivo de terceiro perde o apóstrofo, como o plano previa |
| 10 | Exportar 5.001 | confirmado | 2,4 s, 5.000 linhas e o aviso de corte |
| 11 | Corpo de 1 MiB em `next start` | confirmado | 1.011.940 bytes respondem 200; acima de 1 MiB, 413 |
| 12 | Arquivo bom trocado por inválido | confirmado | O nome antigo some |
| 13 | Temas, larguras, idiomas, textos longos | confirmado em parte | Sem overflow de página em 390 px; os três botões quebram em duas linhas; cabeçalho longo cabe no select de 318 px. Em es, conferência e resultado não foram olhados |
| 14 | Sair durante o envio | confirmado | Abre "Sair sem salvar?" |
| 15 | Excel, limite da Vercel, rate limit do Arcjet | não verificável | Sem Excel, sem Vercel, sem `ARCJET_KEY` |

Do "A verificar" do handoff: a hipótese de o foco ir ao primeiro select inválido foi **derrubada** (ele fica no botão).
Os demais itens estão na tabela acima.

## Lacunas herdadas

| Lacuna | Veredito |
|--------|----------|
| Erros de mapeamento pela UI | fechada (teste para obrigatória; repetida medida no e2e) |
| Download do arquivo de erros pela página | fechada |
| Tela de resultado interrompido | fechada |
| `unconfirmed` e invalidação sem resposta | fechada |
| Fim do envio não espera os refetches | aberta |
| Nome acessível do `HookFormSelect` | aberta como teste; medido no e2e |
| Arquivo inválido depois de um válido e exemplo com `$&` | aberta como teste; medidos no e2e |
| `FilePicker` isolado | aberta, baixa |
| E2E novo no Playwright | fora de escopo, por decisão do plano |
| `ref` do select e `value` do `Progress` | abertas, fora de escopo (já existiam). O `Progress` foi conferido só por leitura |

## Achados

Nenhum P0 ou P1. Caminhos relativos a `apps/app/app/[locale]/(authenticated)/(common)/(pages)/entities/`.

| ID | Sev. | Onde | Achado e repro |
|----|------|------|----------------|
| A1 | P2 | `(components)/import/EntityImportResultStep.tsx` | Depois de "Continuar", o botão some e o foco cai no `body`. Repro: interromper um envio e acionar "Continuar" |
| A2 | P2 | `(components)/import/EntityImportResultStep.tsx:68`, `(pages)/import/page.tsx` (`leftOut`) | Depois de "Encerrar" com resposta perdida, a tela diz "150 linhas ficaram de fora", mas 100 delas estão gravadas. Só o arquivo de erros avisa |
| A3 | P2 | tabelas de conferência em 390 px | A coluna "Problema" fica cortada e exige rolagem lateral (362 px em 318 px; "Prontas" chega a 573 px) |
| A4 | P3 | `(components)/import/EntityImportQuotaNotice.tsx` | Com 2 de 3 usados aparece "Você chegou ao máximo que o seu plano permite", e ainda cabe 1 |
| A5 | P3 | etapa de resultado | Offline, a tela mostra "Importando…" sem dizer que espera a rede |
| A6 | P3 | etapa de resultado | Queda de rede mostra "Um erro inesperado aconteceu" (mapeamento genérico, já existia) |
| A7 | P3 | `Tabs` do design system | A aba inativa "Prontas" mede 4,47:1 no claro; o mínimo AA é 4,5:1 |
| A8 | P3 | `HookFormSelect` | O select inválido não recebe foco no envio (já existia) |

## Impeccable

Audit feito sobre a tela de importação, com o detector (`[]`, nenhum achado) e medições no navegador. O launcher avisou
que não há `PRODUCT.md`; o contrato usado foi `docs/DESIGN.md`. O relatório não foi salvo pelo `audit-storage`, para não
gravar arquivo no projeto.

| Dimensão | Nota | Base |
|----------|------|------|
| Acessibilidade | 3 | A1, A7, A8 |
| Performance | 3 | leitura do código e 2,4 s de exportação; sem profiling |
| Tema | 4 | tokens; menor contraste medido no escuro 6,45:1 |
| Responsivo | 3 | A3; alvos de 36 px e abas de 29 px (acima dos 24 px do AA, abaixo de 44) |
| Integridade | 4 | detector vazio e só componentes existentes |
| Total | 17/20 | |

A crítica da tela nova foi curta, feita neste mesmo contexto, sem subagentes e sem a rubrica completa. O que vence cada
tela: "Escolher arquivo" na etapa 1, "Conferir linhas" na 2, os três totais e "Importar N linhas" na 3, "N linhas
importadas" na 4 e "Novo" na lista. A prevenção de erro é o ponto forte (nada grava antes da conferência). O ponto fraco
é o estado do sistema quando a rede cai (A2, A5, A6).

`sloplint` em 10 arquivos: os mesmos 2 `FAIL` (26a) e 4 `REFLEX` do handoff, falso positivo porque o foco vem do
`Button`. O modo renderizado não rodou (sem `puppeteer-core`). Com `prefers-reduced-motion`, `document.getAnimations()`
voltou 0 na conferência.

Sugestões de design:

- reorganizar as linhas de erro em blocos no celular (A3);
- no resultado, separar "não enviadas" de "sem confirmação" (A2);
- trocar o texto do aviso de saída durante o envio, que fala em "formulário".

## Evidências e2e

- Contraste mínimo nas etapas 1 a 3: 5,28:1 no claro (4,47:1 na aba do A7) e 6,45:1 no escuro.
- Lista vazia (conta nova): "Exportar todas" desabilitado, "Importar planilha" habilitado.
- Falha de exportação com a API fora: toast "Um erro inesperado aconteceu" e botão habilitado de novo.
- Recusas em es: não é CSV, sem linhas, 501 linhas, aspas sem fechar na linha 2.
- Prints enviados ao board: 11 (lista, arquivo, conferência e resultado em claro e escuro; dois em 390 px; envio
  interrompido). Cópias em `test/e2e/`, que o git ignora.

## Ambiente do e2e

Subi emuladores de Auth, Firestore e Storage (9299, 8180, 9399; hub 4600, log 4700, websocket 9350), `api` (3112, atrás
de um proxy na 3102 para cortar respostas), `app` (3100) e um `next start` da `api` (3122). O build de produção precisou
de credencial Admin falsa, gerada na hora e apagada. Não reutilizei nada: a 8080 (outra sessão) ficou intocada. Derrubei
tudo o que era meu, as portas voltaram livres e as configs temporárias foram removidas. Não houve `.env` criado no repo.
O `next build` deixou `apps/api/.next`, ignorado pelo git.

## Estado de dev alterado

Só o emulador, que morreu com o processo: contas do seed, `qa-csv@example.com`, registros importados e de carga, saldo
de crédito de teste. Nenhum projeto Firebase real foi tocado.

## Decisões tomadas sem o usuário

| Decisão | Regra |
|---------|-------|
| `test = done` com A1 a A3 abertos: nenhum quebra o corte da spec nem um critério | menor impacto |
| Suíte de emulador em portas próprias, sem derrubar a outra sessão | instrução da tarefa |
| Cobrança ligada com chaves Stripe falsas, só para os guards de limite e crédito | menor impacto |
| Achados de design system (A7, A8) ficam fora desta feature | política (dívida adjacente vira achado) |
| Sem E2E novo no Playwright | spec e plano |

## Gate anterior

`review` está `done` no `STATE.md` e os commits dele existem.
