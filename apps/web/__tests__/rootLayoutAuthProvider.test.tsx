import { themeColor } from "@repo/design-system/lib/themeColor";
import { locales } from "@repo/internationalization/utils";
import type { ReactElement, ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const { authProviderMounts } = vi.hoisted(() => ({
    authProviderMounts: { count: 0 },
}));

vi.mock("@repo/design-system/providers/auth", () => ({
    AuthProviderWithAlerts: ({ children }: { children: ReactNode }) => {
        authProviderMounts.count += 1;
        return children;
    },
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ accessToken: null }),
}));

vi.mock("@/shared/lib/blog/source", () => ({
    articleMetadata: {},
    articleBodies: {},
}));

vi.mock("@repo/analytics/server", () => ({
    resolveConsentConfig: () => ({}),
}));

vi.mock("@repo/analytics/provider", () => ({
    AnalyticsProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@repo/internationalization/client", () => ({
    LocaleProvider: ({ children }: { children: ReactNode }) => children,
    getDictionary: () => ({ locale: "pt-br" }),
    useDictionary: () => ({ locale: "pt-br" }),
}));

vi.mock("@repo/design-system/lib/fonts", () => ({ fonts: "" }));

vi.mock("../app/shared/providers/QueryProvider", () => ({
    QueryProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("../app/[locale]/components/header", () => ({
    Header: () => null,
}));

vi.mock("../app/[locale]/components/footer", () => ({
    Footer: () => null,
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { removeHeader: vi.fn(), setAuthorizationHeader: vi.fn() },
}));

const {
    default: RootLayout,
    generateStaticParams,
    viewport,
} = await import("@/app/[locale]/layout");
const { default: SignInLayout } = await import("@/app/[locale]/sign-in/layout");
const { default: SignUpLayout } = await import("@/app/[locale]/sign-up/layout");

type ElementWithChildren = ReactElement<{ children?: ReactNode }>;

describe("landing root layout", () => {
    it("mounts no AuthProvider, so the landing ships without the Firebase session", async () => {
        const html = (await RootLayout({
            children: <p>landing page</p>,
            params: Promise.resolve({ locale: "en" }),
        })) as ReactElement<{ lang: string; children: ElementWithChildren }>;
        const body = html.props.children;

        authProviderMounts.count = 0;
        const markup = renderToString(body.props.children);

        expect(markup).toContain("landing page");
        expect(html.props.lang).toBe("en");
        expect(authProviderMounts.count).toBe(0);
    });

    it.each([
        ["sign-in", SignInLayout],
        ["sign-up", SignUpLayout],
    ])("mounts the AuthProvider in the %s segment", (_segment, Layout) => {
        authProviderMounts.count = 0;
        const markup = renderToString(
            <Layout>
                <p>form</p>
            </Layout>
        );

        expect(markup).toContain("form");
        expect(authProviderMounts.count).toBe(1);
    });

    it("prerenders every supported locale", () => {
        expect(generateStaticParams()).toEqual(
            locales.map((locale) => ({ locale }))
        );
    });

    it("prerenders only the published locales", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,es");

        expect(generateStaticParams()).toEqual([
            { locale: "pt-br" },
            { locale: "es" },
        ]);
        vi.unstubAllEnvs();
    });

    it("publishes the design system theme-color for light and dark", () => {
        expect(viewport).toEqual({ themeColor });
    });
});
