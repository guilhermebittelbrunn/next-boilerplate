import type { NavItem } from "@/shared/components/ui/Sidebar";
import { isNavUrlActive } from "@/shared/lib/navActive";

export const TOP_NAV_INLINE_LEAF_LIMIT = 4;

export type TopNavLeaf = Extract<NavItem, { url: string }>;
export type TopNavBranch = Extract<NavItem, { items: unknown }>;

export type TopNavSplit = {
    leaves: TopNavLeaf[];
    overflow: TopNavLeaf[];
    branches: TopNavBranch[];
};

/** Leaves past the limit move to the "more" menu in their original order; groups always stay inline. */
export function splitTopNavItems(
    items: NavItem[],
    limit = TOP_NAV_INLINE_LEAF_LIMIT
): TopNavSplit {
    const leaves = items.filter(
        (item): item is TopNavLeaf => !("items" in item)
    );
    const branches = items.filter(
        (item): item is TopNavBranch => "items" in item
    );
    return {
        leaves: leaves.slice(0, limit),
        overflow: leaves.slice(limit),
        branches,
    };
}

/**
 * A group is active on any of its sub-item pages, including the bare path without the
 * query (`/account` reached from the profile menu), since the trigger is its only visible cue.
 */
export function isTopNavBranchActive(
    branch: TopNavBranch,
    pathname: string,
    searchParams: Pick<URLSearchParams, "get">
): boolean {
    return branch.items.some(
        (subItem) =>
            isNavUrlActive(subItem.url, pathname, searchParams) ||
            pathname === subItem.url.split("?")[0]
    );
}
