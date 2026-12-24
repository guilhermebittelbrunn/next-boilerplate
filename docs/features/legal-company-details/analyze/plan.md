# Análise e blueprint: dados da empresa nas páginas legais

- **Spec de origem:** [`legal-company-details`](../../../../specs/features/legal-company-details.md), tratada como `approved`.
- **Branch:** `feat/legal-company-details`.
- **Rodada:** autônoma, sem ninguém para responder. As decisões estão no fim, cada uma com a alternativa
  descartada e a regra usada.

## O que mudou ao conferir a spec

Todas as linhas citadas na spec batem com o disco, e as dos docs também (`docs/SETUP.md:83`,
`docs/FORKING.md:643`, `docs/PRE-PRODUCTION.md:572`, `docs/INCIDENT-RESPONSE.md:19`, `docs/ROPA.md:57`).
Quatro pontos pedem cuidado na implementação:

1. O texto de "Seus direitos" manda a pessoa usar "o canal de privacidade abaixo"
   (`translations/apps/web/pages/legal/index.ts:57`). O bloco do canal fica na política, no fim, com ou sem
   encarregado.
2. `getBrand()` sempre devolve um nome (`packages/next-config/brand.ts:61-65`). Sem configuração, ele é
   `next-boilerplate`, que é texto de exemplo e não pode ir para a página.
3. O helper `formatPeriodEnd` (`packages/shared/utils/helpers/formatPlanPrice.ts:92-100`) formata data sem
   fixar o fuso. Medido com Node 22 em `America/Sao_Paulo`: `2026-03-01` vira "28 de fevereiro de 2026".
   Não o reaproveite aqui.
4. `new Date("2026-02-30")` não falha: vira 2 de março. A validação da data precisa comparar ida e volta.

### Conferência da Resolução CD/ANPD 18/2024

**Não confirmada em fonte oficial nesta rodada (2026-12-24).** As ferramentas de acesso à web foram negadas
na sessão, então a página do Diário Oficial não chegou a ser aberta.

| Ponto | O que há no repositório | Situação |
|-------|-------------------------|----------|
| Divulgação em local de destaque e de fácil acesso no site (art. 9º) | Nota [`compliance-trust-baseline`](../../../../specs/reference/research/compliance-trust-baseline.md), coletada em 2026-08-21, que cita o repositório do Ministério da Justiça: https://dspace.mj.gov.br/handle/1/13151 | Lido antes em fonte oficial, segundo a nota; não relido agora |
| Canal de comunicação para quem é dispensado (art. 3º, § 3º) | Mesma nota | Idem |
| Nome completo do encarregado | Só a cópia de terceiro citada na spec | Não confirmado; a nota não trata disso |

Nenhuma decisão do plano depende do ponto em aberto. O bloco fica no topo da política e o nome é texto
livre. Os documentos do fork não devem citar "nome completo" como exigência da resolução até alguém abrir a
fonte oficial.

## Etapa 1: análise

### Objetivo

O fork preenche a identificação da empresa uma vez, em variáveis de ambiente da landing, e a política e os
termos passam a mostrá-la nos três idiomas. Sem preencher nada, as páginas não mudam.

### Escopo

Entra o corte da spec, sem acréscimo: razão social, tipo e número do documento, endereço, nome e contato do
encarregado, data da última atualização, e os ponteiros nos guias.

Fica fora, por decisão da spec: reescrever os textos legais, rodapé da landing, validação do documento em
base pública, aceite registrado dos termos e dados fiscais da Stripe. O aviso de modelo continua na página.

### Impacto por área

| Área | Impacto |
|------|---------|
| `packages/next-config` | `legal-details.ts` novo; chaves em `keys.ts`; dois helpers de `brand.ts` passam a ser exportados |
| `packages/internationalization` | rótulos novos em `legal/index.ts`, nos três idiomas |
| `apps/web` | `legal-document.tsx`, as duas páginas, um helper e `.env.example` |
| `docs` | seis arquivos com ponteiro para a configuração |
| `packages/sdk`, `apps/api`, `apps/app`, Firestore, guards, `apiErrors`, impersonação, modo de produto | N/A |

