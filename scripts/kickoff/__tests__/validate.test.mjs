import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import {
    APP_LAYOUTS,
    BILLING_MODES,
    CURRENCIES,
    createEmptyKickoff,
    KICKOFF_VERSION,
    LOCALES,
    MONETIZATION_MODELS,
    normalizeKickoff,
    PLAN_INTERVALS,
    VALIDATION_VERDICTS,
} from "../documents.mjs";
import { validateAgainstSchema } from "../validate.mjs";

const schema = JSON.parse(
    await readFile(
        path.join(import.meta.dirname, "..", "kickoff.schema.json"),
        "utf8"
    )
);

const FRACTIONAL_AMOUNT = 19.9;
const NEXT_VERSION = KICKOFF_VERSION + 1;
const OVERSIZED_LOOKUP_KEY = 201;

const validate = (kickoff) => validateAgainstSchema(schema, kickoff);
const paths = (kickoff) => validate(kickoff).map((issue) => issue.path);

const fullKickoff = () => {
    const kickoff = createEmptyKickoff();
    kickoff.product.name = "Agendaí";
    kickoff.market = {
        countries: ["BR", "PT"],
        launchLocales: ["pt-br", "en"],
        keywords: {
            "pt-br": ["agenda para salão", "agendamento online", "salão"],
            en: ["salon booking", "online booking", "salon agenda"],
            es: [],
        },
    };
    kickoff.monetization = {
        models: ["credits", "subscription"],
        plans: [
            {
                name: "Pro",
                unitAmount: 4990,
                currency: "BRL",
                interval: "month",
                includes: ["Agenda ilimitada"],
            },
            {
                name: "100 créditos",
                unitAmount: 1990,
                currency: "BRL",
                interval: "one_time",
                includes: ["100 lembretes"],
            },
        ],
    };
    kickoff.validation = {
        verdict: "go",
        decidedAt: "2026-12-04",
        reason: "Lista de espera com 40 inscritos.",
    };
    return kickoff;
};

describe("validateAgainstSchema", () => {
    it("accepts the normalized empty kickoff", () => {
        assert.deepEqual(validate(normalizeKickoff(null)), []);
    });

    it("accepts a complete kickoff", () => {
        assert.deepEqual(validate(fullKickoff()), []);
    });

    it("refuses a currency outside the list", () => {
        const kickoff = fullKickoff();
        kickoff.monetization.plans[0].currency = "brl";
        assert.deepEqual(validate(kickoff), [
            {
                path: "monetization.plans.0.currency",
                message: 'valor fora da lista: "brl"',
            },
        ]);
    });

    it("refuses unknown locales and keyword keys", () => {
        const kickoff = fullKickoff();
        kickoff.market.launchLocales.push("fr");
        kickoff.market.keywords.fr = ["salon"];
        assert.deepEqual(paths(kickoff), [
            "market.launchLocales.2",
            "market.keywords.fr",
        ]);
    });

    it("refuses negative and fractional amounts, and accepts zero", () => {
        const kickoff = fullKickoff();
        kickoff.monetization.plans[0].unitAmount = -1;
        kickoff.monetization.plans[1].unitAmount = FRACTIONAL_AMOUNT;
        assert.deepEqual(paths(kickoff), [
            "monetization.plans.0.unitAmount",
            "monetization.plans.1.unitAmount",
        ]);
        kickoff.monetization.plans[0].unitAmount = 0;
        kickoff.monetization.plans[1].unitAmount = 0;
        assert.deepEqual(validate(kickoff), []);
    });

    it("refuses an unknown interval, a repeated model and a bad date", () => {
        const kickoff = fullKickoff();
        kickoff.monetization.plans[0].interval = "week";
        kickoff.monetization.models.push("credits");
        kickoff.validation.decidedAt = "04/12/2026";
        assert.deepEqual(paths(kickoff).sort(), [
            "monetization.models",
            "monetization.plans.0.interval",
            "validation.decidedAt",
        ]);
    });

    it("closes the new blocks but keeps old ones open to extra keys", () => {
        const kickoff = fullKickoff();
        kickoff.market.foo = 1;
        kickoff.entities = [{ id: "e", name: "A", inferred: true, extra: 1 }];
        assert.deepEqual(paths(kickoff), ["market.foo"]);
    });

    it("refuses keys inherited from the object prototype in a closed block", () => {
        const kickoff = fullKickoff();
        kickoff.market.toString = "x";
        kickoff.monetization.constructor = "x";
        assert.deepEqual(paths(kickoff), [
            "market.toString",
            "monetization.constructor",
        ]);
    });

    it("accepts a plan with or without a lookupKey", () => {
        const kickoff = fullKickoff();
        assert.deepEqual(validate(kickoff), []);
        kickoff.monetization.plans[0].lookupKey = "Pro.BRL:month_1-a";
        assert.deepEqual(validate(kickoff), []);
    });

    it("refuses an empty, spaced or oversized lookupKey", () => {
        for (const lookupKey of [
            "",
            "pro month",
            "a".repeat(OVERSIZED_LOOKUP_KEY),
        ]) {
            const kickoff = fullKickoff();
            kickoff.monetization.plans[0].lookupKey = lookupKey;
            assert.deepEqual(paths(kickoff), [
                "monetization.plans.0.lookupKey",
            ]);
        }
    });

    it("accepts the schema example", () => {
        assert.deepEqual(validate(schema.examples[0]), []);
    });

    it("refuses a newer format version", () => {
        const kickoff = normalizeKickoff({ version: NEXT_VERSION });
        assert.equal(kickoff.version, NEXT_VERSION);
        assert.deepEqual(paths(kickoff), ["version"]);
    });

    it("refuses an appLayout outside the format, each field by its path", () => {
        const kickoff = fullKickoff();
        kickoff.appLayout = {
            value: "both",
            confirmed: "sim",
            confirmedAt: "17/12/2026",
            extra: 1,
        };
        assert.deepEqual(paths(kickoff), [
            "appLayout.value",
            "appLayout.confirmed",
            "appLayout.confirmedAt",
            "appLayout.extra",
        ]);
    });

    it("requires appLayout in the current version", () => {
        const { appLayout: _appLayout, ...kickoff } = fullKickoff();
        assert.deepEqual(validate(kickoff), [
            { path: "appLayout", message: "campo obrigatório" },
        ]);
    });

    it("keeps the schema enums in sync with the form constants", () => {
        const { properties } = schema;
        const plan = properties.monetization.properties.plans.items.properties;
        assert.equal(properties.version.const, KICKOFF_VERSION);
        assert.deepEqual(
            properties.product.properties.defaultLocale.enum,
            LOCALES
        );
        assert.deepEqual(
            properties.market.properties.launchLocales.items.enum,
            LOCALES
        );
        assert.deepEqual(
            Object.keys(properties.market.properties.keywords.properties),
            LOCALES
        );
        assert.deepEqual(
            properties.monetization.properties.models.items.enum,
            Object.keys(MONETIZATION_MODELS)
        );
        assert.deepEqual(plan.currency.enum, CURRENCIES);
        assert.deepEqual(plan.interval.enum, Object.keys(PLAN_INTERVALS));
        assert.deepEqual(
            properties.validation.properties.verdict.enum,
            Object.keys(VALIDATION_VERDICTS)
        );
        assert.deepEqual(
            properties.appLayout.properties.value.enum,
            Object.keys(APP_LAYOUTS)
        );
        assert.deepEqual(
            properties.product.properties.mode.enum,
            Object.keys(BILLING_MODES)
        );
    });
});
