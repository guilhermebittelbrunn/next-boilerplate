# Relatório de teste: aviso quando outra pessoa já alterou o registro

Rodado em 30/12/2026 na branch `feat/concurrent-edit-protection`. Aprovado: nenhum defeito da entrega. Os critérios,
com status item a item, estão em [`criterios-aceite.md`](criterios-aceite.md).

## Testes automatizados

| Comando | Resultado |
|---------|-----------|
| `pnpm test:changed` (JDK 21) | i18n 39/39, sdk 2/2, api 2240/2240, app 93/94, generators 6/6, emulador 115/115; "pacotes de scripts/" falhou |
| `pnpm --filter app exec vitest run __tests__/entitiesListSelection.test.tsx` | 11/11 |
| `pnpm test` em `scripts/production-smoke` e `scripts/env-doctor` | 72/72 e 48/48 |
| `pnpm --filter app exec vitest run __tests__/entityEditConflict.test.tsx` | 10/10 |
| `pnpm --filter api exec vitest run __tests__/baseRepository.test.ts` | 109/109 |
| `pnpm --filter api test:emulator __tests__/entityConcurrentEdit.emulator.test.ts` | 2/2 |
| `pnpm --filter {app,api,@repo/sdk} typecheck` | sem erro |
| `pnpm check` | 1972 arquivos, sem erro |

As falhas do `test:changed` vieram de carga da máquina (média acima de 40): o teste da `app` estourou o limite de 20 s e
passou sozinho, e os pacotes de script passaram quando repetidos. A saída do `test:changed` foi uma só, antes dos testes
novos; os dois arquivos alterados depois rodaram isolados.

`--consumers` não rodou: o SDK ganhou um campo opcional de tipo e o i18n, chaves novas. Ficou para o CI, na linha do
comando: "consumidores do que mudou em pacotes (@repo/analytics, @repo/auth, @repo/design-system, @repo/email,
@repo/sdk, @repo/shared, api, app, e2e, web)". Também ficam para o CI a suíte completa, o e2e e o `pnpm crud:check`.

No lugar do `crud:check`, copiei o repositório para `/tmp`, gerei o CRUD da fixture `product`, rodei lint e typecheck de
`api`, `app` e `sdk` e os testes gerados (16 na API, 3 no app). Não gerei a fixture `category` nem testei a recusa da
segunda execução.

### Testes novos

| Arquivo | Caso | Falha sem a proteção |
|---------|------|----------------------|
| `apps/app/__tests__/entityEditConflict.test.tsx` | foto não trocada não é reenviada, nem ao salvar por cima | sim |
| mesmo arquivo | campo de foto travado durante o salvamento | sim |
| `apps/api/__tests__/baseRepository.test.ts` | renomear junto com anexo regrava os termos de busca | sim |

O Firestore simulado desse arquivo ganhou `get(campo)` no snapshot da transação, que o `updateWithAttachments` usa. Para
ver cada teste falhar, desfiz a proteção no código de produção e restaurei em seguida; o `git status` ficou só com os
dois arquivos de teste.

Todos ficam na faixa barata. O único teste de emulador da feature já existia e prova a disputa entre transações.

## Lista "Verificar no `/test`" da revisão

| # | Item | Veredito | O que foi medido |
|---|------|----------|------------------|
| 1 | Conflito em duas abas | confirmado | `PUT` 409, diálogo, nenhum toast, texto intacto; as três saídas funcionam |
| 2 | Sem conflito com a própria pessoa | confirmado | salvar duas vezes, interruptor e lote de status: todos os `PUT` 200 |
| 3 | Foto trocada por outra pessoa | confirmado | depois de "Salvar por cima" fica o arquivo de A, que carrega; o anterior saiu do Storage |
| 4 | Anexo com conflito | confirmado | 409 e depois 200; `contrato-a.pdf` e `contrato-b.pdf` presentes e legíveis |
| 5 | Foto não salva ao recarregar | confirmado | prévia volta ao arquivo gravado |
| 6 | Campo de foto travado | confirmado | com o envio atrasado em 6 s, seletor e botões `disabled`; liberados depois do 409 |
| 7 | Clique duplo | confirmado | clique duplo e cliques a 30 e 120 ms: um `PUT`. Ver a observação abaixo |
| 8 | Renomear e anexar | confirmado | a busca por "Zuleica" traz o registro renomeado |
| 9 | Rede cortada e registro excluído | confirmado | toast, diálogo fechado, texto intacto nas saídas que fazem requisição |
| 10 | Larguras, temas, idiomas | confirmado | 320, 390 e 1440 px, claro e escuro, 3 idiomas, sem estouro; em es a 1440 px são duas linhas; foco volta a "Salvar" |
| 11 | Teste de disputa | confirmado | 2/2 com a comparação; 0/2 sem ela |
| 12 | Tela de CRUD gerado | confirmado | conflito, continuar, recarregar, salvar por cima, interruptor e reabrir |

