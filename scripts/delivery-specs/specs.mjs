export const SPEC_STATUSES = ["proposed", "approved"];

const PARTS = [
    {
        id: "launch-security",
        part: 1,
        title: "Entrega: segurança do produto",
        effort: "M",
        audience: "confianca",
        area: "[apps/api, apps/app, apps/web, firestore.rules, storage.rules]",
        guide: "01-security-review.md",
        what: "o código que o produto escreveu passa pelos 19 itens de segurança, e o que reprovar é corrigido.",
        why: "o core nasce fechado, então a falha que sobra está nas rotas, telas e regras que o produto acrescentou.",
        problem:
            "Cada módulo do MVP passou pela própria revisão, mas ninguém olhou o produto inteiro procurando o que só aparece na soma: uma rota sem guard, um recurso que abre pelo id de outra pessoa, um segredo que escapou para o bundle, uma dependência vulnerável.",
        criteria: [
            "Os itens 1.1 a 1.19 têm status e evidência na seção 1 do relatório de entrega.",
            "Toda falha 🔴 ou 🟡 encontrada no código foi corrigida nesta branch, com teste que falha sem a correção.",
            "`pnpm audit --prod --audit-level=high` sai limpo ou com exceção justificada.",
        ],
        people: "Confirmar a auditoria completa da skill `security-audit`, que é longa e opcional.",
        impact: {
            api: "correções de guard, posse, validação e limite que a auditoria apontar",
            app: "correções de validação e de bloqueio durante o envio",
            web: "correções nos formulários públicos",
            infra: "nenhuma; configuração de console é da parte 2",
        },
        risk: "Correção de segurança muda código já testado, por isso esta spec vem antes das outras quatro.",
    },
    {
        id: "launch-infra",
        part: 2,
        title: "Entrega: infra e hardening",
        effort: "M",
        audience: "confianca",
        area: "[apps/api, apps/app, apps/web, docs/delivery]",
        guide: "02-infra-hardening.md",
        what: "os controles de GitHub, Vercel, Firebase, Arcjet, Stripe e Resend ficam ligados em produção, com prova.",
        why: "boa parte da segurança mora no painel de algum serviço, e um repositório novo nasce sem nada disso ligado.",
        problem:
            "O repositório traz regras, cabeçalhos e limites no código, mas a proteção de branch, a restrição da chave pública, o TTL do Firestore, o domínio de e-mail e as chaves de produção dependem de alguém entrar em cada console. Sem uma tarefa própria, esses passos ficam para depois do lançamento.",
        criteria: [
            "Os itens 2.1 a 2.20 têm status e evidência na seção 2 do relatório de entrega.",
            "O `cowork-prompt.md` da rodada está preenchido com os identificadores públicos do produto, sem nenhuma chave.",
            "A branch `production` existe, está protegida junto com a `main` e é a branch de produção dos três projetos da Vercel.",
            "O que depende de console e não foi feito está 🔒, com dono e prazo, também no `docs/PRE-PRODUCTION.md`.",
        ],
        people: "Fazer login nos consoles, aplicar a configuração (à mão ou pelo Claude Cowork) e informar as URLs de produção.",
        impact: {
            api: "ajuste só se um cabeçalho, CORS ou limite reprovar",
            app: "ajuste só se um cabeçalho reprovar",
            web: "ajuste só se um cabeçalho reprovar",
            infra: "configuração de console em todos os serviços; nenhuma variável nova no código",
        },
        risk: "Sem acesso aos consoles a spec termina com itens 🔒. Isso é um resultado válido, mas bloqueia a aprovação da entrega.",
    },
    {
        id: "launch-quality",
        part: 3,
        title: "Entrega: qualidade do produto",
        effort: "M",
        audience: "produto",
        area: "[apps/app, apps/web, packages/internationalization]",
        guide: "03-product-quality.md",
        what: "celular, formulários, 404, desempenho, SEO e idiomas são medidos no produto inteiro, e o que reprovar é corrigido.",
        why: "é o que a pessoa percebe na primeira visita, e nada disso aparece num teste de unidade.",
        problem:
            "O QA de cada módulo olhou as telas daquele módulo. Falta percorrer o produto como quem chega pela primeira vez, no celular e pela busca, e medir o peso das páginas que recebem visita de fora.",
        criteria: [
            "Os itens 3.1 a 3.12 têm status e número medido na seção 3 do relatório de entrega.",
            "Nenhuma tela do produto rola na horizontal a 390 px, nos três idiomas e nos temas claro e escuro.",
            "O Lighthouse da landing, no build de produção, está dentro das metas do roteiro ou a diferença está registrada com motivo.",
            "Toda página pública tem título, descrição e `og:image` do produto, e não os do boilerplate.",
        ],
        people: "Informar a URL pública e o id do Google Analytics, se já existirem.",
        impact: {
            api: "nenhum previsto",
            app: "correções de responsivo, formulário e estado vazio",
            web: "correções de desempenho, metadados e sitemap",
            infra: "nenhuma",
        },
        risk: "Sem URL pública o PageSpeed fica 🔒 e a medição vale para o build de produção local.",
    },
    {
        id: "launch-docs",
        part: 4,
        title: "Entrega: documentação e material de apresentação",
        effort: "P",
        audience: "dx",
        area: "[README.md, docs, apps/web/public/showcase]",
        guide: "04-documentation.md",
        what: "README no modelo da casa, vídeo e GIF do produto e documentos de operação em dia.",
        why: "quem assumir o produto depois só tem o que ficou escrito no repositório.",
        problem:
            "O README e o vídeo que vieram com o repositório descrevem o boilerplate. Sem esta passada o produto é entregue com a apresentação de outro, e quem for operar não acha o que precisa configurar.",
        criteria: [
            "Os itens 4.1 a 4.4 têm status e evidência na seção 4 do relatório de entrega.",
            "O README segue `docs/templates/README.template.md`, sem marcador por preencher.",
            "`showcase.mp4`, `showcase.jpg` e `showcase.gif` mostram o produto, com dados de demonstração.",
            "`docs/PRE-PRODUCTION.md` lista só o que falta para este produto.",
        ],
        people: "Assistir ao vídeo inteiro antes de aprovar o item 4.2.",
        impact: {
            api: "nenhum",
            app: "nenhum",
            web: "arquivos em `public/showcase/`",
            infra: "nenhuma",
        },
        risk: "O vídeo mostra a tela final: mudança visual feita depois desta spec pede gravar de novo.",
    },
    {
        id: "launch-legal",
        part: 5,
        title: "Entrega: políticas legais e fechamento",
        effort: "M",
        audience: "confianca",
        area: "[apps/web, packages/internationalization, docs/delivery]",
        guide: "05-legal-policies.md",
        what: "políticas, cookies, LGPD, acessibilidade e dados da empresa conferidos, e o relatório pronto para assinatura.",
        why: "as páginas legais nascem com texto de modelo, e publicar assim expõe a empresa.",
        problem:
            "O repositório traz as páginas de privacidade e termos com um aviso de modelo e campos de empresa vazios. Alguém precisa conferir se o que está publicado bate com o que o produto faz com os dados, e reunir as cinco partes numa decisão de entregar ou não.",
        criteria: [
            "Os itens 5.1 a 5.13 têm status e evidência na seção 5 do relatório de entrega.",
            "Nenhuma página legal publicada mostra o aviso de modelo, ou o texto que falta está ❌ com dono.",
            "O resumo do relatório tem a contagem das cinco partes e a decisão, à espera da assinatura.",
            "Toda pendência 🟡 aceita está em `docs/PRE-PRODUCTION.md` com dono e prazo.",
        ],
        people: "Escrever ou aprovar o texto jurídico, responder os itens 5.12 e 5.13 e assinar o relatório.",
        impact: {
            api: "nenhum previsto",
            app: "correções de acessibilidade",
            web: "páginas legais, banner de cookies e rodapé",
            infra: "variáveis `NEXT_PUBLIC_COMPANY_*` e `NEXT_PUBLIC_DPO_*` preenchidas",
        },
        risk: "O agente não escreve política nem termos. Sem o texto da empresa, os itens 5.1 e 5.2 ficam ❌ e a entrega não é aprovada.",
    },
];

