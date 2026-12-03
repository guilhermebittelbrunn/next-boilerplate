import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
    buildConsentModeBootstrapScript,
    CONSENT_COOKIE_NAME,
    parseConsent,
} from "../consent";

type ConsentDefaults = Record<string, string | number>;

const WAIT_FOR_UPDATE_MS = 500;

function runWithCookie(cookie: string): ConsentDefaults {
    const dataLayer: unknown[][] = [];
    const context = {
        document: { cookie },
        dataLayer,
        window: {} as Record<string, unknown>,
    };
    context.window = context as unknown as Record<string, unknown>;
    runInNewContext(buildConsentModeBootstrapScript(), context);

    const [command, action, signals] = Array.from(
        dataLayer[0] as unknown as ArrayLike<unknown>
    );
    if (command !== "consent" || action !== "default") {
        throw new Error("the script did not push the consent defaults first");
    }
    return signals as ConsentDefaults;
}

const RAW_VALUES = [
    "v1:analytics=granted",
    "v1:analytics=denied",
    "v1:marketing=granted,analytics=denied",
    "v1:analytics=yes",
    "v1:marketing=granted",
    "v2:analytics=granted",
    "v1:",
    "v1",
    "",
    '{"analytics":true}',
    "%%%",
];

describe("buildConsentModeBootstrapScript", () => {
    it.each(RAW_VALUES)(
        "reads %j from the cookie with the same rules as parseConsent",
        (raw) => {
            const expected = parseConsent(raw);

            const signals = runWithCookie(
                `theme=dark; ${CONSENT_COOKIE_NAME}=${raw}; x-locale=en`
            );

            expect(signals.analytics_storage).toBe(
                expected.decided && expected.analytics ? "granted" : "denied"
            );
            expect("wait_for_update" in signals).toBe(!expected.decided);
        }
    );

    it("treats a visit without the cookie as undecided", () => {
        const signals = runWithCookie("x-locale=pt-br");

        expect(signals.analytics_storage).toBe("denied");
        expect(signals.wait_for_update).toBe(WAIT_FOR_UPDATE_MS);
    });

    it("keeps the three advertising signals denied after an acceptance", () => {
        const signals = runWithCookie(
            `${CONSENT_COOKIE_NAME}=v1:analytics=granted`
        );

        expect(signals).toEqual({
            ad_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
            analytics_storage: "granted",
        });
    });

    it("does not take a cookie whose name only ends with the consent cookie's", () => {
        const signals = runWithCookie(
            `other-${CONSENT_COOKIE_NAME}=v1:analytics=granted`
        );

        expect(signals.analytics_storage).toBe("denied");
    });
});
