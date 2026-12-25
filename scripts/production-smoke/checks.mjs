export const LOCALES = ["pt-br", "en", "es"];
export const DEFAULT_BRAND_NAME = "next-boilerplate";
export const PANEL_PROBE_SEGMENT = "account";
export const TEMPLATE_NOTICE =
    /modelo do boilerplate|boilerplate template|plantilla del boilerplate/i;

export const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const HTTP = {
    ok: 200,
    multipleChoices: 300,
    badRequest: 400,
    unauthorized: 401,
    forbidden: 403,
    notFound: 404,
    tooManyRequests: 429,
};
const REFUSED_BY_EDGE = [
    HTTP.unauthorized,
    HTTP.forbidden,
    HTTP.tooManyRequests,
];

const RED = "🔴";
const YELLOW = "🟡";

const NOT_FOUND_SLUG = "production-smoke-not-found";
const UNKNOWN_ORIGIN = "https://evil.example";
const ONE_YEAR_SECONDS = 31_536_000;
const SOURCE_MAPS_PER_PAGE = 3;
const SITEMAP_BATCH = 5;
const SITEMAP_LIMIT = 500;
const RULES_MESSAGE = "Missing or insufficient permissions.";

// The name inside a URL, a domain, a file name or a longer word is not the product name.
const DEFAULT_NAME_IN_TEXT = new RegExp(
    `(?<![\\w./@-])${DEFAULT_BRAND_NAME}(?![\\w/-]|\\.\\w)`,
    "i"
);
const SCRIPT_AND_STYLE = /<(script|style)\b[\s\S]*?<\/\1>/gi;
const ASSET_ATTRIBUTE = /\b(?:src|href)="([^"]+)"/g;
const META_TAG = /<meta\b[^>]*>/gi;
const ATTRIBUTE = /([\w:-]+)\s*=\s*"([^"]*)"/g;
const LOC_TAG = /<loc>\s*([^<]*?)\s*<\/loc>/g;
const SITEMAP_INDEX = /<sitemapindex\b/i;
const HSTS_MAX_AGE = /max-age=(\d+)/i;
const FRAME_ANCESTORS = /(^|;)\s*frame-ancestors\s/i;
const ABSOLUTE_URL = /^https?:\/\//i;
const REASON = /^[A-Z_]+$/;
const API_ERROR_CODE = /^[A-Z][A-Z0-9_]+$/;
const LINE_BREAK = /\r?\n/;
const COMMENT = /#.*/;

const pass = (value, label) => ({ status: "pass", value, label });
const fail = (value, label, severity) => ({
    status: "fail",
    value,
    label,
    severity,
});
const skip = (value, label) => ({ status: "skip", value, label });

const inSequence = (items, run) =>
    items.reduce(
        async (done, item) => [...(await done), await run(item)],
        Promise.resolve([])
    );

const parseJson = (text) => {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
};

// Addresses come from the other side, and a malformed one must not end the run.
const toUrl = (value, base) =>
    URL.canParse(value, base) ? new URL(value, base) : null;

/** The API's own `error.code`. A firewall answers the same shape with a number in it. */
const apiErrorCode = (response) => {
    const code = parseJson(response.body)?.error?.code;
    return API_ERROR_CODE.test(code) ? code : null;
};

const redirectTarget = (response) => {
    const location = response.headers?.get("location");
    const isRedirect =
        response.status >= HTTP.multipleChoices &&
        response.status < HTTP.badRequest;
    return isRedirect && location ? toUrl(location, response.url) : null;
};

/** Why the answer says nothing about the product, or null when it does. */
const blockReason = (response) => {
    if (response.error) {
        return `sem resposta (${response.error})`;
    }
    if (
        response.status === HTTP.forbidden &&
        typeof parseJson(response.body)?.error === "string"
    ) {
        return "403 do bloqueio de robô do produto";
    }
    if (
        REFUSED_BY_EDGE.includes(response.status) ||
        redirectTarget(response)?.hostname === "vercel.com"
    ) {
        return `${response.status} de fora do produto (firewall ou proteção de deploy)`;
    }
    return null;
};