Observação do item 7: dois cliques disparados no mesmo ciclo, por script, enviam dois `PUT` (um 200, um 409). A tela
volta para a lista com o toast de sucesso e sem diálogo. Um clique humano não chega tão junto, e o envio duplo nesse
intervalo já existia antes, porque a validação do formulário é assíncrona.

## O que foi observado no navegador

- Diálogo: título "Este registro mudou enquanto você editava", com os botões "Continuar editando", "Carregar a versão
  atual" e "Salvar por cima". Largura de 576 px no desktop, 358 px a 390 px e 288 px a 320 px.
- Contraste, claro e escuro: título 17,76 e 15,39; descrição 6,02 e 6,91; botão destrutivo 6,38 e 4,8.
- Teclado: foco inicial em "Continuar editando", Tab e Shift+Tab presos no diálogo, anel de 3 px na cor primária.
- Movimento: entrada de 240 ms; com `prefers-reduced-motion`, a escala fica em 1 e sobra a troca de opacidade.
- O título do diálogo vence a tela. Na edição sem diálogo, vencem o título da página e "Salvar".
- API: 409 `RECORD_CHANGED`, 400 `VALIDATION_FAILED`, 404 `ENTITY_NOT_FOUND`, 401 `AUTH_INVALID_TOKEN`, conforme os
  critérios.
- Navegador marcado como offline: a gravação fica em pausa, os três botões ficam desabilitados e Esc é ignorado até a
  conexão voltar, quando a gravação segue sozinha. É o comportamento padrão do React Query no app inteiro.

Doze prints foram enviados ao board. As cópias em `test/e2e/` são descartadas pelo `.gitignore`.

## Impeccable (`audit`)

O detector rodou só por regex nos `.tsx` e não apontou nada. Não existe `docs/product/`, então o contexto foi o
`docs/DESIGN.md`. O relatório não foi salvo no armazenamento da skill, para não gravar arquivo no projeto.

| Tela | Acessibilidade | Performance | Tema | Responsivo | Integridade | Total |
|------|----------------|-------------|------|------------|-------------|-------|
| Diálogo de conflito | 4 | 4 | 4 | 3 | 4 | 19/20 |
| Edição de entity | 4 | 4 | 4 | 3 | 4 | 19/20 |

Nenhum P0, P1 ou P2.

O `sloplint` marcou 1 FAIL (`26a`, sem `:focus-visible`) e 2 REFLEX no diálogo. O FAIL foi derrubado pela medição do
anel de foco: os estados vêm do `Button`. A passada renderizada do `sloplint` não rodou por falta do `puppeteer-core`.

### Sugestões de design

- P3: os botões do diálogo têm 36 px de altura. Passam do mínimo de 24 px do WCAG 2.5.8 e ficam abaixo de 44 px. É o
  tamanho do `Button` do design system.
- P3: em es, a 1440 px, "Guardar de todos modos" cai sozinho na segunda linha.

## Lacunas

| Lacuna | Veredito |
|--------|----------|
| Edição de registro com foto (revisão) | fechada |
| Termos de busca em `updateWithAttachments` (revisão) | fechada |
| Campo de foto travado (revisão) | fechada |
| Teste do diálogo no CRUD gerado (handoff) | continua aberta; o comportamento foi conferido no navegador |
| Teste do `onSuccess` do interruptor no molde gerado (handoff) | continua aberta; conferido no navegador |
| `cleanup()` repetido em `entityEditConflict.test.tsx` (revisão) | continua aberta, sem efeito no resultado |
| Aviso falso ao usar "avançar" do navegador depois do interruptor (plano, roteiro 7) | 🔒 não medido; o plano já aceita essa sobra |
| Personificação no navegador (plano, roteiro 15) | fora de escopo do diff; coberta por teste de componente |

## Fora do escopo desta entrega

- O lote de status atualiza só a lista sem busca (`useEntityBulkActions.tsx`, a partir da linha 94). Visto por leitura.
- Uma releitura em segundo plano que falhe troca o formulário preenchido pela tela de erro
  (`EditEntityClient.tsx:176`). Visto por leitura.
- `AGENTS.md:61` manda usar `window.location.reload()` e `apps/app/CLAUDE.md:85` proíbe.
- Sem conexão, os botões de gravação giram sem dizer por quê. Vale para o app inteiro.

## Ambiente

Subi os emuladores (8080, 9099, 9199, 4001, 4400), a API em 3112 e o app em 3110, sem usar 3000 a 3003. Não havia nada
nessas portas e não reutilizei processo de ninguém. O hub dos emuladores caiu uma vez, com `ENOENT` num blob do Storage
no `firebase-debug.log`, depois dos testes de arquivo; derrubei o processo do Firestore que sobrou, subi de novo e refiz
o seed. No fim derrubei tudo por PID e confirmei as portas livres. A cópia do CRUD e os logs de depuração foram apagados.

Os dados e contas são os do seed do emulador e sumiram com ele. Nada foi criado em projeto Firebase real. Nenhuma
pendência de infraestrutura.
