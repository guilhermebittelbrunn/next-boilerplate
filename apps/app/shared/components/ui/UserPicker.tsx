"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
    Command,
    CommandInput,
    CommandItem,
    CommandList,
} from "@repo/design-system/components/ui/command";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import {
    LIST_SEARCH_MAX_LENGTH,
    type UserType,
    type UserWithAuthDTO,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useListUsers } from "@/shared/hooks/useListUsers";
import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";
import { LIST_SEARCH_DEBOUNCE_MS } from "@/shared/lib/pagination";
import { completeEmailOf, matchesUserSearch } from "@/shared/lib/userSearch";

const CLEAR_VALUE = "__clear__";
const LOAD_MORE_VALUE = "__load_more__";
/** 44 px: the smallest comfortable touch target. */
const ITEM_CLASS = "min-h-11";

type UserPickerProps = {
    /** Accessible name of the trigger and of the search field. */
    label: string;
    /** What the trigger shows; the placeholder when `null`. */
    selectedLabel: string | null;
    placeholder: string;
    onSelect: (user: UserWithAuthDTO) => void;
    isSelected?: (user: UserWithAuthDTO) => boolean;
    type?: UserType;
    excludedIds?: string[];
    clearOption?: { label: string; onSelect: () => void };
    triggerClassName?: string;
} & Pick<ComponentProps<"button">, "id" | "aria-describedby" | "aria-invalid">;

function emptyTextOf({
    term,
    hasMore,
    hasExcluded,
}: {
    term: string;
    hasMore: boolean;
    hasExcluded: boolean;
}): string {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.shared.userPicker;
    const tableCopy = dictionary.components.table;

    if (term) {
        return hasMore
            ? tableCopy.searchPendingPages
            : tableCopy.searchNoResults.replace("{term}", () => term);
    }
    if (hasMore) {
        return copy.emptyPage;
    }
    return hasExcluded ? copy.allExcluded : copy.empty;
}

function UserPickerStatus({
    waiting,
    emptyText,
    loadError,
    onRetry,
    retrying,
}: {
    waiting: boolean;
    emptyText: string | null;
    loadError: string | null;
    onRetry: () => void;
    retrying: boolean;
}) {
    const { dictionary } = getDictionary();

    if (waiting) {
        return (
            <output className="flex flex-col gap-2 p-3">
                <span className="sr-only">
                    {dictionary.components.table.loading}
                </span>
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-2/3" />
            </output>
        );
    }
    if (loadError) {
        // Outside `Command`, which takes Enter for its highlighted item.
        return (
            <div
                className="flex flex-col items-center gap-2 border-t p-3 text-center"
                role="alert"
            >
                <p className="text-destructive text-sm">{loadError}</p>
                <Button
                    loading={retrying}
                    onClick={onRetry}
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    {dictionary.components.button.retry}
                </Button>
            </div>
        );
    }
    return emptyText ? (
        <output className="wrap-anywhere block px-3 py-4 text-center text-muted-foreground text-sm">
            {emptyText}
        </output>
    ) : null;
}

/** The options for what was typed, and what to say when there are none to show. */
function useUserOptions({
    searchInput,
    enabled,
    type,
    excludedIds,
}: {
    searchInput: string;
    enabled: boolean;
    type?: UserType;
    excludedIds?: string[];
}) {
    const { locale } = getDictionary();
    const typed = searchInput.trim();
    const debounced = useDebouncedValue(typed, LIST_SEARCH_DEBOUNCE_MS);
    const email = typed ? completeEmailOf(debounced) : undefined;
    const {
        data,
        isPending,
        isPlaceholderData,
        error,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
    } = useListUsers({ enabled, type, email });

    const isSearchPending =
        completeEmailOf(typed) !== email ||
        (Boolean(email) && (isPending || isPlaceholderData));
    const users = data.filter(
        (user) =>
            !excludedIds?.includes(user.id) && matchesUserSearch(user, typed)
    );
    const loadError =
        error && !isSearchPending
            ? handleClientError(new FormattedError(error, locale))
            : null;
    const isWaiting =
        users.length === 0 && !loadError && (isPending || isSearchPending);
    const canLoadMore = hasNextPage && !isSearchPending && !loadError;

    return {
        typed,
        email,
        users,
        loadedCount: data.length,
        isWaiting,
        loadError,
        canLoadMore,
        retry: () => (isFetchNextPageError ? fetchNextPage() : refetch()),
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    };
}