/** The outcome that stops a page check, or null when the page came back with 200. */
const pageProblem = (response, label, severity) => {
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked, label);
    }
    return response.status === HTTP.ok
        ? null
        : fail(`respondeu ${response.status}`, label, severity);
};

const describe = (outcomes) => {
    const labelsByValue = new Map();
    for (const { value, label } of outcomes) {
        const labels = labelsByValue.get(value) ?? [];
        labelsByValue.set(
            value,
            label && !labels.includes(label) ? [...labels, label] : labels
        );
    }
    return [...labelsByValue]
        .map(([value, labels]) =>
            labels.length ? `${labels.join(", ")}: ${value}` : value
        )
        .join("; ");
};

/** One row per item: any failure wins, then anything that could not be checked. */
const row = (id, title, severity, outcomes) => {
    const failed = outcomes.filter((outcome) => outcome.status === "fail");
    if (failed.length) {
        const severityOf = (outcome) => outcome.severity ?? severity;
        const worst = failed.some((item) => severityOf(item) === RED)
            ? RED
            : YELLOW;
        const ordered = failed.toSorted(
            (a, b) =>
                Number(severityOf(b) === RED) - Number(severityOf(a) === RED)
        );
        return {
            id,
            title,
            status: "fail",
            severity: worst,
            evidence: describe(ordered),
        };
    }
    const skipped = outcomes.filter((outcome) => outcome.status === "skip");
    return {
        id,
        title,
        severity,
        status: skipped.length ? "skip" : "pass",
        evidence: describe(skipped.length ? skipped : outcomes),
    };
};

const httpsRedirect = async (request, origin) => {
    const { host, hostname } = new URL(origin);
    if (LOCAL_HOSTS.has(hostname)) {
        return skip("endereço local", host);
    }
    const response = await request(`http://${host}/`, {
        readBody: () => false,
    });
    if (response.error) {
        return skip(`sem resposta na porta 80 (${response.error})`, host);
    }
    if (REFUSED_BY_EDGE.includes(response.status)) {
        return skip(`${response.status} por HTTP`, host);
    }
    const target = redirectTarget(response);
    if (target?.protocol === "https:") {
        return pass(`${response.status} para https`, host);
    }
    return fail(
        target
            ? `${response.status} para http`
            : `respondeu ${response.status} por HTTP`,
        host
    );
};

const hsts = (response, label) => {
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked, label);
    }
    const header = response.headers.get("strict-transport-security");
    if (!header) {
        return fail("sem HSTS", label);
    }
    const maxAge = Number(HSTS_MAX_AGE.exec(header)?.[1] ?? 0);
    return maxAge >= ONE_YEAR_SECONDS
        ? pass(`max-age=${maxAge}`, label)
        : fail(`max-age=${maxAge}`, label);
};

const securityHeaders = (
    response,
    { allowReportOnly = false, criticalMissing = YELLOW } = {}
) => {
    const problem = pageProblem(response);
    if (problem) {
        return problem;
    }
    const { headers } = response;
    const enforcedPolicy = headers.get("content-security-policy");
    const policy =
        enforcedPolicy ??
        (allowReportOnly && headers.get("content-security-policy-report-only"));
    const present = {
        HSTS: headers.has("strict-transport-security"),
        CSP: Boolean(policy),
        nosniff:
            headers.get("x-content-type-options")?.toLowerCase() === "nosniff",
        "Referrer-Policy": headers.has("referrer-policy"),
        "proteção contra frame":
            headers.has("x-frame-options") ||
            FRAME_ANCESTORS.test(enforcedPolicy ?? ""),
    };
    const missing = Object.keys(present).filter((name) => !present[name]);
    if (!missing.length) {
        return pass("os cinco cabeçalhos presentes");
    }
    const isCritical = missing.includes("HSTS") || missing.includes("CSP");
    return fail(
        `falta ${missing.join(", ")}`,
        undefined,
        isCritical ? criticalMissing : YELLOW
    );
};

const poweredBy = (response, label) => {
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked, label);
    }
    const header = response.headers.get("x-powered-by");
    return header === null
        ? pass("sem X-Powered-By", label)
        : fail(`X-Powered-By: ${header}`, label);
};

