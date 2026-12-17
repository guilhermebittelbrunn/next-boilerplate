import { buttonVariants } from "@repo/design-system/components/ui/button";
import { getTranslations } from "@repo/internationalization/server";
import type { Locale } from "@repo/internationalization/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { env } from "@/env";
import { ZoneLink } from "@/shared/components/ZoneLink";
import { pageContainer } from "@/shared/lib/layout";
import { isPrelaunchMode, WAITLIST_ANCHOR_ID } from "@/shared/lib/prelaunch";
import { resolveSignUpHref } from "@/shared/lib/pricingCta";

export const CTA = async ({ locale }: { readonly locale: Locale }) => {
    const dictionary = await getTranslations(locale);
    const ctaCopy = dictionary.apps.web.pages.cta;
    const prelaunch = isPrelaunchMode();
    const prelaunchCopy = dictionary.apps.web.pages.waitlist.cta;

    return (
        <section aria-labelledby="cta-title" className="pb-20 lg:pb-28">
            <div className={pageContainer}>
                <div className="flex flex-col gap-8 rounded-2xl bg-card p-8 shadow-card sm:p-12 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
                    <div className="flex flex-col gap-3">
                        <h2
                            className="max-w-[24ch] font-semibold text-3xl tracking-tight md:text-4xl"
                            id="cta-title"
                        >
                            {prelaunch ? prelaunchCopy.title : ctaCopy.title}
                        </h2>
                        <p className="max-w-[52ch] text-muted-foreground leading-relaxed">
                            {prelaunch
                                ? prelaunchCopy.description
                                : ctaCopy.description}
                        </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                        <ZoneLink
                            className={buttonVariants({ size: "lg" })}
                            href={
                                prelaunch
                                    ? `#${WAITLIST_ANCHOR_ID}`
                                    : resolveSignUpHref({
                                          appUrl: env.NEXT_PUBLIC_APP_URL,
                                          locale,
                                      })
                            }
                        >
                            {prelaunch
                                ? prelaunchCopy.button
                                : ctaCopy.secondaryCta}
                            <ArrowRight aria-hidden="true" />
                        </ZoneLink>
                        <Link
                            className={buttonVariants({
                                size: "lg",
                                variant: "ghost",
                            })}
                            href={`/${locale}/contact`}
                        >
                            {ctaCopy.primaryCta}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
};