### Variáveis de ambiente

São oito, todas opcionais e só no projeto da landing.

| Variável | Conteúdo | Valor descartado |
|----------|----------|------------------|
| `NEXT_PUBLIC_COMPANY_LEGAL_NAME` | razão social | só espaços |
| `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE` | rótulo livre do documento: `CNPJ`, `NIF`, `EIN` | sem número ao lado |
| `NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER` | número, sem máscara nem validação | só espaços |
| `NEXT_PUBLIC_COMPANY_ADDRESS` | endereço em uma linha | só espaços |
| `NEXT_PUBLIC_DPO_NAME` | nome do encarregado | só espaços |
| `NEXT_PUBLIC_DPO_CONTACT` | e-mail, URL `https` ou outro texto, como telefone | sem nome ao lado |
| `NEXT_PUBLIC_PRIVACY_UPDATED_AT` | data da política, `AAAA-MM-DD` | formato errado ou dia inexistente |
| `NEXT_PUBLIC_TERMS_UPDATED_AT` | data dos termos, `AAAA-MM-DD` | idem |

O prefixo `NEXT_PUBLIC_` não é exigido pelo código, porque só server components leem os valores. Ele foi
escolhido por causa do cache do build. As páginas legais são estáticas (`generateStaticParams` em
`apps/web/app/[locale]/layout.tsx:25`, sem `headers()` nem `cookies()` no caminho), então o valor é gravado
no build. O Turborepo inclui sozinho as `NEXT_PUBLIC_*` no hash do build de app Next. Medido com
`turbo run build --filter=web --dry=json`: `NEXT_PUBLIC_COMPANY_LEGAL_NAME` apareceu em `inferred`, e
`COMPANY_LEGAL_NAME` não apareceu em lugar nenhum. Sem o prefixo, trocar o endereço poderia devolver do cache
a página antiga. Os dados já são publicados na página, então o prefixo não expõe nada a mais.

Trocar qualquer valor pede deploy novo, como a marca.

### Regras de exibição

| Situação | Resultado |
|----------|-----------|
| Nenhum campo | HTML das páginas igual ao de hoje |
| Só `NEXT_PUBLIC_APP_NAME` | sem bloco "Quem somos" |
| Razão social, número do documento ou endereço, qualquer um | bloco aparece só com as linhas preenchidas |
| Bloco visível e nome do produto configurado | linha "Produto" com o nome |
| Bloco visível e nome no padrão (`isDefaultName`) | sem a linha "Produto" |
| Número sem tipo | rótulo genérico "Documento", no idioma da página |
| Tipo sem número | nada; sozinho, não abre o bloco |
| Encarregado com nome e contato | bloco com os dois |
| Encarregado só com nome | bloco com o nome e, no contato, o canal de privacidade atual |
| Encarregado só com contato | sem bloco; o canal de privacidade segue como contato |
| Data válida | linha com a data abaixo do título, mesmo sem dados da empresa |
| Data inválida ou vazia | sem linha |

"Quem somos" aparece nos dois documentos. "Encarregado" aparece só na política, que é o documento sobre dados
pessoais e o único que tem o canal de privacidade.

### Interface

O contrato é [`docs/DESIGN.md`](../../../DESIGN.md). A superfície é de leitura: o `h1` continua vencendo, e os
dados entram com o mesmo peso das outras seções. Nada anima, não há componente interativo novo além de link,
e não há estado de carregamento ou erro, porque a página é estática.

- Ordem na política: título, data, aviso de modelo, "Quem somos", "Encarregado", seções do texto, canal de
  privacidade. Nos termos, a mesma ordem sem os dois blocos de dados pessoais.
- Os pares usam `<dl>`, como `inherits.tsx:90` já faz. No celular, rótulo acima do valor; a partir de `sm`,
  duas colunas. O valor leva `min-w-0 break-words`, para um endereço longo ou um e-mail sem espaços não
  estourar 320 px.
- Sem `<address>`: o elemento traz itálico do navegador e o `<dl>` já dá a relação entre rótulo e valor.
- A data usa `<time dateTime="AAAA-MM-DD">`.
- Sem cartão, borda ou ícone. O link repete a classe do canal atual (`legal-document.tsx:59`).

