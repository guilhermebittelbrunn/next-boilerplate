# Relatório de QA: kickoff decide e registra o modo de uso

Rodada autônoma do `/cycle`, passo `/test`, na branch `feat/app-layout-single-domain` (não protegida), em
2026-12-17. Escopo: o diff desta feature em `scripts/kickoff/`, `.claude/commands/kickoff.md` e `docs/FORKING.md`.
Nenhum app nem pacote do monorepo mudou, então não houve typecheck, paridade de i18n nem os três idiomas: o formulário
é ferramenta de dev em pt-br.

Resultado: nenhum defeito de produção. 14 de 15 critérios passaram com medição própria; o critério da execução
interativa do `/kickoff` ficou como não verificado (a prosa foi conferida, a execução por um modelo não).

## Cobertura e gates

| Comando | Resultado |
|---------|-----------|
| `pnpm kickoff:test` | `# tests 68 · # pass 68 · # fail 0` (igual ao review) |
| `pnpm check` | `Checked 1513 files in 805ms. No fixes applied.` |
| `pnpm test` (raiz) | não rodado: nenhum workspace importa `scripts/kickoff`, e o `kickoff:test` fica fora do turbo. O diff não toca nada que o `pnpm test` exercite |

Nenhum teste novo foi criado. Os 68 testes já cobrem a migração v1/v2, `resolveAppLayout`, `recommendAppLayout` nos
limites, os três documentos nos dois modos, o schema e o servidor lendo o disco no POST. O que faltava cobrir é o
`app.js` (`load`, `save` com o cabeçalho `x-kickoff-loaded-layout`, troca de rádio, rascunho), que não tem jsdom no
`kickoff:test`; foi percorrido no navegador.

### Decisões de custo de teste

| Módulo | Decisão |
|--------|---------|
| `documents.mjs` | o unitário já bastava: `appLayout.test.mjs` e `documents.test.mjs` cobrem migração, recomendação e documentos |
| `kickoff.schema.json` / `validate.mjs` | o unitário já bastava: `validate.test.mjs` cobre valor fora da lista, chave extra, data e campo obrigatório |
| `server.mjs` | `server.test.mjs` já sobe o processo e prova a leitura do disco no POST e o `--render` com v2; nada novo |
| `public/app.js` | sem teste automatizado; percorrido com `agent-browser` (abaixo). Criar teste exigiria jsdom no `kickoff:test`, fora do escopo desta etapa |

## Critérios de aceite

Lista completa e texto em `test/criterios-aceite.md`.

| # | Critério | Status | Meio |
|---|----------|--------|------|
| 1 | Escolha "Como o produto roda" no formulário | ✅ | e2e |
| 2 | Cobrança renomeada pelo que faz | ✅ | e2e + `grep` |
| 3 | `kickoff.json` v3, v2 migrado sem perder campo | ✅ | e2e + render + unit |
| 4 | Confirmação sem data descartada, valor inválido recusado | ✅ | render + e2e |
| 5 | `PRODUCT.md` abre com "Como o produto roda" | ✅ | render + e2e (Revisar) |
| 6 | Rótulo das telas conforme o modo | ✅ | render + e2e |
| 7 | Wireframe e prompt de design sem barra lateral em `single` | ✅ | e2e + render |
| 8 | Recomendação nos limites | ✅ | e2e + unit |
| 9 | Formulário aberto não apaga a confirmação | ✅ | e2e + `curl` |
| 10 | Trocar o modo desfaz a confirmação (inclusive com duas abas) | ✅ | e2e |
| 11 | Rascunho restaurado com outro modo | ✅ | e2e |
| 12 | Teclado e foco no rádio | ✅ | e2e |
| 13 | Tema claro, escuro e 390 px | ✅ | e2e |
| 14 | `/kickoff` recomenda, pergunta por último e bloqueia o Passo 4 | 🔒 | leitura + simulação com `kickoff:render` |
| 15 | `FORKING.md` §0 | ✅ | leitura |

## Verificar no `/test`: vereditos

