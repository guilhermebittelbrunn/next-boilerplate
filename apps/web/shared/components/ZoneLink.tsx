import { isAppZonePath, isSingleLayout } from "@repo/next-config/app-layout";
import Link from "next/link";
import type { ComponentProps } from "react";
import { isAccountEntryHref } from "@/shared/lib/signupOrigin";
import { AccountEntryLink } from "./AccountEntryLink";

type ZoneLinkProperties = ComponentProps<"a"> & { href: string };

const QUERY_OR_HASH = /[?#]/;

/**
 * In the `single` layout a panel path is served by another Next app behind a rewrite.
 * `next/link` would prefetch it and try a client-side transition this app cannot render,
 * so those links are plain anchors that load a new document.
 */
export function ZoneLink({ href, ...anchorProps }: ZoneLinkProperties) {
    const [pathname = href] = href.split(QUERY_OR_HASH, 1);
    const native = isSingleLayout() && isAppZonePath(pathname);
    if (isAccountEntryHref(href)) {
        return (
            <AccountEntryLink href={href} native={native} {...anchorProps} />
        );
    }
    if (native) {
        return <a href={href} {...anchorProps} />;
    }
    return <Link href={href} {...anchorProps} />;
}
