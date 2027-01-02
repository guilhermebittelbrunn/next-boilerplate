import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const USAGE =
    "Usage: pnpm --filter api recover-payment-events --api-url=https://api.example.com [--apply]\n" +
    "CRON_SECRET comes from the shell or from apps/api/.env.";

const ROUTE = "/cron/payment-events";
const TIMEOUT_MS = 65_000;
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const TRAILING_SLASHES = /\/+$/;
const REDIRECT_FROM = 300;
const REDIRECT_BELOW = 400;

const HINTS = {
    CRON_UNAUTHORIZED:
        "CRON_SECRET here differs from the one of the published API.",
    CRON_NOT_CONFIGURED: "Set CRON_SECRET on the API and redeploy it.",
    PAYMENTS_PROVIDER_UNAVAILABLE:
        "Stripe did not answer the event list. Check the secret key of the API; a restricted key needs to read events.",
};

const readArgs = (argv) => {
    let values;
    try {
        ({ values } = parseArgs({
            args: argv.filter((arg) => arg !== "--"),
            options: {
                "api-url": { type: "string" },
                apply: { type: "boolean", default: false },
            },
        }));
    } catch (error) {
        return { error: error.message };
    }
    const url = URL.parse(values["api-url"] ?? "");
    if (!url) {
        return { error: "--api-url= is required and must be a full URL." };
    }
    const isLocal = LOCAL_HOSTS.includes(url.hostname);
    if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
        return { error: "--api-url must use https (http only on localhost)." };
    }
    const endpoint = new URL(
        `${url.pathname.replace(TRAILING_SLASHES, "")}${ROUTE}`,
        url.origin
    );
    if (!values.apply) {
        endpoint.searchParams.set("dry-run", "true");
    }
    return { endpoint, apply: values.apply };
};

const resultLines = (data, apply) => {
    const lines = [`Searched events created since ${data.since}.`];
    if (data.mayPredateWindow) {
        lines.push(
            "Warning: the oldest event listed was also missing, so the outage may have started before that date. Older events are not recovered."
        );
    }
    if (data.truncated) {
        lines.push(
            "Warning: the list did not finish in time; only the newest events were checked. Raise LISTING_BUDGET_MS (and RUN_BUDGET_MS for the dry run)."
        );
    }
    if (apply) {
        lines.push(
            `Recovered: ${data.recovered}. Failed: ${data.failed}. Remaining: ${data.remaining}.`
        );
        if (data.remaining > 0) {
            lines.push("Run the command again to process the rest.");
        }
        return lines;
    }
    if (data.remaining === 0) {
        return [...lines, "Nothing to recover."];
    }
    return [
        ...lines,
        ...data.events.map(
            (event) => `  ${event.created}  ${event.type}  ${event.id}`
        ),
        `${data.remaining} event(s) not processed. Run again with --apply to process them.`,
    ];
};

/** Returns the exit code. */
export async function runRecoverPaymentEvents({ argv, env, fetch, print }) {
    const fail = (message) => {
        print(message);
        return 1;
    };

    const { endpoint, apply, error } = readArgs(argv);
    if (error) {
        return fail(`${error}\n\n${USAGE}`);
    }
    if (!env.CRON_SECRET) {
        return fail(`CRON_SECRET is empty.\n\n${USAGE}`);
    }

    let response;
    try {
        response = await fetch(endpoint, {
            headers: { authorization: `Bearer ${env.CRON_SECRET}` },
            // A redirect would carry the secret to another address.
            redirect: "manual",
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
    } catch (failure) {
        return fail(
            `Could not reach ${endpoint.origin} (${failure.name}). Check --api-url and that the API is up.`
        );
    }
    if (response.status >= REDIRECT_FROM && response.status < REDIRECT_BELOW) {
        return fail(
            "The API answered with a redirect. Pass its final address in --api-url."
        );
    }

    let body;
    try {
        body = await response.json();
    } catch {
        return fail(
            `The API answered ${response.status} without JSON. Check that --api-url points at the API.`
        );
    }
    if (!(response.ok && body?.data)) {
        const code = body?.error?.code ?? "unknown";
        return fail(
            [`The API answered ${response.status} ${code}.`, HINTS[code]]
                .filter(Boolean)
                .join("\n")
        );
    }
    if (!body.data.enabled) {
        print(
            "Billing is not configured on this API, so there is nothing to recover."
        );
        return 0;
    }

    print(resultLines(body.data, apply).join("\n"));
    return body.data.failed > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    process.exitCode = await runRecoverPaymentEvents({
        argv: process.argv.slice(2),
        env: process.env,
        fetch: globalThis.fetch,
        print: (message) => process.stdout.write(`${message}\n`),
    });
}