- **Confirmação com o formulário aberto, pelo anexo de design.** Confirmado. Formulário carregado em `split`; o
  `kickoff.json` foi editado por fora para `{"value":"single","confirmed":true,"confirmedAt":"2026-12-17"}` e o
  `kickoff:render` rodou ("| Validação | validado em 2026-12-17 |"). Sem recarregar, anexei um PNG à tela "Agenda" na
  etapa Telas. Status "Salvo às 21:33: 5 arquivos"; o disco manteve `single` confirmado, `screens[0].design` virou
  `agenda.png`, e o formulário passou a `single` marcado com "Validado em 2026-12-17 no /kickoff.". O select "Onde"
  das telas `app` mudou para "Área do usuário (apps/app)" sem recarregar. Depois, seta para cima até `split` e Salvar:
  disco `{"value":"split","confirmed":false,"confirmedAt":""}` e `PRODUCT.md` "_a validar_ no `/kickoff`".
- **Duas abas.** Confirmado. Abas A e B em `single` confirmado. B trocou para `split` e salvou (disco `split` não
  confirmado). A salvou sem mexer: o disco continuou `split` não confirmado, e A redesenhou com `split` marcado e
  "Validação: a validar no /kickoff.".
- **Rascunho restaurado com outro modo.** Confirmado. Disco em `single` confirmado e rascunho em `split`: ao recarregar,
  aviso "Rascunho restaurado", `split` marcado, "a validar", status "Alterações não salvas". "Descartar e usar o que
  está salvo" voltou a `single` com "Validado em 2026-12-17 no /kickoff." e apagou o rascunho do `localStorage`. Salvar
  o rascunho sem descartar grava `split` não confirmado, como o handoff registra (sentido seguro).
- **Migração v2 completa.** Confirmado. Fixture v2 gerada pelo `normalizeKickoff` do `HEAD` (versão 2) com planos,
  palavras-chave em dois idiomas, veredito, três entidades com campo e relação, três telas e `features`. Pelo
  formulário (botão Salvar) e pelo `kickoff:render`, o `diff` mostrou só `"version": 2` → `3` e o bloco
  `"appLayout": {"value":"split","confirmed":false,"confirmedAt":""}`.
- **`/kickoff --specs` com `.md` antigos.** Confirmado por leitura e simulação; a execução interativa fica 🔒. O Passo
  0.3 (`kickoff.md:46-47`) manda fazer a subseção "Modo de uso" antes do Passo 4 quando `appLayout.confirmed` é
  `false`, e o item 1 (`:122-124`) manda rodar o render também no `--specs`. Simulei: v2 sem bloco → `kickoff:render`
  → `PRODUCT.md` com "Como o produto roda" e "Recomendação do kickoff | `single`. 2 módulos na área do usuário
  (Agendamento, Cliente), sem organizações…". Gravei a resposta como o item 5 manda e rodei o render: "| Validação |
  validado em 2026-12-17 |", `SCREENS.md` com "Área do usuário (apps/app)". O item 6 e o Passo 4 item 0 (`:212-215`)
  param sem confirmação e dizem o motivo.
- **Visual da etapa Recursos e regras.** Confirmado, com os valores na seção de evidências.
- **Documentos gerados.** Confirmado. `PRODUCT.md`: "## Como o produto roda" na linha 5 e "## Ideia" na linha 20.
  `SCREENS.md` abre com "Modo de uso: tudo num endereço só (`single`), validado em 2026-12-17." e usa "Área do
  usuário (apps/app)" nas telas `app` e "Painel do admin (apps/app)" na de admin. `DESIGN-PROMPT.md` em `single`:
  "Área do usuário: cabeçalho de site no lugar da barra lateral, com a marca à esquerda, até 4 links (o Início
  incluído; os demais num menu "Mais")…" e "Admin (/admin): barra lateral recolhível à esquerda"; em `split`,
  "Painel (app e admin): barra lateral recolhível à esquerda".

## Evidências e2e