Só o contrato de design foi consultado. As skills de exploração visual não foram usadas, porque o bloco
repete o padrão das seções que já estão na página.

### Segurança

O contato vira link só quando é e-mail (`mailto:`) ou URL aceita por `toHttpsUrl`, que descarta `javascript:`
e `http` fora de loopback. Qualquer outro valor é texto escapado pelo React. Os guias avisam que pessoa
física publicaria CPF e endereço residencial, e que os dois são opcionais.

## Etapa 2: blueprint

### 1. `packages/next-config`

`brand.ts`: exporte `toEmail` e `toHttpsUrl`, sem mudar o corpo.

`legal-details.ts` (novo). Cada `process.env.NEXT_PUBLIC_*` precisa aparecer literal, porque o Next substitui
o texto no build:

```ts
import { toEmail, toHttpsUrl } from "./brand";

export type LegalCompany = {
    readonly legalName: string | null;
    readonly document: {
        readonly type: string | null;
        readonly number: string;
    } | null;
    readonly address: string | null;
};

export type LegalContactPoint = {
    readonly label: string;
    readonly href: string | null;
};

export type LegalDetails = {
    readonly company: LegalCompany | null;
    readonly dpo: {
        readonly name: string;
        readonly contact: LegalContactPoint | null;
    } | null;
    readonly privacyUpdatedAt: string | null;
    readonly termsUpdatedAt: string | null;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const toText = (value: string | undefined): string | null =>
    value?.trim() || null;

const toIsoDate = (value: string | undefined): string | null => {
    const text = toText(value);
    if (!(text && ISO_DATE_RE.test(text))) {
        return null;
    }
    const parsed = new Date(`${text}T00:00:00Z`);
    // The Date parser rolls 2026-02-30 over to March instead of rejecting it.
    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().startsWith(text)
        ? text
        : null;
};

const toContactPoint = (
    value: string | undefined
): LegalContactPoint | null => {
    const label = toText(value);
    if (!label) {
        return null;
    }
    const email = toEmail(label);
    return { label, href: email ? `mailto:${email}` : toHttpsUrl(label) };
};

const readCompany = (): LegalCompany | null => {
    const legalName = toText(process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME);
    const number = toText(process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER);
    const address = toText(process.env.NEXT_PUBLIC_COMPANY_ADDRESS);
    if (!(legalName || number || address)) {
        return null;
    }
    const type = toText(process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE);
    return { legalName, document: number ? { type, number } : null, address };
};

export function getLegalDetails(): LegalDetails {
    const dpoName = toText(process.env.NEXT_PUBLIC_DPO_NAME);
    return {
        company: readCompany(),
        dpo: dpoName
            ? {
                  name: dpoName,
                  contact: toContactPoint(process.env.NEXT_PUBLIC_DPO_CONTACT),
              }
            : null,
        privacyUpdatedAt: toIsoDate(process.env.NEXT_PUBLIC_PRIVACY_UPDATED_AT),
        termsUpdatedAt: toIsoDate(process.env.NEXT_PUBLIC_TERMS_UPDATED_AT),
    };
}
```

`keys.ts`: declare as oito em `client`, como `z.string().optional()`, e em `runtimeEnv`, depois das chaves de
marca. `apps/web/env.ts` não muda: ele também não redeclara as variáveis de marca, que são lidas por
`getBrand()`.

### 2. `packages/internationalization`

Em `translations/apps/web/pages/legal/index.ts`, acrescente ao tipo `LegalCopy` e aos três idiomas:

```ts
updatedAt: string;
company: {
    title: string;
    product: string;
    legalName: string;
    document: string;
    address: string;
};
dpo: { title: string; name: string; contact: string };
```

| Chave | pt-br | en | es |
|-------|-------|----|----|
| `updatedAt` | Última atualização | Last updated | Última actualización |
| `company.title` | Quem somos | Who we are | Quiénes somos |
| `company.product` | Produto | Product | Producto |
| `company.legalName` | Razão social | Legal name | Razón social |
| `company.document` | Documento | Registration number | Documento |
| `company.address` | Endereço | Address | Dirección |
| `dpo.title` | Encarregado de dados | Data protection officer | Delegado de protección de datos |
| `dpo.name` | Nome | Name | Nombre |
| `dpo.contact` | Contato | Contact | Contacto |

