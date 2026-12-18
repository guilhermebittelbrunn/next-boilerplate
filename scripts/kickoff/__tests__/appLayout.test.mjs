import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import {
    buildDesignPrompt,
    buildProductDoc,
    buildScreensDoc,
    createEmptyKickoff,
    HOME_SEGMENT,
    KICKOFF_VERSION,
    normalizeKickoff,
    recommendAppLayout,
    resolveAppLayout,
    SINGLE_LAYOUT_MAX_USER_MODULES,
} from "../documents.mjs";

const repoRoot = path.join(import.meta.dirname, "..", "..", "..");

const LAYOUT_HEADING = "## Como o produto roda";
const IDEA_HEADING = "## Ideia";
const PENDING_VALIDATION = /\| Validação \| _a validar_ no `\/kickoff` \|/;
const CONFIRMED_VALIDATION = /\| Validação \| validado em 2026-12-17 \|/;
const SINGLE_RECOMMENDATION = /\| Recomendação do kickoff \| `single`\. /;
const APP_ZONE_URL = /`APP_ZONE_URL` na `web`/;
const SINGLE_APP_URL = /`NEXT_PUBLIC_APP_URL=https:\/\/example\.com`/;
const SPLIT_APP_URL = /`NEXT_PUBLIC_APP_URL=https:\/\/app\.example\.com`/;
const BILLING_ON =
    /\| Cobrança no produto \| Ligada: .*`NEXT_PUBLIC_PRODUCT_MODE=subscription`/;
const BILLING_OFF =
    /\| Cobrança no produto \| Desligada: .*`NEXT_PUBLIC_PRODUCT_MODE=simple`/;
const OLD_MODE_ROW = /Modo do produto/;
const USER_AREA_ROW =
    /\| Agenda \| `\/agenda` \| Área do usuário \(apps\/app\) \|/;
const USER_PANEL_ROW =
    /\| Agenda \| `\/agenda` \| Painel do usuário \(apps\/app\) \|/;
const ADMIN_ROW =
    /\| Usuários \| `\/admin\/users` \| Painel do admin \(apps\/app\) \|/;
const SINGLE_MODE_LINE =
    /^Modo de uso: tudo num endereço só \(`single`\), a validar\. /m;
const SPLIT_MODE_LINE =
    /^Modo de uso: landing e painel separados \(`split`\), validado em 2026-12-17\. /m;
const SITE_HEADER_PROMPT = /- Área do usuário: cabeçalho de site/;
const ADMIN_SIDEBAR_PROMPT = /- Admin \(\/admin\): barra lateral recolhível/;
const SPLIT_SHELL_PROMPT =
    /- Painel \(app e admin\): barra lateral recolhível à esquerda/;
const THREE_MODULES_REASON = /3 módulos na área do usuário \(E0, E1, E2\)/;
const OVERFLOW_REASON = /a partir do 4º, iriam para o menu "Mais"/;
const ORGANIZATIONS_REASON = /^Organizações ligadas/;
const ONE_ADMIN_SCREEN_REASON = /A tela do admin fica no \/admin/;
const LEAF_LIMIT = /TOP_NAV_INLINE_LEAF_LIMIT = (\d+)/;
const HOME_SEGMENT_SOURCE = /COMMON_HOME_SEGMENT = "([a-z-]+)"/;

const CONFIRMED = {
    value: "single",
    confirmed: true,
    confirmedAt: "2026-12-17",
};

const v2Kickoff = () => ({
    version: 2,
    product: {
        name: "Agendaí",
        mode: "simple",
        pricing: "R$ 49/mês",
        defaultLocale: "pt-br",
    },
    market: {
        countries: ["BR"],
        launchLocales: ["pt-br", "en"],
        keywords: { "pt-br": ["agenda"], en: ["booking"], es: [] },
    },
    monetization: {
        models: ["subscription"],
        plans: [
            {
                name: "Pro",
                unitAmount: 4990,
                currency: "BRL",
                interval: "month",
                includes: ["Agenda ilimitada"],
            },
        ],
    },
    validation: { verdict: "go", decidedAt: "2026-12-04", reason: "40." },
    entities: [
        {
            id: "e-booking",
            name: "Agendamento",
            role: "Horário",
            access: "owner",
            fields: [],
            relations: [],
        },
    ],
    screens: [
        {
            id: "s-1",
            name: "Agenda",
            route: "/agenda",
            panel: "app",
            entityId: "e-booking",
            states: ["vazio"],
        },
    ],
});

