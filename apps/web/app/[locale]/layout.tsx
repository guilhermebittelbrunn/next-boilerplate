import "./styles.css";
import { AnalyticsProvider } from "@repo/analytics/provider";
import { resolveConsentConfig } from "@repo/analytics/server";
import { fonts } from "@repo/design-system/lib/fonts";
import { themeColor } from "@repo/design-system/lib/themeColor";
import { cn } from "@repo/design-system/lib/utils";
import { DesignSystemBaseProvider } from "@repo/design-system/providers/base";
import { LocaleProvider } from "@repo/internationalization/client";
import { getClientDictionary } from "@repo/internationalization/server";
import { getPublishedLocales } from "@repo/internationalization/utils";
import type { Viewport } from "next";
import type { ReactNode } from "react";
import { listBlogLocales } from "@/shared/lib/blog/catalog";
import { MAIN_CONTENT_ID } from "@/shared/lib/layout";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { QueryProvider } from "../../../app/shared/providers/QueryProvider";
import { Footer } from "./components/footer";
import { Header } from "./components/header";

type RootLayoutProperties = {
    readonly children: ReactNode;
    readonly params: Promise<{ locale: string }>;
};

export const viewport: Viewport = { themeColor };

export const generateStaticParams = () =>
    getPublishedLocales().map((locale) => ({ locale }));

const RootLayout = async ({ children, params }: RootLayoutProperties) => {
    const locale = ensureSupportedLocale((await params).locale);
    const blogLocales = listBlogLocales();

    return (
        <html
            className={cn(fonts, "scroll-smooth")}
            data-scroll-behavior="smooth"
            lang={locale}
            suppressHydrationWarning
        >
            <body>
                <LocaleProvider
                    app="web"
                    clientDictionary={getClientDictionary("web", locale)}
                >
                    <QueryProvider>
                        <DesignSystemBaseProvider>
                            <AnalyticsProvider
                                consent={resolveConsentConfig()}
                                locale={locale}
                                privacyPolicyHref={`/${locale}/legal/privacy`}
                            >
                                <Header blogLocales={blogLocales} />
                                <main
                                    className="outline-none"
                                    id={MAIN_CONTENT_ID}
                                    tabIndex={-1}
                                >
                                    {children}
                                </main>
                                <Footer
                                    blogLocales={blogLocales}
                                    locale={locale}
                                />
                            </AnalyticsProvider>
                        </DesignSystemBaseProvider>
                    </QueryProvider>
                </LocaleProvider>
            </body>
        </html>
    );
};

export default RootLayout;