Servidor em `http://localhost:3010` com `KICKOFF_PRODUCT_DIR` apontando para o scratchpad da sessão. Prints em
`test/e2e/` (descartados pelo `.gitignore`); o texto abaixo é a prova.

- Etapa Recursos, arquivo v2: rádios `split:true,single:false`, "Validação: a validar no /kickoff.", select "Cobrança
  no produto" com "Desligada: sem planos, checkout nem aba de cobrança" selecionado, variáveis com
  `NEXT_PUBLIC_APP_LAYOUT=split`. Em `single`, a lista ganha `APP_ZONE_URL`.
- Painel "Monetização": "Como o produto cobra. Os modelos são planejamento; o interruptor que liga a cobrança fica em
  Recursos e regras." O texto do formulário na etapa não contém "navega".
- Recomendação na pré-visualização: 2 módulos → `single`; organizações ligadas → "Landing e painel separados.
  Organizações ligadas: a Equipe ocupa uma vaga do cabeçalho…"; desligar volta a `single`; 3 módulos (com uma entidade
  `ProfissionalResponsavelPeloAtendimentoComNomeMuitoLongoSemEspaco`) → `single`; 4 módulos → `split` com "no single, a
  partir do 4º, iriam para o menu "Mais"". Todas sem salvar.
- Wireframe na galeria em `single`: `single/app` com `.side` `display: none`, `single/admin` com `display: block`.
- Teclado: seta para cima em `single` → `split` com foco no `split`, `:focus-visible` verdadeiro, contorno
  `solid 2px oklch(0.556 0 0)` com `outline-offset: 2px` sobre fundo `oklch(0.2 0 0)`, cerca de 3,8:1. Seta para baixo
  volta a `single` com "Validado em 2026-12-17 no /kickoff." e foco no `single`.
- Duplo clique em Salvar (dois `click()` seguidos) com o disco em `single` confirmado por fora: disco continuou
  `single` confirmado, JSON válido, 3 telas; formulário em "Validado em 2026-12-17".
- Erro: rascunho com `appLayout.value: "both"` → Salvar → "Não salvo: 1 campo(s) inválido(s)" e o alerta "O arquivo
  não foi salvo. Corrija: appLayout.value: valor fora da lista: "both""; `kickoff.json` byte a byte igual ao de antes.
- Forja: POST com `Origin` da página, cabeçalho `x-kickoff-loaded-layout: single` e corpo `single` confirmado, com o
  disco em `split` não confirmado → resposta e disco `split` não confirmado. Sem `Origin` → 403.
- Contraste do texto secundário (`small` dos rádios e linha de situação): claro `oklch(0.5 0 0)` sobre branco, cerca de
  6,0:1; escuro `oklch(0.708 0 0)` sobre `oklch(0.2 0 0)`, cerca de 7,0:1.
- 390 px (claro e escuro): `scrollWidth` do documento 375 com viewport 390 (a diferença é a barra de rolagem), sem
  rolagem horizontal. Cada opção de rádio é um `<label>` de 309 × 117 a 135 px, alvo de toque inteiro. O cartão "Como o
  produto roda" com o nome longo: `clientWidth` 307 = `scrollWidth` 307, o nome quebra dentro do cartão. Alternância
  "Formulário" / "Pré-visualização" funciona.
- Etapa Revisar: a aba `PRODUCT.md` mostra "Como o produto roda" (posição 279 do texto) antes de "## Ideia" (1462).

## Gate de 6 perguntas (`docs/DESIGN.md` §5), etapa Recursos e regras

1. Específico: sim. O painel fala dos endereços, deploys e da regra de módulos do cabeçalho deste repositório.
2. Evidência: passo pulado, sem chave de ThinkUI ou Uizze.
3. Estados: vistos com conteúdo real "a validar", "validado", recomendação diferente da escolha, valor inválido (aviso
   de erro) e excesso (nome longo, 4 módulos). O painel não tem estado de carregando próprio; o "Salvando…" do
   cabeçalho já existia.
