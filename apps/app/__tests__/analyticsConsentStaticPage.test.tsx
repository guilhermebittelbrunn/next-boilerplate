import type { ConsentConfig } from "@repo/analytics/consent";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@next/third-parties/google", () => ({
    GoogleAnalytics: ({ gaId }: { gaId: string }) => (
        <div data-ga-id={gaId} data-testid="google-analytics" />
    ),
}));

vi.mock("@vercel/analytics/react", () => ({
    Analytics: () => <div data-testid="vercel-analytics" />,
}));

const { AnalyticsProvider } = await import("@repo/analytics/provider");

const CONSENT_COOKIE = "bp:cookie-consent";
const BANNER_TITLE = "Cookies neste site";

const config: ConsentConfig = {
    consentable: true,
    gaMeasurementId: "G-TEST00000",
    cookieDomain: null,
    secure: false,
};

const tree = () => (
    <AnalyticsProvider consent={config} locale="pt-br">
        <p>landing</p>
    </AnalyticsProvider>
);

function setConsentCookie(value: string | null) {
    // biome-ignore lint/suspicious/noDocumentCookie: jsdom exposes no cookie store
    document.cookie = value
        ? `${CONSENT_COOKIE}=${value}; path=/`
        : `${CONSENT_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
}

afterEach(() => {
    cleanup();
    setConsentCookie(null);
});

describe("AnalyticsProvider on a static page (no snapshot from the server)", () => {
    it("serves neither the banner nor a measurement script in the HTML", () => {
        setConsentCookie("v1:analytics=granted");

        const html = renderToString(tree());

        expect(html).toContain("landing");
        expect(html).not.toContain(BANNER_TITLE);
        expect(html).not.toContain("google-analytics");
        expect(html).not.toContain("vercel-analytics");
        expect(html).toContain("document.cookie");
    });

    it("loads the tags in the browser once the cookie says the visitor accepted", () => {
        setConsentCookie("v1:analytics=granted");

        render(tree());

        expect(screen.getByTestId("google-analytics")).toBeTruthy();
        expect(screen.getByTestId("vercel-analytics")).toBeTruthy();
        expect(screen.queryByText(BANNER_TITLE)).toBeNull();
    });

    it("shows nothing after a refusal read from the cookie", () => {
        setConsentCookie("v1:analytics=denied");

        render(tree());

        expect(screen.queryByTestId("google-analytics")).toBeNull();
        expect(screen.queryByTestId("vercel-analytics")).toBeNull();
        expect(screen.queryByText(BANNER_TITLE)).toBeNull();
    });

    it("asks the visitor who has not decided yet", () => {
        render(tree());

        expect(screen.getByText(BANNER_TITLE)).toBeTruthy();
        expect(screen.queryByTestId("google-analytics")).toBeNull();
    });
});
