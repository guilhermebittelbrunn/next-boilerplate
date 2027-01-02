"use client";

import "./styles.css";
import {
    Button,
    buttonVariants,
} from "@repo/design-system/components/ui/button";
import {
    Card,
    CardDescription,
    CardFooter,
    CardHeader,
} from "@repo/design-system/components/ui/card";
import { fonts } from "@repo/design-system/lib/fonts";
import { cn } from "@repo/design-system/lib/utils";
import { ThemeProvider } from "@repo/design-system/providers/theme";
import { useStandaloneDictionary } from "@repo/internationalization/client";
import { getBrand } from "@repo/next-config/brand";
import type NextError from "next/error";
import { useEffect } from "react";
import { commonHomePath } from "@/shared/lib/localePath";
import { reportClientError } from "@/shared/lib/reportClientError";

type GlobalErrorProperties = {
    readonly error: NextError & { digest?: string };
    readonly reset: () => void;
};

const GlobalError = ({ error, reset }: GlobalErrorProperties) => {
    useEffect(() => reportClientError(error), [error]);

    // This screen replaces the root layout, so it brings its own stylesheet and theme, and no
    // LocaleProvider is mounted: the locale comes from the last one rendered or from the cookie
    // the proxy writes on each page request. If the layout itself failed, no text was sent yet.
    const { dictionary, locale } = useStandaloneDictionary("app");
    const globalErrorCopy = dictionary?.apps.app.pages.common.globalError;

    return (
        <html className={fonts} lang={locale} suppressHydrationWarning>
            <body>
                <ThemeProvider>
                    <main className="flex min-h-dvh w-full items-center justify-center bg-muted/30 p-6 md:p-10">
                        {globalErrorCopy ? (
                            <Card className="w-full max-w-md">
                                <CardHeader className="items-center gap-2 pt-10 text-center">
                                    <h1 className="text-balance font-semibold text-xl tracking-tight">
                                        {globalErrorCopy.title}
                                    </h1>
                                    <CardDescription className="text-pretty">
                                        {globalErrorCopy.description}
                                    </CardDescription>
                                </CardHeader>
                                <CardFooter className="flex flex-col gap-3 pb-8 sm:flex-row sm:justify-center">
                                    <Button
                                        className="w-full sm:w-auto"
                                        onClick={() => reset()}
                                        size="lg"
                                    >
                                        {globalErrorCopy.retry}
                                    </Button>
                                    {/* A plain anchor on purpose: the root layout is gone, so a full load rebuilds it. */}
                                    <a
                                        className={buttonVariants({
                                            className: "w-full sm:w-auto",
                                            size: "lg",
                                            variant: "outline",
                                        })}
                                        href={commonHomePath(locale)}
                                    >
                                        {globalErrorCopy.goHome}
                                    </a>
                                </CardFooter>
                            </Card>
                        ) : (
                            <div className="flex flex-col items-center gap-4 text-center">
                                <h1 className="font-semibold text-4xl tabular-nums">
                                    500
                                </h1>
                                <a
                                    className={cn(
                                        buttonVariants({
                                            size: "lg",
                                            variant: "outline",
                                        }),
                                        "wrap-anywhere h-auto min-h-11 max-w-full whitespace-normal py-2"
                                    )}
                                    href={commonHomePath(locale)}
                                    translate="no"
                                >
                                    {getBrand().name}
                                </a>
                            </div>
                        )}
                    </main>
                </ThemeProvider>
            </body>
        </html>
    );
};

export default GlobalError;
