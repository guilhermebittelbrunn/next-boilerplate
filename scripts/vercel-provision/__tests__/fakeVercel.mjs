export const HTTP = {
    ok: 200,
    created: 201,
    badRequest: 400,
    forbidden: 403,
    notFound: 404,
    conflict: 409,
    tooMany: 429,
    serverError: 500,
};

const DEFAULTS = {
    "GET project": () => [HTTP.notFound, { error: { code: "not_found" } }],
    "POST project": ({ body }) => [HTTP.ok, { id: `prj_${body.name}` }],
    "PATCH project": () => [HTTP.ok, {}],
    "PATCH branch": () => [HTTP.ok, {}],
    "POST env": () => [HTTP.created, { created: [], failed: [] }],
    "GET domains": () => [HTTP.ok, { domains: [] }],
};

const routeOf = (method, pathname) => {
    if (pathname.endsWith("/env")) {
        return `${method} env`;
    }
    if (pathname.endsWith("/branch")) {
        return `${method} branch`;
    }
    if (pathname.endsWith("/domains")) {
        return `${method} domains`;
    }
    return `${method} project`;
};

/** A fetch that records every call and answers per route; no network. */
export const fakeVercel = (handlers = {}) => {
    const calls = [];
    const fetch = (href, init) => {
        const url = new URL(href);
        const call = {
            route: routeOf(init.method, url.pathname),
            url,
            headers: init.headers,
            redirect: init.redirect,
            body: init.body && JSON.parse(init.body),
        };
        calls.push(call);
        const handler = handlers[call.route] ?? DEFAULTS[call.route];
        const [status, data, headers] = handler(call, calls);
        return Promise.resolve(
            new Response(JSON.stringify(data), { status, headers })
        );
    };
    return { fetch, calls, routes: () => calls.map((call) => call.route) };
};