const noIndex = (response) => {
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked);
    }
    const header = response.headers.get("x-robots-tag");
    return header?.includes("noindex")
        ? pass(`x-robots-tag: ${header}`)
        : fail(`x-robots-tag: ${header ?? "ausente"}`);
};

const scriptUrls = (page) => {
    const origin = new URL(page.url).origin;
    const urls = [...page.body.matchAll(ASSET_ATTRIBUTE)]
        .map(([, value]) => toUrl(value, page.url))
        .filter(
            (url) =>
                url?.origin === origin &&
                url.pathname.includes("/_next/static/") &&
                url.pathname.endsWith(".js")
        )
        .map((url) => `${url.origin}${url.pathname}`);
    return [...new Set(urls)].slice(0, SOURCE_MAPS_PER_PAGE);
};

const sourceMaps = async (request, page, label) => {
    const problem = pageProblem(page, label);
    if (problem) {
        return [skip(problem.value, label)];
    }
    const scripts = scriptUrls(page);
    if (!scripts.length) {
        return [skip("sem script no HTML", label)];
    }
    return await inSequence(scripts, async (script) => {
        const response = await request(`${script}.map`, {
            readBody: () => false,
        });
        if (response.status === HTTP.notFound) {
            return pass(".map responde 404", label);
        }
        if (response.status === HTTP.ok) {
            return fail(`200 em ${new URL(script).pathname}.map`, label);
        }
        return skip(
            `.map sem resposta conclusiva (${response.error ?? response.status})`,
            label
        );
    });
};

const cors = async (request, api) => {
    const url = `${api}/health`;
    const read = await request(url, { headers: { origin: UNKNOWN_ORIGIN } });
    const preflight = await request(url, {
        method: "OPTIONS",
        headers: {
            origin: UNKNOWN_ORIGIN,
            "access-control-request-method": "POST",
        },
    });
    const unreachable = read.error ?? preflight.error;
    if (unreachable) {
        return skip(`sem resposta (${unreachable})`);
    }
    const allowed = [
        ["GET", read],
        ["preflight", preflight],
    ].flatMap(([name, response]) => {
        const header = response.headers.get("access-control-allow-origin");
        return header === null
            ? []
            : [`Access-Control-Allow-Origin: ${header} no ${name}`];
    });
    if (allowed.length) {
        return fail(allowed.join(", "));
    }
    if (read.status === HTTP.ok) {
        return fail("GET 200 para origem desconhecida");
    }
    const code = apiErrorCode(read);
    if (read.status === HTTP.forbidden && code) {
        return pass(`GET 403 (${code}), preflight sem permissão`);
    }
    return skip(`GET ${read.status} sem error.code`);
};

const readFirestore = async (request, project, headers) => {
    const response = await request(
        `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/user?pageSize=1`,
        // A successful read holds real documents, so its body is never read.
        { headers, readBody: (status) => status !== HTTP.ok }
    );
    if (response.error) {
        return skip(`sem resposta (${response.error})`);
    }
    if (response.status === HTTP.ok) {
        return fail("200, leitura aberta a qualquer pessoa");
    }
    const error = parseJson(response.body)?.error;
    const reasons = [error?.details ?? []]
        .flat()
        .map((detail) => detail?.reason)
        .filter(Boolean);
    const reason = reasons.find((item) => REASON.test(item));
    if (reason?.startsWith("API_KEY_")) {
        return { ...skip(`${response.status} ${reason}`), keyRefused: true };
    }
    if (
        response.status === HTTP.forbidden &&
        error?.status === "PERMISSION_DENIED" &&
        error.message === RULES_MESSAGE &&
        !reasons.length
    ) {
        return pass("403, negado pelas regras");
    }
    return skip(reason ? `${response.status} ${reason}` : `${response.status}`);
};

const firestore = async (request, firebase) => {
    if (!firebase) {
        return skip("faltou --firebase-project ou --firebase-key");
    }
    const withKey = await readFirestore(request, firebase.project, {
        "x-goog-api-key": firebase.key,
    });
    if (!withKey.keyRefused) {
        return withKey;
    }
    // The restricted key is refused before the rules run, so only an anonymous read,
    // which anyone can make, says whether the database is open.
    const anonymous = await readFirestore(request, firebase.project, {});
    return {
        ...anonymous,
        value: `${anonymous.value} (lido sem chave; a chave é restrita)`,
    };
};

