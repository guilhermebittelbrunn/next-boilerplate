import { describe, expect, it } from "vitest";
import { runStripeSetup } from "../scripts/stripe-setup.mjs";
import {
    createFakeStripe,
    type FakePlan,
    isCatalogPlan,
    plan,
} from "./stripeSetupFake";

const API_URL = "--api-url=https://api.example.com";
const TEST_KEY = "sk_test_fake_key_for_tests";
const LIVE_KEY = "rk_live_fake_key_for_tests";

type Kickoff = {
    product: { mode: string };
    monetization: { plans: FakePlan[] };
};

const kickoffWith = (plans: FakePlan[], mode = "subscription"): Kickoff => ({
    product: { mode },
    monetization: { plans },
});

function harness({
    data = kickoffWith([
        plan(),
        plan({ name: "Team", unitAmount: 9990 }),
    ]) as Kickoff | null,
    key = TEST_KEY as string | undefined,
    fake = createFakeStripe(),
    issues = [] as { path: string; message: string }[],
} = {}) {
    const output: string[] = [];
    const log: string[] = [];
    let file = data;
    let connections = 0;

    const run = async (...argv: string[]) => {
        output.length = 0;
        const code = await runStripeSetup({
            argv,
            env: { STRIPE_SECRET_KEY: key },
            kickoff: {
                read: () => Promise.resolve(file),
                write: (next: Kickoff) => {
                    log.push(`file:${fake.writes.length}`);
                    file = next;
                    return Promise.resolve();
                },
                validate: () => issues,
                isCatalogPlan,
                assignLookupKeys: (plans: FakePlan[]) =>
                    plans.map((entry) =>
                        entry.lookupKey || !isCatalogPlan(entry)
                            ? entry
                            : {
                                  ...entry,
                                  lookupKey: `${entry.name}_${entry.interval}`,
                              }
                    ),
                formatPrice: () => "price",
            },
            connect: () => {
                connections += 1;
                return fake.client;
            },
            webhookEvents: ["invoice.paid"],
            webhookPath: "/webhooks/payments",
            apiVersion: "v1",
            portalMetadataKey: "kickoff_portal",
            print: (message: string) => output.push(message),
        });
        return { code, output: output.join("\n") };
    };

    return {
        run,
        fake,
        log,
        file: () => file,
        connections: () => connections,
    };
}

describe("runStripeSetup", () => {
    it("simula sem escrever na Stripe nem no arquivo", async () => {
        const { run, fake, log } = harness();

        const { code, output } = await run(API_URL);

        expect(code).toBe(0);
        expect(fake.writes).toEqual([]);
        expect(log).toEqual([]);
        expect(output).toContain("Pro_month");
        expect(output).toContain("Run again with --apply");
    });

    it("grava as chaves antes de criar, e a segunda execução não escreve", async () => {
        const { run, fake, log, file } = harness();

        const first = await run(API_URL, "--apply");
        const writes = fake.writes.length;
        const second = await run(API_URL, "--apply");

        expect(log).toEqual(["file:0"]);
        expect(file()?.monetization.plans[0].lookupKey).toBe("Pro_month");
        expect(first.output).toContain("whsec_fake_secret");
        expect(first.output.match(/whsec_/g)).toHaveLength(1);
        expect(second.output).toContain("Nothing to create.");
        expect(second.output).not.toContain("whsec_");
        expect(fake.writes).toHaveLength(writes);
    });

    it("avisa que falta gravar a chave de um preço que já existe", async () => {
        const fake = createFakeStripe();
        const plans = [plan()];
        await harness({ data: kickoffWith(plans), fake }).run("--apply");
        const { run, log, file } = harness({ data: kickoffWith(plans), fake });

        const simulated = await run();
        const applied = await run("--apply");

        expect(simulated.output).toContain("--apply to save the plan keys");
        expect(applied.output).toContain("saved the plan keys");
        expect(log).toHaveLength(1);
        expect(file()?.monetization.plans[0].lookupKey).toBe("Pro_month");
        expect(fake.state.prices).toHaveLength(1);
    });

    it.each([
        ["depois do arquivo", "products.create", 0],
        ["entre produto e preço", "prices.create", 0],
        ["entre dois planos", "products.create", 1],
        ["antes do webhook", "webhookEndpoints.create", 0],
        ["antes do portal", "configurations.create", 0],
    ])("retoma %s sem duplicar", async (_label, call, after) => {
        const { run, fake } = harness();
        fake.failOn(call, after);

        const failed = await run(API_URL, "--apply");
        const resumed = await run(API_URL, "--apply");

        expect(failed.code).toBe(1);
        expect(failed.output).toContain("Run the command again");
        expect(resumed.code).toBe(0);
        expect(fake.state.products).toHaveLength(2);
        expect(fake.state.prices).toHaveLength(2);
        expect(fake.state.endpoints).toHaveLength(1);
        expect(fake.state.configurations).toHaveLength(1);
    });

    it("não mostra a chave em erro de autenticação ou permissão", async () => {
        const { run, fake } = harness();
        fake.failOn(
            "products.create",
            0,
            Object.assign(
                new Error(
                    `Invalid key ${TEST_KEY}, or sk_test_***********1234`
                ),
                { type: "StripePermissionError" }
            )
        );

        const { output } = await run("--apply");

        expect(output).not.toContain(TEST_KEY);
        expect(output).not.toContain("1234");
        expect(output).toContain("customer_portal_write");
    });

    it("com chave real, só escreve com --allow-live-mode", async () => {
        const { run, fake } = harness({ key: LIVE_KEY });

        expect((await run("--apply")).code).toBe(1);
        expect(fake.writes).toEqual([]);
        expect((await run("--apply", "--allow-live-mode")).code).toBe(0);
        expect(fake.writes.length).toBeGreaterThan(0);
    });

    it.each([
        {
            label: "sem arquivo",
            options: { data: null },
            message: "pnpm kickoff",
        },
        {
            label: "fora do formato",
            options: { issues: [{ path: "monetization", message: "bad" }] },
            message: "monetization: bad",
        },
        {
            label: "modo simple",
            options: { data: kickoffWith([plan()], "simple") },
            code: 0,
            message: "does not charge",
        },
        {
            label: "só avulso e gratuito",
            options: {
                data: kickoffWith([
                    plan({ interval: "one_time" }),
                    plan({ name: "Free", unitAmount: 0 }),
                ]),
            },
            argv: ["--apply"],
            code: 0,
            message: "free plan",
        },
        {
            label: "sem chave",
            options: { key: "" },
            message: "STRIPE_SECRET_KEY is empty",
        },
        {
            label: "chave publicável",
            options: { key: "pk_test_x" },
            message: "must start with",
        },
        {
            label: "chave de organização",
            options: { key: "sk_org_x" },
            message: "must start with",
        },
        {
            label: "opção live com chave de teste",
            argv: ["--allow-live-mode"],
            message: "TEST mode key",
        },
        {
            label: "planos com problema",
            options: { data: kickoffWith([plan({ name: "" })]) },
            argv: ["--apply"],
            message: "a plan needs a name",
        },
    ])(
        "$label: não conecta",
        async ({ options, argv = [], code = 1, message }) => {
            const { run, connections, log } = harness(options);

            const result = await run(...argv);

            expect(result.code).toBe(code);
            expect(result.output).toContain(message);
            expect(connections()).toBe(0);
            expect(log).toEqual([]);
        }
    );
});
