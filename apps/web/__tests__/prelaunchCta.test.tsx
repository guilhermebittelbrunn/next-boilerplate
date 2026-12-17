import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: {
        NEXT_PUBLIC_APP_URL: "http://localhost:3000" as string | undefined,
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: undefined as string | undefined,
    },
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("next/link", () => ({
    default: ({ href, children }: { href: string; children: unknown }) => (
        <a href={href}>{children as never}</a>
    ),
}));

vi.mock("@/app/[locale]/(home)/components/product-preview", () => ({
    ProductPreview: () => null,
}));

vi.mock("@/app/[locale]/components/waitlist/waitlist-form", () => ({
    WaitlistForm: ({ source }: { source: string }) => (
        <form data-waitlist-source={source} />
    ),
}));

const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { Hero } = await import("@/app/[locale]/(home)/components/hero");
const { CTA } = await import("@/app/[locale]/(home)/components/cta");
const { isPrelaunchMode, waitlistHref } = await import(
    "@/shared/lib/prelaunch"
);

const SIGN_UP_LINK = /href="[^"]*\/sign-up"/;

const renderAsync = async (node: Promise<React.ReactElement>) =>
    renderToStaticMarkup(await node).replaceAll("&#x27;", "'");

beforeEach(() => {
    envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = undefined;
});

describe("isPrelaunchMode", () => {
    it.each([
        [undefined, false],
        ["", false],
        ["false", false],
        ["true", true],
        [" True ", true],
    ])("reads %j as %s", (value, expected) => {
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = value;
        expect(isPrelaunchMode()).toBe(expected);
    });

    it("points the waitlist link at the form on the home page", () => {
        expect(waitlistHref("es")).toBe("/es#waitlist");
    });
});

describe("home calls to action", () => {
    it("keeps the sign-up links when the waitlist is off", async () => {
        const hero = await renderAsync(Hero({ locale: "pt-br" }));
        const cta = await renderAsync(CTA({ locale: "pt-br" }));

        expect(hero).toMatch(SIGN_UP_LINK);
        expect(hero).not.toContain("data-waitlist-source");
        expect(cta).toMatch(SIGN_UP_LINK);
        expect(cta).toContain(
            globalTranslations["pt-br"].apps.web.pages.cta.title
        );
    });

    it.each(["pt-br", "en", "es"] as const)(
        "swaps sign-up for the waitlist in %s when it is on",
        async (locale) => {
            envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "true";
            const copy = globalTranslations[locale].apps.web.pages.waitlist.cta;

            const hero = await renderAsync(Hero({ locale }));
            const cta = await renderAsync(CTA({ locale }));

            expect(hero).toContain('data-waitlist-source="home"');
            expect(hero).not.toMatch(SIGN_UP_LINK);
            expect(cta).not.toMatch(SIGN_UP_LINK);
            expect(cta).toContain('href="#waitlist"');
            expect(cta).toContain(copy.title);
            expect(cta).toContain(copy.button);
        }
    );
});