/** Null when the public URL is on the landing origin. */
const foreignUrl = (url, web, label) => {
    if (url.origin === web) {
        return null;
    }
    if (LOCAL_HOSTS.has(url.hostname)) {
        return fail(`aponta para ${url.origin}`, label, RED);
    }
    if (new URL(web).hostname.endsWith(".vercel.app")) {
        return skip(
            `aponta para outro domínio (${url.origin}); rode contra a produção`,
            label
        );
    }
    if (url.hostname.endsWith(".vercel.app")) {
        return fail(`aponta para a preview ${url.origin}`, label, RED);
    }
    return fail(`aponta para outro domínio (${url.origin})`, label, YELLOW);
};

const robotsGroups = (lines) => {
    const groups = [];
    let current = null;
    for (const [field, value] of lines) {
        if (field === "user-agent") {
            if (!current || current.rules.length) {
                current = { agents: [], rules: [] };
                groups.push(current);
            }
            current.agents.push(value);
        } else if (field === "allow" || field === "disallow") {
            current?.rules.push([field, value]);
        }
    }
    return groups;
};

const robots = async (request, web) => {
    const response = await request(`${web}/robots.txt`);
    const problem = pageProblem(response, undefined, YELLOW);
    if (problem) {
        return problem;
    }
    const lines = response.body.split(LINE_BREAK).map((line) => {
        const [field, ...rest] = line.replace(COMMENT, "").split(":");
        return [field.trim().toLowerCase(), rest.join(":").trim()];
    });
    const blocksEverything = robotsGroups(lines).some(
        (group) =>
            group.agents.includes("*") &&
            group.rules.some(
                ([field, value]) => field === "disallow" && value === "/"
            )
    );
    if (blocksEverything) {
        return fail("Disallow: / no grupo *", undefined, RED);
    }
    const sitemaps = lines
        .filter(([field]) => field === "sitemap")
        .map(([, value]) => toUrl(value));
    if (!sitemaps.length || sitemaps.includes(null)) {
        return fail("sem linha Sitemap com URL absoluta", undefined, YELLOW);
    }
    const foreign = sitemaps.map((url) => foreignUrl(url, web)).find(Boolean);
    return foreign ?? pass("libera a landing e aponta o sitemap");
};

const sitemapEntry = async (request, web, location) => {
    const url = toUrl(location);
    if (!url) {
        return fail(`URL inválida no sitemap: ${location}`, undefined, YELLOW);
    }
    const foreign = foreignUrl(url, web, url.pathname);
    if (foreign) {
        return foreign;
    }
    const response = await request(url.href);
    return pageProblem(response, url.pathname, YELLOW) ?? pass("200");
};

const sitemap = async (request, web) => {
    const response = await request(`${web}/sitemap.xml`);
    const problem = pageProblem(response, "sitemap.xml", YELLOW);
    if (problem) {
        return [problem];
    }
    if (SITEMAP_INDEX.test(response.body)) {
        return [skip("é um sitemapindex, que o comando não percorre")];
    }
    const locations = [...response.body.matchAll(LOC_TAG)].map(([, value]) =>
        value.replaceAll("&amp;", "&")
    );
    if (!locations.length) {
        return [fail("sitemap vazio", undefined, YELLOW)];
    }
    if (locations.length > SITEMAP_LIMIT) {
        return [skip(`mais de ${SITEMAP_LIMIT} URLs`)];
    }
    const batches = Array.from(
        { length: Math.ceil(locations.length / SITEMAP_BATCH) },
        (_, index) =>
            locations.slice(index * SITEMAP_BATCH, (index + 1) * SITEMAP_BATCH)
    );
    const outcomes = (
        await inSequence(batches, (batch) =>
            Promise.all(
                batch.map((location) => sitemapEntry(request, web, location))
            )
        )
    ).flat();
    return outcomes.every((outcome) => outcome.status === "pass")
        ? [pass(`${outcomes.length} URLs com 200`)]
        : outcomes.filter((outcome) => outcome.status !== "pass");
};