4. Conteúdo: `example.com` é marcador intencional, e o bloco do `PRODUCT.md` diz para trocá-lo pelo domínio do produto.
5. Hierarquia: vence a escolha "Como o produto roda", primeiro painel da etapa, com a opção marcada em borda forte.
6. Limites: só Chromium (via `agent-browser`); sem Safari, Firefox, toque real nem leitor de tela.

## Impeccable

`impeccable audit` na etapa Recursos e regras. O lançador rodou; `docs/DESIGN.md` não cobre `scripts/kickoff/public`,
então serviu de referência e não de contrato. O detector por URL (390 × 844) devolveu `[]`. Nos arquivos, dois achados,
ambos em linhas que o diff não toca: `styles.css:657` (`border-left: 3px` num cartão arredondado) e `styles.css:50`
(fonte Geist Mono).

| Dimensão | Nota | Achado principal |
|----------|------|------------------|
| Acessibilidade | 3 | rádio nativo de 13 px, mas dentro do `<label>`; `role="radiogroup"` com `aria-label`; foco visível medido |
| Performance | 3 | o formulário refaz o `innerHTML` a cada redesenho, comportamento anterior à feature |
| Tema | 4 | só variáveis de cor; claro e escuro medidos |
| Responsivo | 4 | sem rolagem horizontal em 390 px; nome longo quebra |
| Integridade | 3 | dois achados do detector, anteriores ao diff |
| **Total** | **17/20** | Bom |

Nenhum P0 nem P1. O relatório não foi salvo pelo `audit-storage` do impeccable, porque ele grava arquivo no projeto.

### Sugestões de design (P2/P3, sem bloquear)

- P3: o wireframe de tela `app` em `single` só esconde a barra lateral. Desenhar uma faixa de cabeçalho deixaria
  explícita a diferença para o `split`.
- P3: com `KICKOFF_PRODUCT_DIR` apontando para outra pasta, o servidor e o `kickoff:render` continuam imprimindo
  "salva em docs/product/" e "Documentos regenerados: docs/product/…". É comportamento anterior à feature, mas no modo
  teste do `/kickoff` pode fazer alguém procurar arquivo no lugar errado.
- P3 (detector, fora do diff): o `border-left` de `styles.css:657`.

## Lacunas do handoff e do review

- `app.js` sem teste automatizado: continua aberta. Os caminhos de `load`/`save`/rádio/rascunho foram percorridos no
  navegador nesta rodada, mas não há rede de regressão.
- Corrida entre `kickoff:render` e POST simultâneos: fora de escopo, como o review decidiu. Não exercitada.
- Rascunho anterior a uma confirmação grava o modo do rascunho sem confirmação: confirmada como atalho documentado, no
  sentido seguro.
- Execução interativa do `/kickoff` (pergunta com a recomendação primeiro, parada no Passo 4): continua 🔒. É prosa de
  comando; conferi o texto e simulei as gravações e os renders, sem rodar o comando inteiro.
- `NEXT_PUBLIC_WEB_URL` fora das variáveis do bloco (🟢 do review): continua aberta, fora do corte da spec.

## Ambiente do e2e

- Porta 3010 livre antes (`lsof -ti tcp:3010` vazio). Subi `node scripts/kickoff/server.mjs` (o mesmo que
  `pnpm kickoff`) com `KICKOFF_PRODUCT_DIR` no scratchpad da sessão, e derrubei pelo PID ao final. Depois,
  `lsof -ti tcp:3010` saiu vazio.
- `agent-browser`: uma sessão, comandos em sequência, fechada no fim ("Browser closed").
- Nada reutilizado do ambiente do usuário; nenhum outro serviço tocado.

## Estado de dev alterado

Nenhum. Todos os `kickoff.json`, documentos gerados e o PNG de teste ficaram no scratchpad. `docs/product/` não existe
no repositório depois da rodada (`ls docs/product` → "No such file or directory"; `git status` sem entrada nova fora de
`docs/features/kickoff-app-layout-decision/`). Sem conta, senha ou dado pessoal: a fixture usa um produto fictício.
