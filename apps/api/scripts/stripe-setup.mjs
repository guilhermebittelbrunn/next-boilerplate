import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    applySetup,
    buildSetupPlan,
    readAccount,
} from "./stripeSetupAccount.mjs";
import {
    findPlanProblems,
    parseArgs,
    stripeModeOf,
    USAGE,
    webhookTargetOf,
} from "./stripeSetupPlan.mjs";

const PERMISSIONS =
    "product_write, plan_write, webhook_write and customer_portal_write";
const SECRET_LIKE = /\b(sk|rk)_(test|live)_[A-Za-z0-9*]+/g;
const KEY_COLUMN = 24;

const describePrice = (plan, formatPrice) =>
    `${plan.name.trim()}, ${plan.unitAmount} ${plan.currency} (${formatPrice(plan)}) per ${plan.interval}`;

const planLine = (mark, label, detail) =>
    `  ${mark} ${label.padEnd(KEY_COLUMN)} ${detail}`;

const catalogLines = (entry, formatPrice) => {
    const { plan, status, slot } = entry;
    const price = describePrice(plan, formatPrice);
    if (status === "exists") {
        return [planLine("=", plan.lookupKey, `${price}  exists`)];
    }
    if (status === "differs") {
        return [
            planLine(
                "~",
                plan.lookupKey,
                `${plan.name.trim()}  differs: ${entry.differences.join("; ")}`
            ),
        ];
    }
    if (status === "archived") {
        return [
            planLine(
                "~",
                plan.lookupKey,
                `${plan.name.trim()}  archived: it is not on the landing page. Reactivate it in the Dashboard or, for a new plan, delete the lookupKey and change the name`
            ),
        ];
    }
    let product = `on product ${slot.productId}`;
    if (!slot.productId) {
        product =
            slot.firstKey === plan.lookupKey
                ? "new product"
                : `same product as ${slot.firstKey}`;
    }
    const lines = [
        planLine("+", plan.lookupKey, `${price}  create (${product})`),
    ];
    if (entry.homonym) {
        lines.push(
            `    a product named "${slot.name}" already exists (${entry.homonym})`
        );
    }
    return lines;
};

const skippedLine = (plan) =>
    planLine(
        "-",
        plan.name.trim() || "(no name)",
        `not created: ${plan.interval === "one_time" ? "one-time purchase" : "free plan"}`
    );

const webhookLines = (webhook, { webhookEvents, apiVersion }) => {
    if (webhook.status === "local") {
        return [
            "  - not applicable on localhost: use `pnpm --filter api dev:with-stripe`",
        ];
    }
    if (webhook.status === "create") {
        return [
            `  + ${webhook.url}  create (${webhookEvents.length} events, API ${apiVersion})`,
        ];
    }
    if (webhook.status === "missing") {
        return ["  - none found; pass --api-url= to create it"];
    }
    return webhook.endpoints.flatMap((endpoint) => {
        const lines = [`  = ${endpoint.url}  ${endpoint.state}`];
        if (endpoint.missingEvents.length > 0) {
            lines.push(
                `    missing events: ${endpoint.missingEvents.join(", ")}`
            );
        }
        if (endpoint.otherVersion) {
            lines.push(
                `    API version ${endpoint.apiVersion ?? "not set"}, the code uses ${apiVersion}. It only changes by creating another endpoint`
            );
        }
        return lines;
    });
};

const portalLine = (portal) =>
    ({
        create: `  + configuration with ${portal.total} product(s)  create`,
        update: `  + configuration ${portal.id}  update the plans offered`,
        exists: `  = configuration ${portal.id}  up to date`,
        dashboard:
            "  - configured in the Dashboard: not touched. Add the plans there",
        empty: "  - no active price to offer",
    })[portal.status];