### 3. `apps/web`

`shared/lib/legalFacts.ts` (novo):

```ts
import type { IGetDictionaryResponse } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import type { LegalDetails } from "@repo/next-config/legal-details";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";
import type { PrivacyChannel } from "./privacyContact";

type LegalCopy =
    IGetDictionaryResponse["dictionary"]["apps"]["web"]["pages"]["legal"];

export type LegalFact = { label: string; value: string; href?: string | null };
export type LegalFacts = { title: string; items: LegalFact[] };
export type LegalUpdate = { label: string; date: string; text: string };

export function buildCompanyFacts(
    copy: LegalCopy["company"],
    company: LegalDetails["company"]
): LegalFacts | null {
    if (!company) {
        return null;
    }
    const brand = getBrand();
    const rows = [
        { label: copy.product, value: brand.isDefaultName ? null : brand.name },
        { label: copy.legalName, value: company.legalName },
        {
            label: company.document?.type ?? copy.document,
            value: company.document?.number ?? null,
        },
        { label: copy.address, value: company.address },
    ];
    return {
        title: copy.title,
        items: rows.flatMap(({ label, value }) =>
            value ? [{ label, value }] : []
        ),
    };
}

export function buildDpoFacts(
    copy: LegalCopy["dpo"],
    dpo: LegalDetails["dpo"],
    channel: PrivacyChannel
): LegalFacts | null {
    if (!dpo) {
        return null;
    }
    const contact = dpo.contact ?? channel;
    return {
        title: copy.title,
        items: [
            { label: copy.name, value: dpo.name },
            { label: copy.contact, value: contact.label, href: contact.href },
        ],
    };
}

export function buildLegalUpdate(
    label: string,
    date: string | null,
    locale: string
): LegalUpdate | null {
    if (!date) {
        return null;
    }
    // The setting is a calendar day, so it is read and written in UTC to keep the day.
    const text = new Intl.DateTimeFormat(toBcp47Locale(locale), {
        dateStyle: "long",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));
    return { label, date, text };
}
```

O caminho de import de `toBcp47Locale` é o mesmo que `plan-card.tsx:15` usa para esse módulo.

`app/[locale]/legal/components/legal-document.tsx`:

```diff
 export function LegalDocument({
     doc,
     contact,
+    updated,
+    facts = [],
 }: {
     doc: LegalDoc;
     contact?: LegalContact;
+    updated?: LegalUpdate | null;
+    facts?: (LegalFacts | null)[];
 }) {
 ...
                     </h1>
+                    {updated ? (
+                        <p className="text-muted-foreground text-sm">
+                            {updated.label}:{" "}
+                            <time dateTime={updated.date}>{updated.text}</time>
+                        </p>
+                    ) : null}
                     <p className="rounded-lg bg-muted ...">{doc.disclaimer}</p>
                 </header>
                 <div className="flex flex-col gap-8">
+                    {facts.map((section) =>
+                        section ? (
+                            <LegalFactsSection key={section.title} {...section} />
+                        ) : null
+                    )}
                     {doc.sections.map(...)}
```

`LegalFactsSection` fica no mesmo arquivo e desenha `section` > `h2` (mesma classe dos outros) e `dl`:

```tsx
<dl className="flex flex-col gap-3 leading-7">
    {items.map(({ label, value, href }) => (
        <div
            className="grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4"
            key={`${label}-${value}`}
        >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-foreground/80">
                {href ? (
                    <Link
                        className="text-primary underline underline-offset-4"
                        href={href}
                    >
                        {value}
                    </Link>
                ) : (
                    value
                )}
            </dd>
        </div>
    ))}
</dl>
```

A `key` leva o valor porque o tipo do documento é texto livre e pode repetir outro rótulo.

`privacy/page.tsx`:

