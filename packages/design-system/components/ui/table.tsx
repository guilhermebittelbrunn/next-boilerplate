"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import {
  NativeSelect,
  NativeSelectOption,
} from "@repo/design-system/components/ui/native-select";
import { Skeleton } from "@repo/design-system/components/ui/skeleton";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  InboxIcon,
  RotateCwIcon,
  SearchIcon,
  SearchXIcon,
  XIcon,
} from "lucide-react";
import {
  type Key,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

export type TableAlign = "left" | "center" | "right";

export interface TableColumn<T> {
  title?: ReactNode;
  dataIndex: string;
  key?: string;
  // biome-ignore lint/suspicious/noExplicitAny: each column picks its own cell type
  render?: (value: any, record: T, index: number) => ReactNode;
  align?: TableAlign;
  width?: number | string;
  className?: string;
}

export type TablePagination =
  | false
  | {
      pageSize?: number;
      showSizeChanger?: boolean;
      hideOnSinglePage?: boolean;
      pageSizeOptions?: number[];
    };

export interface TableSelection<T extends object> {
  selectedKeys: readonly string[];
  /** Also called with `[]` when the search or the page changes and rows leave the screen. */
  onChange: (keys: string[]) => void;
  /** Names the row's checkbox for a screen reader. */
  getRowName: (row: T) => string;
}

export interface TableProps<T extends object = Record<string, unknown>> {
  columns: TableColumn<T>[];
  dataSource?: readonly T[] | T[];
  rowKey?: string | ((row: T) => Key);
  loading?: boolean;
  locale?: { emptyText?: ReactNode };
  pagination?: TablePagination;
  className?: string;
  /** `flush` drops the card surface, for a table that already sits inside a card. */
  variant?: "card" | "flush";
  /** When set, shows a search field and filters rows by these keys (string values, case-insensitive). */
  searchFields?: string[];
  searchPlaceholder?: string;
  /**
   * Search resolved by the caller, usually on the server. The table shows `dataSource`
   * as it is; wins over `searchFields`.
   */
  search?: {
    value: string;
    onChange: (value: string) => void;
    maxLength?: number;
  };
  /** Takes the place of the rows when they could not be loaded; the toolbar stays. */
  errorContent?: ReactNode;
  /** Optional refresh action (e.g. refetch query). */
  onRefresh?: () => void;
  refreshLoading?: boolean;
  refreshLabel?: string;
  /** Server-driven paging: renders a button under the table while more pages exist. */
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadMoreLoading?: boolean;
  loadMoreLabel?: string;
  /** Adds a checkbox per row and one in the header for the visible rows. */
  selection?: TableSelection<T>;
}

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50];
const SKELETON_ROWS = 5;
const SEARCH_ANNOUNCE_DELAY_MS = 500;
const PAGE_ANNOUNCE_CLEAR_MS = 5000;

const alignClass: Record<TableAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function TableRefreshButton({
  onClick,
  loading,
  label,
  className,
}: {
  onClick: () => void;
  loading?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <Button
      className={className}
      disabled={loading}
      onClick={onClick}
      type="button"
      variant="outline"
    >
      <RotateCwIcon
        aria-hidden="true"
        className={cn(
          loading && "animate-spin motion-reduce:[animation-duration:3s]"
        )}
      />
      {label}
    </Button>
  );
}

function resolveRowKey<T extends object>(
  row: T,
  index: number,
  rowKey: TableProps<T>["rowKey"]
): Key {
  if (typeof rowKey === "function") {
    return rowKey(row);
  }
  const record = row as Record<string, unknown>;
  const value = record[rowKey ?? "key"] ?? record.id;
  return value === undefined || value === null ? index : String(value);
}