const metaContent = (html, key) => {
    for (const [tag] of html.matchAll(META_TAG)) {
        const attributes = Object.fromEntries(
            [...tag.matchAll(ATTRIBUTE)].map(([, name, value]) => [
                name.toLowerCase(),
                value,
            ])
        );
        if ((attributes.property ?? attributes.name) === key) {
            return attributes.content?.replaceAll("&amp;", "&");
        }
    }
};

const socialImage = async (request, web, page, label) => {
    const problem = pageProblem(page, label);
    if (problem) {
        return problem;
    }
    const content = metaContent(page.body, "og:image");
    if (!content) {
        return fail("sem og:image", label);
    }
    const url = ABSOLUTE_URL.test(content) ? toUrl(content) : null;
    if (!url) {
        return fail("og:image não é uma URL absoluta", label);
    }
    // A CDN on another https domain is fine; localhost and previews are not.
    const foreign = foreignUrl(url, web, label);
    if (foreign && foreign.severity !== YELLOW) {
        return { ...foreign, severity: RED };
    }
    if (url.protocol !== "https:" && url.origin !== web) {
        return fail("og:image em http", label);
    }
    const response = await request(url.href, {
        readBody: (status) => status !== HTTP.ok,
    });
    const imageProblem = pageProblem(response, label);
    if (imageProblem) {
        return { ...imageProblem, value: `imagem: ${imageProblem.value}` };
    }
    const type = response.headers.get("content-type") ?? "ausente";
    return type.startsWith("image/")
        ? pass(`200 ${type}`, label)
        : fail(`imagem com content-type ${type}`, label);
};

const landingNotFound = async (request, web) => {
    const response = await request(`${web}/pt-br/${NOT_FOUND_SLUG}`);
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked);
    }
    return response.status === HTTP.notFound
        ? pass("404")
        : fail(`respondeu ${response.status}`);
};

const apiNotFound = async (request, api) => {
    const response = await request(`${api}/${NOT_FOUND_SLUG}`);
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked);
    }
    const code = apiErrorCode(response);
    if (response.status === HTTP.notFound && code) {
        return pass(`404 (${code})`);
    }
    return fail(`respondeu ${response.status}${code ? "" : " sem error.code"}`);
};

const panelUnknownPath = async (request, app) => {
    const response = await request(
        `${app}/pt-br/${PANEL_PROBE_SEGMENT}/${NOT_FOUND_SLUG}`
    );
    const blocked = blockReason(response);
    if (blocked) {
        return skip(blocked);
    }
    if (response.status === HTTP.notFound) {
        return pass("404");
    }
    const target = redirectTarget(response);
    if (target?.origin === app && target.pathname === "/pt-br/sign-in") {
        return pass(
            `${response.status} para o login; a página 404 do painel exige sessão`
        );
    }
    return fail(
        target
            ? `${response.status} para ${target.origin}${target.pathname}`
            : `respondeu ${response.status}`
    );
};

const productName = (page, label) => {
    const problem = pageProblem(page, label);
    if (problem) {
        return problem;
    }
    return DEFAULT_NAME_IN_TEXT.test(page.body.replace(SCRIPT_AND_STYLE, ""))
        ? fail(`${DEFAULT_BRAND_NAME} na página`, label)
        : pass(`sem ${DEFAULT_BRAND_NAME}`, label);
};

const legalPage = (page, label) => {
    const problem = pageProblem(page, label);
    if (problem) {
        return problem;
    }
    return TEMPLATE_NOTICE.test(page.body.replace(SCRIPT_AND_STYLE, ""))
        ? fail("aviso de modelo publicado", label)
        : pass("200 sem o aviso", label);
};

/**
 * Only GET and one OPTIONS. Returns `{ redirect }` when an address answers for another
 * host, otherwise `{ rows, unreachable }`.
 */
