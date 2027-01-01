import { sendEmail } from "@repo/email";
import { isEmailEnabled } from "@repo/email/enabled";
import { withdrawalConfirmationEmail } from "@repo/email/templates/withdrawal-confirmation";
import type { UserDTO } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { after } from "next/server";
import { env } from "@/env";
import { billingReturnUrl } from "./billing";
import { lifecycleEmailLocale } from "./lifecycle-emails";
import type { StoredWithdrawal } from "./withdrawal-state";

export type WithdrawalConfirmationInput = {
    to: string | null | undefined;
    name: string | null | undefined;
    profile: UserDTO;
    withdrawal: StoredWithdrawal;
    requestId: string | null;
};

/** Sends once the response is out and never throws: the request already stands. */
export function scheduleWithdrawalConfirmation(
    input: WithdrawalConfirmationInput
): void {
    const { to, withdrawal } = input;
    if (!(isEmailEnabled() && to)) {
        return;
    }
    after(async () => {
        try {
            const locale = lifecycleEmailLocale(input.profile);
            await sendEmail({
                template: withdrawalConfirmationEmail,
                to,
                locale,
                idempotencyKey: `withdrawal/${withdrawal.id}`,
                data: {
                    name: input.name || to,
                    kind: withdrawal.kind,
                    productName: withdrawal.name,
                    amount: withdrawal.amount,
                    currency: withdrawal.currency,
                    requestedAt: withdrawal.requestedAt.toISOString(),
                    ...(env.NEXT_PUBLIC_APP_URL
                        ? { billingUrl: billingReturnUrl(locale) }
                        : {}),
                },
            });
        } catch {
            logEvent("email", "withdrawal-confirmation-failed", {
                requestId: input.requestId,
            });
        }
    });
}