export const DELIVERY_SPEC_IDS = PARTS.map(({ id }) => id);

const list = (ids) => `[${ids.join(", ")}]`;

const render = (spec, { dependsOn, status, date }) => `---
id: ${spec.id}
title: "${spec.title}"
status: ${status}
value: alto
effort: ${spec.effort}
audience: ${spec.audience}
area: ${spec.area}
mode: ambos
depends_on: ${list(dependsOn)}
contends_on: [docs/PRE-PRODUCTION.md]
feature: "-"
updated: ${date}
---

# ${spec.title}

> **Resumo**
> - **O quê:** ${spec.what}
> - **Por quê:** ${spec.why}
> - **Status:** \`${status}\` · valor alto · esforço ${spec.effort} · ${spec.audience}
> - **Próximo passo:** ${status === "approved" ? `\`/analyze ${spec.id}\`, depois das dependências` : "aguardando triagem"}

## Problema

${spec.problem}

## O que já existe no repo

- [\`docs/delivery/${spec.guide}\`](../../docs/delivery/${spec.guide}): o roteiro desta parte, item a item, com
  como medir e quando está aprovado.
- [\`docs/delivery/README.md\`](../../docs/delivery/README.md): status, gravidades e a regra de aprovação.
- [\`docs/delivery/report-template.md\`](../../docs/delivery/report-template.md): o modelo do relatório.
- [\`.claude/commands/deliver.md\`](../../.claude/commands/deliver.md): quem executa cada verificação da parte ${spec.part}.
- **Lacuna:** a parte ${spec.part} ainda não rodou neste produto.

## Evidência de mercado

Não se aplica: a etapa de entrega é obrigatória para todo produto criado a partir do boilerplate.

## Proposta — corte de MVP

${spec.criteria.map((criterion) => `- [ ] ${criterion}`).join("\n")}

### Como executar

1. O roteiro manda no que medir. O \`/analyze\` lista os itens dele e separa o que se mede no repositório do que
   depende de console, URL pública ou resposta de uma pessoa, e pergunta o que faltar numa vez só.
2. O \`/develop\` roda as verificações, **corrige o que reprovar no código** e escreve o resultado na seção ${spec.part} do
   relatório aberto em \`docs/delivery/reports/<data>/report.md\`: o mais recente sem assinatura. Se não houver
   nenhum, cria a partir do modelo.
3. O \`/test\` mede de novo cada item corrigido e completa os que pedem navegador.
4. Item que depende de acesso que o agente não tem fica 🔒, com dono. Ele não bloqueia esta spec; bloqueia a
   assinatura da entrega.

### Fora do corte

- Funcionalidade nova. O que a auditoria sugerir além de correção vira outra spec.
- As outras quatro partes da entrega, cada uma na própria spec.
- Assinar o relatório: é de uma pessoa do time.

## Impacto por camada

| Camada | Impacto |
|--------|---------|
| \`packages/sdk\` | nenhum previsto |
| \`apps/api\` | ${spec.impact.api} |
| \`apps/app\` | ${spec.impact.app} |
| \`apps/web\` | ${spec.impact.web} |
| \`packages/*\` | textos nos três idiomas, quando uma correção mudar copy |
| Infra/env | ${spec.impact.infra} |

## Riscos e trade-offs

- ${spec.risk}
- Nenhum segredo entra no relatório: saída de comando com chave, token ou e-mail de pessoa real vai resumida.

## Sinais de pronto

- A seção ${spec.part} do relatório não tem item sem status, e nenhum 🔴 está aberto no código.
- Quem lê o relatório entende o que foi medido sem abrir print nem rodar comando.

## Perguntas em aberto

- ${spec.people} **Recomendação:** seguir com o que o agente alcança e deixar o resto 🔒, com dono.
`;

const DEPENDS_ON = /^depends_on:.*$/m;

/**
 * The first part waits for every product spec still open; each following part waits for
 * the previous one, because they all write to the same report and the later ones measure
 * what the earlier ones changed.
 *
 * @param {{
 *   openSpecs: { id: string, content: string }[],
 *   deliveredIds: string[],
 *   status: string,
 *   date: string,
 * }} input
 */
export const planDeliverySpecs = ({
    openSpecs,
    deliveredIds,
    status,
    date,
}) => {
    const productIds = openSpecs
        .map(({ id }) => id)
        .filter((id) => !DELIVERY_SPEC_IDS.includes(id))
        .sort();
    return PARTS.map((spec, index) => {
        const { id } = spec;
        if (deliveredIds.includes(id)) {
            return { id, action: "delivered" };
        }
        const dependsOn = index === 0 ? productIds : [PARTS[index - 1].id];
        const existing = openSpecs.find((open) => open.id === id);
        if (!existing) {
            return {
                id,
                action: "create",
                content: render(spec, { dependsOn, status, date }),
            };
        }
        const content = existing.content.replace(
            DEPENDS_ON,
            `depends_on: ${list(dependsOn)}`
        );
        return content === existing.content
            ? { id, action: "keep" }
            : { id, action: "update", content };
    });
};