```diff
     const channel = resolvePrivacyChannel(locale, legalCopy.contact.formLabel);
+    const details = getLegalDetails();
 ...
+            facts={[
+                buildCompanyFacts(legalCopy.company, details.company),
+                buildDpoFacts(legalCopy.dpo, details.dpo, channel),
+            ]}
+            updated={buildLegalUpdate(
+                legalCopy.updatedAt,
+                details.privacyUpdatedAt,
+                locale
+            )}
```

`terms/page.tsx`: o mesmo, só com `buildCompanyFacts` e `details.termsUpdatedAt`.

`.env.example`: um bloco depois de `NEXT_PUBLIC_PRIVACY_CONTACT`, com as oito variáveis vazias e comentário em
inglês, como o resto do arquivo. O comentário diz que são públicas e gravadas no build, que o contato do
encarregado só aparece com o nome, que o formato da data é `YYYY-MM-DD` e que pessoa física deve pensar antes
de publicar CPF e endereço residencial.

### 4. Documentação

| Arquivo | Mudança |
|---------|---------|
| `docs/FORKING.md` | Subseção "Dados da empresa nas páginas legais" depois da 3.3, com a tabela de variáveis, as regras de preenchimento parcial, a ressalva da pessoa física e o aviso de que o texto legal continua por reescrever. Linhas na tabela "Produto" (§8) junto da `:643`. Item na conferência da §11 |
| `docs/SETUP.md` | Linhas depois da `:83` |
| `docs/PRE-PRODUCTION.md` | Item depois da `:572` com as variáveis a preencher em produção |
| `docs/delivery/05-legal-policies.md` | 5.1, 5.2 e 5.7: "O core já faz" cita `getLegalDetails()`. 5.11: troca o "Nada." por "as páginas legais mostram razão social, documento e endereço quando preenchidos; o rodapé não", e diz que preencher as variáveis **não** aprova o item, porque o critério pede os dados no rodapé ou numa página de "sobre" com link nele. Os critérios e as gravidades não mudam |
| `docs/INCIDENT-RESPONSE.md:19` | Acrescenta `NEXT_PUBLIC_DPO_NAME` e `NEXT_PUBLIC_DPO_CONTACT`; mantém `[FORK]` |
| `docs/ROPA.md:57` | `[FORK]` encarregado passa a citar as duas variáveis; mantém `[FORK]` |

O 5.7 mede os documentos com `git grep "\[FORK\]"`. Tirar o marcador faria a entrega passar sem ninguém
preencher o campo.

### 5. Testes

Todos em Vitest puro, sem emulador nem app de pé. O build da Vercel roda a suíte com as variáveis do projeto
carregadas, então cada teste precisa fixar as oito, e também `NEXT_PUBLIC_APP_NAME`, com `vi.stubEnv`, até
nos casos de ausência.

| Arquivo | Nível | Prova |
|---------|-------|-------|
| `packages/next-config/__tests__/legalDetails.test.ts` | função pura | ausente, vazio e só espaços viram `null`; número sem tipo e tipo sem número; nome do encarregado sem contato e o inverso; e-mail, `https`, telefone e `javascript:`; datas `2026-02-30`, `2026-13-01`, `01/03/2026` e `2024-02-29` |
| `apps/web/__tests__/legalPages.test.tsx` | `renderToStaticMarkup` das duas páginas com o dicionário real, como em `pricingPage.test.tsx` | os blocos e rótulos nos três idiomas; nada novo sem configuração; só o nome do produto não abre o bloco; nome padrão não aparece; encarregado ausente nos termos; canal presente na política com e sem encarregado; data sem deslocar o dia |

Para o caso da data, rode a asserção com `vi.stubEnv("TZ", "America/Sao_Paulo")` e confirme que o teste falha
se `timeZone: "UTC"` sair do código. Se o runtime ignorar a troca de `TZ` em execução, registre isso no
handoff.

`parity.test.ts` já cobra as chaves novas nos três idiomas. `legalSections.test.ts` e
`privacyContact.test.ts` não mudam.

### 6. Commits

O i18n vem antes da `web` porque ela não compila sem as chaves novas.

