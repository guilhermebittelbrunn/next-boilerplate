import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type {
    AdminUpdateUserRequest,
    PageDTO,
    UserOverviewDTO,
    UserWithAuthDTO,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { isPasswordCompromised } from "@repo/shared/utils/helpers/passwordRefusal";
import {
    type InfiniteData,
    type QueryKey,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import type {
    CreateUserFormValues,
    UpdateUserFormValues,
} from "../(validations)/userFormSchema";

type UpdateUserMutationInput = UpdateUserFormValues & { id: string };

type ToggleUserStatusInput = { id: string; disabled: boolean };

const SESSIONS_NOT_REVOKED = "USERS_SESSIONS_NOT_REVOKED";

type UserListPages = InfiniteData<PageDTO<UserWithAuthDTO>>;

type ToggleUserStatusContext = {
    previousLists: [QueryKey, UserListPages | undefined][];
    previousDetail?: UserWithAuthDTO;
    previousOverview?: UserOverviewDTO;
};

export const useUserCrud = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const messages = dictionary.apps.app.pages.admin.users.messages;

    const formatClientError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    const createUserMutation = useMutation({
        mutationFn: (values: CreateUserFormValues) =>
            apiClient.user.create({
                email: values.email,
                password: values.password,
                type: values.type,
                displayName: values.displayName?.trim() || undefined,
            }),
        onSuccess: async () => {
            // Prefix invalidation: the listing is cached per scope (all / common),
            // and a new user can belong to either.
            await queryClient.invalidateQueries({
                queryKey: queryKeys.users.all,
            });
            successAlert(messages.created);
        },
        onError: async (error) => {
            // The create page shows this refusal on the password field.
            if (isPasswordCompromised(error)) {
                return;
            }
            errorAlert(formatClientError(error));
            // The configuration changed under the open screen: read it again.
            if (apiErrorCodeOf(error) === "USER_INVITATION_REQUIRED") {
                await queryClient.invalidateQueries({
                    queryKey: queryKeys.users.invitations(),
                });
            }
        },
    });

    const updateUserMutation = useMutation({
        mutationFn: (input: UpdateUserMutationInput) => {
            const body: AdminUpdateUserRequest = {
                id: input.id,
                type: input.type,
                displayName:
                    input.displayName === ""
                        ? null
                        : (input.displayName ?? null),
            };
            return apiClient.user.update(body);
        },
        onSuccess: async () => {
            // Covers every list scope plus the detail entries — a `type` change moves
            // the user between scopes.
            await queryClient.invalidateQueries({
                queryKey: queryKeys.users.all,
            });
            successAlert(messages.updated);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    // Optimistic status toggle (active = !disabled). No invalidateQueries.
    const toggleUserStatusMutation = useMutation({
        mutationFn: (input: ToggleUserStatusInput) =>
            apiClient.user.update({ id: input.id, disabled: input.disabled }),
        onMutate: async (
            input: ToggleUserStatusInput
        ): Promise<ToggleUserStatusContext> => {
            await queryClient.cancelQueries({
                queryKey: queryKeys.users.lists(),
            });
            await queryClient.cancelQueries({
                queryKey: queryKeys.users.detail(input.id),
            });
            await queryClient.cancelQueries({
                queryKey: queryKeys.users.overview(input.id),
            });

            const previousLists = queryClient.getQueriesData<UserListPages>({
                queryKey: queryKeys.users.lists(),
            });
            const previousDetail = queryClient.getQueryData<UserWithAuthDTO>(
                queryKeys.users.detail(input.id)
            );

            const previousOverview = queryClient.getQueryData<UserOverviewDTO>(
                queryKeys.users.overview(input.id)
            );

            queryClient.setQueriesData<UserListPages>(
                { queryKey: queryKeys.users.lists() },
                (old) =>
                    old && {
                        ...old,
                        pages: old.pages.map((page) => ({
                            ...page,
                            items: page.items.map((row) =>
                                row.id === input.id
                                    ? { ...row, disabled: input.disabled }
                                    : row
                            ),
                        })),
                    }
            );
            queryClient.setQueryData<UserWithAuthDTO>(
                queryKeys.users.detail(input.id),
                (old) => (old ? { ...old, disabled: input.disabled } : old)
            );

            queryClient.setQueryData<UserOverviewDTO>(
                queryKeys.users.overview(input.id),
                (old) =>
                    old
                        ? {
                              ...old,
                              user: { ...old.user, disabled: input.disabled },
                          }
                        : old
            );

            return { previousLists, previousDetail, previousOverview };
        },
        onError: (error, input, context) => {
            // The account is already disabled on the server; only ending its sessions failed.
            if (apiErrorCodeOf(error) === SESSIONS_NOT_REVOKED) {
                errorAlert(formatClientError(error));
                return;
            }
            for (const [queryKey, pages] of context?.previousLists ?? []) {
                queryClient.setQueryData(queryKey, pages);
            }
            if (context?.previousDetail) {
                queryClient.setQueryData(
                    queryKeys.users.detail(input.id),
                    context.previousDetail
                );
            }
            if (context?.previousOverview) {
                queryClient.setQueryData(
                    queryKeys.users.overview(input.id),
                    context.previousOverview
                );
            }
            errorAlert(formatClientError(error));
        },
    });

    const deleteUserMutation = useMutation({
        mutationFn: async (id: string) => {
            await apiClient.user.delete(id);
            return id;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.users.all,
            });
            successAlert(messages.deleted);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    return {
        createUserMutation,
        updateUserMutation,
        toggleUserStatusMutation,
        deleteUserMutation,
    };
};
