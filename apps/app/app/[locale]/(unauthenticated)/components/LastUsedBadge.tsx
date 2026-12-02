import { Badge } from "@repo/design-system/components/ui/badge";
import { getDictionary } from "@repo/internationalization/client";

export function LastUsedBadge() {
    const { dictionary } = getDictionary();

    return (
        <>
            {" "}
            <span className="-top-2.5 absolute right-3 rounded-full bg-card">
                <Badge>{dictionary.packages.auth.lastUsedSignInMethod}</Badge>
            </span>
        </>
    );
}
