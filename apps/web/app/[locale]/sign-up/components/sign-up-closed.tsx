import { buttonVariants } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import type { IGetDictionaryResponse } from "@repo/internationalization/utils";
import Link from "next/link";

type SignUpClosedProps = {
    readonly copy: IGetDictionaryResponse["dictionary"]["apps"]["web"]["pages"]["signUp"]["access"];
    readonly locale: string;
    readonly waitlistHref: string | null;
};

export const SignUpClosed = ({
    copy,
    locale,
    waitlistHref,
}: SignUpClosedProps) => (
    <div className="flex min-h-[calc(100vh-20rem)] items-center justify-center px-4 py-20 md:px-2">
        <div className="w-full max-w-md space-y-7 rounded-xl bg-card p-6 shadow-card sm:p-8">
            <div className="space-y-2">
                <h1 className="text-balance break-words font-semibold text-2xl tracking-tight">
                    {copy.closedTitle}
                </h1>
                <p className="text-pretty text-muted-foreground text-sm">
                    {copy.closedDescription}
                </p>
            </div>
            <div className="flex flex-col gap-2">
                <Link
                    className={cn(buttonVariants({ size: "lg" }), "w-full")}
                    href={`/${locale}/sign-in`}
                >
                    {copy.closedSignIn}
                </Link>
                {waitlistHref ? (
                    <Link
                        className={cn(
                            buttonVariants({ variant: "outline", size: "lg" }),
                            "w-full"
                        )}
                        href={waitlistHref}
                    >
                        {copy.joinWaitlist}
                    </Link>
                ) : null}
            </div>
        </div>
    </div>
);
