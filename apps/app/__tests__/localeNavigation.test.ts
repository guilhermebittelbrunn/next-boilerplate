import { pickClientDictionary } from "@repo/internationalization/clientDictionary";
import type { Locale } from "@repo/internationalization/utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const assign = vi.fn();
const answers = new Map<string, (response: Response) => void>();

const fetchMock = vi.fn(
    (url: string) =>
        new Promise<Response>((resolve) => {
            answers.set(url, resolve);
        })
);

function succeed(locale: Locale) {
    answers.get(`/api/dictionary/app/${locale}`)?.(
        Response.json(pickClientDictionary("app", locale))
    );
}

function fail(locale: Locale) {
    answers.get(`/api/dictionary/app/${locale}`)?.(
        new Response(null, { status: 500 })
    );
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function twoChoices() {
    const { navigateInLocale } = await import("@/shared/lib/localeNavigation");
    const toSpanish = vi.fn();
    const toEnglish = vi.fn();
    navigateInLocale("es", "/es/account", toSpanish);
    navigateInLocale("en", "/en/account", toEnglish);
    return { toSpanish, toEnglish };
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    answers.clear();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("location", { ...window.location, assign });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("two language choices in a row", () => {
    it("ignores the first one when its texts arrive last", async () => {
        const { toSpanish, toEnglish } = await twoChoices();

        succeed("en");
        await settle();
        succeed("es");
        await settle();

        expect(toEnglish).toHaveBeenCalledOnce();
        expect(toSpanish).not.toHaveBeenCalled();
        expect(assign).not.toHaveBeenCalled();
    });

    it("does not reload into the first one when its request fails last", async () => {
        const { toSpanish, toEnglish } = await twoChoices();

        succeed("en");
        await settle();
        fail("es");
        await settle();

        expect(toEnglish).toHaveBeenCalledOnce();
        expect(toSpanish).not.toHaveBeenCalled();
        expect(assign).not.toHaveBeenCalled();
    });

    it("reloads into the last one when only its request fails", async () => {
        const { toSpanish, toEnglish } = await twoChoices();

        succeed("es");
        await settle();
        fail("en");
        await settle();

        expect(assign).toHaveBeenCalledExactlyOnceWith("/en/account");
        expect(toSpanish).not.toHaveBeenCalled();
        expect(toEnglish).not.toHaveBeenCalled();
    });
});
