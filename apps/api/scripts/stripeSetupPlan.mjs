// Pure checks and grouping behind `stripe-setup`: no Stripe calls, no files.

const MAX_MARKETING_FEATURES = 15;
const MAX_MARKETING_FEATURE_LENGTH = 80;
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const API_URL_FLAG = "--api-url=";
const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;
const TRAILING_SLASHES = /\/+$/;

export const USAGE = `Usage: pnpm --filter api stripe-setup [--api-url=https://api.example.com] [--apply] [--allow-live-mode]

Creates in the Stripe account of STRIPE_SECRET_KEY (apps/api/.env or the shell) what the
plans in docs/product/kickoff.json still miss: products, recurring prices, the webhook
endpoint and a customer portal configuration.

Runs as a dry run unless --apply is given. A live key also needs --allow-live-mode.`;

export const parseArgs = (argv) => {
    const args = { apply: false, allowLiveMode: false, apiUrl: undefined };
    for (const arg of argv) {
        if (arg === "--apply") {
            args.apply = true;
        } else if (arg === "--allow-live-mode") {
            args.allowLiveMode = true;
        } else if (arg.startsWith(API_URL_FLAG)) {
            args.apiUrl = arg.slice(API_URL_FLAG.length);
        } else {
            return { error: `Unknown argument: ${arg}` };
        }
    }
    return args;
};

export const stripeModeOf = (key) => {
    if (TEST_KEY.test(key)) {
        return "test";
    }
    return LIVE_KEY.test(key) ? "live" : null;
};

export const webhookTargetOf = (apiUrl, webhookPath) => {
    if (apiUrl === undefined) {
        return { kind: "none" };
    }
    let url;
    try {
        url = new URL(apiUrl);
    } catch {
        return { error: `--api-url is not a URL: ${apiUrl}` };
    }
    if (url.search || url.hash) {
        return { error: "--api-url takes no query string or fragment." };
    }
    const local = LOCAL_HOSTS.includes(url.hostname);
    if (!(url.protocol === "https:" || (local && url.protocol === "http:"))) {
        return { error: "--api-url must be https (http only on localhost)." };
    }
    if (local) {
        return { kind: "local" };
    }
    const base = url.pathname.replace(TRAILING_SLASHES, "");
    return { kind: "public", url: `${url.origin}${base}${webhookPath}` };
};

export const includesOf = (plan) =>
    plan.includes.map((item) => item.trim()).filter(Boolean);

export const findPlanProblems = (plans, isCatalogPlan) => {
    const problems = [];
    const identities = new Map();
    const lookupKeys = new Map();

    const claim = (seen, value, path, message) => {
        if (seen.has(value)) {
            problems.push(`${path}: ${message} as ${seen.get(value)}`);
        } else {
            seen.set(value, path);
        }
    };

    for (const [index, plan] of plans.entries()) {
        if (!isCatalogPlan(plan)) {
            continue;
        }
        const path = `monetization.plans.${index}`;
        const name = plan.name.trim();
        if (name) {
            claim(
                identities,
                JSON.stringify([name, plan.currency, plan.interval]),
                path,
                "same name, currency and interval"
            );
        } else {
            problems.push(`${path}.name: a plan needs a name`);
        }
        if (plan.lookupKey) {
            claim(
                lookupKeys,
                plan.lookupKey,
                `${path}.lookupKey`,
                "same lookupKey"
            );
        }
        if (includesOf(plan).length > MAX_MARKETING_FEATURES) {
            problems.push(
                `${path}.includes: ${includesOf(plan).length} items, Stripe accepts ${MAX_MARKETING_FEATURES}`
            );
        }
        for (const [position, item] of plan.includes.entries()) {
            const { length } = item.trim();
            if (length > MAX_MARKETING_FEATURE_LENGTH) {
                problems.push(
                    `${path}.includes.${position}: ${length} characters, Stripe accepts ${MAX_MARKETING_FEATURE_LENGTH}`
                );
            }
        }
    }
    return problems;
};

/** Plans that can share a product: same name, currency and feature list. */
export const groupPlans = (plans) => {
    const groups = new Map();
    for (const plan of plans) {
        const key = JSON.stringify([
            plan.name.trim(),
            plan.currency,
            includesOf(plan),
        ]);
        groups.set(key, [...(groups.get(key) ?? []), plan]);
    }
    return [...groups.values()];
};
