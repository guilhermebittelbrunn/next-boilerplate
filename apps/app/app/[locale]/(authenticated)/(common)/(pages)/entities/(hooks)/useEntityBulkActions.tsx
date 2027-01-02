import useAlert, {
    type AlertOptions,
} from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { EntityDTO, EntitySummaryDTO, PageDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    type InfiniteData,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

type BulkStatusInput = { ids: string[]; enabled: boolean };

type BulkCopy = { one: string; other: string; partial: string };

export const useEntityBulkActions = () => {
    const { successAlert, warningAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const messages = dictionary.apps.app.pages.common.entities.messages;
    const formatNumber = new Intl.NumberFormat(locale);

    const reportError = (error: unknown) =>
        errorAlert(handleClientError(new FormattedError(error, locale)));

    const report = (
        copy: BulkCopy,
        total: number,
        applied: number,
        options?: AlertOptions
    ) => {
        if (applied < total) {
            warningAlert(
                copy.partial
                    .replace("{applied}", formatNumber.format(applied))
                    .replace("{total}", formatNumber.format(total))
                    .replace("{missing}", formatNumber.format(total - applied)),
                options
            );
            return;
        }
        successAlert(
            applied === 1
                ? copy.one
                : copy.other.replace("{count}", formatNumber.format(applied)),
            options
        );
    };

    const invalidateEntities = () =>
        queryClient.invalidateQueries({ queryKey: queryKeys.entities.all });

    const restoreEntitiesMutation = useMutation({
        mutationFn: (ids: string[]) => apiClient.entity.restoreBulk(ids),
        onSuccess: async ({ applied }, ids) => {
            await invalidateEntities();
            report(messages.bulk.restored, ids.length, applied);
        },
        onError: reportError,
    });

    const deleteEntitiesMutation = useMutation({
        mutationFn: (ids: string[]) => apiClient.entity.deleteBulk(ids),
        onSuccess: async ({ applied, changedIds }, ids) => {
            await invalidateEntities();
            // Undo takes only what this request removed: the others were already
            // deleted, by someone who may want them to stay that way.
            const undo =
                changedIds.length > 0
                    ? {
                          action: {
                              label: messages.undo,
                              onClick: () =>
                                  restoreEntitiesMutation.mutate(changedIds),
                          },
                      }
                    : undefined;
            report(messages.bulk.deleted, ids.length, applied, undo);
        },
        onError: reportError,
    });

    const writeStatusToCache = async (
        writtenIds: string[],
        enabled: boolean,
        changedCount: number
    ) => {
        // A refetch that started before the write would put the old state back.
        await queryClient.cancelQueries({
            queryKey: queryKeys.entities.list(),
        });
        await queryClient.cancelQueries({
            queryKey: queryKeys.entities.summary(),
        });
        const written = new Set(writtenIds);

        queryClient.setQueryData<InfiniteData<PageDTO<EntityDTO>>>(
            queryKeys.entities.list(),
            (old) =>
                old && {
                    ...old,
                    pages: old.pages.map((page) => ({
                        ...page,
                        items: page.items.map((row) =>
                            written.has(row.id) ? { ...row, enabled } : row
                        ),
                    })),
                }
        );
        // A cached copy still carries the version from before this write.
        for (const id of writtenIds) {
            queryClient.removeQueries({
                queryKey: queryKeys.entities.detail(id),
                type: "inactive",
            });
        }
        queryClient.setQueryData<EntitySummaryDTO>(
            queryKeys.entities.summary(),
            (old) =>
                old && {
                    ...old,
                    enabled: old.enabled + (enabled ? 1 : -1) * changedCount,
                }
        );
    };

    const updateEntitiesStatusMutation = useMutation({
        mutationFn: ({ ids, enabled }: BulkStatusInput) =>
            apiClient.entity.updateStatusBulk(ids, enabled),
        onSuccess: async ({ applied, changedIds }, { ids, enabled }) => {
            const partial = applied < ids.length;
            // A record that was already in this state on the server may still show the old
            // one here, so a full batch writes every id and not only the changed ones.
            await writeStatusToCache(
                partial ? changedIds : ids,
                enabled,
                changedIds.length
            );
            // Some marked record is gone, so the list on screen is stale.
            if (partial) {
                await invalidateEntities();
            }
            report(
                enabled ? messages.bulk.enabled : messages.bulk.disabled,
                ids.length,
                applied
            );
        },
        onError: reportError,
    });

    return {
        deleteEntitiesMutation,
        restoreEntitiesMutation,
        updateEntitiesStatusMutation,
    };
};