const report = (setupPlan, skipped, formatPrice) => [
    "",
    "Plans",
    ...setupPlan.entries.flatMap((entry) => catalogLines(entry, formatPrice)),
    ...skipped.map(skippedLine),
    ...(setupPlan.orphans.length > 0
        ? [
              "Not in kickoff.json",
              ...setupPlan.orphans.map(
                  (orphan) => `  ? ${orphan.name} (${orphan.id}, ${orphan.key})`
              ),
          ]
        : []),
    "Webhook",
    ...webhookLines(setupPlan.webhook, setupPlan.context),
    "Customer portal",
    portalLine(setupPlan.portal),
    "",
];

const describeFailure = (error, key) => {
    const message = String(error.message)
        .replaceAll(key, "***")
        .replace(SECRET_LIKE, "$1_$2_***");
    const lines = [
        `Stripe request failed: ${error.type ?? error.name} ${error.code ?? ""} ${message}`,
    ];
    if (error.type === "StripePermissionError") {
        lines.push(`A restricted key needs ${PERMISSIONS}.`);
    }
    lines.push("Run the command again: it only creates what is still missing.");
    return lines.join("\n");
};

const loadKickoff = async (kickoff) => {
    let data;
    try {
        data = await kickoff.read();
    } catch (error) {
        return { error: `kickoff.json could not be read: ${error.message}` };
    }
    if (!data) {
        return { error: "No kickoff.json found. Run `pnpm kickoff` first." };
    }
    const issues = kickoff.validate(data);
    if (issues.length > 0) {
        return {
            error: [
                "kickoff.json does not match the format:",
                ...issues.map((issue) => `  ${issue.path}: ${issue.message}`),
            ].join("\n"),
        };
    }
    return { data };
};

const readKey = (key, { apply, allowLiveMode }) => {
    if (!key) {
        return {
            error: "STRIPE_SECRET_KEY is empty. Set it in apps/api/.env or in the shell.",
        };
    }
    const mode = stripeModeOf(key);
    if (!mode) {
        return {
            error: "STRIPE_SECRET_KEY must start with sk_test_, rk_test_, sk_live_ or rk_live_.",
        };
    }
    if (mode === "live" && apply && !allowLiveMode) {
        return {
            error: "This is a LIVE key. Add --allow-live-mode to write to the live account.",
        };
    }
    if (mode === "test" && allowLiveMode) {
        return {
            error: "--allow-live-mode was given but the key is a TEST mode key.",
        };
    }
    return { mode };
};

const closingLines = (setupPlan, { apply, hasNewKeys }) => {
    let outcome =
        hasNewKeys && !apply
            ? "Nothing to create. Run again with --apply to save the plan keys in kickoff.json."
            : "Nothing to create.";
    if (setupPlan.hasWrites) {
        outcome = apply
            ? "Done."
            : "Run again with --apply to create what is marked with +.";
    }
    return setupPlan.webhook.status === "missing"
        ? [
              outcome,
              "Warning: without a webhook a payment does not grant access.",
          ]
        : [outcome];
};

