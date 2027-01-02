"use client";

import Link from "next/link";
import { type ComponentProps, useSyncExternalStore } from "react";
import {
    currentSignupOriginQuery,
    withSignupOrigin,
} from "@/shared/lib/signupOrigin";

type AccountEntryLinkProperties = ComponentProps<"a"> & {
    href: string;
    /** A plain anchor, for a destination this app cannot render. */
    native: boolean;
};

const neverChanges = () => () => null;
// Empty on the server, so the pre-rendered HTML is the same for every visitor.
const serverQuery = () => "";

export function AccountEntryLink({
    href,
    native,
    ...anchorProps
}: AccountEntryLinkProperties) {
    const query = useSyncExternalStore(
        neverChanges,
        currentSignupOriginQuery,
        serverQuery
    );
    const target = withSignupOrigin(href, query);
    return native ? (
        <a href={target} {...anchorProps} />
    ) : (
        <Link href={target} {...anchorProps} />
    );
}
