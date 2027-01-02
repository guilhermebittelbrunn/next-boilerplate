/**
 * The repo's own env rules, loaded outside Next. Every repo module is imported
 * dynamically because the loader has to be registered first.
 */
import { register } from "node:module";

register("./loader.mjs", import.meta.url);

export const withEnv = (values, read) => {
    const saved = process.env;
    process.env = { ...values };
    try {
        return read();
    } finally {
        process.env = saved;
    }
};

// Importing runs code that reads the environment: a partial service account in
// the terminal would make `apps/api/env.ts` throw.
const terminal = process.env;
process.env = {};

const load = (file) => import(new URL(`../../${file}`, import.meta.url).href);
let modules;
try {
    modules = await Promise.all(
        [
            "apps/api/env.ts",
            "apps/app/env.ts",
            "apps/web/env.ts",
            "packages/analytics/keys.ts",
            "packages/auth/keys.ts",
            "packages/auth/emulator.ts",
            "packages/security/keys.ts",
            "packages/next-config/app-layout.ts",
            "packages/next-config/brand.ts",
            "packages/internationalization/utils.ts",
            "packages/shared/utils/helpers/errorCollector.ts",
            "apps/api/(shared)/lib/second-factor-key-format.ts",
            "apps/api/(shared)/lib/billing-currency.ts",
            "apps/api/(shared)/lib/entity-plan.ts",
            "apps/api/(shared)/lib/signup-access-mode.ts",
        ].map(load)
    );
} finally {
    process.env = terminal;
}

const [api, app, web, analytics] = modules;
export const [
    ,
    ,
    ,
    ,
    auth,
    emulator,
    security,
    appLayout,
    brand,
    i18n,
    collector,
    factor,
    currency,
    plan,
    signup,
] = modules;

const analyticsSchemas = analytics.keys().declared;

// A list per app, not a merged object: a redeclared name can be weaker than the
// inherited one, and the value has to pass both.
export const schemas = {
    api: api.env.declared,
    app: [...app.env.declared, ...analyticsSchemas],
    web: [...web.env.declared, ...analyticsSchemas],
};

export const isEmulated = (values) =>
    withEnv(values, () => emulator.isEmulated());
