import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    assignLookupKeys,
    buildDesignPrompt,
    buildDocuments,
    buildDomainDoc,
    buildProductDoc,
    buildScreensDoc,
    caretToRestore,
    createEmptyKickoff,
    currencyDigits,
    formatPrice,
    inferMentions,
    normalizeKickoff,
    restoreLookupKeys,
    slugify,
} from "../documents.mjs";

const SALON_TO_BOOKING = /salao \|\|--o\{ agendamento : "1-n"/;
const GONE_ENTITY = /e-gone/;
const ESCAPED_PIPE = /a\\\|b/;
const SCREEN_IMAGE =
    /!\[Lista de agendamentos\]\(screens\/lista-de-agendamentos\.png\)/;
const SCREEN_TITLE = /\*\*Lista de agendamentos\*\*/;
const SCREEN_FIELDS = /Dados: data e hora, valor\./;
const SIDEBAR_TOKEN = /--sidebar-ring/;
const IMPLIED_RELATION = /agendamento \}o\.\.o\{ profissional : "a confirmar"/;
const PROPOSED_BY_KICKOFF = /a propor pelo `\/kickoff`/;
const MARKET_SECTION = /## Mercado e monetização/;
const PRO_PLAN_ROW =
    /\| Pro \| R\$\s49,90 \| por mês \| Agenda ilimitada; Lembretes \|/;
const KEYWORDS_LINE = /- \*\*en:\*\* salon booking, online booking/;
const VERDICT_LINE = /Veredito: \*\*seguir\*\* em 2026-12-04\. Lista com 40\./;
const COUNTRIES_ROW = /\| Países \| Brasil \(BR\), Portugal \(PT\) \|/;
const LEGACY_PRICING =
    /### Cobrança \(texto livre, formato antigo\)\n\nR\$ 49\/mês/;
const LEGACY_PRICING_TITLE = /formato antigo/;
const LAUNCH_LOCALES_PROMPT = /Idiomas de lançamento: pt-br \(padrão\), en/;
const CURRENCY_SPACE = /\s/u;
const ROLE_LINE = /\*\*Papel no sistema:\*\* Horário que o cliente marca/;

const sampleKickoff = () => {
    const kickoff = createEmptyKickoff();
    kickoff.product.name = "Agendaí";
    kickoff.product.tagline = "Agenda online para salões";
    kickoff.entities = [
        {
            id: "e-salon",
            name: "Salão",
            description: "Estabelecimento",
            access: "organization",
            fields: [
                { name: "nome", type: "texto", required: true, notes: "" },
            ],
            relations: [{ kind: "1-n", target: "e-booking" }],
        },
        {
            id: "e-booking",
            name: "Agendamento",
            description: "Horário marcado",
            access: "owner",
            fields: [
                {
                    name: "data e hora",
                    type: "data",
                    required: true,
                    notes: "",
                },
                {
                    name: "valor",
                    type: "dinheiro",
                    required: false,
                    notes: "a|b",
                },
            ],
            relations: [],
        },
    ];
    kickoff.screens = [
        {
            id: "s-1",
            name: "Lista de agendamentos",
            route: "/agendamentos",
            panel: "app",
            entityId: "e-booking",
            purpose: "Ver a agenda do dia",
            notes: "",
            states: ["vazio", "erro"],
            design: "lista-de-agendamentos.png",
        },
    ];
    return kickoff;
};

describe("slugify", () => {
    it("removes accents and punctuation", () => {
        assert.equal(slugify("Formulário de Ação!"), "formulario-de-acao");
        assert.equal(slugify("  "), "");
    });
});

describe("buildDocuments", () => {
    it("produces the four documents", () => {
        assert.deepEqual(Object.keys(buildDocuments(sampleKickoff())), [
            "PRODUCT.md",
            "DOMAIN.md",
            "SCREENS.md",
            "DESIGN-PROMPT.md",
        ]);
    });

    it("draws relations only towards existing entities", () => {
        const kickoff = sampleKickoff();
        kickoff.entities[0].relations.push({ kind: "n-n", target: "e-gone" });
        const domain = buildDomainDoc(kickoff);
        assert.match(domain, SALON_TO_BOOKING);
        assert.doesNotMatch(domain, GONE_ENTITY);
    });

    it("escapes pipes inside table cells", () => {
        assert.match(buildDomainDoc(sampleKickoff()), ESCAPED_PIPE);
    });

    it("links the attached design of each screen", () => {
        assert.match(buildScreensDoc(sampleKickoff()), SCREEN_IMAGE);
    });

    it("lists screens with their entity fields in the design prompt", () => {
        const prompt = buildDesignPrompt(sampleKickoff());
        assert.match(prompt, SCREEN_TITLE);
        assert.match(prompt, SCREEN_FIELDS);
        assert.match(prompt, SIDEBAR_TOKEN);
    });
});

describe("normalizeKickoff", () => {
    it("fills missing sections without dropping saved values", () => {
        const kickoff = normalizeKickoff({
            product: { name: "X" },
            entities: [{ id: "e", name: "A" }],
        });
        assert.equal(kickoff.product.name, "X");
        assert.equal(kickoff.product.mode, "subscription");
        assert.deepEqual(kickoff.entities[0].fields, []);
        assert.equal(kickoff.brand.radius, "md");
    });

    it("ignores input that is not an object", () => {
        assert.deepEqual(normalizeKickoff(null), createEmptyKickoff());
    });
});

const roleOnlyEntities = () => [
    {
        id: "e-salon",
        name: "Salão",
        role: "Estabelecimento onde trabalham os profissionais",
        fields: [],
        relations: [],
    },
    {
        id: "e-pro",
        name: "Profissional",
        role: "Quem atende",
        fields: [],
        relations: [],
    },
    {
        id: "e-booking",
        name: "Agendamento",
        role: "Horário que o cliente marca com um profissional",
        fields: [],
        relations: [],
    },
];

describe("inferMentions", () => {
    it("links entities named in another entity's role, plural included", () => {
        assert.deepEqual(inferMentions(roleOnlyEntities()), [
            { from: "e-salon", to: "e-pro" },
            { from: "e-booking", to: "e-pro" },
        ]);
    });

    it("skips pairs that already have an explicit relation", () => {
        const entities = roleOnlyEntities();
        entities[1].relations = [{ kind: "1-n", target: "e-booking" }];
        assert.deepEqual(inferMentions(entities), [
            { from: "e-salon", to: "e-pro" },
        ]);
    });
});

describe("entities described only by name and role", () => {
    it("leaves fields and relations for /kickoff and marks implied links", () => {
        const kickoff = createEmptyKickoff();
        kickoff.entities = roleOnlyEntities();
        const domain = buildDomainDoc(kickoff);
        assert.match(domain, ROLE_LINE);
        assert.match(domain, PROPOSED_BY_KICKOFF);
        assert.match(domain, IMPLIED_RELATION);
    });

    it("migrates the old description field into role", () => {
        const kickoff = normalizeKickoff({
            entities: [{ id: "e", name: "A", description: "Antigo" }],
        });
        assert.equal(kickoff.entities[0].role, "Antigo");
    });
});

const v1Kickoff = () => ({
    product: {
        name: "Agendaí",
        pricing: "R$ 49/mês por unidade",
        competitors: "Trinks\nAvec",
        defaultLocale: "en",
    },
    entities: [{ id: "e", name: "A", role: "B" }],
});

describe("format migrations", () => {
    it("opens a v1 file without losing data", () => {
        const kickoff = normalizeKickoff(v1Kickoff());
        assert.equal(kickoff.version, createEmptyKickoff().version);
        assert.deepEqual(kickoff.market.launchLocales, ["en"]);
        assert.equal(kickoff.product.pricing, "R$ 49/mês por unidade");
        assert.equal(kickoff.product.competitors, "Trinks\nAvec");
        assert.deepEqual(kickoff.monetization, { models: [], plans: [] });
    });

    it("adds the default locale to the launch locales", () => {
        const kickoff = normalizeKickoff({
            product: { defaultLocale: "es" },
            market: { launchLocales: ["en"] },
        });
        assert.deepEqual(kickoff.market.launchLocales, ["es", "en"]);
    });

    it("upper-cases and dedupes countries", () => {
        const kickoff = normalizeKickoff({
            market: { countries: ["br", " pt", "BR", ""] },
        });
        assert.deepEqual(kickoff.market.countries, ["BR", "PT"]);
    });

    it("turns monetization models and plans that are not arrays into empty lists", () => {
        const kickoff = normalizeKickoff({
            monetization: { models: "subscription", plans: { name: "Pro" } },
        });
        assert.deepEqual(kickoff.monetization, { models: [], plans: [] });
        assert.doesNotThrow(() => buildProductDoc(kickoff));
    });
});

const marketKickoff = () => {
    const kickoff = createEmptyKickoff();
    kickoff.market = {
        countries: ["BR", "PT"],
        launchLocales: ["pt-br", "en"],
        keywords: {
            "pt-br": ["agenda para salão"],
            en: ["salon booking", "online booking"],
            es: [],
        },
    };
    kickoff.monetization = {
        models: ["subscription", "credits"],
        plans: [
            {
                name: "Pro",
                unitAmount: 4990,
                currency: "BRL",
                interval: "month",
                includes: ["Agenda ilimitada", "Lembretes"],
            },
        ],
    };
    kickoff.validation = {
        verdict: "go",
        decidedAt: "2026-12-04",
        reason: "Lista com 40.",
    };
    return kickoff;
};

describe("market and monetization in the documents", () => {
    it("adds its own section to PRODUCT.md", () => {
        const doc = buildProductDoc(marketKickoff());
        assert.match(doc, MARKET_SECTION);
        assert.match(doc, COUNTRIES_ROW);
        assert.match(doc, PRO_PLAN_ROW);
        assert.match(doc, KEYWORDS_LINE);
        assert.match(doc, VERDICT_LINE);
        assert.doesNotMatch(doc, LEGACY_PRICING_TITLE);
    });

    it("keeps the free-text pricing visible while it has text", () => {
        const kickoff = marketKickoff();
        kickoff.product.pricing = "R$ 49/mês";
        assert.match(buildProductDoc(kickoff), LEGACY_PRICING);
    });

    it("cites the launch locales in the design prompt", () => {
        assert.match(buildDesignPrompt(marketKickoff()), LAUNCH_LOCALES_PROMPT);
    });

    it("formats prices in the currency's minor unit", () => {
        assert.equal(
            formatPrice({ unitAmount: 4990, currency: "BRL" }).replace(
                CURRENCY_SPACE,
                " "
            ),
            "R$ 49,90"
        );
        assert.equal(
            formatPrice({ unitAmount: 4990, currency: "CLP" }).replace(
                CURRENCY_SPACE,
                " "
            ),
            "CLP 4.990"
        );
    });

    it("falls back to two decimals and a raw price when the currency is malformed", () => {
        assert.equal(currencyDigits("R$"), 2);
        assert.equal(currencyDigits("CLP"), 0);
        assert.equal(
            formatPrice({ unitAmount: 4990, currency: "R$" }),
            "4990 R$"
        );
    });
});

describe("caretToRestore", () => {
    it("selects a number field reached from another field, as Tab does", () => {
        const price = { type: "number", selectionStart: null };
        assert.equal(caretToRestore(price, true), "all");
    });

    it("leaves a number field alone when it is the field that changed", () => {
        const price = { type: "number", selectionStart: null };
        assert.equal(caretToRestore(price, false), null);
    });

    it("keeps the caret of a text field the person is still typing in", () => {
        const name = {
            type: "text",
            selectionStart: 3,
            selectionEnd: 3,
            selectionDirection: "none",
        };
        assert.deepEqual(caretToRestore(name, false), {
            start: 3,
            end: 3,
            direction: "none",
        });
    });

    it("keeps the whole selection Tab gave to a text field", () => {
        const includes = {
            type: "textarea",
            selectionStart: 0,
            selectionEnd: 6,
            selectionDirection: "forward",
        };
        assert.deepEqual(caretToRestore(includes, true), {
            start: 0,
            end: 6,
            direction: "forward",
        });
    });

    it("does nothing for selects, checkboxes and an empty focus", () => {
        assert.equal(caretToRestore({ type: "select-one" }, true), null);
        assert.equal(
            caretToRestore({ type: "checkbox", selectionStart: null }, true),
            null
        );
        assert.equal(caretToRestore(null, true), null);
    });
});

const paidPlan = (overrides = {}) => ({
    name: "Pro",
    unitAmount: 4990,
    currency: "BRL",
    interval: "month",
    includes: [],
    ...overrides,
});
const keysOf = (plans) => plans.map((plan) => plan.lookupKey);

describe("assignLookupKeys", () => {
    it("derives the key from name, currency and interval", () => {
        assert.deepEqual(
            keysOf(
                assignLookupKeys([
                    paidPlan({ name: "Básico Plus" }),
                    paidPlan({ name: "プロ", currency: "USD" }),
                    paidPlan({ name: "чат", currency: "USD" }),
                ])
            ),
            ["basico-plus_brl_month", "plan_usd_month", "plan_usd_month_2"]
        );
    });

    it("keeps an existing key after a rename and skips it for a new plan", () => {
        assert.deepEqual(
            keysOf(
                assignLookupKeys([
                    paidPlan({ name: "Team", lookupKey: "pro_brl_month" }),
                    paidPlan(),
                ])
            ),
            ["pro_brl_month", "pro_brl_month_2"]
        );
    });

    it("gives no key to one-time or free plans", () => {
        assert.deepEqual(
            keysOf(
                assignLookupKeys([
                    paidPlan({ interval: "one_time" }),
                    paidPlan({ unitAmount: 0 }),
                ])
            ),
            [undefined, undefined]
        );
    });
});

describe("restoreLookupKeys", () => {
    const saved = [paidPlan({ lookupKey: "pro_brl_month" })];

    it("gives the key back to a page that loaded before it was written", () => {
        assert.deepEqual(keysOf(restoreLookupKeys([paidPlan()], saved)), [
            "pro_brl_month",
        ]);
    });

    it("lets a removed plan take its key with it", () => {
        const other = paidPlan({ name: "Team" });
        assert.deepEqual(restoreLookupKeys([other], saved), [other]);
    });

    it("never hands the same key to two plans", () => {
        assert.deepEqual(
            keysOf(restoreLookupKeys([paidPlan(), paidPlan()], saved)),
            ["pro_brl_month", undefined]
        );
        assert.deepEqual(
            keysOf(restoreLookupKeys([paidPlan(), ...saved], saved)),
            [undefined, "pro_brl_month"]
        );
    });

    it("leaves a malformed item for validation to report", () => {
        assert.deepEqual(restoreLookupKeys([null, "x"], saved), [null, "x"]);
    });
});

describe("currencyDigits", () => {
    it("follows Stripe, not the runtime", () => {
        assert.equal(currencyDigits("COP"), 2);
        assert.equal(currencyDigits("CLP"), 0);
    });
});

describe("launch languages in the documents", () => {
    it("shows the value of the variable in PRODUCT.md", () => {
        const doc = buildProductDoc(marketKickoff());
        assert.ok(doc.includes("NEXT_PUBLIC_LAUNCH_LOCALES=pt-br,en"));
        assert.ok(doc.includes("NEXT_PUBLIC_DEFAULT_LOCALE=pt-br"));
    });

    it("briefs the design for the languages offered", () => {
        const two = buildDesignPrompt(marketKickoff());
        assert.ok(two.includes("idioma (pt-br, en), alternância"));
        assert.ok(two.includes("o seletor de idioma oferece só estes"));
        assert.ok(two.includes("folga de 30% na largura para inglês."));

        const kickoff = marketKickoff();
        kickoff.market.launchLocales = ["pt-br"];
        const one = buildDesignPrompt(kickoff);
        assert.ok(one.includes("painel, alternância de tema"));
        assert.ok(one.includes("o seletor de idioma não aparece"));
        assert.ok(!one.includes("folga de 30%"));
    });
});