1. `feat(next-config): read company, DPO and legal dates from env` (`legal-details.ts`, `brand.ts`, `keys.ts`, teste)
2. `feat(internationalization): add company and DPO labels to the legal pages`
3. `feat(web): show company details and last update on the legal pages` (helper, componente, páginas, `.env.example`, teste)
4. `docs: point the fork and delivery guides to the company details`
5. `docs(features): legal-company-details`

### 7. O que o `/test` mede

Rotas: `/{pt-br,en,es}/legal/privacy` e `/{pt-br,en,es}/legal/terms`. Os valores são gravados no build, então
cada cenário precisa de um `pnpm --filter web build && start` próprio ou de um `next dev` reiniciado com
outras variáveis. Use dados fictícios, como `Empresa Exemplo Ltda` e `dpo@example.com`.

| Cenário | O que medir |
|---------|-------------|
| Vazio | o `<article>` das seis páginas igual ao da `main`, comparando o HTML |
| Completo | os dados nas seis páginas, com rótulo no idioma; ordem dos blocos; `href` do contato; claro e escuro em 390 px e 1440 px |
| Excesso, junto do completo | endereço com mais de 150 caracteres e e-mail longo sem quebra: `scrollWidth` igual a `clientWidth` em 320 px e 390 px |
| Só nome do encarregado | contato do bloco aponta para o canal atual |

Confira também, no build de produção, que as duas rotas saem estáticas e que os valores aparecem no HTML
servido. Rode `/impeccable audit` na política com o cenário completo. As outras combinações parciais ficam
com o Vitest.

Nada aqui depende de infra externa. O efeito das variáveis na Vercel só se vê no deploy de um fork.

## Critérios de aceite

# Critérios de Aceite (Checklist)

- [ ] **Sem configuração, as páginas não mudam**
  Com as oito variáveis ausentes, vazias ou só com espaços, a política e os termos têm o mesmo conteúdo de antes nos três idiomas. Não aparece bloco novo, rótulo solto nem linha de data, e o build passa.

- [ ] **O nome do produto sozinho não abre o bloco**
  Com `NEXT_PUBLIC_APP_NAME` preenchido e nenhum dado da empresa, "Quem somos" não aparece. O mesmo vale quando só `NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE` está preenchido.

- [ ] **"Quem somos" aparece nos dois documentos e nos três idiomas**
  Com razão social, documento e endereço preenchidos, as seis páginas mostram os mesmos valores, com os rótulos no idioma da URL. O tipo do documento é o texto que o fork escreveu e não é traduzido.

- [ ] **O nome neutro do boilerplate não é publicado**
  Com dados da empresa e `NEXT_PUBLIC_APP_NAME` vazio, o bloco aparece sem a linha "Produto". O texto `next-boilerplate` não aparece dentro dele.

- [ ] **Preenchimento parcial não deixa rótulo vazio**
  Cada linha existe só quando tem valor, e qualquer dado entre razão social, número e endereço basta para abrir o bloco. Número sem tipo usa o rótulo genérico do idioma, e tipo sem número não gera linha.

- [ ] **Encarregado completo aparece só na política**
  Com nome e contato, a política mostra o bloco logo depois de "Quem somos", ou logo após o aviso quando não há dados da empresa. Os termos não mostram o bloco.

- [ ] **Encarregado sem contato usa o canal de privacidade**
  Com `NEXT_PUBLIC_DPO_NAME` e sem `NEXT_PUBLIC_DPO_CONTACT`, o contato do bloco é o canal atual. Ele é o endereço de `NEXT_PUBLIC_PRIVACY_CONTACT` ou, sem ela, o formulário no idioma da página.

- [ ] **Contato sem nome não abre o bloco**
  Com `NEXT_PUBLIC_DPO_CONTACT` e sem nome, o bloco não aparece. O canal de privacidade continua publicado no fim da política.

- [ ] **O canal de privacidade continua na política**
  O bloco do canal aparece com e sem encarregado, porque "Seus direitos" aponta para ele. O destino e o rótulo não mudam em relação a hoje.

- [ ] **O contato do encarregado só vira link quando é seguro**
  E-mail gera `mailto:` e URL `https` gera link. Telefone, `javascript:alert(1)` e `http://example.com` aparecem como texto, sem `href`.

