import { describe, expect, it } from "vitest";
import {
    findPlanProblems,
    groupPlans,
    parseArgs,
    stripeModeOf,
    webhookTargetOf,
} from "../scripts/stripeSetupPlan.mjs";
import { isCatalogPlan, plan } from "./stripeSetupFake";

const PATH = "/webhooks/payments";
const MAX_ITEMS = 15;
const MAX_ITEM_LENGTH = 80;

describe("parseArgs", () => {
    it("é simulação sem opção", () => {
        expect(parseArgs([])).toEqual({
            apply: false,
            allowLiveMode: false,
            apiUrl: undefined,
        });
    });

    it("lê as três opções", () => {
        expect(
            parseArgs([
                "--apply",
                "--allow-live-mode",
                "--api-url=https://a.io",
            ])
        ).toEqual({
            apply: true,
            allowLiveMode: true,
            apiUrl: "https://a.io",
        });
    });

    it("recusa argumento desconhecido", () => {
        expect(parseArgs(["--aply"])).toHaveProperty(
            "error",
            "Unknown argument: --aply"
        );
    });
});

describe("stripeModeOf", () => {
    it.each([
        ["sk_test_x", "test"],
        ["rk_test_x", "test"],
        ["sk_live_x", "live"],
        ["rk_live_x", "live"],
        ["sk_org_x", null],
        ["pk_test_x", null],
    ])("%s → %s", (key, mode) => {
        expect(stripeModeOf(key)).toBe(mode);
    });
});

describe("webhookTargetOf", () => {
    it.each(["https://api.example.com", "https://api.example.com/"])(
        "monta o endpoint a partir de %s",
        (apiUrl) => {
            expect(webhookTargetOf(apiUrl, PATH)).toEqual({
                kind: "public",
                url: "https://api.example.com/webhooks/payments",
            });
        }
    );

    it.each([
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://[::1]:3002",
    ])("%s não recebe webhook", (apiUrl) => {
        expect(webhookTargetOf(apiUrl, PATH)).toEqual({ kind: "local" });
    });

    it.each([
        "http://api.example.com",
        "api.example.com",
        "https://api.example.com?x=1",
        "",
    ])("recusa %j", (apiUrl) => {
        expect(webhookTargetOf(apiUrl, PATH).error).toBeDefined();
    });

    it("sem --api-url só confere", () => {
        expect(webhookTargetOf(undefined, PATH)).toEqual({ kind: "none" });
    });
});

describe("findPlanProblems", () => {
    it("aceita 15 itens de 80 caracteres", () => {
        const includes = Array.from({ length: MAX_ITEMS }, () =>
            "a".repeat(MAX_ITEM_LENGTH)
        );

        expect(findPlanProblems([plan({ includes })], isCatalogPlan)).toEqual(
            []
        );
    });

    it("lista todos os problemas, com o caminho", () => {
        const problems = findPlanProblems(
            [
                plan({ lookupKey: "k" }),
                plan({ lookupKey: "k" }),
                plan({
                    name: " ",
                    includes: Array.from({ length: MAX_ITEMS + 1 }, () => "a"),
                }),
                plan({
                    name: "Team",
                    includes: ["a".repeat(MAX_ITEM_LENGTH + 1)],
                }),
            ],
            isCatalogPlan
        );

        expect(problems).toEqual([
            "monetization.plans.1: same name, currency and interval as monetization.plans.0",
            "monetization.plans.1.lookupKey: same lookupKey as monetization.plans.0.lookupKey",
            "monetization.plans.2.name: a plan needs a name",
            "monetization.plans.2.includes: 16 items, Stripe accepts 15",
            "monetization.plans.3.includes.0: 81 characters, Stripe accepts 80",
        ]);
    });

    it("ignora avulso e gratuito", () => {
        const plans = [
            plan({ name: "", unitAmount: 0 }),
            plan({ name: "", interval: "one_time" }),
        ];

        expect(findPlanProblems(plans, isCatalogPlan)).toEqual([]);
    });
});

describe("groupPlans", () => {
    it("separa por nome, moeda e itens", () => {
        const groups = groupPlans([
            plan(),
            plan({ interval: "year", includes: ["Unlimited", " "] }),
            plan({ currency: "USD" }),
            plan({ name: "Team" }),
            plan({ interval: "year", includes: ["2 months free"] }),
        ]);

        expect(groups.map((group) => group.length)).toEqual([2, 1, 1, 1]);
    });
});
