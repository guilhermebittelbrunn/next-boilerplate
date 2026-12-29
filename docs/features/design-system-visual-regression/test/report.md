# QA: comparação de telas do design system (segunda rodada)

Resultado: bloqueado por falta de medição. Não achei defeito de código. O contêiner que sobrevivia agora sai, mas a
comparação completa das 81 referências não coube no prazo da execução: o load da máquina ficou entre 15 e 80, por causa
de outras tarefas.

## Contêiner do navegador

| Situação, com `pnpm visual` literal | Contêiner | Execução seguinte |
|-------------------------------------|-----------|-------------------|
| `SIGINT` no grupo do processo, com navegadores abertos | saiu em 3 s | começou |
| Teto de tempo estourado, com falhas e teardown também estourado | saiu | não repetida; porta 3330 livre |

O defeito da primeira rodada está corrigido nessas duas situações. O fim normal com saída 0 não foi medido aqui: o
handoff o mediu com uma config enxuta.

## Comparação

| Execução | O que rodou | Resultado |
|----------|-------------|-----------|
| 1, `--workers=3 --global-timeout=1080000`, interrompida aos 13 min | 4 `setup` e 21 capturas: `tokens`, `typography`, `page-header`, `settings-section`, `navbar`, `panel-navbar-controls` e `language-switcher` nas três variações | 21 sem diferença |
| 2, com mudanças de propósito, `-g "(typography\|ds-card\|qa-probe)$"`, teto de 520 s | 4 `setup` e 9 capturas | 6 falhas esperadas; as 3 de `ds-card` cortadas pelo teto |

Cada captura levou de 40 s a 1,7 min, e o `setup`, cerca de 3 min. Nesse ritmo as 81 levariam mais de 30 min.

Na execução 2, `typography` falhou nas três variações (951x315 virou 951x359 no desktop, 358x472 virou 358x516 no
celular) e a seção nova `qa-probe` falhou com `A snapshot doesn't exist`. Essa execução grava o PNG que falta em
`references/`; apaguei os três.

## Lista "Verificar no /test"

| # | Item | Veredito |
|---|------|----------|
| 1 | Contêiner depois de `pnpm visual`, e a execução seguinte | confirmado para interrupção e teto estourado; fim com saída 0 não medido |
| 2 | Encerramento em Docker nativo no Linux | impossível aqui, sem máquina Linux |
| 3 | Servidores depois de um sinal externo | confirmado que ficam: depois do `SIGINT`, `api`, `app`, `web` e os emuladores seguiam nas portas 30 s depois. O contêiner saiu |
| 4 | Comparação completa sem diferença | não confirmado, 21 de 81 |
| 5 | Ruído em cinco execuções | não medido |
| 6 | Critérios 3, 8 e 9 | 9 confirmado; 8 pela metade; 3 não medido |
| 7 | Cache do gate | confirmado: segunda execução veio do cache; um espaço no `ci.yml` deu `MISS`; revertido deu `HIT` |
| 8 | Itens que só a PR prova | impossível sem PR |

Sobre o item 3: o sinal foi mandado com `kill -INT` ao grupo, não por um terminal, e o `pnpm` registrou
`Command failed with signal "SIGTERM"`. Minha hipótese é que o `pnpm` derruba o Playwright antes do teardown. Não testei
o `pnpm e2e`, que usa as mesmas entradas de servidor, então não sei se o comportamento é herdado. O `SETUP.md` só
promete a saída do contêiner. Quem interromper a suíte deve conferir as portas. Fica como observação, sem reprovar a
feature.

Da primeira rodada, sem repetir porque o código desses caminhos não mudou: o raio dos botões apontou `ds-button`,
`footer` e `page-form-footer`; o update seletivo regravou só três PNG; o `report.mjs` e o Docker inacessível se
comportaram como esperado.

## Testes

| Comando | Resultado |
|---------|-----------|
| `pnpm check` | 1973 arquivos, sem correções |
| `pnpm --filter e2e typecheck` | sem erro |
| `pnpm --filter e2e test` | 9 arquivos, 67/67 |
| `node --test` das três pastas de `scripts/` | 205/205 |
| `pnpm turbo run test --filter=e2e` | 2 tasks com sucesso |

A primeira tentativa do `pnpm --filter e2e test` deu 66/67. A causa foi a minha troca temporária da porta 8080 para
8180 em `urls.ts`; com o arquivo restaurado passou.

O `pnpm test` do root não rodou nesta rodada: o turbo não tinha cache das tasks, e na primeira rodada a linha levou
15 min com tempos esgotados. A paridade de i18n não foi rodada, o diff não toca tradução. Não criei teste novo: os três
da primeira rodada cobrem o que dá para provar sem Docker.

### Lacunas herdadas

| Lacuna | Situação |
|--------|----------|
| `report.mjs`, filtro `appearance` e referência órfã sem teste | fechadas na primeira rodada |
| Comparação completa e cinco rodadas | aberta |
| Ciclo de vida do contêiner sem teste automatizado | aberta, só se prova com Docker |
| Job `visual` no runner do GitHub | aberta, depende da PR |
| Seção `feature-flag` fora da comparação | fora de escopo, documentada no `SETUP.md` |

## Escopo que não se aplica

O diff não toca tela do produto, então não usei `agent-browser` nem `/impeccable`. Não abri imagens nesta rodada; a
primeira viu as 81, e as referências não mudaram desde então.

## Ambiente

Subi, pelo `pnpm visual`, o contêiner na porta 3330, os emuladores (Firestore em 8180, Auth, Storage e UI) e `api`,
`app` e `web` em 3102, 3000 e 3001. Depois da interrupção encerrei pelo PID os servidores e emuladores que sobraram.
No fim, `docker ps -a --filter publish=3330` e as portas 3000, 3001, 3102, 3330, 8180, 9099, 9199 e 4001 estavam
vazios.

As trocas temporárias em `urls.ts`, `firebase.json`, `page.tsx` do playground, `globals.css` e `ci.yml` foram
revertidas. Não toquei nos processos das portas 3002 e 8080 nem no contêiner da porta 3030, de outras worktrees. Não
criei conta fora do emulador.
