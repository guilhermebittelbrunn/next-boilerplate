import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type {
    AttachmentChanges,
    AttachmentDTO,
    CreateEntityRequest,
    EntityDTO,
    EntitySummaryDTO,
    PageDTO,
    UpdateEntityRequest,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    type InfiniteData,
    type QueryKey,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import {
    type EntityFormValues,
    entityGenreUnset,
} from "../(validations)/entityFormSchema";

type UpdateEntityMutationInput = EntityFormValues & {
    id: string;
    /** What the person saw when editing began, not the newest copy in the cache. */
    initialAttachments: AttachmentDTO[];
    initialPhoto: string;
    /** Left out to write over whatever the record holds now. */
    expectedUpdatedAt?: string;
};

/**
 * `undefined` for a photo the person did not change: sending it back would restore a file
 * that someone else has replaced, and deleted, in the meantime.
 */
const changedPhoto = (
    initial: string,
    current: string
): string | null | undefined =>
    current.trim() === initial.trim() ? undefined : current.trim() || null;

type ToggleEntityStatusInput = { id: string; enabled: boolean };

const idsMissingFrom = (
    list: AttachmentDTO[],
    other: AttachmentDTO[]
): string[] => {
    const known = new Set(other.map((item) => item.id));
    return list.filter((item) => !known.has(item.id)).map((item) => item.id);
};

/** `undefined` when the files did not change, so the body carries nothing about them. */
const attachmentChanges = (
    initial: AttachmentDTO[],
    current: AttachmentDTO[]
): AttachmentChanges | undefined => {
    const add = idsMissingFrom(current, initial);
    const remove = idsMissingFrom(initial, current);
    if (add.length === 0 && remove.length === 0) {
        return;
    }
    return {
        ...(add.length > 0 ? { add } : {}),
        ...(remove.length > 0 ? { remove } : {}),
    };
};

type EntityListPages = InfiniteData<PageDTO<EntityDTO>>;

type ToggleEntityStatusContext = {
    previousLists: [QueryKey, EntityListPages | undefined][];
    previousDetail?: EntityDTO;
    previousSummary?: EntitySummaryDTO;
};

export const useEntityCrud = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const messages = dictionary.apps.app.pages.common.entities.messages;

    const formatClientError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    const createEntityMutation = useMutation({
        mutationFn: (values: EntityFormValues) => {
            const body: CreateEntityRequest = {
                name: values.name,
                description: values.description,
                type: values.type,
                photo: values.photo.trim() === "" ? null : values.photo.trim(),
                genre: values.genre === entityGenreUnset ? null : values.genre,
                birthdate:
                    values.birthdate.trim() === ""
                        ? null
                        : values.birthdate.trim(),
                enabled: values.enabled,
                attachments: attachmentChanges([], values.attachments),
            };
            return apiClient.entity.create(body);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.list(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.summary(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.usage(),
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.payments.credits(),
            });
            successAlert(messages.created);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    const updateEntityMutation = useMutation({
        mutationFn: (input: UpdateEntityMutationInput) => {
            const body: UpdateEntityRequest = {
                name: input.name,
                description: input.description,
                type: input.type,
                photo: changedPhoto(input.initialPhoto, input.photo),
                genre: input.genre === entityGenreUnset ? null : input.genre,
                birthdate:
                    input.birthdate.trim() === ""
                        ? null
                        : input.birthdate.trim(),
                enabled: input.enabled,
                attachments: attachmentChanges(
                    input.initialAttachments,
                    input.attachments
                ),
                expectedUpdatedAt: input.expectedUpdatedAt,
            };
            return apiClient.entity.update(input.id, body);
        },
        onSuccess: async (_data, variables) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.list(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.detail(variables.id),
            });
            // The type may have changed, and with it the chart.
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.summary(),
            });
            successAlert(messages.updated);
        },
        onError: (error) => {
            // The screen that asked for the write offers the ways out of a conflict.
            if (apiErrorCodeOf(error) !== "RECORD_CHANGED") {
                errorAlert(formatClientError(error));
            }
        },
    });

    // A mutation and not the query's `refetch`: a failed refetch puts the query in error,
    // which swaps the filled form for the load error screen.
    const reloadEntityMutation = useMutation({
        mutationFn: (id: string) => apiClient.entity.findById(id),
        onSuccess: (record, id) =>
            queryClient.setQueryData(queryKeys.entities.detail(id), record),
        onError: (error) => errorAlert(formatClientError(error)),
    });

    // Optimistic toggle: flip the UI immediately, roll back on error.
    // No invalidateQueries (per repo rule for `enabled` toggles).
    const toggleEntityStatusMutation = useMutation({
        mutationFn: (input: ToggleEntityStatusInput) =>
            apiClient.entity.update(input.id, { enabled: input.enabled }),
        onMutate: async (
            input: ToggleEntityStatusInput
        ): Promise<ToggleEntityStatusContext> => {
            await queryClient.cancelQueries({
                queryKey: queryKeys.entities.list(),
            });
            await queryClient.cancelQueries({
                queryKey: queryKeys.entities.detail(input.id),
            });
            await queryClient.cancelQueries({
                queryKey: queryKeys.entities.summary(),
            });

            // By prefix: the row may be on screen through a search, cached under its own key.
            const previousLists = queryClient.getQueriesData<EntityListPages>({
                queryKey: queryKeys.entities.list(),
            });
            const previousDetail = queryClient.getQueryData<EntityDTO>(
                queryKeys.entities.detail(input.id)
            );
            const previousSummary = queryClient.getQueryData<EntitySummaryDTO>(
                queryKeys.entities.summary()
            );

            queryClient.setQueriesData<EntityListPages>(
                { queryKey: queryKeys.entities.list() },
                (old) =>
                    old && {
                        ...old,
                        pages: old.pages.map((page) => ({
                            ...page,
                            items: page.items.map((row) =>
                                row.id === input.id
                                    ? { ...row, enabled: input.enabled }
                                    : row
                            ),
                        })),
                    }
            );
            queryClient.setQueryData<EntityDTO>(
                queryKeys.entities.detail(input.id),
                (old) => (old ? { ...old, enabled: input.enabled } : old)
            );
            queryClient.setQueryData<EntitySummaryDTO>(
                queryKeys.entities.summary(),
                (old) =>
                    old && {
                        ...old,
                        enabled: old.enabled + (input.enabled ? 1 : -1),
                    }
            );

            return { previousLists, previousDetail, previousSummary };
        },
        // The cached copy still carries the version from before this write.
        onSuccess: (_data, input) =>
            queryClient.removeQueries({
                queryKey: queryKeys.entities.detail(input.id),
                type: "inactive",
            }),
        onError: (error, input, context) => {
            for (const [key, data] of context?.previousLists ?? []) {
                queryClient.setQueryData(key, data);
            }
            if (context?.previousDetail) {
                queryClient.setQueryData(
                    queryKeys.entities.detail(input.id),
                    context.previousDetail
                );
            }
            if (context?.previousSummary) {
                queryClient.setQueryData(
                    queryKeys.entities.summary(),
                    context.previousSummary
                );
            }
            errorAlert(formatClientError(error));
        },
    });

    const restoreEntityMutation = useMutation({
        mutationFn: (id: string) => apiClient.entity.restore(id),
        onSuccess: async (_data, id) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.list(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.detail(id),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.summary(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.usage(),
            });
            successAlert(messages.restored);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    const deleteEntityMutation = useMutation({
        mutationFn: async (id: string) => {
            await apiClient.entity.delete(id);
            return id;
        },
        onSuccess: async (id: string) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.list(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.detail(id),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.summary(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.entities.usage(),
            });
            successAlert(messages.deleted, {
                action: {
                    label: messages.undo,
                    onClick: () => restoreEntityMutation.mutate(id),
                },
            });
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    return {
        createEntityMutation,
        updateEntityMutation,
        reloadEntityMutation,
        toggleEntityStatusMutation,
        deleteEntityMutation,
        restoreEntityMutation,
    };
};
