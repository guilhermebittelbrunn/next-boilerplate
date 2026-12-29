import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { CreateFeedbackRequest } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";

export const useSendFeedback = () => {
    const { successAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();

    return useMutation({
        mutationFn: (body: Omit<CreateFeedbackRequest, "locale">) =>
            apiClient.feedback.create({ ...body, locale }),
        onSuccess: () => successAlert(dictionary.apps.app.shared.feedback.sent),
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
    });
};
