# Critérios de Aceite (Checklist)

Status: ✅ aprovado, ❌ reprovado, 🔒 não verificado. São 18 ✅, 0 ❌ e 0 🔒. "Segunda rodada" é o que foi medido agora,
em `afcfd39c`. "Primeira rodada" é o que foi medido sobre o código de `f6727493` e não foi repetido: desde então só os
dois `global-error.tsx` mudaram em `apps/` e `packages/`, além de testes (`git diff f6727493..HEAD -- apps packages`).
Os detalhes estão em [`report.md`](report.md).

- [x] ✅ **1. Uma página baixa um idioma só** (primeira rodada; na segunda, só a ausência de espanhol nos `.js` da home)
  Ao abrir uma página em `pt-br`, nem o HTML nem os arquivos `.js` trazem textos em inglês ou espanhol. O mesmo vale
  para `en` e `es`, na landing e no painel. O texto fixo em português de `formattedError.ts` não conta, porque não vem
  do dicionário.

- [x] ✅ **2. Cada app baixa só os seus textos** (primeira rodada)
  O HTML e os `.js` da landing não trazem textos do painel, e os do painel não trazem textos da landing. Os textos de
  e-mail não vão ao navegador. As rotas `/api/dictionary/app/*` e `/api/dictionary/web/*` respondem cada uma com a sua
  fatia.

- [x] ✅ **3. Rota de textos** (segunda rodada)
  `/api/dictionary/{app,web}/{pt-br,en,es}` responde 200 em JSON, com resposta estática e cacheável. Um idioma não
  suportado, como `fr`, responde 404. A rota não pede sessão e não devolve dado de usuário.

- [x] ✅ **4. Troca de idioma pelo seletor do painel** (segunda rodada; menu da conta e banner na primeira)
  O documento não recarrega, a URL passa a ter o idioma novo e menu lateral, barra, breadcrumb e menu da conta mudam
  juntos, sem tela em branco nem mistura. Em 390 px o mesmo vale pelo menu móvel.

- [x] ✅ **5. Troca de idioma na landing** (segunda rodada)
  Escolher um idioma no seletor muda a URL, o `lang` do documento e todos os textos, sem recarregar.

- [x] ✅ **6. Falha ao baixar o idioma** (segunda rodada)
  Com `/api/dictionary/app/*` bloqueada ou respondendo erro, escolher um idioma carrega a página inteira no idioma
  novo. A pessoa nunca fica parada nem vê erro.

- [x] ✅ **7. Vale o último clique** (primeira rodada)
  Escolher Español com a rede lenta e, antes de terminar, escolher English termina em `/en`. Isso vale quando o pedido
  de `es` falha e quando ele conclui por último.

- [x] ✅ **8. Preferências e onboarding** (primeira rodada no navegador; segunda nos testes de componente)
  Salvar outro idioma em Conta > Preferências, ou concluir o onboarding escolhendo outro idioma, leva à URL do idioma
  novo com todos os textos nele. Voltar e Avançar depois mostram a tela inteira no idioma da URL.

- [x] ✅ **9. Erros da API e toasts no idioma ativo** (primeira rodada)
  Login com senha errada, na app e na landing, e outros erros com `error.code` mostram a mensagem de `apiErrors` no
  idioma ativo, antes e depois de trocar de idioma.

- [x] ✅ **10. Componentes compartilhados traduzidos** (primeira rodada)
  Tabela, paginação, diálogos e demais componentes do design system seguem o idioma ativo nos dois apps, também na
  área admin.

- [x] ✅ **11. Tela de erro global** (segunda rodada)
  `global-error` com os textos já registrados mostra título, descrição, "tentar de novo" e "ir para o início" no
  idioma ativo. Sem textos (layout raiz falhou), mostra "500" e um link com o nome do produto, marcado com
  `translate="no"`. Em 390 e 320 px, claro e escuro, nada passa da largura: o nome longo quebra em mais linhas,
  mesmo sem espaços, e o nome curto fica em uma linha com 44 px de altura.

- [x] ✅ **12. Página de erro prerenderizada sem divergência** (segunda rodada)
  O `500.html` do build de produção não carrega textos nem estado que o navegador não tenha, nos dois apps. No Next
  16.4 ele é a tela embutida do framework, igual à de `main`, e o `global-error` do repo só aparece em execução.

- [x] ✅ **13. 404, impersonação e troca de painel** (primeira rodada)
  Depois de mudar o idioma, a 404 da landing e a da app, o início da impersonação, a volta ao painel admin e a troca
  entre painel comum e admin continuam no idioma escolhido, sem erro no console. Usuário comum continua sem acesso à
  área admin.

- [x] ✅ **14. Deploy no meio da sessão** (primeira rodada)
  Um documento aberto antes de um build novo, ao trocar de idioma, termina numa carga completa no idioma novo, sem tela
  de erro.

- [x] ✅ **15. Layout `single`** (primeira rodada)
  Com os dois apps no mesmo domínio, `/api/dictionary/app/es` responde pelo domínio da landing.

- [x] ✅ **16. Ganho de peso** (segunda rodada para o "depois" da home; "antes" e dashboard na primeira)
  Na home da landing, o ganho líquido em gzip (JS menos o crescimento do HTML) é de pelo menos 25 KB. O relatório traz
  JS e HTML antes e depois, na landing e no dashboard com sessão.

- [x] ✅ **17. Um teste impede a regressão** (falha provocada na primeira rodada; o teste passa na segunda)
  Se um componente de cliente voltar a importar `translations/`, pelo módulo de cliente ou pelo tradutor de erros, o
  teste de grafo falha nos dois apps e mostra a cadeia de imports.

- [x] ✅ **18. Banner de cookies depois da troca de idioma** (primeira rodada)
  O banner não mistura chaves cruas nem quebra depois da troca. Ele pode continuar no idioma anterior até a próxima
  carga, comportamento que já existia antes desta mudança.

## Roteiro de teste manual

Pré-requisito: emuladores, `api`, `app` e `web` de pé, com o seed aplicado. A senha das contas de seed está em
`docs/SETUP.md`. Abra o DevTools na aba Network.

1. Abra `/pt-br` na landing. Espere o seletor, o título em português e nenhum arquivo contendo "No se pudo".
2. No seletor de idioma, escolha Español. Espere `/es`, `lang="es"` e o título em espanhol, sem recarga.
3. Em `/pt-br/sign-in` da app, digite uma senha errada. Espere o toast em português.
4. Entre com a conta comum do seed. No dashboard, troque para English. Espere menu, barra e breadcrumb em inglês.
5. Volte para `pt-br`, bloqueie `*/api/dictionary/app/*` no DevTools e escolha Español. Espere recarga completa em
   `/es`.
6. Recarregue em `pt-br`, deixe a rede em "Slow 3G", escolha Español e, em seguida, English. Espere terminar em `/en`.
7. Em Conta > Preferências, salve outro idioma. Espere a URL e os textos novos. Use Voltar e Avançar.
8. Abra `/pt-br/nao-existe` na landing e na app. Espere a 404 no idioma da URL.
9. Entre com a conta admin, impersone um usuário, troque o idioma e saia da impersonação.
10. Force um erro no layout raiz (alteração local, descartada depois). Espere o cartão com os textos; com
    `*/api/dictionary/*` bloqueada antes de o layout montar, espere "500" e o nome do produto, sem rolagem horizontal.
11. Repita os passos 4 e 7 em 390 px, no tema claro e no escuro.