export async function runChecks({ web, app, api, firebase }, client) {
    const deadHosts = new Map();
    const request = (url, options) => {
        const error = deadHosts.get(new URL(url).host);
        return error ? Promise.resolve({ error, url }) : client(url, options);
    };

    const contacts = [
        { flag: "--web", label: "landing", url: `${web}/pt-br` },
        { flag: "--app", label: "painel", url: `${app}/pt-br/sign-in` },
        { flag: "--api", label: "API", url: `${api}/health` },
    ];
    const answers = await inSequence(contacts, async (contact) => {
        const response = await request(contact.url);
        const { host } = new URL(contact.url);
        if (response.error) {
            deadHosts.set(host, response.error);
        }
        return { ...contact, host, response };
    });

    for (const { flag, host, response } of answers) {
        const target = response.error ? null : redirectTarget(response);
        if (
            target &&
            target.host !== host &&
            target.hostname !== "vercel.com"
        ) {
            return { redirect: { flag, to: target.origin } };
        }
    }

    const [home, signIn, health] = answers.map((answer) => answer.response);
    const perContact = (check) =>
        answers.map(({ response, label }) => check(response, label));
    const perLocale = (path, check) =>
        inSequence(LOCALES, async (locale) =>
            check(await request(path(locale)), locale)
        );
    const landingHome = (locale) => `${web}/${locale}`;
    const panelSignIn = (locale) => `${app}/${locale}/sign-in`;

    const rows = [
        row(
            "1.12 · 2.15 · 2.18",
            "Sem X-Powered-By",
            YELLOW,
            perContact(poweredBy)
        ),
        row("1.19", "CORS recusa origem desconhecida", RED, [
            await cors(request, api),
        ]),
        row("2.4", "Firestore fechado para leitura direta", RED, [
            await firestore(request, firebase),
        ]),
        row("2.15", "Source map fora do ar", YELLOW, [
            ...(await sourceMaps(request, home, "landing")),
            ...(await sourceMaps(request, signIn, "painel")),
        ]),
        row("2.18", "Cabeçalhos de segurança do painel", RED, [
            securityHeaders(signIn, { criticalMissing: RED }),
        ]),
        row("2.18", "Cabeçalhos de segurança da landing", YELLOW, [
            securityHeaders(home, { allowReportOnly: true }),
        ]),
        row("2.18", "Cabeçalhos de segurança da API", YELLOW, [
            securityHeaders(health),
        ]),
        row(
            "2.19",
            "HTTP vai para HTTPS",
            RED,
            await inSequence([...new Set([web, app, api])], (origin) =>
                httpsRedirect(request, origin)
            )
        ),
        row("2.19", "HSTS de um ano", RED, perContact(hsts)),
        row("3.3", "Página 404 da landing", YELLOW, [
            await landingNotFound(request, web),
        ]),
        row("3.3", "404 da API", YELLOW, [await apiNotFound(request, api)]),
        row("3.3", "Endereço desconhecido no painel", YELLOW, [
            await panelUnknownPath(request, app),
        ]),
        row(
            "3.6",
            "Imagem social",
            RED,
            await perLocale(landingHome, (page, locale) =>
                socialImage(request, web, page, locale)
            )
        ),
        row(
            "3.6",
            "Nome do produto na landing",
            RED,
            await perLocale(landingHome, productName)
        ),
        row("3.7", "URLs do sitemap", RED, await sitemap(request, web)),
        row("3.9", "robots.txt libera a landing", RED, [
            await robots(request, web),
        ]),
        row("3.9", "Painel com noindex", YELLOW, [noIndex(signIn)]),
        row("3.9", "API com noindex", YELLOW, [noIndex(health)]),
        row(
            "3.11",
            "Nome do produto no painel",
            YELLOW,
            await perLocale(panelSignIn, productName)
        ),
        row(
            "5.1",
            "Política de privacidade sem aviso de modelo",
            RED,
            await perLocale(
                (locale) => `${web}/${locale}/legal/privacy`,
                legalPage
            )
        ),
        row(
            "5.2",
            "Termos sem aviso de modelo",
            YELLOW,
            await perLocale(
                (locale) => `${web}/${locale}/legal/terms`,
                legalPage
            )
        ),
    ];

    const terms = rows.at(-1);
    if (terms.status === "fail") {
        terms.evidence += " (🔴 se o produto cobra)";
    }

    return {
        rows,
        unreachable: answers
            .filter((answer) => answer.response.error)
            .map((answer) => answer.flag),
    };
}
