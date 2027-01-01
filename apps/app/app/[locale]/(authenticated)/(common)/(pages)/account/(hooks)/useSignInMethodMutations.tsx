import { linkProvider, reauthenticateWithProvider } from "@repo/auth/client";
import type { SocialProviderId } from "@repo/auth/providers";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { isPasswordCompromised } from "@repo/shared/utils/helpers/passwordRefusal";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import {
    isPopupDismissed,
    PASSWORD_PROVIDER_ID,
    socialProviderLabel,
} from "@/shared/lib/signInMethods";

type SetPasswordVariables = {
    password: string;
    providerId: SocialProviderId;
};

export const useSignInMethodMutations = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const accountCopy = dictionary.apps.app.pages.common.account;
    const accountMessages = accountCopy.messages;

    const alertUnlessDismissed = (error: unknown) => {
        if (isPopupDismissed(error)) {
            return;
        }
        errorAlert(handleClientError(new FormattedError(error, locale)));
    };

    const refreshAccount = () =>
        queryClient.invalidateQueries({ queryKey: queryKeys.account.me() });

    // Every session ends on success, so the caller signs out instead of refetching.
    const setPasswordMutation = useMutation({
        mutationFn: async ({ password, providerId }: SetPasswordVariables) => {
            const reauthIdToken = await reauthenticateWithProvider(providerId);
            return apiClient.account.setPassword({ reauthIdToken, password });
        },
        onSuccess: () => successAlert(accountMessages.passwordSet),
        // The form shows this refusal on the new password field.
        onError: (error) => {
            if (isPasswordCompromised(error)) {
                return;
            }
            alertUnlessDismissed(error);
        },
    });

    // The link may already exist when recording it fails, so the list is refreshed either way.
    const linkProviderMutation = useMutation({
        mutationFn: async (providerId: SocialProviderId) => {
            await linkProvider(providerId);
            return apiClient.account.confirmSignInMethodLinked({ providerId });
        },
        onSuccess: async (_data, providerId) => {
            await refreshAccount();
            successAlert(
                accountMessages.signInMethodLinked.replace(
                    "{provider}",
                    socialProviderLabel(
                        providerId,
                        accountCopy.security.signInMethods.methods
                    )
                )
            );
        },
        onError: async (error) => {
            await refreshAccount();
            alertUnlessDismissed(error);
        },
    });

    // Unlinking the password ends every session, so the caller signs out instead.
    const unlinkMutation = useMutation({
        mutationFn: (providerId: string) =>
            apiClient.account.unlinkSignInMethod(providerId),
        onSuccess: async (_data, providerId) => {
            if (providerId === PASSWORD_PROVIDER_ID) {
                successAlert(accountMessages.passwordUnlinked);
                return;
            }
            await refreshAccount();
            successAlert(accountMessages.signInMethodUnlinked);
        },
        onError: async (error, providerId) => {
            await refreshAccount();
            if (
                providerId === PASSWORD_PROVIDER_ID &&
                apiErrorCodeOf(error) === "AUTH_SESSIONS_NOT_REVOKED"
            ) {
                errorAlert(accountMessages.passwordUnlinkedSessionsNotRevoked);
                return;
            }
            alertUnlessDismissed(error);
        },
    });

    return { setPasswordMutation, linkProviderMutation, unlinkMutation };
};