const appScreen = (id, entityId, route = `/${id}`) => ({
    id,
    name: id,
    route,
    panel: "app",
    entityId,
    states: [],
});

const entity = (id, access = "owner") => ({
    id,
    name: id.toUpperCase(),
    role: "",
    access,
    fields: [],
    relations: [],
});

const withScreens = (count) => {
    const kickoff = createEmptyKickoff();
    kickoff.entities = Array.from({ length: count }, (_, index) =>
        entity(`e${index}`)
    );
    kickoff.screens = kickoff.entities.map((item) =>
        appScreen(`s-${item.id}`, item.id)
    );
    return kickoff;
};

describe("kickoff.json v3 migration", () => {
    it("opens a v2 file as split not confirmed and keeps every block", () => {
        const source = v2Kickoff();
        const kickoff = normalizeKickoff(source);
        assert.equal(kickoff.version, KICKOFF_VERSION);
        assert.deepEqual(kickoff.appLayout, {
            value: "split",
            confirmed: false,
            confirmedAt: "",
        });
        assert.deepEqual(kickoff.market, source.market);
        assert.deepEqual(kickoff.monetization, source.monetization);
        assert.deepEqual(kickoff.validation, source.validation);
        assert.equal(kickoff.product.pricing, "R$ 49/mês");
        assert.equal(kickoff.product.mode, "simple");
        assert.deepEqual(kickoff.entities, source.entities);
        assert.deepEqual(kickoff.screens, source.screens);
    });

    it("drops a confirmation without a date or that is not true", () => {
        assert.deepEqual(
            normalizeKickoff({
                appLayout: {
                    value: "single",
                    confirmed: true,
                    confirmedAt: "",
                },
            }).appLayout,
            { value: "single", confirmed: false, confirmedAt: "" }
        );
        assert.deepEqual(
            normalizeKickoff({
                appLayout: {
                    value: "single",
                    confirmed: "sim",
                    confirmedAt: "2026-12-17",
                },
            }).appLayout,
            { value: "single", confirmed: false, confirmedAt: "" }
        );
    });

    it("keeps a dated confirmation and ignores an appLayout that is not an object", () => {
        assert.deepEqual(
            normalizeKickoff({ appLayout: CONFIRMED }).appLayout,
            CONFIRMED
        );
        assert.deepEqual(
            normalizeKickoff({ appLayout: "single" }).appLayout,
            createEmptyKickoff().appLayout
        );
    });
});

describe("resolveAppLayout", () => {
    const unconfirmedSplit = {
        value: "split",
        confirmed: false,
        confirmedAt: "",
    };

    it("keeps the saved confirmation when the mode is the one on disk", () => {
        assert.deepEqual(resolveAppLayout("single", CONFIRMED), CONFIRMED);
    });

    it("drops the confirmation when the mode changes", () => {
        assert.deepEqual(
            resolveAppLayout("split", CONFIRMED),
            unconfirmedSplit
        );
    });

    it("leaves an unconfirmed mode unconfirmed", () => {
        assert.deepEqual(
            resolveAppLayout("split", unconfirmedSplit),
            unconfirmedSplit
        );
    });

    it("keeps the disk when the form saves the mode it loaded", () => {
        assert.deepEqual(
            resolveAppLayout("split", CONFIRMED, "split"),
            CONFIRMED
        );
        assert.deepEqual(
            resolveAppLayout("split", CONFIRMED, "single"),
            unconfirmedSplit
        );
    });
});