export function Table<T extends Record<string, unknown>>({
  columns,
  className,
  searchFields,
  searchPlaceholder,
  search: searchControl,
  errorContent,
  onRefresh,
  refreshLoading,
  refreshLabel,
  onLoadMore,
  hasMore,
  loadMoreLoading,
  loadMoreLabel,
  dataSource,
  locale,
  loading,
  pagination,
  rowKey,
  variant = "card",
  selection,
}: TableProps<T>) {
  const { dictionary } = getDictionary();
  const tableCopy = dictionary.components.table;
  const searchId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [localSearch, setLocalSearch] = useState("");
  const isControlledSearch = searchControl !== undefined;
  const search = searchControl?.value ?? localSearch;
  const [settledSearch, setSettledSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageAnnouncement, setPageAnnouncement] = useState("");
  const pageConfig = pagination === false ? null : (pagination ?? {});
  const configuredPageSize = pageConfig?.pageSize ?? DEFAULT_PAGE_SIZE;
  const [pageSize, setPageSize] = useState(configuredPageSize);
  const [appliedPageSize, setAppliedPageSize] = useState(configuredPageSize);
  if (configuredPageSize !== appliedPageSize) {
    setAppliedPageSize(configuredPageSize);
    setPageSize(configuredPageSize);
    setPage(1);
  }

  const filteredRows = useMemo(() => {
    const rows = [...(dataSource ?? [])];
    const query = search.trim().toLowerCase();
    if (isControlledSearch || !(searchFields?.length && query)) {
      return rows;
    }
    return rows.filter((row) =>
      searchFields.some((field) =>
        String((row as Record<string, unknown>)[field] ?? "")
          .toLowerCase()
          .includes(query)
      )
    );
  }, [dataSource, isControlledSearch, search, searchFields]);

  const hasSearchField = isControlledSearch || Boolean(searchFields?.length);
  useEffect(() => {
    if (!hasSearchField) {
      return;
    }
    const timer = setTimeout(
      () => setSettledSearch(search),
      SEARCH_ANNOUNCE_DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [hasSearchField, search]);

  // The visible page status already carries the text; a filled live region would make a
  // screen reader in browse mode read it twice.
  useEffect(() => {
    if (!pageAnnouncement) {
      return;
    }
    const timer = setTimeout(
      () => setPageAnnouncement(""),
      PAGE_ANNOUNCE_CLEAR_MS
    );
    return () => clearTimeout(timer);
  }, [pageAnnouncement]);

  const clearSelection = () => selection?.onChange([]);

  const updateSearch = (value: string) => {
    clearSelection();
    if (searchControl) {
      searchControl.onChange(value);
    } else {
      setLocalSearch(value);
    }
    setSettledSearch("");
    setPage(1);
    setPageAnnouncement("");
  };

  const clearSearch = () => {
    updateSearch("");
    searchInputRef.current?.focus();
  };

  const pageCount = pageConfig
    ? Math.max(1, Math.ceil(filteredRows.length / pageSize))
    : 1;
  const currentPage = Math.min(page, pageCount);
  const formatPageStatus = (targetPage: number, total: number) =>
    tableCopy.pageStatus
      .replace("{page}", String(targetPage))
      .replace("{total}", String(total));

  const goToPage = (targetPage: number, total = pageCount) => {
    clearSelection();
    setPage(targetPage);
    setPageAnnouncement(formatPageStatus(targetPage, total));
  };

  const changePageSize = (nextSize: number) => {
    setPageSize(nextSize);
    goToPage(1, Math.max(1, Math.ceil(filteredRows.length / nextSize)));
  };

  const visibleRows = pageConfig
    ? filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : filteredRows;

  const selectedKeys = new Set(selection?.selectedKeys);
  const visibleKeys = selection
    ? visibleRows.map((row, index) => String(resolveRowKey(row, index, rowKey)))
    : [];
  const selectedVisible = visibleKeys.filter((key) =>
    selectedKeys.has(key)
  ).length;
  let headerChecked: boolean | "indeterminate" = false;
  if (selectedVisible > 0) {
    headerChecked =
      selectedVisible === visibleKeys.length || "indeterminate";
  }
  const columnCount = columns.length + (selection ? 1 : 0);

  const toggleKeys = (keys: string[], checked: boolean) => {
    const next = new Set(selectedKeys);
    for (const key of keys) {
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
    }
    selection?.onChange([...next]);
  };

  const showToolbar = Boolean(hasSearchField || onRefresh);
  const searchTerm = search.trim();
  const isSearching = hasSearchField && searchTerm !== "";
  // The search only sees the rows already fetched, so an empty result while pages are
  // still pending does not mean the record is absent — saying "nothing here" would be
  // false.
  const searchMissesPendingPages = isSearching && Boolean(hasMore);
  // A caller-resolved search has already narrowed `dataSource`, so no rows means no match.
  const searchFoundNothing =
    isSearching &&
    filteredRows.length === 0 &&
    (isControlledSearch || (dataSource?.length ?? 0) > 0);
  const noResultsText = tableCopy.searchNoResults.replace("{term}", searchTerm);

  let searchEmptyText: string | null = null;
  if (searchMissesPendingPages) {
    searchEmptyText = tableCopy.searchPendingPages;
  } else if (searchFoundNothing) {
    searchEmptyText = noResultsText;
  }

  const showSkeleton = Boolean(loading) && filteredRows.length === 0;

  const resultAnnouncement = () => {
    // Rows on screen during a caller-resolved search still belong to the previous term.
    const resultsPending =
      showSkeleton || (isControlledSearch && Boolean(loading));
    const failed = Boolean(errorContent);
    if (!isSearching || settledSearch !== search || resultsPending || failed) {
      return "";
    }
    if (filteredRows.length === 0) {
      return searchMissesPendingPages
        ? tableCopy.searchPendingPages
        : noResultsText;
    }
    if (isControlledSearch && hasMore) {
      return tableCopy.searchResultsMore.replace(
        "{count}",
        String(filteredRows.length)
      );
    }
    if (filteredRows.length === 1) {
      return tableCopy.searchResultsOne;
    }
    return tableCopy.searchResults.replace(
      "{count}",
      String(filteredRows.length)
    );
  };

  const pageSizeOptions =
    pageConfig?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;
  const singlePageLimit = pageConfig?.showSizeChanger
    ? Math.min(configuredPageSize, ...pageSizeOptions)
    : pageSize;
  const showPager =
    !errorContent &&
    pageConfig !== null &&
    filteredRows.length > 0 &&
    !(pageConfig.hideOnSinglePage && filteredRows.length <= singlePageLimit);

  return (
    <div
      className={cn("flex w-full flex-col gap-3", className)}
      data-slot="table-root"
    >
      {showToolbar ? (
        <div
          className={cn(
            "flex flex-col gap-2 sm:flex-row sm:items-center",
            hasSearchField ? "sm:justify-between" : "sm:justify-end"
          )}
        >
          {hasSearchField ? (
            <div className="relative w-full sm:max-w-sm">
              <label className="sr-only" htmlFor={searchId}>
                {tableCopy.searchLabel}
              </label>
              <SearchIcon
                aria-hidden="true"
                className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground"
              />
              <input
                autoComplete="off"
                className="h-9 w-full rounded-md border border-input bg-card pr-9 pl-9 text-base shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
                data-slot="table-search"
                id={searchId}
                maxLength={searchControl?.maxLength}
                onChange={(event) => updateSearch(event.target.value)}
                placeholder={searchPlaceholder ?? tableCopy.searchPlaceholder}
                ref={searchInputRef}
                spellCheck={false}
                type="search"
                value={search}
              />
              {search ? (
                <Button
                  aria-label={tableCopy.clearSearch}
                  className="absolute top-1.5 right-1.5 text-muted-foreground"
                  onClick={clearSearch}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : null}
          {onRefresh ? (
            <TableRefreshButton
              label={refreshLabel ?? tableCopy.refresh}
              loading={refreshLoading}
              onClick={onRefresh}
            />
          ) : null}
        </div>
      ) : null}

      {errorContent ?? (
      <div
        className={cn(
          "relative overflow-hidden rounded-xl",
          variant === "card"
            ? "bg-card shadow-card"
            : "shadow-[inset_0_0_0_1px_var(--border)]"
        )}
        data-slot="table-container"
      >
        <div className="overflow-x-auto overscroll-x-contain">
          <table
            aria-busy={loading || undefined}
            className="w-full caption-bottom border-collapse text-sm tabular-nums"
            data-slot="table"
          >
            <thead className="bg-muted/60">
              <tr className="border-border border-b">
                {selection ? (
                  <th className="h-10 w-10 pr-0 pl-4 text-left" scope="col">
                    <Checkbox
                      aria-label={tableCopy.selectAll}
                      checked={headerChecked}
                      className="hit-area align-middle"
                      data-slot="table-select-all"
                      disabled={showSkeleton || visibleKeys.length === 0}
                      onCheckedChange={() =>
                        toggleKeys(visibleKeys, headerChecked !== true)
                      }
                    />
                  </th>
                ) : null}
                {columns.map((column) => (
                  <th
                    className={cn(
                      "h-10 whitespace-nowrap px-4 font-medium text-muted-foreground text-xs",
                      alignClass[column.align ?? "left"],
                      column.className
                    )}
                    key={column.key ?? column.dataIndex}
                    scope="col"
                    style={column.width ? { width: column.width } : undefined}
                  >
                    {column.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              className={cn(
                "divide-y divide-border transition-opacity duration-(--duration-fast)",
                loading && !showSkeleton && "opacity-60"
              )}
            >
              {showSkeleton
                ? Array.from({ length: SKELETON_ROWS }, (_, rowIndex) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
                    <tr key={rowIndex}>
                      {selection ? (
                        <td className="h-12 pr-0 pl-4">
                          <Skeleton className="size-4" />
                        </td>
                      ) : null}
                      {columns.map((column) => (
                        <td className="h-12 px-4" key={column.key ?? column.dataIndex}>
                          <Skeleton className="h-4 w-full max-w-40" />
                        </td>
                      ))}
                    </tr>
                  ))
                : null}
              {!showSkeleton && visibleRows.length === 0 ? (
                <tr>
                  <td className="px-4 py-12" colSpan={columnCount}>
                    <div className="flex flex-col items-center gap-3 text-center">
                      <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        {searchEmptyText ? (
                          <SearchXIcon aria-hidden="true" className="size-5" />
                        ) : (
                          <InboxIcon aria-hidden="true" className="size-5" />
                        )}
                      </span>
                      <p className="max-w-sm text-muted-foreground text-sm wrap-anywhere">
                        {searchEmptyText ?? locale?.emptyText}
                      </p>
                      {searchEmptyText ? (
                        <Button
                          onClick={clearSearch}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          {tableCopy.clearSearch}
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : null}
              {showSkeleton
                ? null
                : visibleRows.map((row, rowIndex) => {
                    const key = resolveRowKey(row, rowIndex, rowKey);
                    const selected = selectedKeys.has(String(key));
                    return (
                      <tr
                        className="transition-colors hover:bg-accent/50 data-[state=selected]:bg-accent/60"
                        data-slot="table-row"
                        data-state={selected ? "selected" : undefined}
                        key={key}
                      >
                        {selection ? (
                          <td className="h-12 w-10 py-2 pr-0 pl-4 align-middle">
                            <Checkbox
                              aria-label={tableCopy.selectRow.replace(
                                "{name}",
                                // A replacer function keeps `$` in a name literal.
                                () => selection.getRowName(row)
                              )}
                              checked={selected}
                              className="hit-area align-middle"
                              onCheckedChange={(checked) =>
                                toggleKeys([String(key)], checked === true)
                              }
                            />
                          </td>
                        ) : null}
                        {columns.map((column) => {
                          const value = (row as Record<string, unknown>)[
                            column.dataIndex
                          ];
                          return (
                            <td
                              className={cn(
                                "h-12 px-4 py-2 align-middle",
                                alignClass[column.align ?? "left"],
                                column.className
                              )}
                              key={column.key ?? column.dataIndex}
                            >
                              {column.render
                                ? column.render(value, row, rowIndex)
                                : (value as ReactNode)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
        {loading ? (
          <span className="sr-only" role="status">
            {tableCopy.loading}
          </span>
        ) : null}
      </div>
      )}
      {hasSearchField ? (
        <p aria-atomic="true" className="sr-only" role="status">
          {resultAnnouncement()}
        </p>
      ) : null}

      {showPager ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-muted-foreground text-sm">
          {pageConfig?.showSizeChanger ? (
            <label className="flex items-center gap-2">
              <span>{tableCopy.rowsPerPage}</span>
              <NativeSelect
                onChange={(event) =>
                  changePageSize(Number(event.target.value))
                }
                size="sm"
                value={pageSize}
              >
                {pageSizeOptions.map((option) => (
                  <NativeSelectOption key={option} value={option}>
                    {option}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <span className="tabular-nums" data-slot="table-page-status">
              {formatPageStatus(currentPage, pageCount)}
            </span>
            <span aria-atomic="true" aria-live="polite" className="sr-only">
              {pageAnnouncement}
            </span>
            <Button
              aria-label={tableCopy.previousPage}
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              size="icon-sm"
              type="button"
              variant="outline"
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
            <Button
              aria-label={tableCopy.nextPage}
              disabled={currentPage >= pageCount}
              onClick={() => goToPage(currentPage + 1)}
              size="icon-sm"
              type="button"
              variant="outline"
            >
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {!errorContent && onLoadMore && hasMore ? (
        <div className="flex justify-center">
          <Button
            disabled={loadMoreLoading}
            loading={loadMoreLoading}
            onClick={onLoadMore}
            type="button"
            variant="outline"
          >
            {loadMoreLabel ?? tableCopy.loadMore}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