export function UserPicker({
    label,
    selectedLabel,
    placeholder,
    onSelect,
    isSelected,
    type,
    excludedIds,
    clearOption,
    triggerClassName,
    ...triggerProps
}: UserPickerProps) {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.shared.userPicker;
    const tableCopy = dictionary.components.table;
    const [open, setOpen] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const {
        typed,
        email,
        users,
        loadedCount,
        isWaiting,
        loadError,
        canLoadMore,
        retry,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useUserOptions({ searchInput, enabled: open, type, excludedIds });

    const changeOpen = (next: boolean) => {
        setOpen(next);
        if (!next) {
            setSearchInput("");
        }
    };

    const choose = (apply: () => void) => {
        apply();
        changeOpen(false);
    };

    return (
        <Popover onOpenChange={changeOpen} open={open}>
            <PopoverTrigger asChild>
                <Button
                    {...triggerProps}
                    aria-expanded={open}
                    aria-label={label}
                    className={cn(
                        "hit-area min-w-0 justify-between gap-2 px-3 font-normal",
                        triggerClassName
                    )}
                    role="combobox"
                    type="button"
                    variant="outline"
                >
                    <span
                        className={cn(
                            "truncate",
                            !selectedLabel && "text-muted-foreground"
                        )}
                    >
                        {selectedLabel ?? placeholder}
                    </span>
                    <ChevronDownIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 opacity-60"
                    />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                aria-label={label}
                className="w-[min(92vw,24rem)] overflow-hidden p-0"
            >
                <Command label={label} shouldFilter={false}>
                    <CommandInput
                        className="text-base md:text-sm"
                        maxLength={LIST_SEARCH_MAX_LENGTH}
                        onValueChange={setSearchInput}
                        placeholder={copy.searchPlaceholder}
                        value={searchInput}
                    />
                    {hasNextPage && !email ? (
                        <p className="border-b px-3 py-2 text-muted-foreground text-xs">
                            {copy.hint}
                        </p>
                    ) : null}
                    <CommandList className="max-h-[min(300px,40dvh)] overscroll-contain p-1">
                        {clearOption && !typed ? (
                            <CommandItem
                                className={ITEM_CLASS}
                                onSelect={() => choose(clearOption.onSelect)}
                                value={CLEAR_VALUE}
                            >
                                {clearOption.label}
                            </CommandItem>
                        ) : null}
                        {users.map((user) => (
                            <CommandItem
                                aria-checked={isSelected?.(user) || undefined}
                                className={ITEM_CLASS}
                                key={user.id}
                                onSelect={() => choose(() => onSelect(user))}
                                value={user.id}
                            >
                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="truncate">
                                        {impersonationTargetOf(user).label}
                                    </span>
                                    {user.displayName?.trim() ? (
                                        <span className="truncate text-muted-foreground text-xs">
                                            {user.email}
                                        </span>
                                    ) : null}
                                </span>
                                {isSelected?.(user) ? (
                                    <CheckIcon aria-hidden="true" />
                                ) : null}
                            </CommandItem>
                        ))}
                        {canLoadMore ? (
                            <CommandItem
                                className={cn(ITEM_CLASS, "justify-center")}
                                disabled={isFetchingNextPage}
                                onSelect={() => fetchNextPage()}
                                value={LOAD_MORE_VALUE}
                            >
                                {isFetchingNextPage
                                    ? tableCopy.loading
                                    : tableCopy.loadMore}
                            </CommandItem>
                        ) : null}
                    </CommandList>
                </Command>
                <UserPickerStatus
                    emptyText={
                        users.length === 0 && !isWaiting && !loadError
                            ? emptyTextOf({
                                  term: typed,
                                  hasMore: hasNextPage,
                                  hasExcluded: loadedCount > 0,
                              })
                            : null
                    }
                    loadError={loadError}
                    onRetry={retry}
                    retrying={isFetching}
                    waiting={isWaiting}
                />
            </PopoverContent>
        </Popover>
    );
}