/** Returns the exit code. */
export async function runStripeSetup({
    argv,
    env,
    kickoff,
    connect,
    webhookEvents,
    webhookPath,
    apiVersion,
    portalMetadataKey,
    print,
}) {
    const fail = (message) => {
        print(message);
        return 1;
    };

    const args = parseArgs(argv);
    if (args.error) {
        return fail(`${args.error}\n\n${USAGE}`);
    }
    const target = webhookTargetOf(args.apiUrl, webhookPath);
    if (target.error) {
        return fail(`${target.error}\n\n${USAGE}`);
    }

    const { data, error: kickoffError } = await loadKickoff(kickoff);
    if (kickoffError) {
        return fail(kickoffError);
    }
    if (data.product.mode === "simple") {
        print("This product does not charge (product.mode is simple).");
        return 0;
    }

    const { plans } = data.monetization;
    const skipped = plans.filter((plan) => !kickoff.isCatalogPlan(plan));
    if (skipped.length === plans.length) {
        print(
            ["No recurring paid plan.", ...skipped.map(skippedLine)].join("\n")
        );
        return 0;
    }

    const key = env.STRIPE_SECRET_KEY;
    const { mode, error: keyError } = readKey(key, args);
    if (keyError) {
        return fail(keyError);
    }

    const problems = findPlanProblems(plans, kickoff.isCatalogPlan);
    if (problems.length > 0) {
        return fail(["Fix these plans first:", ...problems].join("\n  "));
    }

    const keyedPlans = kickoff.assignLookupKeys(plans);
    const catalogPlans = keyedPlans.filter(kickoff.isCatalogPlan);
    const hasNewKeys = keyedPlans.some((plan, index) => plan !== plans[index]);

    try {
        const stripe = connect(key);
        const account = await readAccount(
            stripe,
            catalogPlans.map((plan) => plan.lookupKey)
        );
        const setupPlan = buildSetupPlan(catalogPlans, account, target, {
            webhookEvents,
            webhookPath,
            apiVersion,
            portalMetadataKey,
            fileKeys: keyedPlans.map((plan) => plan.lookupKey),
        });
        if (setupPlan.problems.length > 0) {
            return fail(setupPlan.problems.join("\n"));
        }

        const header = args.apply
            ? `Writing to Stripe ${mode.toUpperCase()} mode.`
            : `Dry run against Stripe ${mode.toUpperCase()} mode. Nothing will be written.`;
        print(
            [header, ...report(setupPlan, skipped, kickoff.formatPrice)].join(
                "\n"
            )
        );

        if (args.apply) {
            // The keys reach the file before Stripe: a run stopped halfway still finds
            // what it created.
            if (hasNewKeys) {
                await kickoff.write({
                    ...data,
                    monetization: { ...data.monetization, plans: keyedPlans },
                });
                print("saved the plan keys in kickoff.json");
            }
            await applySetup(stripe, setupPlan, print);
        }

        print(
            closingLines(setupPlan, { apply: args.apply, hasNewKeys }).join(
                "\n"
            )
        );
        return 0;
    } catch (error) {
        return fail(describeFailure(error, key));
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(scriptsDir, "..", "..", "..");
    const [client, setup, documents, { validateAgainstSchema }] =
        await Promise.all([
            import("@repo/payments/client.ts"),
            import("@repo/payments/account-setup.ts"),
            import("../../../scripts/kickoff/documents.mjs"),
            import("../../../scripts/kickoff/validate.mjs"),
        ]);
    const schema = JSON.parse(
        await readFile(
            path.join(repoRoot, "scripts/kickoff/kickoff.schema.json"),
            "utf8"
        )
    );
    const productDir = process.env.KICKOFF_PRODUCT_DIR
        ? path.resolve(
              process.env.INIT_CWD ?? process.cwd(),
              process.env.KICKOFF_PRODUCT_DIR
          )
        : path.join(repoRoot, documents.PRODUCT_DIR);
    const file = path.join(productDir, "kickoff.json");

    process.exitCode = await runStripeSetup({
        argv: process.argv.slice(2),
        env: process.env,
        kickoff: {
            read: async () => {
                try {
                    return documents.normalizeKickoff(
                        JSON.parse(await readFile(file, "utf8"))
                    );
                } catch (error) {
                    if (error.code === "ENOENT") {
                        return null;
                    }
                    throw error;
                }
            },
            write: (data) =>
                writeFile(file, `${JSON.stringify(data, null, 4)}\n`),
            validate: (data) => validateAgainstSchema(schema, data),
            isCatalogPlan: documents.isCatalogPlan,
            assignLookupKeys: documents.assignLookupKeys,
            formatPrice: documents.formatPrice,
        },
        connect: client.createStripeClient,
        webhookEvents: setup.STRIPE_WEBHOOK_EVENTS,
        webhookPath: setup.STRIPE_WEBHOOK_PATH,
        apiVersion: client.STRIPE_API_VERSION,
        portalMetadataKey: setup.PORTAL_CONFIGURATION_METADATA_KEY,
        print: (message) => process.stdout.write(`${message}\n`),
    });
}