describe("recommendAppLayout", () => {
    it("recommends single up to the header limit without organizations", () => {
        const recommendation = recommendAppLayout(
            withScreens(SINGLE_LAYOUT_MAX_USER_MODULES)
        );
        assert.equal(recommendation.value, "single");
        assert.deepEqual(recommendation.modules, ["E0", "E1", "E2"]);
        assert.match(recommendation.reason, THREE_MODULES_REASON);
    });

    it("recommends split past the limit and says where the rest would go", () => {
        const recommendation = recommendAppLayout(
            withScreens(SINGLE_LAYOUT_MAX_USER_MODULES + 1)
        );
        assert.equal(recommendation.value, "split");
        assert.match(recommendation.reason, OVERFLOW_REASON);
    });

    it("recommends split with organizations on", () => {
        const kickoff = withScreens(2);
        kickoff.features.organizations = true;
        const recommendation = recommendAppLayout(kickoff);
        assert.equal(recommendation.value, "split");
        assert.match(recommendation.reason, ORGANIZATIONS_REASON);
    });

    it("counts one module per entity, skipping admin screens and the home", () => {
        const kickoff = withScreens(1);
        kickoff.screens.push(
            appScreen("form", "e0", "/e0/create"),
            { ...appScreen("users", ""), panel: "admin" },
            appScreen("home", "", "/dashboard")
        );
        const recommendation = recommendAppLayout(kickoff);
        assert.deepEqual(recommendation.modules, ["E0"]);
        assert.equal(recommendation.adminScreens, 1);
        assert.match(recommendation.reason, ONE_ADMIN_SCREEN_REASON);
    });

    it("counts a screen without entity by the first segment of its route", () => {
        const kickoff = createEmptyKickoff();
        kickoff.screens = [
            appScreen("Relatórios", "", "/relatorios"),
            appScreen("Relatório mensal", "", "/relatorios/mensal"),
        ];
        assert.deepEqual(recommendAppLayout(kickoff).modules, ["Relatórios"]);
    });

    it("without screens, counts the entities the user reaches", () => {
        const kickoff = createEmptyKickoff();
        kickoff.entities = [
            entity("mine", "owner"),
            entity("team", "organization"),
            entity("staff", "admin"),
            entity("site", "public"),
        ];
        assert.deepEqual(recommendAppLayout(kickoff).modules, ["MINE", "TEAM"]);
    });
});

describe("the mode in the generated documents", () => {
    it("opens PRODUCT.md with the mode, before the idea", () => {
        const doc = buildProductDoc(withScreens(1));
        assert.ok(doc.indexOf(LAYOUT_HEADING) > 0);
        assert.ok(doc.indexOf(LAYOUT_HEADING) < doc.indexOf(IDEA_HEADING));
        assert.match(doc, PENDING_VALIDATION);
        assert.match(doc, SINGLE_RECOMMENDATION);
        assert.match(doc, SPLIT_APP_URL);
        assert.match(doc, BILLING_ON);
        assert.doesNotMatch(doc, OLD_MODE_ROW);
    });

    it("lists the single addresses and variables once confirmed", () => {
        const kickoff = withScreens(1);
        kickoff.appLayout = CONFIRMED;
        kickoff.product.mode = "simple";
        const doc = buildProductDoc(kickoff);
        assert.match(doc, CONFIRMED_VALIDATION);
        assert.match(doc, APP_ZONE_URL);
        assert.match(doc, SINGLE_APP_URL);
        assert.match(doc, BILLING_OFF);
    });

    it("labels the user screens by mode in SCREENS.md", () => {
        const kickoff = normalizeKickoff(v2Kickoff());
        kickoff.screens.push({
            id: "s-2",
            name: "Usuários",
            route: "/admin/users",
            panel: "admin",
            states: [],
        });
        assert.match(buildScreensDoc(kickoff), USER_PANEL_ROW);
        assert.match(buildScreensDoc(kickoff), ADMIN_ROW);
        kickoff.appLayout = { ...CONFIRMED, confirmed: false, confirmedAt: "" };
        const single = buildScreensDoc(kickoff);
        assert.match(single, USER_AREA_ROW);
        assert.match(single, ADMIN_ROW);
        assert.match(single, SINGLE_MODE_LINE);
        kickoff.appLayout = { ...CONFIRMED, value: "split" };
        assert.match(buildScreensDoc(kickoff), SPLIT_MODE_LINE);
    });

    it("describes the site header in the design prompt only in single", () => {
        const kickoff = withScreens(1);
        assert.match(buildDesignPrompt(kickoff), SPLIT_SHELL_PROMPT);
        kickoff.appLayout = CONFIRMED;
        const prompt = buildDesignPrompt(kickoff);
        assert.match(prompt, SITE_HEADER_PROMPT);
        assert.match(prompt, ADMIN_SIDEBAR_PROMPT);
        assert.doesNotMatch(prompt, SPLIT_SHELL_PROMPT);
    });
});

describe("recommendation in sync with the app", () => {
    it("uses the header link limit and the home segment of apps/app", async () => {
        const topNav = await readFile(
            path.join(repoRoot, "apps/app/shared/lib/topNavItems.ts"),
            "utf8"
        );
        const appLayout = await readFile(
            path.join(repoRoot, "packages/next-config/app-layout.ts"),
            "utf8"
        );
        assert.equal(
            SINGLE_LAYOUT_MAX_USER_MODULES + 1,
            Number(LEAF_LIMIT.exec(topNav)?.[1])
        );
        assert.equal(HOME_SEGMENT, HOME_SEGMENT_SOURCE.exec(appLayout)?.[1]);
    });
});
