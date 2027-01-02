import { buttonVariants } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import type { IGetDictionaryResponse } from "@repo/internationalization/utils";
import { LockKeyhole } from "lucide-react";
import { withRedirectQuery } from "@/shared/lib/authRedirectLink";
import { AuthActionLink } from "../../components/AuthActionLink";
import { AuthCard } from "../../components/AuthCard";

type SignUpClosedProps = {
    readonly copy: IGetDictionaryResponse["dictionary"]["apps"]["app"]["pages"]["signUp"]["access"];
    readonly locale: string;
    readonly redirect: string | null;
    readonly waitlistHref: string | null;
};

export default function SignUpClosed({
    copy,
    locale,
    redirect,
    waitlistHref,
}: SignUpClosedProps) {
    return (
        <AuthCard
            description={copy.closedDescription}
            icon={LockKeyhole}
            title={copy.closedTitle}
        >
            <div className="flex flex-col gap-2">
                <AuthActionLink
                    href={withRedirectQuery(`/${locale}/sign-in`, redirect)}
                >
                    {copy.closedSignIn}
                </AuthActionLink>
                {waitlistHref ? (
                    // The form lives on the landing, another zone or domain: a full load.
                    <a
                        className={cn(
                            buttonVariants({ variant: "outline", size: "lg" }),
                            "w-full"
                        )}
                        href={waitlistHref}
                    >
                        {copy.joinWaitlist}
                    </a>
                ) : null}
            </div>
        </AuthCard>
    );
}