- [ ] **Cada documento mostra a própria data**
  `NEXT_PUBLIC_PRIVACY_UPDATED_AT` aparece só na política e `NEXT_PUBLIC_TERMS_UPDATED_AT` só nos termos. Para `2026-03-01`, o texto é "1 de março de 2026", "March 1, 2026" e "1 de marzo de 2026", com o mesmo dia em qualquer fuso do servidor.

- [ ] **Data inválida some sem quebrar o build**
  `2026-02-30`, `2026-13-01` e `01/03/2026` contam como ausência, e a linha não aparece. A página não mostra "Invalid Date" nem uma data corrigida para outro dia.

- [ ] **O aviso de modelo não some**
  Com todos os campos preenchidos, o aviso de que o texto é um modelo continua nas duas páginas. Ele só sai quando o fork reescreve o texto.

- [ ] **Endereço longo cabe no celular**
  Um endereço com mais de 150 caracteres e um e-mail longo quebram linha em 320 px e 390 px sem rolagem horizontal. O contraste do rótulo e do valor passa 4,5:1 nos temas claro e escuro.

- [ ] **Os guias apontam para a configuração**
  `FORKING.md`, `SETUP.md`, `PRE-PRODUCTION.md` e o roteiro de entrega citam as variáveis, com a ressalva sobre pessoa física no guia de fork. O item 5.11 diz que preencher as páginas legais não dispensa o rodapé ou a página de "sobre".

## Depois da entrega

Quem opera um fork preenche as variáveis no projeto da landing na Vercel e faz um deploy novo. Não há índice,
regra, webhook nem dado gravado. Reverter os commits desfaz tudo.

## Referências não lidas

- Diário Oficial e site da ANPD, para a Resolução CD/ANPD 18/2024. Motivo e situação no começo deste plano.

## Perguntas em aberto

Nenhuma bloqueia o `/develop`. As escolhas de produto abaixo podem ser revistas depois.

## Decisões tomadas sem perguntar

| # | Decisão | Alternativa descartada | Regra | Produto |
|---|---------|------------------------|-------|---------|
| 1 | Oito variáveis com os nomes da tabela, com prefixo `NEXT_PUBLIC_` | Sem prefixo, que exigiria listar cada uma no `turbo.json` para o cache não servir a página antiga | `repo_pattern` | não |
| 2 | Módulo próprio `legal-details.ts` no `next-config` | Campos novos em `getBrand()`, que chega a componentes de cliente e e-mails que não usam esses dados | `least_impact` | não |
| 3 | "Encarregado" só na política | Repetir o bloco nos termos, que não tratam de dados pessoais nem mostram o canal | `least_impact` | sim |
| 4 | O bloco do encarregado exige o nome; contato sozinho é ignorado e isso fica documentado | Mostrar um bloco de encarregado sem dizer quem é | `least_impact` | sim |
| 5 | Encarregado sem contato publica o canal de privacidade atual | Mostrar só o nome, sem dizer como falar com a pessoa | `spec` | sim |
| 6 | O canal de privacidade fica na página mesmo com encarregado | Trocar um pelo outro, o que quebraria a referência de "Seus direitos" | `least_impact` | sim |
| 7 | Contato aceita e-mail, URL `https` ou texto | Só e-mail, que faria um telefone sumir da página | `least_impact` | não |
| 8 | Uma data por documento | Data única, que diria que os termos mudaram quando só a política mudou | `spec` | sim |
| 9 | Data inválida conta como ausente | Falhar o build | `repo_pattern` | não |
| 10 | Número sem tipo usa o rótulo "Documento"; tipo sem número é ignorado | Esconder o número, que é a informação útil | `spec` | não |
| 11 | O nome padrão do boilerplate não aparece no bloco | Publicar `next-boilerplate` como produto | `spec` | não |
| 12 | Blocos no topo, antes do texto, com os títulos "Quem somos" e "Encarregado de dados" | No fim da página, longe do local de destaque que a spec cita | `spec` | sim |
| 13 | Endereço em uma variável só, como uma linha | Um campo por parte, que prenderia o formato a um país | `spec` | não |
