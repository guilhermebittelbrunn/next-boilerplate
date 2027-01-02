# Critérios de Aceite (Checklist)

- [ ] **Sem nenhum campo, as páginas ficam como antes**
  Com as oito variáveis vazias ou ausentes, a política e os termos, nos três idiomas, mostram o mesmo conteúdo
  de antes da mudança. Não aparece bloco vazio, rótulo solto nem linha de data.

- [ ] **"Quem somos" nas duas páginas, no idioma da URL**
  Com razão social, documento e endereço preenchidos, `/pt-br`, `/en` e `/es` mostram a mesma empresa com rótulos
  traduzidos. Os termos mostram o mesmo bloco que a política.

- [ ] **Nome do produto só quando configurado**
  A linha "Produto" entra com `NEXT_PUBLIC_APP_NAME` definida. Sem ela, o nome padrão `next-boilerplate` não
  aparece no bloco, e o nome do produto sozinho não abre o bloco.

- [ ] **Campo vazio não aparece**
  Variável ausente, vazia ou só com espaços conta como não preenchida. O preenchimento parcial mostra apenas as
  linhas com valor.

- [ ] **Documento com rótulo livre**
  O tipo (`CNPJ`, `NIF`, `EIN`) vira o rótulo do número. Número sem tipo usa "Documento" no idioma da página, e
  tipo sem número é ignorado.

- [ ] **Encarregado só na política e só com nome**
  O bloco exige `NEXT_PUBLIC_DPO_NAME` e nunca aparece nos termos. Contato preenchido sem nome é ignorado.

- [ ] **Encarregado sem contato aponta para o canal de privacidade**
  Com nome e sem contato, a linha "Contato" leva ao formulário no idioma da página, ou ao endereço de
  `NEXT_PUBLIC_PRIVACY_CONTACT` quando houver. O canal de privacidade continua no fim da página.

- [ ] **Contato só vira link quando é seguro**
  E-mail vira `mailto:` e URL `https` vira link. Telefone, `mailto:…`, `http://…`, endereço sem esquema e e-mail
  com `?bcc=` aparecem como texto, sem `href`.

- [ ] **Sem encarregado, nenhum bloco vazio**
  A política mostra o canal de privacidade e nenhum título de encarregado.

- [ ] **Data da última atualização por documento**
  Cada página usa a própria variável, no formato `AAAA-MM-DD`, e escreve o mesmo dia no idioma da URL. Data de
  outro formato ou de um dia que não existe não aparece, e o build passa.

- [ ] **Ordem e hierarquia**
  A ordem é título, data, aviso de modelo, "Quem somos", encarregado, texto e canal de privacidade. O `h1`
  continua maior que os `h2` novos.

- [ ] **Aviso de modelo continua**
  Preencher os dados não remove o aviso de que o texto é um modelo.

- [ ] **Responsivo com valores longos**
  Em 320, 390 e 1440 px, nome, endereço, tipo de documento e e-mail longos quebram linha sem rolagem horizontal.
  No celular o rótulo fica acima do valor.

- [ ] **Contraste e tema**
  Rótulo, valor, link e linha de data ficam em 4,5:1 ou mais nos temas claro e escuro.

- [ ] **Teclado**
  O link do encarregado recebe foco por Tab, na ordem da leitura, com contorno visível.

- [ ] **Páginas estáticas**
  No build de produção as seis rotas saem pré-renderizadas com os valores no HTML. Mudar uma variável pede
  deploy novo.

- [ ] **Guias apontam para a configuração**
  `FORKING.md`, `SETUP.md`, `PRE-PRODUCTION.md` e o roteiro de entrega citam as variáveis, e o item 5.11 continua
  cobrando o rodapé ou a página "sobre".

Autorização, ownership, modo de produto, `error.code`, duplo clique e filtros não se aplicam: a mudança são duas
páginas públicas sem formulário, API ou dados de usuário.

## Roteiro de teste manual

As variáveis são gravadas no build. Depois de mudar qualquer uma, rode `pnpm --filter web build` e
`pnpm --filter web start` (porta 3001) antes de conferir.

| Passo | Entrada | Esperado |
|---|---|---|
| 1 | Nenhuma variável. Abrir `/pt-br/legal/privacy` e `/pt-br/legal/terms` | Páginas como antes, sem data e sem "Quem somos" |
| 2 | `NEXT_PUBLIC_APP_NAME="Acme App"`, `NEXT_PUBLIC_COMPANY_LEGAL_NAME="Empresa Exemplo Ltda"`, `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE="CNPJ"`, `NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER="00.000.000/0001-00"`, `NEXT_PUBLIC_COMPANY_ADDRESS="Rua Exemplo, 100"` | "Quem somos" nas duas páginas: Produto, Razão social, CNPJ, Endereço |
| 3 | Repetir o passo 2 em `/en` e `/es` | "Who we are" e "Quiénes somos", com os mesmos valores |
| 4 | Somar `NEXT_PUBLIC_DPO_NAME="Jane Roe"` e `NEXT_PUBLIC_DPO_CONTACT="dpo@example.com"` | Bloco do encarregado só na política, e o e-mail abre o cliente de e-mail |
| 5 | Apagar `NEXT_PUBLIC_DPO_CONTACT` | "Contato" leva a "Formulário de contato" |
| 6 | `NEXT_PUBLIC_DPO_CONTACT="mailto:dpo@example.com"` | Texto sem link |
| 7 | `NEXT_PUBLIC_PRIVACY_UPDATED_AT="2026-03-01"`, `NEXT_PUBLIC_TERMS_UPDATED_AT="2026-04-15"` | "1 de março de 2026" na política e "15 de abril de 2026" nos termos |
| 8 | Datas `2026-02-30` e `01/03/2026` | Nenhuma linha de data |
| 9 | Endereço com mais de 150 caracteres e e-mail longo; janela em 320 px | Texto quebra, sem rolagem horizontal |
| 10 | Trocar o tema do sistema para escuro | Rótulos, valores e link legíveis |
| 11 | Tab a partir do topo da política | Depois do cabeçalho, o foco chega ao e-mail do encarregado, com contorno |
