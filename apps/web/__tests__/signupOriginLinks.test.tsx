// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, queryMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    queryMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/shared/utils/helpers/signupOrigin", () => ({
    readSignupOrigin: vi.fn(),
    signupOriginQuery: () => queryMock(),
}));

const { ZoneLink } = await import("@/shared/components/ZoneLink");
const { isAccountEntryHref, withSignupOrigin } = await import(
    "@/shared/lib/signupOrigin"
);

const APP = "https://app.example.com";
const hrefOf = (href: string) => {
    cleanup();
    render(<ZoneLink href={href}>go</ZoneLink>);
    return screen.getByRole("link").getAttribute("href");
};

beforeEach(() => {
    envMock.NEXT_PUBLIC_APP_URL = APP;
    queryMock.mockReturnValue("utm_source=ads");
});
afterEach(cleanup);

describe("account links of the landing", () => {
    it("carry the origin and keep what the link already had", () => {
        expect(hrefOf("/pt-br/sign-up")).toBe("/pt-br/sign-up?utm_source=ads");
        expect(hrefOf(`${APP}/pt-br/sign-up?redirect=%2Fplans`)).toBe(
            `${APP}/pt-br/sign-up?redirect=%2Fplans&utm_source=ads`
        );
        expect(hrefOf(APP)).toBe(`${APP}?utm_source=ads`);
    });

    it.each([
        "/pt-br/pricing",
        `${APP}/pt-br`,
        "https://other.example.org/sign-up",
    ])("leave %s as it is", (href) => {
        expect(hrefOf(href)).toBe(href);
    });

    it("leave the link as it is without an origin", () => {
        queryMock.mockReturnValue("");
        expect(hrefOf("/pt-br/sign-in")).toBe("/pt-br/sign-in");
    });

    it("render on the server without the query", () => {
        expect(
            renderToString(<ZoneLink href="/pt-br/sign-up">go</ZoneLink>)
        ).not.toContain("utm_source");
    });
});

describe("account link matching", () => {
    it("recognizes the panel address when it is configured with a trailing slash", () => {
        envMock.NEXT_PUBLIC_APP_URL = `${APP}/`;

        expect(isAccountEntryHref(`${APP}/`)).toBe(true);
        expect(isAccountEntryHref(APP)).toBe(true);
        expect(isAccountEntryHref(`${APP}/pt-br/sign-up`)).toBe(true);
    });

    it("keeps what follows a second question mark and the fragment", () => {
        expect(withSignupOrigin("/sign-up?a=1?b#top", "utm_source=ads")).toBe(
            "/sign-up?a=1%3Fb&utm_source=ads#top"
        );
    });
});
