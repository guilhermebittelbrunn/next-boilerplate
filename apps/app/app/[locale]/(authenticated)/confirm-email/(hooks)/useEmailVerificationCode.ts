import { reloadCurrentUser } from "@repo/auth/client";
import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type {
    EmailVerificationCodeSent,
    EmailVerificationCodeStatus,
} from "@repo/sdk/src/actions/auth/action";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

/** Codes that end the current challenge: the screen goes back to offering a new code. */
const CHALLENGE_ENDING_CODES = new Set([
    "EMAIL_VERIFICATION_CODE_EXPIRED",
    "EMAIL_VERIFICATION_CODE_LOCKED",
]);

/** Send refusals that make the stored status stale: re-reading it tells how long to wait. */
const SEND_REFUSAL_CODES = new Set([
    "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
    "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
]);

export const INVALID_CODE_ERROR = "EMAIL_VERIFICATION_CODE_INVALID";

export function fetchEmailVerificationCodeStatus(): Promise<EmailVerificationCodeStatus> {
    return apiClient.authApi.emailVerificationCodeStatus();
}

export function useEmailVerificationCodeStatus() {
    return useAuthorizedQuery({
        queryKey: queryKeys.emailVerification.codeStatus(),
        queryFn: fetchEmailVerificationCodeStatus,
    });
}

const isSent = (
    result: EmailVerificationCodeSent | { requested: true }
): result is EmailVerificationCodeSent => "sent" in result;

type ConfirmCallbacks = {
    onInvalidCode: (message: string) => void;
};

export function useEmailVerificationCodeMutations({
    onInvalidCode,
}: ConfirmCallbacks) {
    const { dictionary, locale } = getDictionary();
    const { successAlert, errorAlert } = useAlert();
    const queryClient = useQueryClient();
    const codeCopy = dictionary.apps.app.pages.emailVerification.code;
    const statusKey = queryKeys.emailVerification.codeStatus();

    const sendCodeMutation = useMutation({
        mutationFn: () =>
            apiClient.authApi.sendEmailVerificationCode({ locale }),
        onSuccess: (result) => {
            if (!isSent(result)) {
                return queryClient.invalidateQueries({ queryKey: statusKey });
            }
            queryClient.setQueryData<EmailVerificationCodeStatus>(statusKey, {
                required: true,
                pending: true,
                expiresAt: result.expiresAt,
                resendAvailableAt: result.resendAvailableAt,
            });
            successAlert(codeCopy.sent);
        },
        onError: (error) => {
            errorAlert(handleClientError(new FormattedError(error, locale)));
            const code = apiErrorCodeOf(error);
            if (code && SEND_REFUSAL_CODES.has(code)) {
                queryClient.invalidateQueries({ queryKey: statusKey });
            }
        },
    });

    const confirmCodeMutation = useMutation({
        mutationFn: async (code: string) => {
            const confirmed =
                await apiClient.authApi.confirmEmailVerificationCode({ code });
            // The account in memory still says the address is unconfirmed; the panel would
            // flash the pending notice until the next sign-in. The confirmation already
            // happened, so a failure to reload is not reported.
            await reloadCurrentUser().catch(() => null);
            return confirmed;
        },
        onError: (error) => {
            const message = handleClientError(
                new FormattedError(error, locale)
            );
            const code = apiErrorCodeOf(error);
            if (code === INVALID_CODE_ERROR) {
                onInvalidCode(message);
                return;
            }
            errorAlert(message);
            if (code && CHALLENGE_ENDING_CODES.has(code)) {
                queryClient.invalidateQueries({ queryKey: statusKey });
            }
        },
    });

    return { sendCodeMutation, confirmCodeMutation };
}
