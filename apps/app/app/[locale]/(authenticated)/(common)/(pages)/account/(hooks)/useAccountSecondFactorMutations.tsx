import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountSecondFactorCodeRequest } from "@repo/sdk/src/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

/**
 * Errors are left to each dialog: a wrong code belongs on the field, not in a toast. The
 * status is refetched after every change because the remaining codes and the activation
 * date come from the server.
 */
export const useAccountSecondFactorMutations = () => {
    const { successAlert } = useAlert();
    const { dictionary } = getDictionary();
    const queryClient = useQueryClient();
    const secondFactorToasts =
        dictionary.apps.app.pages.common.account.security.secondFactor.toasts;

    const refreshStatus = () =>
        queryClient.invalidateQueries({
            queryKey: queryKeys.account.secondFactor(),
        });

    const startSetupMutation = useMutation({
        mutationFn: () => apiClient.account.startSecondFactorSetup(),
    });

    const enableMutation = useMutation({
        mutationFn: (body: AccountSecondFactorCodeRequest) =>
            apiClient.account.enableSecondFactor(body),
        onSuccess: async () => {
            await Promise.all([
                refreshStatus(),
                queryClient.invalidateQueries({
                    queryKey: queryKeys.account.sessions(),
                }),
            ]);
            successAlert(secondFactorToasts.enabled);
        },
    });

    const disableMutation = useMutation({
        mutationFn: (body: AccountSecondFactorCodeRequest) =>
            apiClient.account.disableSecondFactor(body),
        onSuccess: async () => {
            await refreshStatus();
            successAlert(secondFactorToasts.disabled);
        },
    });

    const regenerateMutation = useMutation({
        mutationFn: (body: AccountSecondFactorCodeRequest) =>
            apiClient.account.regenerateRecoveryCodes(body),
        onSuccess: async () => {
            await refreshStatus();
            successAlert(secondFactorToasts.regenerated);
        },
    });

    return {
        startSetupMutation,
        enableMutation,
        disableMutation,
        regenerateMutation,
    };
};
