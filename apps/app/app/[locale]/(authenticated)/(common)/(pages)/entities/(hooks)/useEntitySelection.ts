import { getDictionary } from "@repo/internationalization/client";
import { ENTITY_BULK_MAX_IDS, type EntityDTO } from "@repo/sdk/src/types";
import { useState } from "react";
import type { EntityBulkAction } from "../(components)/EntitySelectionBar";
import { useEntityBulkActions } from "./useEntityBulkActions";

/**
 * The marked rows of the entity list and what can be done with them. The mutations live
 * here, on the page, because a refetch can unmount the bar before their callbacks run.
 */
export const useEntitySelection = (
    entities: EntityDTO[],
    togglePending: boolean
) => {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.pages.common.entities.list.bulk;
    const {
        deleteEntitiesMutation,
        restoreEntitiesMutation,
        updateEntitiesStatusMutation,
    } = useEntityBulkActions();
    // `undefined` until a row is marked, which keeps the announcement region silent.
    const [markedIds, setMarkedIds] = useState<string[]>();

    // A marked row that left the loaded list stops counting right away.
    const marked = new Set(markedIds);
    const selectedIds = entities
        .filter((row) => marked.has(row.id))
        .map((row) => row.id);

    const changeMarked = (keys: string[]) =>
        setMarkedIds((current) =>
            current === undefined && keys.length === 0 ? current : keys
        );
    // Only what was sent leaves the selection: more rows may have been marked meanwhile.
    const unmark = (ids: string[]) => {
        const sent = new Set(ids);
        setMarkedIds((current) => current?.filter((id) => !sent.has(id)));
    };

    const describeSelection = () => {
        if (markedIds === undefined) {
            return "";
        }
        const count = selectedIds.length;
        const formatNumber = new Intl.NumberFormat(locale);
        if (count === 0) {
            return copy.cleared;
        }
        if (count === 1) {
            return copy.selectedOne;
        }
        const selected = copy.selected.replace(
            "{count}",
            formatNumber.format(count)
        );
        if (count <= ENTITY_BULK_MAX_IDS) {
            return selected;
        }
        const limit = formatNumber.format(ENTITY_BULK_MAX_IDS);
        return `${selected}. ${copy.overLimit.replace("{limit}", limit)}`;
    };

    const statusInFlight = updateEntitiesStatusMutation.isPending
        ? updateEntitiesStatusMutation.variables
        : undefined;
    const deletionInFlight = deleteEntitiesMutation.isPending
        ? deleteEntitiesMutation.variables
        : undefined;
    let pendingAction: EntityBulkAction | null = null;
    if (statusInFlight) {
        pendingAction = statusInFlight.enabled ? "enable" : "disable";
    } else if (deletionInFlight) {
        pendingAction = "delete";
    }

    const setSelectedEnabled = (enabled: boolean) => {
        const ids = selectedIds;
        updateEntitiesStatusMutation.mutate(
            { ids, enabled },
            { onSuccess: () => unmark(ids) }
        );
    };
    const deleteSelected = async () => {
        const ids = selectedIds;
        await deleteEntitiesMutation.mutateAsync(ids);
        unmark(ids);
    };

    return {
        status: describeSelection(),
        pendingIds: statusInFlight?.ids ?? deletionInFlight,
        table: {
            selectedKeys: selectedIds,
            onChange: changeMarked,
            getRowName: (row: EntityDTO) => row.name,
        },
        bar: {
            count: selectedIds.length,
            busy:
                pendingAction !== null ||
                togglePending ||
                restoreEntitiesMutation.isPending,
            pendingAction,
            onEnable: () => setSelectedEnabled(true),
            onDisable: () => setSelectedEnabled(false),
            onDelete: deleteSelected,
            onClear: () => setMarkedIds([]),
        },
    };
};
